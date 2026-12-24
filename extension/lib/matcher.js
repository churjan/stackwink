// Pure ES Module detection engine for StackWink (zero browser API dependencies).
// Parses HTTPArchive/wappalyzer JSON rules (GPL-3.0) and matches multi-vector page signals.

const REGEX_META_RE = /[.*+?^${}()|[\]\\]/
const MAX_VERSION_LENGTH = 40
const EXCLUDED_SLUGS = new Set(['cart-functionality'])
const SAFE_PROP_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const BLOCKED_PROPS = new Set(['__proto__', 'prototype', 'constructor'])

function toArray(value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function clampConfidence(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 100
  return Math.max(0, Math.min(100, Math.round(num)))
}

function compileRegex(expr) {
  if (!expr) return null
  try {
    // A leading .+ can consume any prefix on the same line. Retry only at
    // line starts so a missing suffix doesn't rescan a whole minified script
    // at every character. Keep the original capture groups and anchor flags.
    if (expr.startsWith('.+')) expr = '(?<!.)' + expr
    return new RegExp(expr, 'i')
  } catch {
    return undefined
  }
}

export function parsePattern(raw) {
  const out = []
  for (const entry of toArray(raw)) {
    if (typeof entry !== 'string') continue
    const parts = entry.split('\\;')
    const expr = parts[0]
    let confidence = 100
    let version = ''
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i]
      if (!part) continue
      const colon = part.indexOf(':')
      if (colon === -1) continue
      const key = part.slice(0, colon).trim().toLowerCase()
      const val = part.slice(colon + 1)
      if (key === 'confidence') confidence = clampConfidence(val)
      else if (key === 'version') version = val
    }
    if (expr === '') {
      out.push({ regex: null, existsOnly: true, confidence, version })
    } else {
      const regex = compileRegex(expr)
      if (regex !== undefined) {
        out.push({ regex, existsOnly: false, confidence, version })
      }
    }
  }
  return out
}

export function resolveVersion(template, match) {
  if (!template || !match) return ''
  let resolved = template
  for (let i = 1; i < match.length; i++) {
    const capture = match[i] ?? ''
    // Support Wappalyzer ternary syntax: \1?trueVal:falseVal
    const ternaryRe = new RegExp(`\\\\${i}\\?([^:]*):([^\\\\]*)`, 'g')
    resolved = resolved.replace(ternaryRe, (_, whenTrue, whenFalse) => (capture ? whenTrue : whenFalse))
    resolved = resolved.replaceAll(`\\${i}`, capture)
  }
  // Remove any unresolved backreferences/ternaries cleanly.
  resolved = resolved.replace(/\\\d+\?[^:]*:[^\\]*/g, '').replace(/\\\d+/g, '').trim()
  if (!resolved || resolved.length > MAX_VERSION_LENGTH || /^[.\s-]+$/.test(resolved)) {
    return ''
  }
  return resolved
}

function pickVersion(versions) {
  let best = ''
  for (const v of versions) {
    if (!v) continue
    if (!best) {
      best = v
      continue
    }
    // Prefer more specific version strings (e.g. "15.3.1" over "15.3" or "15").
    const bestParts = best.split(/[._-]/).length
    const candParts = v.split(/[._-]/).length
    if (candParts > bestParts || (candParts === bestParts && v.length > best.length)) {
      best = v
    }
  }
  return best
}

function parseRelation(raw) {
  return toArray(raw)
    .map(entry => {
      if (typeof entry !== 'string') return null
      const parts = entry.split('\\;')
      const name = parts[0]?.trim()
      if (!name) return null
      let confidence = 100
      for (let i = 1; i < parts.length; i++) {
        const colon = parts[i].indexOf(':')
        if (colon === -1) continue
        if (parts[i].slice(0, colon).trim().toLowerCase() === 'confidence') {
          confidence = clampConfidence(parts[i].slice(colon + 1))
        }
      }
      return { name, confidence }
    })
    .filter(Boolean)
}

function sanitizeChain(chain) {
  if (typeof chain !== 'string' || !chain) return null
  const parts = chain.split('.')
  if (parts.length > 8) return null
  for (const part of parts) {
    if (!part || BLOCKED_PROPS.has(part) || !SAFE_PROP_RE.test(part)) return null
  }
  return chain
}

function normalizeDomSpec(dom) {
  if (!dom) return []
  if (typeof dom === 'string') return [{ selector: dom, exists: parsePattern('') }]
  if (Array.isArray(dom)) {
    return dom.filter(s => typeof s === 'string').map(selector => ({ selector, exists: parsePattern('') }))
  }
  if (typeof dom === 'object') {
    const specs = []
    for (const [selector, rules] of Object.entries(dom)) {
      if (!selector) continue
      const ruleList = Array.isArray(rules) ? rules : [rules]
      for (const rule of ruleList) {
        if (!rule || typeof rule !== 'object') continue
        const entry = { selector }
        if (rule.exists !== undefined) entry.exists = parsePattern(rule.exists)
        if (rule.text !== undefined) entry.text = parsePattern(rule.text)
        if (rule.attributes && typeof rule.attributes === 'object') {
          entry.attributes = {}
          for (const [attr, pat] of Object.entries(rule.attributes)) {
            const parsed = parsePattern(pat)
            if (parsed.length) entry.attributes[attr.toLowerCase()] = parsed
          }
        }
        if (rule.properties && typeof rule.properties === 'object') {
          entry.properties = {}
          for (const [prop, pat] of Object.entries(rule.properties)) {
            const parsed = parsePattern(pat)
            if (parsed.length) entry.properties[prop] = parsed
          }
        }
        if (entry.exists || entry.text || entry.attributes || entry.properties) {
          specs.push(entry)
        }
      }
    }
    return specs
  }
  return []
}

function testPatterns(patterns, value) {
  const hits = []
  const str = typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value)
  for (const pat of patterns) {
    if (pat.existsOnly) {
      hits.push({ confidence: pat.confidence, version: '' })
      continue
    }
    const match = pat.regex.exec(str)
    if (match) {
      hits.push({ confidence: pat.confidence, version: resolveVersion(pat.version, match) })
    }
  }
  return hits
}

export function compileCatalog(rawTechnologies = {}, rawCategories = {}) {
  const techs = new Map()
  const categories = new Map()
  for (const [id, info] of Object.entries(rawCategories)) {
    const numId = Number(id)
    if (Number.isFinite(numId)) {
      categories.set(numId, { id: numId, name: info?.name || String(id), priority: info?.priority ?? 0 })
    }
  }

  const urlList = []
  const xhrList = []
  const htmlList = []
  const textList = []
  const cssList = []
  const scriptSrcList = []
  const scriptsList = []
  const headerExact = new Map()
  const headerRegex = []
  const cookieExact = new Map()
  const cookieRegex = []
  const metaExact = new Map()
  const metaRegex = []

  const jsByTech = new Map()
  const domByTech = new Map()

  const jsProbes = []
  const domExists = []
  const domText = []
  const domAttrsMap = new Map()
  const domPropsMap = new Map()

  for (const [name, raw] of Object.entries(rawTechnologies)) {
    if (!raw || typeof raw !== 'object') continue
    const cats = toArray(raw.cats).map(Number).filter(Number.isFinite)
    const slug = typeof raw.slug === 'string' && raw.slug
      ? raw.slug
      : name.toLowerCase().replace(/[^a-z0-9-]/g, ' ').replace(/ +/g, '-').replace(/^-|-$/g, '')
    const tech = {
      name,
      slug,
      cats,
      website: typeof raw.website === 'string' ? raw.website : '',
      icon: Number.isInteger(raw.icon) ? raw.icon : undefined,
      implies: parseRelation(raw.implies),
      requires: parseRelation(raw.requires).map(r => r.name),
      requiresCategory: toArray(raw.requiresCategory).map(Number).filter(Number.isFinite),
      excludes: parseRelation(raw.excludes).map(r => r.name),
    }
    techs.set(name, tech)

    const addSimple = (list, field) => {
      const pats = parsePattern(raw[field])
      if (pats.length) list.push({ name, patterns: pats })
    }
    addSimple(urlList, 'url')
    addSimple(xhrList, 'xhr')
    addSimple(htmlList, 'html')
    addSimple(textList, 'text')
    addSimple(cssList, 'css')
    addSimple(scriptSrcList, 'scriptSrc')
    addSimple(scriptsList, 'scripts')

    const addMap = (exact, regexArr, field) => {
      const obj = raw[field]
      if (!obj || typeof obj !== 'object') return
      for (const [k, v] of Object.entries(obj)) {
        const pats = parsePattern(v)
        if (!pats.length) continue
        const key = k.toLowerCase()
        if (REGEX_META_RE.test(key)) {
          const regex = compileRegex(key)
          if (regex) regexArr.push({ name, regex, patterns: pats })
        } else {
          if (!exact.has(key)) exact.set(key, [])
          exact.get(key).push({ name, patterns: pats })
        }
      }
    }
    addMap(headerExact, headerRegex, 'headers')
    addMap(cookieExact, cookieRegex, 'cookies')
    addMap(metaExact, metaRegex, 'meta')

    if (raw.js && typeof raw.js === 'object') {
      const chainMap = new Map()
      const chains = []
      for (const [chain, pat] of Object.entries(raw.js)) {
        const safe = sanitizeChain(chain)
        if (!safe) continue
        const pats = parsePattern(pat)
        if (!pats.length) continue
        chainMap.set(safe, pats)
        chains.push(safe)
      }
      if (chains.length) {
        jsByTech.set(name, chainMap)
        jsProbes.push({ name, chains })
      }
    }

    const domSpecs = normalizeDomSpec(raw.dom)
    if (domSpecs.length) {
      domByTech.set(name, domSpecs)
      const existsSeen = new Set()
      const textSeen = new Set()
      for (const spec of domSpecs) {
        const { selector } = spec
        if (spec.exists && !existsSeen.has(selector)) {
          existsSeen.add(selector)
          domExists.push({ name, selector })
        }
        if (spec.text && !textSeen.has(selector)) {
          textSeen.add(selector)
          domText.push({ name, selector })
        }
        if (spec.attributes) {
          const key = `${name}\0${selector}`
          if (!domAttrsMap.has(key)) domAttrsMap.set(key, { name, selector, attrs: new Set() })
          for (const attr of Object.keys(spec.attributes)) domAttrsMap.get(key).attrs.add(attr)
        }
        if (spec.properties) {
          const key = `${name}\0${selector}`
          if (!domPropsMap.has(key)) domPropsMap.set(key, { name, selector, props: new Set() })
          for (const prop of Object.keys(spec.properties)) domPropsMap.get(key).props.add(prop)
        }
      }
    }
  }

  const probeSpec = {
    jsProbes,
    domExists,
    domText,
    domAttrs: [...domAttrsMap.values()].map(e => ({ name: e.name, selector: e.selector, attrs: [...e.attrs] })),
    domProps: [...domPropsMap.values()].map(e => ({ name: e.name, selector: e.selector, props: [...e.props] })),
  }

  function matchList(list, values, type) {
    const out = []
    if (!values) return out
    const arr = Array.isArray(values) ? values : [values]
    for (const { name, patterns } of list) {
      for (const val of arr) {
        if (typeof val !== 'string' || !val) continue
        for (const hit of testPatterns(patterns, val)) {
          out.push({ name, type, confidence: hit.confidence, version: hit.version })
        }
      }
    }
    return out
  }

  function matchUrl(url) {
    return matchList(urlList, url, 'url')
  }

  function matchXhr(hostnames) {
    return matchList(xhrList, hostnames, 'xhr')
  }

  function matchKeyed(exactMap, regexArr, rawKey, values, type, out) {
    const key = rawKey.toLowerCase()
    const exactRules = exactMap.get(key)
    if (exactRules) {
      for (const { name, patterns } of exactRules) {
        for (const val of values) {
          for (const hit of testPatterns(patterns, val ?? '')) {
            out.push({ name, type, confidence: hit.confidence, version: hit.version })
          }
        }
      }
    }
    for (const { name, regex, patterns } of regexArr) {
      if (!regex.test(key)) continue
      for (const val of values) {
        for (const hit of testPatterns(patterns, val ?? '')) {
          out.push({ name, type, confidence: hit.confidence, version: hit.version })
        }
      }
    }
  }

  function matchKeyedMap(exactMap, regexArr, map, type) {
    const out = []
    if (!map || typeof map !== 'object') return out
    for (const [rawKey, rawVal] of Object.entries(map)) {
      const values = Array.isArray(rawVal) ? rawVal : [rawVal]
      matchKeyed(exactMap, regexArr, rawKey, values, type, out)
    }
    return out
  }

  function matchScalarPatterns(patterns, value, name, type, out) {
    const strVal = typeof value === 'string' || typeof value === 'number'
      ? String(value)
      : ''
    for (const pat of patterns) {
      if (pat.existsOnly) {
        out.push({ name, type, confidence: pat.confidence, version: '' })
      } else if (strVal) {
        const match = pat.regex.exec(strVal)
        if (match) {
          out.push({
            name,
            type,
            confidence: pat.confidence,
            version: resolveVersion(pat.version, match),
          })
        }
      }
    }
  }

  function matchHeaders(headersMap) {
    return matchKeyedMap(headerExact, headerRegex, headersMap, 'headers')
  }

  // Strictly match cookies in memory and emit ONLY { name, type: 'cookies', confidence, version }.
  // Never retain or return cookie names, values, or matched snippets.
  function matchCookies(cookieList) {
    const out = []
    if (!Array.isArray(cookieList)) return out
    for (const cookie of cookieList) {
      if (!cookie || typeof cookie.name !== 'string') continue
      const value = typeof cookie.value === 'string' ? cookie.value : ''
      matchKeyed(cookieExact, cookieRegex, cookie.name, [value], 'cookies', out)
    }
    return out
  }

  function matchMeta(metaMap) {
    return matchKeyedMap(metaExact, metaRegex, metaMap, 'meta')
  }

  function matchJs(jsResults) {
    const out = []
    if (!Array.isArray(jsResults)) return out
    for (const entry of jsResults) {
      if (!entry || typeof entry.name !== 'string' || typeof entry.chain !== 'string') continue
      const chainMap = jsByTech.get(entry.name)
      const patterns = chainMap?.get(entry.chain)
      if (!patterns) continue
      matchScalarPatterns(patterns, entry.value, entry.name, 'js', out)
    }
    return out
  }

  function matchDom(domResults) {
    const out = []
    if (!Array.isArray(domResults)) return out
    for (const entry of domResults) {
      if (!entry || typeof entry.name !== 'string' || typeof entry.selector !== 'string') continue
      const specs = domByTech.get(entry.name)
      if (!specs) continue
      for (const spec of specs) {
        if (spec.selector !== entry.selector) continue
        if (entry.exists && spec.exists) {
          for (const pat of spec.exists) {
            out.push({ name: entry.name, type: 'dom', confidence: pat.confidence, version: '' })
          }
        }
        if (typeof entry.text === 'string' && spec.text) {
          for (const hit of testPatterns(spec.text, entry.text)) {
            out.push({ name: entry.name, type: 'dom', confidence: hit.confidence, version: hit.version })
          }
        }
        if (typeof entry.attribute === 'string' && spec.attributes) {
          const attrPats = spec.attributes[entry.attribute.toLowerCase()]
          if (attrPats) {
            for (const hit of testPatterns(attrPats, entry.value ?? '')) {
              out.push({ name: entry.name, type: 'dom', confidence: hit.confidence, version: hit.version })
            }
          }
        }
        if (typeof entry.property === 'string' && spec.properties) {
          const propPats = spec.properties[entry.property]
          if (propPats) {
            matchScalarPatterns(propPats, entry.value, entry.name, 'dom', out)
          }
        }
      }
    }
    return out
  }

  function matchPageSignals(signals = {}) {
    return [
      ...matchMeta(signals.meta),
      ...matchList(scriptSrcList, signals.scriptSrc, 'scriptSrc'),
      ...matchList(scriptsList, signals.scripts, 'scripts'),
      ...matchList(htmlList, signals.html, 'html'),
      ...matchList(textList, signals.text, 'text'),
      ...matchList(cssList, signals.css, 'css'),
      ...matchDom(signals.dom),
      ...matchJs(signals.js),
    ]
  }

  function resolveDetections(rawSignals = [], { minConfidence = 50 } = {}) {
    const map = new Map()
    const ensure = name => {
      let item = map.get(name)
      if (!item) {
        item = { confidence: 0, versions: new Set(), evidence: new Set() }
        map.set(name, item)
      }
      return item
    }

    for (const sig of rawSignals) {
      if (!sig || !techs.has(sig.name)) continue
      const item = ensure(sig.name)
      item.confidence = Math.min(100, item.confidence + clampConfidence(sig.confidence))
      if (sig.type) item.evidence.add(sig.type)
      if (sig.version) item.versions.add(sig.version)
    }

    const pruneRequires = () => {
      let changed = true
      while (changed) {
        changed = false
        const presentCats = new Set()
        for (const name of map.keys()) {
          for (const catId of techs.get(name).cats) presentCats.add(catId)
        }
        for (const name of [...map.keys()]) {
          const tech = techs.get(name)
          const missingTech = tech.requires.some(req => !map.has(req))
          const missingCat = tech.requiresCategory.some(catId => !presentCats.has(catId))
          if (missingTech || missingCat) {
            map.delete(name)
            changed = true
          }
        }
      }
    }

    pruneRequires()

    // Expand implies iteratively, applying each edge at most once.
    const appliedEdges = new Set()
    const queue = [...map.keys()]
    while (queue.length) {
      const sourceName = queue.shift()
      const source = map.get(sourceName)
      const tech = techs.get(sourceName)
      if (!source || !tech) continue
      for (const rel of tech.implies) {
        if (!techs.has(rel.name)) continue
        const edge = `${sourceName}\0${rel.name}`
        if (appliedEdges.has(edge)) continue
        appliedEdges.add(edge)
        const existed = map.has(rel.name)
        const target = ensure(rel.name)
        const impliedConf = Math.min(source.confidence, rel.confidence)
        if (!existed) {
          target.confidence = impliedConf
          queue.push(rel.name)
        } else if (impliedConf > target.confidence) {
          target.confidence = impliedConf
        }
      }
    }

    // Apply excludes: remove excluded technologies triggered by present ones.
    const toExclude = new Set()
    for (const name of map.keys()) {
      for (const ex of techs.get(name).excludes) {
        if (map.has(ex) && ex !== name) toExclude.add(ex)
      }
    }
    for (const ex of toExclude) map.delete(ex)
    if (toExclude.size) pruneRequires()

    const results = []
    for (const [name, state] of map.entries()) {
      const tech = techs.get(name)
      if (state.confidence < minConfidence) continue
      if (EXCLUDED_SLUGS.has(tech.slug)) continue
      results.push({
        name,
        slug: tech.slug,
        confidence: state.confidence,
        version: pickVersion(state.versions),
        categories: tech.cats.map(id => categories.get(id) || { id, name: String(id), priority: 0 }),
        site: tech.website,
        icon: tech.icon,
        evidence: [...state.evidence],
      })
    }

    results.sort((a, b) => a.name.localeCompare(b.name))
    return results
  }

  return {
    technologies: techs,
    categories,
    buildProbeSpec: () => probeSpec,
    matchUrl,
    matchHeaders,
    matchCookies,
    matchXhr,
    matchMeta,
    matchJs,
    matchDom,
    matchPageSignals,
    resolveDetections,
  }
}

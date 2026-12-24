// Isolated-world collector script for StackWink.
// Gathers bounded page metadata, styles, scripts, DOM matches, and bridges main-world probes.
(() => {
  if (!/^https?:\/\//i.test(location.href)) return

  const MAX_SCRIPT_SRCS = 300
  const MAX_INLINE_SCRIPTS_BYTES = 200_000
  const MAX_CSS_BYTES = 250_000
  const MAX_HTML_BYTES = 500_000
  const MAX_TEXT_BYTES = 100_000
  const MAX_DOM_NODES = 20
  const PROBE_TIMEOUT_MS = 1500
  const RESCAN_DELAY_MS = 1500

  let cachedSpec = null
  let scanning = false

  function collectMeta() {
    const meta = {}
    for (const el of document.querySelectorAll('meta[name], meta[property]')) {
      const key = (el.getAttribute('name') || el.getAttribute('property') || '').trim().toLowerCase()
      const content = el.getAttribute('content')
      if (!key || content === null) continue
      if (!meta[key]) meta[key] = []
      if (meta[key].length < 10) meta[key].push(content.slice(0, 1024))
    }
    return meta
  }

  function collectScriptSrc() {
    const seen = new Set()
    for (const el of document.querySelectorAll('script[src]')) {
      const src = el.src || el.getAttribute('src')
      if (!src) continue
      seen.add(src.slice(0, 1024))
      if (seen.size >= MAX_SCRIPT_SRCS) break
    }
    return [...seen]
  }

  function collectInlineScripts() {
    const chunks = []
    let total = 0
    for (const el of document.querySelectorAll('script:not([src])')) {
      const type = (el.getAttribute('type') || '').toLowerCase()
      if (type && !/javascript|module|ecmascript/.test(type)) continue
      const text = el.textContent || ''
      if (!text) continue
      const take = text.slice(0, MAX_INLINE_SCRIPTS_BYTES - total)
      if (!take) break
      chunks.push(take)
      total += take.length
      if (total >= MAX_INLINE_SCRIPTS_BYTES) break
    }
    return chunks
  }

  function collectCss() {
    const chunks = []
    let total = 0
    const append = text => {
      if (!text || total >= MAX_CSS_BYTES) return
      const take = text.slice(0, MAX_CSS_BYTES - total)
      chunks.push(take)
      total += take.length
    }
    for (const el of document.querySelectorAll('style')) {
      append(el.textContent || '')
      if (total >= MAX_CSS_BYTES) return chunks
    }
    for (const sheet of document.styleSheets) {
      if (total >= MAX_CSS_BYTES) break
      try {
        const rules = sheet.cssRules
        if (!rules) continue
        for (let i = 0; i < rules.length; i++) {
          append(rules[i].cssText)
          if (total >= MAX_CSS_BYTES) break
        }
      } catch {
        // Cross-origin stylesheet cannot be read.
      }
    }
    return chunks
  }

  function collectIsolatedDom(spec) {
    const dom = []
    if (!spec) return dom
    const queryCache = new Map()
    const query = selector => {
      if (!queryCache.has(selector)) {
        try {
          queryCache.set(selector, document.querySelectorAll(selector))
        } catch {
          queryCache.set(selector, [])
        }
      }
      return queryCache.get(selector)
    }

    for (const { name, selector } of spec.domExists || []) {
      if (query(selector).length > 0) {
        dom.push({ name, selector, exists: true })
      }
    }

    for (const { name, selector } of spec.domText || []) {
      const nodes = query(selector)
      const limit = Math.min(nodes.length, MAX_DOM_NODES)
      for (let i = 0; i < limit; i++) {
        const text = (nodes[i].textContent || '').trim().slice(0, 512)
        if (text) dom.push({ name, selector, text })
      }
    }

    for (const { name, selector, attrs } of spec.domAttrs || []) {
      const nodes = query(selector)
      const limit = Math.min(nodes.length, MAX_DOM_NODES)
      for (let i = 0; i < limit; i++) {
        const el = nodes[i]
        for (const attr of attrs) {
          if (el.hasAttribute?.(attr)) {
            dom.push({ name, selector, attribute: attr, value: (el.getAttribute(attr) || '').slice(0, 512) })
          }
        }
      }
    }
    return dom
  }

  function runMainWorldProbe(spec) {
    return new Promise(resolve => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      let done = false
      const finish = value => {
        if (done) return
        done = true
        clearTimeout(timer)
        document.removeEventListener('stackwink:probe-result', onResult)
        resolve(value)
      }
      const onResult = event => {
        const detail = event?.detail
        if (!detail || detail.id !== id) return
        finish({
          js: Array.isArray(detail.js) ? detail.js : [],
          dom: Array.isArray(detail.dom) ? detail.dom : [],
        })
      }
      const timer = setTimeout(() => finish({ js: [], dom: [] }), PROBE_TIMEOUT_MS)
      document.addEventListener('stackwink:probe-result', onResult)
      document.dispatchEvent(new CustomEvent('stackwink:probe', {
        detail: {
          id,
          jsProbes: spec?.jsProbes || [],
          domProps: spec?.domProps || [],
        },
      }))
    })
  }

  function sendSignals(signals, complete = false) {
    return chrome.runtime.sendMessage({ type: 'pageSignals', url: location.href, signals, complete }).catch(() => null)
  }

  async function scan({ lightweight = false } = {}) {
    if (scanning) return
    scanning = true
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'getProbeSpec', url: location.href })
      if (!resp || resp.disabled) return
      if (resp.spec) cachedSpec = resp.spec
      const spec = cachedSpec
      if (!spec) return

      // Publish early matches while the page probes run. Keep each signal in
      // one batch and only mark the last batch as a completed scan.
      const scriptSrc = collectScriptSrc()
      const early = lightweight ? null : sendSignals({ meta: collectMeta(), scriptSrc })
      const isolatedDom = collectIsolatedDom(spec)
      const mainResult = await runMainWorldProbe(spec)
      const probes = {
        dom: [...isolatedDom, ...mainResult.dom],
        js: mainResult.js,
      }
      if (lightweight) {
        await sendSignals({ scriptSrc, ...probes }, true)
        return
      }
      if (!(await early)?.ok) return
      const progress = sendSignals(probes)
      const content = {
        scripts: collectInlineScripts(),
        css: collectCss(),
        html: (document.documentElement?.outerHTML || '').slice(0, MAX_HTML_BYTES),
        text: (document.body?.innerText || '').slice(0, MAX_TEXT_BYTES),
      }
      if ((await progress)?.ok) await sendSignals(content, true)
    } catch {
      // Extension reloaded, context invalidated, or tab navigated away.
    } finally {
      scanning = false
    }
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'rescan') {
      scan({ lightweight: false })
    }
  })

  scan({ lightweight: false }).then(() => {
    setTimeout(() => {
      if (document.visibilityState !== 'hidden') {
        scan({ lightweight: true })
      }
    }, RESCAN_DELAY_MS)
  })
})()

// ES Module Service Worker for StackWink.
// Self-contained MV3 orchestrator using the custom matcher and HTTPArchive/wappalyzer rules (GPL-3.0).
import { compileCatalog } from './lib/matcher.js'
import { primaryCategory, primaryLabels } from './lib/primary-categories.js'

const MAX_HOSTNAMES = 100
const EXPIRY_MS = 48 * 60 * 60 * 1000
const PERSIST_DEBOUNCE_MS = 800
const BADGE_BG = '#171717'
const PROGRESS_STEP_MS = 120
const MAX_XHR_HOSTS = 100
const PREFERENCES = new Set(['badge', 'showCached'])

export const canInspect = url =>
  typeof url === 'string' &&
  /^https?:\/\//i.test(url) &&
  !/^https?:\/\/(chromewebstore\.google\.com\/|chrome\.google\.com\/webstore)/i.test(url)

function safePathUrl(rawUrl) {
  try {
    const u = new URL(rawUrl)
    return u.origin + u.pathname
  } catch {
    return ''
  }
}

function hostnameOf(rawUrl) {
  try {
    return new URL(rawUrl).hostname
  } catch {
    return ''
  }
}

function isSimilarUrl(a, b) {
  if (!a || !b) return false
  return safePathUrl(a) === safePathUrl(b)
}

function mergeSignalList(target, incoming, pageKey) {
  if (!Array.isArray(incoming) || !incoming.length) return target
  const seen = new Set(target.map(s => `${s.name}\0${s.type}\0${s.confidence}\0${s.version}\0${s.page || ''}`))
  for (const sig of incoming) {
    if (!sig?.name) continue
    const rec = {
      name: sig.name,
      type: sig.type || '',
      confidence: sig.confidence ?? 100,
      version: sig.version || '',
      ...(pageKey ? { page: pageKey } : {}),
    }
    const key = `${rec.name}\0${rec.type}\0${rec.confidence}\0${rec.version}\0${rec.page || ''}`
    if (!seen.has(key)) {
      seen.add(key)
      target.push(rec)
    }
  }
  return target
}

function pruneHostnames(hostnames, now = Date.now()) {
  const entries = Object.entries(hostnames)
    .filter(([, entry]) => entry && now - (entry.dateTime || 0) < EXPIRY_MS)
    .sort((a, b) => (b[1].dateTime || 0) - (a[1].dateTime || 0))
    .slice(0, MAX_HOSTNAMES)
  return Object.fromEntries(entries)
}

// Runtime state
let matcher = null
let probeSpec = null
let initPromise = null
const optionCache = new Map()
const tabResults = new Map()
const progress = new Map()
const tabXhrHosts = new Map()
let hostnamesCache = {}
let persistTimer = null
let writes = Promise.resolve()

async function loadOption(key, fallback) {
  if (optionCache.has(key)) return optionCache.get(key)
  try {
    const stored = await chrome.storage.local.get({ [key]: fallback })
    const value = stored[key] ?? fallback
    optionCache.set(key, value)
    return value
  } catch {
    return fallback
  }
}

async function isDisabledDomain(url) {
  if (!canInspect(url)) return true
  const hostname = hostnameOf(url)
  if (!hostname) return true
  const disabled = await loadOption('disabledDomains', [])
  return Array.isArray(disabled) && disabled.includes(hostname)
}

function schedulePersist() {
  if (persistTimer) return
  persistTimer = setTimeout(async () => {
    persistTimer = null
    try {
      hostnamesCache = pruneHostnames(hostnamesCache)
      const serializedTabs = {}
      for (const [id, entry] of tabResults.entries()) {
        serializedTabs[id] = {
          url: safePathUrl(entry.url),
          complete: !!entry.complete,
          rawSignals: entry.rawSignals,
        }
      }
      await chrome.storage.session.set({
        tabResults: serializedTabs,
        hostnames: hostnamesCache,
      })
    } catch {
      // Ignore storage quota or shutdown errors.
    }
  }, PERSIST_DEBOUNCE_MS)
}

async function init() {
  if (initPromise) return initPromise
  initPromise = (async () => {
    if (chrome.action?.setBadgeBackgroundColor) {
      chrome.action.setBadgeBackgroundColor({ color: BADGE_BG }).catch?.(() => {})
    }
    const [techRes, catRes, localPrefs, sessionData] = await Promise.all([
      fetch(chrome.runtime.getURL('data/technologies.json')),
      fetch(chrome.runtime.getURL('data/categories.json')),
      chrome.storage.local.get({ badge: true, showCached: true, disabledDomains: [] }),
      chrome.storage.session.get({ tabResults: {}, hostnames: {} }).catch(() => ({ tabResults: {}, hostnames: {} })),
    ])
    const [technologies, categories] = await Promise.all([techRes.json(), catRes.json()])
    matcher = compileCatalog(technologies, categories)
    probeSpec = matcher.buildProbeSpec()

    optionCache.set('badge', localPrefs.badge !== false)
    optionCache.set('showCached', localPrefs.showCached !== false)
    optionCache.set('disabledDomains', Array.isArray(localPrefs.disabledDomains) ? localPrefs.disabledDomains : [])

    if (sessionData?.tabResults && typeof sessionData.tabResults === 'object') {
      for (const [id, entry] of Object.entries(sessionData.tabResults)) {
        const numId = Number(id)
        if (Number.isInteger(numId) && entry && Array.isArray(entry.rawSignals)) {
          tabResults.set(numId, {
            url: entry.url || '',
            complete: !!entry.complete,
            rawSignals: entry.rawSignals,
          })
        }
      }
    }
    if (sessionData?.hostnames && typeof sessionData.hostnames === 'object') {
      hostnamesCache = pruneHostnames(sessionData.hostnames)
    }
  })()
  return initPromise
}

async function updateBadge(tabId, count) {
  if (!Number.isInteger(tabId) || tabId < 0 || !chrome.action?.setBadgeText) return
  const show = await loadOption('badge', true)
  const text = show && count > 0 ? String(count) : ''
  try {
    await chrome.action.setBadgeText({ tabId, text })
  } catch {
    // Tab may have closed.
  }
}

function clearProgress(tabId) {
  clearTimeout(progress.get(tabId)?.timer)
  progress.delete(tabId)
}

// The badge and popup share the same visible batch. Detection and persistence
// continue immediately even when several results arrive in a single frame.
async function publishResults(tabId, url) {
  const { disabled, resolved, complete } = await getDetectionSnapshot({ id: tabId, url })
  if (disabled) return
  const next = { resolved, complete }
  const current = progress.get(tabId)
  if (current && isSimilarUrl(current.url, url)) {
    const last = current.pending.at(-1) ?? current.shown
    const pending = current.pending
    if (resolved.length > last.resolved.length || (pending.length && resolved.length === last.resolved.length)) {
      // Keep the three scan phases. Merge duplicate counts and extra network bursts.
      if (pending.length === 3 || resolved.length === last.resolved.length) pending.pop()
      pending.push(next)
      return
    }
  }

  clearProgress(tabId)
  const state = { url: safePathUrl(url), pending: [], shown: next }
  async function present(batch) {
    state.shown = batch
    if (batch.complete && !state.pending.length) {
      progress.delete(tabId)
    } else {
      progress.set(tabId, state)
      state.timer = setTimeout(() => {
        if (state.pending.length) present(state.pending.shift())
        else progress.delete(tabId)
      }, PROGRESS_STEP_MS)
    }
    await updateBadge(tabId, batch.resolved.length)
    // Only signal a change. The popup reads results for its own active tab.
    chrome.runtime.sendMessage({ type: 'profileChanged', tabId }).catch(() => {})
  }
  await present(next)
}

function getTabEntry(tabId, url) {
  const pathUrl = safePathUrl(url)
  let entry = tabResults.get(tabId)
  if (!entry || !isSimilarUrl(entry.url, pathUrl)) {
    entry = { url: pathUrl, complete: false, rawSignals: [] }
    tabResults.set(tabId, entry)
  }
  return entry
}

function recordSignals(tabId, url, incoming, { complete = false } = {}) {
  if (!incoming?.length && !complete) return null
  const pathUrl = safePathUrl(url)
  const hostname = hostnameOf(url)
  const entry = getTabEntry(tabId, pathUrl)
  if (incoming?.length) {
    mergeSignalList(entry.rawSignals, incoming)
    if (hostname) {
      const hostEntry = hostnamesCache[hostname] || { dateTime: Date.now(), rawSignals: [] }
      hostEntry.dateTime = Date.now()
      mergeSignalList(hostEntry.rawSignals, incoming, pathUrl)
      hostnamesCache[hostname] = hostEntry
    }
  }
  if (complete) entry.complete = true
  schedulePersist()
  return entry
}

async function getDetectionSnapshot(tab) {
  const { id: tabId, url } = tab || {}
  if (!canInspect(url)) return { disabled: false, resolved: [], raw: [], complete: false }
  if (await isDisabledDomain(url)) return { disabled: true, resolved: [], raw: [], complete: true }

  const showCached = await loadOption('showCached', true)
  const hostname = hostnameOf(url)
  const pathUrl = safePathUrl(url)
  const tabEntry = Number.isInteger(tabId) ? tabResults.get(tabId) : null
  const hasCurrentTab = !!(tabEntry && isSimilarUrl(tabEntry.url, pathUrl))
  const hostSignals = hostnamesCache[hostname]?.rawSignals || []

  let raw = []
  if (hasCurrentTab) {
    raw = showCached
      ? mergeSignalList([...tabEntry.rawSignals], hostSignals)
      : [...tabEntry.rawSignals]
  } else if (showCached) {
    raw = [...hostSignals]
  } else {
    raw = hostSignals.filter(sig => !sig.page || isSimilarUrl(sig.page, pathUrl))
  }

  const resolved = matcher ? matcher.resolveDetections(raw) : []
  return {
    disabled: false,
    resolved,
    raw,
    complete: hasCurrentTab ? !!tabEntry.complete : false,
  }
}

async function refreshTabBadge(tab) {
  if (!canInspect(tab?.url)) {
    await updateBadge(tab?.id, 0)
    return
  }
  const { disabled, resolved } = await getDetectionSnapshot(tab)
  await updateBadge(tab.id, disabled ? 0 : resolved.length)
}

function enqueue(operation, respond) {
  writes = writes
    .then(operation)
    .catch(() => ({ error: chrome.i18n.getMessage('actionFailed') }))
  writes.then(respond)
  return true
}

async function updateDomain(hostname, enabled) {
  await init()
  if (typeof hostname !== 'string' || !hostname) {
    return { error: chrome.i18n.getMessage('invalidSetting') }
  }
  const { disabledDomains = [] } = await chrome.storage.local.get('disabledDomains')
  const domains = new Set(Array.isArray(disabledDomains) ? disabledDomains : [])
  if (domains.has(hostname) === !enabled) return { ok: true }
  if (enabled) domains.delete(hostname)
  else domains.add(hostname)
  const next = [...domains]
  await chrome.storage.local.set({ disabledDomains: next })
  optionCache.set('disabledDomains', next)

  const tabs = await chrome.tabs.query({})
  const matching = tabs.filter(tab => canInspect(tab.url) && hostnameOf(tab.url) === hostname)
  await Promise.allSettled(matching.map(async tab => {
    clearProgress(tab.id)
    if (!enabled) {
      await updateBadge(tab.id, 0)
      return
    }
    await refreshTabBadge(tab)
    if (!tab.discarded && tab.status === 'complete') {
      chrome.tabs.sendMessage(tab.id, { type: 'rescan' }, { frameId: 0 }).catch?.(() => {})
    }
  }))
  return { ok: true }
}

export async function setSiteEnabled({ host, enabled }) {
  await init()
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (typeof enabled !== 'boolean' || !canInspect(active?.url) || new URL(active.url).host !== host) {
    return { error: chrome.i18n.getMessage('siteChanged') }
  }
  return updateDomain(new URL(active.url).hostname, enabled)
}

async function clearDetectionCache() {
  for (const id of progress.keys()) clearProgress(id)
  tabResults.clear()
  tabXhrHosts.clear()
  hostnamesCache = {}
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  await chrome.storage.session.remove(['tabResults', 'hostnames']).catch(() => {})
}

export async function changeSettings({ type, key, value, hostname }) {
  await init()
  if (type === 'restoreSite' && typeof hostname === 'string') {
    return updateDomain(hostname, true)
  }
  if (type === 'clearDetectionCache') {
    await clearDetectionCache()
  } else if (type === 'setPreference' && PREFERENCES.has(key) && typeof value === 'boolean') {
    await chrome.storage.local.set({ [key]: value })
    optionCache.set(key, value)
  } else {
    return { error: chrome.i18n.getMessage('invalidSetting') }
  }

  const tabs = await chrome.tabs.query({})
  const hide = type === 'clearDetectionCache' || !(await loadOption('badge', true))
  await Promise.allSettled(tabs.filter(tab => canInspect(tab.url)).map(async tab => {
    clearProgress(tab.id)
    if (hide) await updateBadge(tab.id, 0)
    else await refreshTabBadge(tab)
  }))
  return { ok: true }
}

export async function profileSnapshot() {
  await init()
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!canInspect(tab?.url)) return { error: chrome.i18n.getMessage('unsupportedPage') }
  const { id, url } = tab
  const host = new URL(url).host
  const state = progress.get(id)
  const shown = state && isSimilarUrl(state.url, url) ? state.shown : null
  const { disabled, resolved, complete } = shown ?? await getDetectionSnapshot(tab)
  if (disabled) {
    return { host, disabled: true, complete: true, items: [], groups: [] }
  }
  if (!shown) await updateBadge(id, resolved.length)

  const members = new Map()
  const items = []
  const seen = new Set()
  for (const row of resolved) {
    if (seen.has(row.name)) continue
    seen.add(row.name)
    const primaryId = primaryCategory(row.name, row.categories)
    if (!members.has(primaryId)) members.set(primaryId, [])
    members.get(primaryId).push(row.name)
    items.push({
      name: row.name,
      id: row.slug,
      confidence: row.confidence,
      version: row.version || '',
      site: row.site || '',
      icon: row.icon,
      categories: [primaryId],
      evidence: row.evidence || [],
    })
  }
  const groups = primaryLabels
    .filter(([catId]) => members.has(catId))
    .map(([catId]) => ({
      id: catId,
      name: chrome.i18n.getMessage('category' + catId),
      members: members.get(catId),
    }))
  return { tabId: id, host, complete, items, groups }
}

async function handlePageSignals(sender, message) {
  await init()
  const tabId = sender.tab?.id
  const url = message.url || sender.tab?.url
  if (!Number.isInteger(tabId) || !canInspect(url)) return { ok: false }
  if (await isDisabledDomain(url)) return { ok: false, disabled: true }

  const rawHits = matcher.matchPageSignals(message.signals || {})
  if (!message.complete && !rawHits.length) return { ok: true }

  // Check cookies once per scan, in memory only, after publishing early hits.
  if (message.complete && chrome.cookies?.getAll) {
    try {
      const storeId = sender.tab?.incognito ? '1' : undefined
      const cookieDetails = storeId ? { url, storeId } : { url }
      const cookies = await chrome.cookies.getAll(cookieDetails)
      if (Array.isArray(cookies) && cookies.length) {
        rawHits.push(...matcher.matchCookies(cookies))
      }
    } catch {
      // Cookie access may be unavailable for restricted contexts.
    }
  }

  recordSignals(tabId, url, rawHits, { complete: !!message.complete })
  await publishResults(tabId, url)
  return { ok: true }
}

function registerListeners() {
  if (!chrome.runtime?.onMessage) return

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== 'local') return
    for (const [key, change] of Object.entries(changes)) {
      if (key === 'disabledDomains' || PREFERENCES.has(key)) {
        optionCache.set(key, change.newValue)
      }
    }
  })

  chrome.webRequest?.onResponseStarted?.addListener(async details => {
    if (details.tabId < 0 || !canInspect(details.url)) return
    await init()
    if (await isDisabledDomain(details.url)) return

    const headersMap = {}
    for (const header of details.responseHeaders || []) {
      const key = header.name?.toLowerCase()
      if (!key) continue
      if (!headersMap[key]) headersMap[key] = []
      headersMap[key].push(header.value ?? '')
    }
    const hits = [
      ...matcher.matchUrl(details.url),
      ...matcher.matchHeaders(headersMap),
    ]
    if (hits.length) {
      recordSignals(details.tabId, details.url, hits)
      await publishResults(details.tabId, details.url)
    }
  }, { urls: ['http://*/*', 'https://*/*'], types: ['main_frame'] }, ['responseHeaders'])

  chrome.webRequest?.onCompleted?.addListener(async details => {
    if (details.tabId < 0 || !canInspect(details.url)) return
    const pageUrl = details.documentUrl || details.initiator
    if (!canInspect(pageUrl)) return
    await init()
    if (await isDisabledDomain(pageUrl)) return

    const xhrHost = hostnameOf(details.url)
    if (!xhrHost) return
    let seen = tabXhrHosts.get(details.tabId)
    if (!seen) {
      seen = new Set()
      tabXhrHosts.set(details.tabId, seen)
    }
    if (seen.has(xhrHost) || seen.size >= MAX_XHR_HOSTS) return
    seen.add(xhrHost)

    const hits = matcher.matchXhr(xhrHost)
    if (hits.length) {
      recordSignals(details.tabId, pageUrl, hits)
      await publishResults(details.tabId, pageUrl)
    }
  }, { urls: ['http://*/*', 'https://*/*'], types: ['xmlhttprequest'] })

  chrome.tabs?.onUpdated?.addListener((tabId, change) => {
    if (change.url || change.status === 'loading') {
      const current = tabResults.get(tabId)
      if (change.status === 'loading' || !isSimilarUrl(current?.url, change.url)) clearProgress(tabId)
      if (change.url && current && !isSimilarUrl(current.url, change.url)) {
        tabResults.delete(tabId)
        tabXhrHosts.delete(tabId)
        updateBadge(tabId, 0)
        schedulePersist()
      } else if (change.status === 'loading' && !change.url) {
        tabResults.delete(tabId)
        tabXhrHosts.delete(tabId)
        updateBadge(tabId, 0)
      }
    }
  })

  chrome.tabs?.onRemoved?.addListener(tabId => {
    clearProgress(tabId)
    tabResults.delete(tabId)
    tabXhrHosts.delete(tabId)
    schedulePersist()
  })

  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !msg || typeof msg !== 'object') return

    if (sender.tab && sender.frameId === 0) {
      if (msg.type === 'getProbeSpec') {
        init()
          .then(async () => {
            if (await isDisabledDomain(msg.url || sender.tab.url)) {
              return { disabled: true }
            }
            return { disabled: false, spec: probeSpec }
          })
          .then(respond, () => respond({ disabled: true }))
        return true
      }
      if (msg.type === 'pageSignals') {
        handlePageSignals(sender, msg).then(respond, () => respond({ ok: false }))
        return true
      }
      return
    }

    if (sender.url === chrome.runtime.getURL('options.html')) {
      return enqueue(() => changeSettings(msg), respond)
    }

    if (sender.url !== chrome.runtime.getURL('popup.html')) return
    if (msg.type === 'setSiteEnabled') return enqueue(() => setSiteEnabled(msg), respond)
    if (msg.type !== 'profile') return
    profileSnapshot().then(respond, () => respond({ error: chrome.i18n.getMessage('readError') }))
    return true
  })
}

registerListeners()

// Test hook to inject a tiny in-memory catalog without triggering fetch/storage.
export function __configureForTest({ compiled, options, tabs, hostnames } = {}) {
  if (compiled) {
    matcher = compiled
    probeSpec = compiled.buildProbeSpec()
  }
  initPromise = Promise.resolve()
  optionCache.clear()
  if (options) {
    for (const [k, v] of Object.entries(options)) optionCache.set(k, v)
  }
  tabResults.clear()
  if (tabs) {
    for (const [id, entry] of Object.entries(tabs)) tabResults.set(Number(id), entry)
  }
  hostnamesCache = hostnames ? structuredClone(hostnames) : {}
}

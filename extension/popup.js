import { localizePage, t } from './lib/i18n.js'
import { domainGlyphs, primaryDomain } from './lib/primary-categories.js'
import { grouped, download } from './lib/profile-report.js'

localizePage()
const $ = query => document.querySelector(query)
const make = (tag, cls, text) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  return el
}

const disabledMessage = t('disabledMessage')
const glyphs = {
  settings:'M10.2 2h3.6l.6 2.1 1.8.8 2-1.1 2.5 2.5-1.1 2 .8 1.8 1.6.5v3l-1.6.5-.8 1.8 1.1 2-2.5 2.5-2-1.1-1.8.8-.6 1.9h-3.6l-.6-1.9-1.8-.8-2 1.1-2.5-2.5 1.1-2-.8-1.8L2 13.6v-3l1.6-.5.8-1.8-1.1-2 2.5-2.5 2 1.1 1.8-.8ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  spinner:'M21 12a9 9 0 1 1-9-9',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5',
}
function svg(path, cls = '') {
  const ns = 'http://www.w3.org/2000/svg'
  const el = document.createElementNS(ns, 'svg')
  el.setAttribute('viewBox','0 0 24 24')
  el.setAttribute('aria-hidden','true')
  if (cls) el.setAttribute('class',cls)
  const line = document.createElementNS(ns,'path')
  line.setAttribute('d',path)
  el.append(line)
  return el
}
const icon = name => svg(glyphs[name], 'ico')

let iconManifestPromise = null
function loadIconManifest() {
  if (!iconManifestPromise) {
    iconManifestPromise = fetch('data/icons/manifest.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
  }
  return iconManifestPromise
}

function productIcon(item) {
  const mark = make('span', 'productmark')
  mark.setAttribute('aria-hidden', 'true')
  const domainPath = domainGlyphs[primaryDomain(item.categories?.[0])]
  mark.append(svg(domainPath || 'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10', 'ico'))
  if (!Number.isInteger(item.icon)) return mark
  loadIconManifest().then(meta => {
    if (!meta || !meta.side || item.icon < 0 || item.icon >= meta.count) return
    const side = meta.side
    const perSheet = side * side
    const sheet = Math.floor(item.icon / perSheet)
    const offset = item.icon % perSheet
    const x = offset % side
    const y = Math.floor(offset / side)
    const sprite = make('span', 'sprite')
    sprite.style.backgroundImage = `url("data/icons/sheet-${sheet}.webp")`
    sprite.style.backgroundSize = `${side * 100}% ${side * 100}%`
    const step = side > 1 ? 100 / (side - 1) : 0
    sprite.style.backgroundPosition = `${x * step}% ${y * step}%`
    mark.replaceChildren(sprite)
  })
  return mark
}

const main=$('#results')
let report, timeout, stageError, lastState=''

function toast(message) {
  const el = $('#toast')
  el.hidden = false
  el.textContent = message
  clearTimeout(timeout)
  timeout = setTimeout(() => {el.hidden = true}, 2000)
}
function makeRow(item) {
  const hasSite = /^https?:\/\//i.test(item.site)
  const row = make(hasSite ? 'a' : 'div', 'technology')
  if (hasSite) {
    row.href = item.site
    row.target = '_blank'
    row.rel = 'noopener noreferrer'
    try {
      row.title = t('openSite', new URL(row.href).hostname)
    } catch {
      // Skip tooltip if URL cannot be parsed.
    }
  }
  row.dataset.id = item.id
  const title = make('span','productname')
  title.append(make('b','',item.name))
  const versions = item.version
  if (versions) title.append(make('span','version',versions))
  row.append(productIcon(item),title)
  if (item.confidence < 100) row.append(make('span','confidence',t('confidence',String(item.confidence))))
  return row
}

// Stack odd and even groups independently while keeping DOM and Tab order intact.
function positionGroups(container) {
  const sections = [...container.children]
  const heights = sections.map(section => section.getBoundingClientRect().height)
  const tops = [0, 0]
  sections.forEach((section, i) => {
    const column = i % 2
    section.style.setProperty('--group-top', tops[column] + 'px')
    tops[column] += heights[i]
  })
}
const groupResize = new ResizeObserver(([entry]) => positionGroups(entry.target.parentElement))

function renderGroups(groups) {
  const columns=make('div','groups')
  for (const {id,name,rows} of groups) {
    const section=make('section','group')
    section.dataset.category=id
    section.append(make('h2','',name))
    const list=make('div','entries')
    list.append(...rows.map(makeRow))
    section.append(list)
    columns.append(section)
    groupResize.observe(section, { box: 'border-box' })
  }
  main.append(columns)
  positionGroups(columns)
}

function empty(title, body, glyph='info') {
  const box=make('div','empty')
  box.append(icon(glyph),make('h2','',title))
  if (body) box.append(make('p','',body))
  main.append(box)
}
function render() {
  const old=window.scrollY
  const focus=document.activeElement?.closest?.('.technology')
  const category=focus?.closest('.group')?.dataset.category
  groupResize.disconnect()
  main.replaceChildren()
  if (stageError) empty(t('scanError'),stageError)
  else if (report?.disabled) main.append(make('p','empty',disabledMessage))
  else if (report?.items.length) renderGroups(grouped(report))
  else if (!report?.complete) empty(t('scanning'),t('scanProgress'),'spinner')
  else empty(t('emptyResults'))
  if (focus) main.querySelector('[data-category="'+category+'"] [data-id="'+CSS.escape(focus.dataset.id)+'"]')?.focus({preventScroll:true})
  window.scrollTo(0,old)
}
const siteToggle=$('#site-toggle')
let opened=Date.now(), timer, requestId=0, saving=false, queued=false
function showSite(enabled) {
  siteToggle.hidden=false
  siteToggle.setAttribute('aria-checked',String(enabled))
  siteToggle.title=enabled?t('disableSite'):t('enableSite')
  $('#site-label').textContent=enabled?t('siteEnabled'):t('siteDisabled')
}

async function readResults() {
  clearTimeout(timer)
  queued=false
  const id=++requestId
  try {
    const result=await chrome.runtime.sendMessage({type:'profile'})
    if (id!==requestId) return
    if (!result || result.error) throw new Error(result?.error || t('noResponse'))
    stageError=null
    const elapsed = Date.now() - opened
    if (!result.complete && elapsed > 10000) result.complete=true
    const key=JSON.stringify(result)
    if (key!==lastState) {
      lastState=key
      report=result
      showSite(!report.disabled)
      render()
      $('#export').disabled=!report.items.length
    }
    const done=result.complete
    document.body.dataset.state=done?'done':'loading'
    $('#scan-status').textContent=result.disabled?disabledMessage:done?t('scanDone'):t('scanning')
    // A popup opened during the first scan often misses results by just a few ms.
    // Back off to one second while scanning, then keep the slow fallback.
    const delay = result.complete ? 5000 : Math.min(1000, Math.max(100, elapsed))
    if (!result.disabled && !queued) timer=setTimeout(readResults,delay)
  } catch(error) {
    if (id!==requestId) return
    siteToggle.hidden=true
    stageError=error.message
    lastState=''
    report=null
    document.body.dataset.state='error'
    $('#export').disabled=true
    render()
  }
}
siteToggle.onclick=async()=>{
  if (!report || saving) return
  const enabled=!!report.disabled
  saving=true
  clearTimeout(timer)
  ++requestId
  showSite(enabled)
  $('#export').disabled=true
  siteToggle.setAttribute('aria-busy','true')
  try {
    const result=await chrome.runtime.sendMessage({type:'setSiteEnabled',host:report.host,enabled})
    if (!result?.ok) throw new Error(result?.error || t('saveSiteError'))
    opened=Date.now()
  } catch(error) {
    showSite(!report.disabled)
    toast(error.message)
  } finally {
    saving=false
    siteToggle.removeAttribute('aria-busy')
    lastState=''
    readResults()
  }
}
chrome.runtime.onMessage.addListener((message, sender) => {
  if (saving || sender.id !== chrome.runtime.id || sender.tab || message?.type !== 'profileChanged') return
  if (!report || message.tabId === report.tabId) readResults()
})
chrome.storage.onChanged.addListener((changes,area)=>{
  if (saving) return
  if (area==='local' && (changes.disabledDomains || changes.showCached)) return readResults()
  if (area==='session' && (changes.tabResults || changes.hostnames) &&
      report?.complete && !report.disabled && !queued) {
    // Coalesce bursts from content scripts without delaying the first change.
    queued=true
    clearTimeout(timer)
    timer=setTimeout(readResults,500)
  }
})
$('#settings').append(icon('settings'))
$('#settings').onclick=async()=>{
  try { await chrome.runtime.openOptionsPage() }
  catch { toast(t('openSettingsError')) }
}
$('#export').onclick = () => {
  if (!report?.items.length) return
  try { download(report) }
  catch { toast(t('exportError')) }
}
render()
readResults()

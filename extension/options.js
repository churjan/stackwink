import { localizePage, t } from './lib/i18n.js'
localizePage()
const $ = selector => document.querySelector(selector)
const switches = [...document.querySelectorAll('input')]
const sites = $('#sites')
const list = $('#domains')

let notice
function status(message, error=false) {
  clearTimeout(notice)
  $('#status').toggleAttribute('data-error',error)
  $('#status').textContent=message
  if (!error) notice=setTimeout(()=>$('#status').textContent='',2500)
}

async function save(message,success) {
  try {
    const result=await chrome.runtime.sendMessage(message)
    if (!result?.ok) throw new Error()
    status(success)
    return true
  } catch {
    status(t('actionFailed'),true)
    return false
  }
}

function showDomains(domains) {
  const focused=list.contains(document.activeElement)
  const index=[...list.children].indexOf(document.activeElement.closest('li'))
  sites.hidden=!domains.length
  if (sites.hidden) sites.open=false
  $('#count').textContent=domains.length
  list.replaceChildren(...domains.toSorted().map(hostname=>{
    const row=document.createElement('li')
    const button=document.createElement('button')
    row.textContent=hostname
    button.textContent=t('restore')
    button.setAttribute('aria-label',t('restoreSite',hostname))
    button.onclick=async()=>{
      if (button.hasAttribute('aria-busy')) return
      button.setAttribute('aria-busy','true')
      await save({type:'restoreSite',hostname},t('siteRestored'))
      button.removeAttribute('aria-busy')
    }
    row.append(button)
    return row
  }))
  if (focused) (list.children[Math.min(index,list.children.length-1)]?.lastChild || $('#clear')).focus()
}

for (const input of switches) {
  // A disabled checkbox loses keyboard focus. Block repeat clicks only while saving.
  input.onclick=event=>{
    if (input.hasAttribute('aria-busy')) event.preventDefault()
  }
  input.onchange=async()=>{
    const value=input.checked
    input.setAttribute('aria-busy','true')
    const ok=await save({type:'setPreference',key:input.id,value},t('saved'))
    if (!ok) input.checked=!value
    input.removeAttribute('aria-busy')
  }
}

function confirmClear(active) {
  $('#clear').hidden=active
  $('#confirm').hidden=!active
  $(active?'#cancel':'#clear').focus()
}
$('#clear').onclick=()=>confirmClear(true)
$('#cancel').onclick=()=>confirmClear(false)
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !$('#confirm').hidden && !$('#accept').disabled) {
    event.preventDefault()
    confirmClear(false)
  }
})
$('#accept').onclick=async()=>{
  $('#accept').disabled=$('#cancel').disabled=true
  await save({type:'clearDetectionCache'},t('cleared'))
  $('#accept').disabled=$('#cancel').disabled=false
  confirmClear(false)
}

chrome.storage.onChanged.addListener((changes,area)=>{
  if (area!=='local') return
  if (changes.disabledDomains) showDomains(changes.disabledDomains.newValue || [])
  for (const input of switches) {
    if (changes[input.id]) input.checked=changes[input.id].newValue ?? true
  }
})

try {
  const prefs=await chrome.storage.local.get({badge:true,showCached:true,disabledDomains:[]})
  showDomains(prefs.disabledDomains)
  for (const input of switches) {
    input.checked=prefs[input.id]
    input.disabled=false
  }
} catch {
  status(t('loadSettingsError'),true)
}

import { t } from './i18n.js'

// Popup and exports follow the same primary groups from the worker.
export function grouped(report) {
  const byName=new Map(report.items.map(t=>[t.name,t]))
  return report.groups.map(g=>({...g,rows:g.members.map(n=>byName.get(n))}))
}

// Quote every field and keep page-derived values from becoming spreadsheet formulas.
function csvField(value) {
  const text=String(value ?? '')
  const safe=/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(text) ? "'"+text : text
  return '"'+safe.replaceAll('"','""')+'"'
}

export function csv(report, now=new Date(), message=t) {
  // Capture the system's local calendar date once for the whole export.
  const pad=value=>String(value).padStart(2,'0')
  const date=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-')
  const columns=['csvSite','csvCategory','csvTech','csvVersion','csvConfidence','csvUrl','csvEvidence','csvDate']
  const rows=[columns.map(key=>message(key))]
  const separator=message('uiLanguage')==='en' ? ', ' : '、'
  for (const group of grouped(report)) {
    for (const item of group.rows) {
      rows.push([report.host,group.name,item.name,item.version,item.confidence+'%',
        item.site,item.evidence.join(separator),date])
    }
  }
  // BOM lets Excel detect Chinese UTF-8 text when opening a CSV directly.
  return '\uFEFF'+rows.map(row=>row.map(csvField).join(',')).join('\r\n')+'\r\n'
}

export function download(report) {
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([csv(report)],{type:'text/csv;charset=utf-8'}))
  a.href=url
  a.download='stackwink-'+report.host.replace(/[^a-z0-9.-]/gi,'-')+'.csv'
  try { a.click() }
  finally { setTimeout(()=>URL.revokeObjectURL(url),1000) }
}

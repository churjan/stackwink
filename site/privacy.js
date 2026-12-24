const STORAGE_KEY = 'stackwink-site-lang'

const UI = {
  zh_CN: {
    htmlLang: 'zh-CN',
    title: 'StackWink · 隐私政策',
    description: 'StackWink 浏览器扩展隐私政策。',
    brandSub: '隐私政策',
    backLink: '返回目录',
  },
  zh_TW: {
    htmlLang: 'zh-TW',
    title: 'StackWink · 隱私政策',
    description: 'StackWink 瀏覽器擴充功能隱私政策。',
    brandSub: '隱私政策',
    backLink: '返回目錄',
  },
  en: {
    htmlLang: 'en',
    title: 'StackWink · Privacy Policy',
    description: 'Privacy policy for the StackWink browser extension.',
    brandSub: 'Privacy Policy',
    backLink: 'Directory',
  },
}

function normalizeLang(raw) {
  if (!raw || typeof raw !== 'string') return null
  if (UI[raw]) return raw
  const lower = raw.toLowerCase().replace(/_/g, '-')
  if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-hant')) return 'zh_TW'
  if (lower.startsWith('zh')) return 'zh_CN'
  if (lower.startsWith('en')) return 'en'
  return null
}

function readSavedLang() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function saveLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Ignore storage errors (e.g., restricted browser contexts)
  }
}

function detectInitialLang() {
  const fromQuery = normalizeLang(new URLSearchParams(window.location.search).get('lang'))
  if (fromQuery) return fromQuery

  const saved = normalizeLang(readSavedLang())
  if (saved) return saved

  const nav = (navigator.language || '').toLowerCase()
  if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh_TW'
  if (nav.startsWith('zh')) return 'zh_CN'
  return 'en'
}

function applyLang(lang) {
  const next = UI[lang] ? lang : 'zh_CN'
  const t = UI[next]
  document.documentElement.lang = t.htmlLang
  document.title = t.title

  const desc = document.querySelector('meta[name="description"]')
  if (desc) desc.setAttribute('content', t.description)

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.dataset.i18n
    if (typeof t[key] === 'string') el.textContent = t[key]
  }
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === next))
  }
  for (const section of document.querySelectorAll('[data-lang-section]')) {
    section.hidden = section.dataset.langSection !== next
  }
}

for (const btn of document.querySelectorAll('.lang-btn')) {
  btn.addEventListener('click', () => {
    const lang = btn.dataset.lang
    if (!UI[lang]) return
    saveLang(lang)
    applyLang(lang)
  })
}

window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY) return
  const next = normalizeLang(event.newValue)
  if (next) applyLang(next)
})

applyLang(detectInitialLang())

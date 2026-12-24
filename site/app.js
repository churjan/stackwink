const INITIAL_LIMIT = 24
const ALL_GROUP = '__all__'

const UI = {
  zh_CN: {
    htmlLang: 'zh-CN',
    title: 'StackWink · 分类目录',
    privacyLink: '隐私政策',
    searchPlaceholder: '搜索技术或分类…',
    onlyCustom: '仅看自研细分',
    customHelpLabel: '自研细分说明',
    customHelp: '原规则库（HTTPArchive/wappalyzer）分类较粗，StackWink 额外拆出了 46 个更细的主类（如全栈框架、CSS 框架、构建工具、错误监控等）。勾选后仅显示这些细分分类。',
    allGroups: '全部',
    customTag: '自研细分',
    expandMore: n => `+${n} 项`,
    collapse: '收起',
    summary: (cats, techs) => `${cats} 类 · ${techs.toLocaleString()} 项`,
    groupMeta: techs => `${techs.toLocaleString()} 项`,
    noMatch: '没有匹配结果',
    reset: '重置',
    loading: '加载中…',
    loadError: '加载失败，请先运行 npm run site 并通过 HTTP 访问。',
  },
  zh_TW: {
    htmlLang: 'zh-TW',
    title: 'StackWink · 分類目錄',
    privacyLink: '隱私政策',
    searchPlaceholder: '搜尋技術或分類…',
    onlyCustom: '僅看自研細分',
    customHelpLabel: '自研細分說明',
    customHelp: '原規則庫（HTTPArchive/wappalyzer）分類較粗，StackWink 額外拆出了 46 個更細的主類（如全端框架、CSS 框架、建置工具、錯誤監控等）。勾選後僅顯示這些細分分類。',
    allGroups: '全部',
    customTag: '自研細分',
    expandMore: n => `+${n} 項`,
    collapse: '收合',
    summary: (cats, techs) => `${cats} 類 · ${techs.toLocaleString()} 項`,
    groupMeta: techs => `${techs.toLocaleString()} 項`,
    noMatch: '沒有符合的結果',
    reset: '重設',
    loading: '載入中…',
    loadError: '載入失敗，請先執行 npm run site 並透過 HTTP 瀏覽。',
  },
  en: {
    htmlLang: 'en',
    title: 'StackWink · Categories',
    privacyLink: 'Privacy',
    searchPlaceholder: 'Search technologies or categories…',
    onlyCustom: 'Custom only',
    customHelpLabel: 'About custom categories',
    customHelp: 'The upstream HTTPArchive/wappalyzer ruleset uses broad categories. StackWink splits out 46 finer-grained primary categories (such as full-stack frameworks, CSS frameworks, build tools, and error tracking). Check to show only these.',
    allGroups: 'All',
    customTag: 'Custom',
    expandMore: n => `+${n}`,
    collapse: 'Less',
    summary: (cats, techs) => `${cats} · ${techs.toLocaleString()}`,
    groupMeta: techs => techs.toLocaleString(),
    noMatch: 'No matches',
    reset: 'Reset',
    loading: 'Loading…',
    loadError: 'Failed to load catalog.json. Run npm run site and serve site/ over HTTP.',
  },
}

const state = {
  lang: detectInitialLang(),
  group: ALL_GROUP,
  query: '',
  onlyCustom: false,
  expanded: new Set(),
  catalog: null,
}

const $ = sel => document.querySelector(sel)
const make = (tag, cls, text) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  return el
}

function detectInitialLang() {
  const saved = localStorage.getItem('stackwink-site-lang')
  if (saved && UI[saved]) return saved
  const nav = (navigator.language || '').toLowerCase()
  if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh_TW'
  if (nav.startsWith('zh')) return 'zh_CN'
  return 'zh_CN'
}

function applyUiText() {
  const t = UI[state.lang]
  document.documentElement.lang = t.htmlLang
  document.title = t.title
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.dataset.i18n
    if (typeof t[key] === 'string') el.textContent = t[key]
  }
  $('#search').placeholder = t.searchPlaceholder
  $('#custom-help').setAttribute('aria-label', t.customHelpLabel)
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.lang))
  }
}

function renderFooter() {
  const m = state.catalog.meta
  const el = $('#footer-meta')
  el.replaceChildren()
  const link = make('a', '', m.source)
  link.href = 'https://github.com/HTTPArchive/wappalyzer'
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  el.append(
    document.createTextNode(`StackWink v${m.version} · `),
    link,
    document.createTextNode(` (${m.revision.slice(0, 8)}) · ${m.license}`),
  )
}

function spriteSpan(iconIndex, iconsMeta) {
  if (!Number.isInteger(iconIndex) || iconIndex < 0 || !iconsMeta?.side || iconIndex >= iconsMeta.count) {
    return null
  }
  const side = iconsMeta.side
  const perSheet = side * side
  const sheet = Math.floor(iconIndex / perSheet)
  const offset = iconIndex % perSheet
  const x = offset % side
  const y = Math.floor(offset / side)
  const step = side > 1 ? 100 / (side - 1) : 0
  const el = make('span', 'sprite')
  el.setAttribute('aria-hidden', 'true')
  el.style.backgroundImage = `url("assets/icons/sheet-${sheet}.webp")`
  el.style.backgroundSize = `${side * 100}% ${side * 100}%`
  el.style.backgroundPosition = `${x * step}% ${y * step}%`
  return el
}

function matchesCategory(cat, query) {
  if (!cat.items.length) return null
  if (state.onlyCustom && cat.upstream !== null) return null
  if (!query) return cat.items
  const hay = [
    String(cat.id),
    cat.labels.zh_CN,
    cat.labels.zh_TW,
    cat.labels.en,
    cat.upstream || '',
  ].join('\n').toLowerCase()
  if (hay.includes(query)) return cat.items
  const matchedItems = cat.items.filter(item => item[0].toLowerCase().includes(query))
  return matchedItems.length ? matchedItems : null
}

function renderTabs(groupCounts) {
  const t = UI[state.lang]
  const tabs = $('#group-tabs')
  tabs.replaceChildren()

  const totalCats = [...groupCounts.values()].reduce((s, c) => s + c.cats, 0)
  const mkTab = (id, label, count) => {
    const btn = make('button', 'tab-btn')
    btn.type = 'button'
    btn.setAttribute('aria-pressed', String(state.group === id))
    btn.append(document.createTextNode(label), make('span', 'tab-count', String(count)))
    btn.onclick = () => {
      state.group = id
      render()
    }
    return btn
  }

  tabs.append(mkTab(ALL_GROUP, t.allGroups, totalCats))
  for (const group of state.catalog.groups) {
    const c = groupCounts.get(group.id)
    tabs.append(mkTab(group.id, group.labels[state.lang], c?.cats || 0))
  }
}

function fallbackIcon(domain) {
  const glyphs = state.catalog.meta.glyphs || {}
  const ns = 'http://www.w3.org/2000/svg'
  const el = document.createElementNS(ns, 'svg')
  el.setAttribute('viewBox', '0 0 24 24')
  el.setAttribute('class', 'fallback-ico')
  el.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(ns, 'path')
  line.setAttribute('d', glyphs[domain] || glyphs.features)
  el.append(line)
  return el
}

function renderCategoryCard(cat, items, isSearching, domain) {
  const t = UI[state.lang]
  const iconsMeta = state.catalog.meta.icons
  const card = make('article', 'cat-card')
  card.id = 'cat-' + cat.id

  const head = make('div', 'cat-card-head')
  const titleWrap = make('div', 'cat-title-wrap')
  titleWrap.append(make('h3', 'cat-name', cat.labels[state.lang]))
  if (cat.upstream === null) {
    titleWrap.append(make('span', 'cat-sub custom', t.customTag))
  } else {
    titleWrap.append(make('span', 'cat-sub', cat.upstream))
  }
  head.append(titleWrap, make('span', 'cat-count', String(items.length)))
  card.append(head)

  const isExpanded = isSearching || state.expanded.has(cat.id)
  const visible = isExpanded ? items : items.slice(0, INITIAL_LIMIT)
  const list = make('div', 'tech-list')
  for (const entry of visible) {
    const [name, site, icon] = entry
    const chip = make(site ? 'a' : 'span', 'tech-chip')
    if (site) {
      chip.href = site
      chip.target = '_blank'
      chip.rel = 'noopener noreferrer'
      chip.title = name
    }
    const sp = spriteSpan(icon, iconsMeta)
    chip.append(sp || fallbackIcon(domain))
    chip.append(make('span', 'label', name))
    list.append(chip)
  }

  if (!isSearching && items.length > INITIAL_LIMIT) {
    const btn = make(
      'button',
      'expand-chip',
      isExpanded ? t.collapse : t.expandMore(items.length - INITIAL_LIMIT),
    )
    btn.type = 'button'
    btn.onclick = () => {
      if (state.expanded.has(cat.id)) state.expanded.delete(cat.id)
      else state.expanded.add(cat.id)
      render()
    }
    list.append(btn)
  }
  card.append(list)
  return card
}

function render() {
  if (!state.catalog) return
  const t = UI[state.lang]
  const query = state.query.trim().toLowerCase()
  const isSearching = query.length > 0

  const groupCounts = new Map()
  const matchedGroups = []
  for (const group of state.catalog.groups) {
    const entries = []
    let techTotal = 0
    for (const cat of group.categories) {
      const items = matchesCategory(cat, query)
      if (!items) continue
      entries.push({ cat, items })
      techTotal += items.length
    }
    groupCounts.set(group.id, { cats: entries.length, techs: techTotal })
    if (state.group === ALL_GROUP || state.group === group.id) {
      if (entries.length) matchedGroups.push({ group, entries, techTotal })
    }
  }

  renderTabs(groupCounts)

  const shownCats = matchedGroups.reduce((s, g) => s + g.entries.length, 0)
  const shownTechs = matchedGroups.reduce((s, g) => s + g.techTotal, 0)
  $('#summary').textContent = t.summary(shownCats, shownTechs)

  const content = $('#content')
  content.replaceChildren()
  if (!matchedGroups.length) {
    const empty = make('div', 'empty-state')
    empty.append(make('p', '', t.noMatch))
    const reset = make('button', 'reset-btn', t.reset)
    reset.type = 'button'
    reset.onclick = () => {
      state.query = ''
      state.group = ALL_GROUP
      state.onlyCustom = false
      $('#search').value = ''
      $('#only-custom').checked = false
      render()
    }
    empty.append(reset)
    content.append(empty)
    return
  }

  for (const { group, entries, techTotal } of matchedGroups) {
    const section = make('section', 'group-section')
    const header = make('div', 'group-header')
    header.append(
      make('h2', '', group.labels[state.lang]),
      make('span', 'group-meta', t.groupMeta(techTotal)),
    )
    const grid = make('div', 'cat-grid')
    for (const { cat, items } of entries) {
      grid.append(renderCategoryCard(cat, items, isSearching, group.domain))
    }
    section.append(header, grid)
    content.append(section)
  }
}

for (const btn of document.querySelectorAll('.lang-btn')) {
  btn.onclick = () => {
    state.lang = btn.dataset.lang
    localStorage.setItem('stackwink-site-lang', state.lang)
    applyUiText()
    if (state.catalog) render()
  }
}

let searchTimer
$('#search').addEventListener('input', event => {
  clearTimeout(searchTimer)
  const value = event.target.value
  searchTimer = setTimeout(() => {
    state.query = value
    render()
  }, 120)
})
$('#only-custom').addEventListener('change', event => {
  state.onlyCustom = event.target.checked
  render()
})

const helpBtn = $('#custom-help')
const helpWrap = helpBtn.closest('.help-wrap')
function setHelpOpen(open) {
  helpBtn.setAttribute('aria-expanded', String(open))
  helpWrap.classList.toggle('open', open)
}
helpBtn.addEventListener('click', event => {
  event.stopPropagation()
  setHelpOpen(helpBtn.getAttribute('aria-expanded') !== 'true')
})
document.addEventListener('click', event => {
  if (!helpWrap.contains(event.target)) setHelpOpen(false)
})

document.addEventListener('keydown', event => {
  const input = $('#search')
  if (event.key === '/' && document.activeElement !== input && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault()
    input.focus()
  } else if (event.key === 'Escape') {
    if (helpBtn.getAttribute('aria-expanded') === 'true') {
      setHelpOpen(false)
      helpBtn.focus()
    } else if (document.activeElement === input && input.value) {
      input.value = ''
      state.query = ''
      render()
    }
  }
})

applyUiText()
fetch('data/catalog.json')
  .then(res => {
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return res.json()
  })
  .then(catalog => {
    state.catalog = catalog
    renderFooter()
    render()
  })
  .catch(() => {
    const content = $('#content')
    content.replaceChildren(make('div', 'empty-state', UI[state.lang].loadError))
  })

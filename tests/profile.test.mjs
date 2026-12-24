import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { grouped, csv as exportCsv } from '../extension/lib/profile-report.js'
import { primaryLabels, primaryCategory } from '../extension/lib/primary-categories.js'
import { compileCatalog } from '../extension/lib/matcher.js'

const root = new URL('../extension/', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const catalogs = Object.fromEntries(await Promise.all(['en', 'zh_CN', 'zh_TW'].map(async locale =>
  [locale, JSON.parse(await read('_locales/' + locale + '/messages.json'))])))
const i18n = { getMessage: key => catalogs.zh_CN[key].message }
const csv = (report, date) => exportCsv(report, date, i18n.getMessage)

test('English fallback and both Chinese catalogs cover all 153 categories and UI strings', async () => {
  const manifest = JSON.parse(await read('manifest.json'))
  assert.equal(manifest.default_locale, 'en')
  const keys = Object.keys(catalogs.en).sort()
  const pages = await Promise.all(['popup.html', 'options.html', 'popup.js', 'options.js', 'profile.js', 'manifest.json'].map(read))
  for (const source of pages) {
    for (const match of source.matchAll(/(?:data-(?:i18n|label|title)="|\b(?:t|getMessage)\('|__MSG_)([a-zA-Z0-9]+)(?="|'(?!\s*\+)|__)/g)) {
      assert(keys.includes(match[1]), 'missing message ' + match[1])
    }
  }
  for (const [locale, catalog] of Object.entries(catalogs)) {
    assert.deepEqual(Object.keys(catalog).sort(), keys)
    for (const key of keys) {
      assert(catalog[key].message.trim(), locale + ' ' + key)
      assert.deepEqual(catalog[key].placeholders, catalogs.en[key].placeholders)
    }
    const names = primaryLabels.map(([id]) => catalog['category' + id].message)
    assert.equal(new Set(names).size, 153)
    if (locale === 'zh_CN') for (const [id, name] of primaryLabels) assert.equal(catalog['category' + id].message, name)
  }
})

test('site control persists exact hostnames, updates matching tabs and rejects stale or restricted pages', async () => {
  const tabs = [
    'https://example.test/a',
    'http://example.test:9000/b',
    'https://sub.example.test/',
    'chrome://settings/',
  ].map((url, id) => ({ url, id, status: 'complete' }))
  let active = tabs[0]
  let stored = ['another.test']
  const badges = []
  const starts = []

  globalThis.chrome = {
    i18n,
    action: { setBadgeText: async ({ tabId, text }) => badges.push([tabId, text]), setBadgeBackgroundColor: async () => {} },
    tabs: {
      query: async filter => (filter.active ? [active] : tabs),
      sendMessage: async (id, msg) => starts.push([id, msg.type]),
    },
    storage: {
      local: {
        get: async () => ({ badge: true, showCached: true, disabledDomains: stored }),
        set: async values => { if (values.disabledDomains) stored = [...values.disabledDomains] },
      },
      session: { get: async () => ({}), set: async () => {}, remove: async () => {} },
    },
  }

  const worker = await import('../extension/profile.js')
  const compiled = compileCatalog({
    React: { slug: 'react', cats: [12], js: { 'React.version': '' } },
  }, { 12: { name: 'JS frameworks' } })
  worker.__configureForTest({
    compiled,
    options: { badge: true, showCached: true, disabledDomains: stored },
    tabs: {
      0: { url: tabs[0].url, complete: true, rawSignals: [{ name: 'React', type: 'js', confidence: 100, version: '' }] },
      1: { url: tabs[1].url, complete: true, rawSignals: [{ name: 'React', type: 'js', confidence: 100, version: '' }] },
    },
  })

  assert((await worker.setSiteEnabled({ host: 'example.test', enabled: false })).ok)
  assert.deepEqual(stored, ['another.test', 'example.test'])
  assert.deepEqual(badges, [[0, ''], [1, '']])
  assert.deepEqual(await worker.profileSnapshot(), {
    host: 'example.test', disabled: true, complete: true, items: [], groups: [],
  })
  assert((await worker.setSiteEnabled({ host: 'example.test', enabled: false })).ok)
  assert.equal(badges.length, 2)

  active = tabs[2]
  assert((await worker.setSiteEnabled({ host: 'example.test', enabled: true })).error)
  active = tabs[3]
  assert((await worker.setSiteEnabled({ host: 'example.test', enabled: true })).error)
  assert.deepEqual(stored, ['another.test', 'example.test'])

  active = tabs[0]
  assert((await worker.setSiteEnabled({ host: 'example.test', enabled: true })).ok)
  assert.deepEqual(stored, ['another.test'])
  assert.deepEqual(badges.slice(2), [[0, '1'], [1, '1']])
  assert.deepEqual(starts, [[0, 'rescan'], [1, 'rescan']])
})

test('settings changes update preferences, clear cache and restore disabled domains', async () => {
  const stored = { badge: true, showCached: true, disabledDomains: ['paused.test', 'other.test'] }
  const badges = []
  globalThis.chrome = {
    i18n,
    action: { setBadgeText: async ({ tabId, text }) => badges.push([tabId, text]) },
    tabs: { query: async () => [{ id: 1, url: 'https://example.test/' }] },
    storage: {
      local: {
        get: async () => ({ ...stored }),
        set: async changes => Object.assign(stored, changes),
      },
      session: { remove: async () => {} },
    },
  }
  const worker = await import('../extension/profile.js')
  const compiled = compileCatalog({
    React: { slug: 'react', cats: [12] },
  }, { 12: { name: 'JS frameworks' } })
  worker.__configureForTest({
    compiled,
    options: { ...stored },
    tabs: {
      1: { url: 'https://example.test/', complete: true, rawSignals: [{ name: 'React', type: 'js', confidence: 100, version: '' }] },
    },
  })

  assert((await worker.changeSettings({ type: 'setPreference', key: 'disabledDomains', value: false })).error)
  assert((await worker.changeSettings({ type: 'setPreference', key: 'badge', value: 'false' })).error)
  assert((await worker.changeSettings({ type: 'setPreference', key: 'badge', value: false })).ok)
  assert.equal(stored.badge, false)
  assert.deepEqual(badges.at(-1), [1, ''])

  assert((await worker.changeSettings({ type: 'clearDetectionCache' })).ok)
  assert((await worker.changeSettings({ type: 'restoreSite', hostname: 'paused.test' })).ok)
  assert.deepEqual(stored.disabledDomains, ['other.test'])
})

test('primary groups, exports and showCached isolation agree cleanly', async () => {
  const tab = { id: 1, url: 'https://www.example.org/product' }
  globalThis.chrome = {
    i18n,
    action: { setBadgeText: async () => {} },
    tabs: { query: async () => [tab] },
    storage: { local: { get: async () => ({}) }, session: { get: async () => ({}), set: async () => {} } },
  }
  const worker = await import('../extension/profile.js')
  const compiled = compileCatalog({
    React: { slug: 'react', cats: [12], website: 'https://react.dev' },
    'Next.js': { slug: 'next-js', cats: [12, 18, 22, 57], website: 'https://nextjs.org' },
    'Cloudflare Browser Insights': { slug: 'cloudflare-browser-insights', cats: [10, 78] },
    Lucide: { slug: 'lucide', cats: [17] },
    'Tailwind CSS': { slug: 'tailwind-css', cats: [66] },
    'Base UI': { slug: 'base-ui', cats: [66] },
    OtherPageOnly: { slug: 'other-page-only', cats: [19] },
  }, {
    10: { name: 'Analytics' }, 12: { name: 'JS frameworks' }, 17: { name: 'Font scripts' },
    18: { name: 'Web frameworks' }, 19: { name: 'Miscellaneous' }, 22: { name: 'Web servers' },
    57: { name: 'SSG' }, 66: { name: 'UI frameworks' }, 78: { name: 'RUM' },
  })

  worker.__configureForTest({
    compiled,
    options: { badge: true, showCached: false, disabledDomains: [] },
    tabs: {
      1: {
        url: tab.url,
        complete: true,
        rawSignals: [
          { name: 'Cloudflare Browser Insights', type: 'scriptSrc', confidence: 100, version: '' },
          { name: 'Next.js', type: 'scriptSrc', confidence: 100, version: '16.2.10' },
          { name: 'Next.js', type: 'js', confidence: 100, version: '' },
          { name: 'React', type: 'js', confidence: 100, version: '' },
          { name: 'Lucide', type: 'css', confidence: 100, version: '' },
          { name: 'Tailwind CSS', type: 'css', confidence: 100, version: '' },
          { name: 'Base UI', type: 'dom', confidence: 100, version: '' },
        ],
      },
    },
    hostnames: {
      'www.example.org': {
        dateTime: Date.now(),
        rawSignals: [
          { name: 'OtherPageOnly', type: 'html', confidence: 100, version: '', page: 'https://www.example.org/other' },
        ],
      },
    },
  })

  const input = await worker.profileSnapshot()
  assert.deepEqual(grouped(input).map(g => [g.name, ...g.rows.map(t => t.name)]), [
    ['前端框架', 'React'],
    ['全栈框架', 'Next.js'],
    ['UI 组件库', 'Base UI'],
    ['CSS 框架', 'Tailwind CSS'],
    ['图标库', 'Lucide'],
    ['性能监控', 'Cloudflare Browser Insights'],
  ])
  const lines = csv(input, new Date(2026, 11, 23, 0, 1)).split('\r\n')
  assert.equal(lines.length, 8)
  assert.equal(lines[0], '\uFEFF"网站","分类","技术","版本","置信度","技术官网","识别依据","识别日期"')
  assert.equal(lines[2], '"www.example.org","全栈框架","Next.js","16.2.10","100%","https://nextjs.org","scriptSrc、js","2026-12-23"')

  // When showCached is enabled, detections from other pages on the same hostname appear.
  worker.__configureForTest({
    compiled,
    options: { badge: true, showCached: true, disabledDomains: [] },
    tabs: {
      1: {
        url: tab.url,
        complete: true,
        rawSignals: [{ name: 'React', type: 'js', confidence: 100, version: '' }],
      },
    },
    hostnames: {
      'www.example.org': {
        dateTime: Date.now(),
        rawSignals: [
          { name: 'OtherPageOnly', type: 'html', confidence: 100, version: '', page: 'https://www.example.org/other' },
        ],
      },
    },
  })
  const merged = await worker.profileSnapshot()
  assert.ok(merged.items.some(item => item.name === 'OtherPageOnly'))
})

test('primaryCategory maps upstream category 112 to AI site generation (159) without colliding with 112', () => {
  // In HTTPArchive/wappalyzer, category 112 is "AI site generation".
  assert.equal(primaryCategory('Bolt.new', [{ id: 18 }, { id: 112 }]), 159)
  assert.equal(primaryCategory('UnknownAI', [{ id: 112 }]), 159)
  assert.equal(primaryCategory('FutureAI', [{ id: 18 }, { id: 112 }]), 159)
  // Existing explicit overrides stay intact.
  assert.equal(primaryCategory('Base44', [{ id: 18 }, { id: 112 }]), 137)
  assert.equal(primaryCategory('Replit', [{ id: 18 }, { id: 47 }, { id: 112 }]), 135)
  assert.equal(primaryCategory('Next.js', [{ id: 12 }, { id: 18 }, { id: 22 }, { id: 57 }]), 112)
})

test('CSV uses the local date at export even when the popup stays open across midnight', () => {
  const report = {
    host: 'example.test',
    groups: [{ name: '框架', members: ['React'] }],
    items: [{ name: 'React', confidence: 100, evidence: [] }],
  }
  assert.ok(csv(report, new Date(2026, 11, 31, 23, 59)).endsWith(',"2026-12-31"\r\n'))
  assert.ok(csv(report, new Date(2027, 0, 1, 0, 1)).endsWith(',"2027-01-01"\r\n'))
})

test('CSV escapes quotes, commas and line breaks and neutralizes formula-like fields', () => {
  const name = 'Tools, "UI"'
  const item = { name, confidence: 75, version: '  =1+2', evidence: ['html', 'css'] }
  const report = { host: 'example.test', groups: [{ name: '组件', members: [name] }], items: [item] }
  const result = csv(report)
  assert.ok(result.includes('"Tools, ""UI""","\'  =1+2","75%","","html、css",'))
  item.version = '1.0\nbeta'
  assert.ok(csv(report).includes('"1.0\nbeta"'))
  for (const version of ['+1', '-1', '@SUM(A1)', '\t=1+2']) {
    item.version = version
    assert.ok(csv(report).includes(`"'${version}"`))
  }
})

test('reviewed products keep their primary purpose regardless of upstream category priority', () => {
  for (const [name, source, expected] of [
    ['Klarna Checkout', [41, 91], 41],
    ['VerifyPass', [76, 5], 69],
    ['Gutenberg', [87, 20], 20],
    ['Mapp', [32, 10], 10],
    ['Afterpay', [41, 91], 91],
    ['LearnDash', [21, 87], 21],
    ['Narvar', [102, 99], 99],
  ]) {
    for (const ids of [source, source.toReversed()]) {
      assert.equal(primaryCategory(name, ids.map(id => ({ id }))), expected, name)
    }
  }
})

test('synced catalog assigns every technology to one of the 153 approved categories', {
  skip: existsSync(new URL('data/technologies.json', root)) ? false : 'sync rules first (npm run rules)',
}, async () => {
  const products = JSON.parse(await read('data/technologies.json'))
  const names = Object.keys(products)
  assert.ok(names.length > 1000)
  assert.equal(primaryLabels.length, 153)
  const validIds = new Set(primaryLabels.map(([id]) => id))
  assert.equal(validIds.size, 153)
  for (const name of names) {
    const { cats = [] } = products[name]
    const id = primaryCategory(name, cats.map(c => ({ id: c })))
    assert(validIds.has(id), `${name} mapped to invalid category ${id}`)
  }
})

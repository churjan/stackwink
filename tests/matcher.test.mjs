import assert from 'node:assert/strict'
import test from 'node:test'
import { compileCatalog, parsePattern, resolveVersion } from '../extension/lib/matcher.js'

test('parsePattern handles directives, existence-only rules and skips invalid regexes', () => {
  const [plain] = parsePattern('react(?:-dom)?/([\\d.]+)\\;version:\\1\\;confidence:80')
  assert.equal(plain.existsOnly, false)
  assert.equal(plain.confidence, 80)
  assert.equal(plain.version, '\\1')
  assert.ok(plain.regex.test('react/19.1.0'))

  const [exists] = parsePattern('\\;confidence:50')
  assert.equal(exists.existsOnly, true)
  assert.equal(exists.regex, null)
  assert.equal(exists.confidence, 50)

  assert.deepEqual(parsePattern('[unclosed'), [])
})

test('leading .+ rules preserve greedy version captures and line boundaries', () => {
  const rule = '.+latestVersion":"[\\w.-]+","version":"([\\d.]+)\\;version:\\1\\;confidence:75'
  const compiled = compileCatalog({ Grafana: { scripts: rule } })
  const marker = version => 'latestVersion":"10.1","version":"' + version + '"'
  const scan = script => compiled.matchPageSignals({ scripts: [script] })
  assert.deepEqual(scan(marker('1.0')), [])
  for (const newline of ['\n', '\r\n', '\u2028', '\u2029']) {
    assert.deepEqual(scan('prefix' + newline + marker('1.0')), [])
    assert.deepEqual(scan('other' + newline + '"' + marker('1.0') + marker('2.0') + newline + '"' + marker('3.0')), [
      { name: 'Grafana', type: 'scripts', confidence: 75, version: '2.0' },
    ])
  }
})

test('a long single-line script without a match does not stall detection', () => {
  const compiled = compileCatalog({ Library: { scripts: '.+missingMarker' } })
  const scripts = ['window.data=' + JSON.stringify('test item '.repeat(8000))]
  const start = performance.now()
  assert.deepEqual(compiled.matchPageSignals({ scripts }), [])
  assert.ok(performance.now() - start < 1000, 'matching one 80 KB script took over a second')
})

test('resolveVersion supports backreferences and ternary templates', () => {
  const match = /^foo-([0-9.]+)(-beta)?$/i.exec('foo-2.3.1')
  assert.equal(resolveVersion('\\1', match), '2.3.1')
  assert.equal(resolveVersion('\\1\\2?beta:stable', match), '2.3.1stable')

  const betaMatch = /^foo-([0-9.]+)(-beta)?$/i.exec('foo-2.3.1-beta')
  assert.equal(resolveVersion('\\1\\2?beta:stable', betaMatch), '2.3.1beta')
  assert.equal(resolveVersion('\\1', ['x', 'a'.repeat(50)]), '')
})

test('matcher handles multi-vector signals without leaking cookie values', () => {
  const compiled = compileCatalog({
    NextJS: {
      slug: 'next-js',
      cats: [12, 18],
      website: 'https://nextjs.org',
      js: { 'next.version': '^([\\d.]+)$\\;version:\\1' },
      implies: ['React'],
    },
    React: {
      slug: 'react',
      cats: [12],
      website: 'https://react.dev',
      js: { 'React.version': '^([\\d.]+)$\\;version:\\1' },
    },
    Cloudflare: {
      slug: 'cloudflare',
      cats: [31],
      website: 'https://www.cloudflare.com',
      headers: { server: '^cloudflare$' },
    },
    SessionApp: {
      slug: 'session-app',
      cats: [1],
      cookies: { 'PHPSESSID': '^([a-z0-9-]+)$' },
    },
    Tailwind: {
      slug: 'tailwind-css',
      cats: [66],
      css: ['tailwindcss v([\\d.]+)\\;version:\\1'],
    },
    WordPress: {
      slug: 'wordpress',
      cats: [1],
      meta: { generator: '^WordPress\\s?([\\d.]+)?\\;version:\\1' },
    },
    Tracker: {
      slug: 'tracker',
      cats: [10],
      xhr: ['^analytics\\.example\\.com$'],
      scriptSrc: ['https://cdn\\.example\\.com/t\\.js'],
    },
    InlineLib: {
      slug: 'inline-lib',
      cats: [59],
      scripts: ['__INLINE_LIB__'],
      html: ['data-inline-lib'],
      text: ['Powered by InlineLib'],
    },
    DomWidget: {
      slug: 'dom-widget',
      cats: [52],
      dom: {
        '#widget': { exists: '' },
        '.ver': { text: 'v([\\d.]+)\\;version:\\1' },
        'a.lnk': { attributes: { 'data-id': '^abc' } },
        'div.el': { properties: { widgetVersion: '^([\\d.]+)$\\;version:\\1' } },
      },
    },
  }, {
    1: { name: 'CMS' }, 10: { name: 'Analytics' }, 12: { name: 'JS frameworks' },
    18: { name: 'Web frameworks' }, 31: { name: 'CDN' }, 52: { name: 'Live chat' },
    59: { name: 'JS libraries' }, 66: { name: 'UI frameworks' },
  })

  const cookieHits = compiled.matchCookies([{ name: 'PHPSESSID', value: 'super-secret-value-123' }])
  assert.deepEqual(cookieHits, [{ name: 'SessionApp', type: 'cookies', confidence: 100, version: '' }])
  assert(!JSON.stringify(cookieHits).includes('super-secret'))
  assert(!JSON.stringify(cookieHits).includes('PHPSESSID'))

  const raw = [
    ...cookieHits,
    ...compiled.matchHeaders({ Server: ['cloudflare'] }),
    ...compiled.matchXhr('analytics.example.com'),
    ...compiled.matchPageSignals({
      meta: { generator: ['WordPress 6.5.2'] },
      scriptSrc: ['https://cdn.example.com/t.js'],
      scripts: ['window.__INLINE_LIB__ = true;'],
      html: '<div data-inline-lib="1"></div>',
      text: 'Powered by InlineLib',
      css: ['/*! tailwindcss v4.0.1 */'],
      js: [{ name: 'NextJS', chain: 'next.version', value: '15.2.0' }],
      dom: [
        { name: 'DomWidget', selector: '#widget', exists: true },
        { name: 'DomWidget', selector: '.ver', text: 'v3.1.4' },
        { name: 'DomWidget', selector: 'a.lnk', attribute: 'data-id', value: 'abcdef' },
        { name: 'DomWidget', selector: 'div.el', property: 'widgetVersion', value: '3.1.4' },
      ],
    }),
  ]

  const resolved = compiled.resolveDetections(raw)
  const byName = new Map(resolved.map(r => [r.name, r]))
  assert.equal(byName.get('NextJS').version, '15.2.0')
  assert.ok(byName.has('React'), 'NextJS should imply React')
  assert.equal(byName.get('Cloudflare').evidence[0], 'headers')
  assert.equal(byName.get('WordPress').version, '6.5.2')
  assert.equal(byName.get('Tailwind').version, '4.0.1')
  assert.equal(byName.get('DomWidget').version, '3.1.4')
  assert.deepEqual(new Set(byName.get('Tracker').evidence), new Set(['xhr', 'scriptSrc']))
  assert.deepEqual(new Set(byName.get('InlineLib').evidence), new Set(['scripts', 'html', 'text']))
})

test('resolver applies confidence threshold, requires, requiresCategory, excludes and cart filter', () => {
  const compiled = compileCatalog({
    LowConf: { slug: 'low-conf', cats: [1], html: ['low\\;confidence:40'] },
    Cart: { slug: 'cart-functionality', cats: [6], html: ['cart'] },
    NeedsBase: { slug: 'needs-base', cats: [1], requires: ['BaseTech'], html: ['nb'] },
    NeedsCat: { slug: 'needs-cat', cats: [1], requiresCategory: [99], html: ['nc'] },
    BaseTech: { slug: 'base-tech', cats: [2], html: ['base'] },
    A: { slug: 'a', cats: [3], excludes: ['B'], html: ['a'] },
    B: { slug: 'b', cats: [3], html: ['b'] },
    C: { slug: 'c', cats: [4], implies: ['D\\;confidence:60'], html: ['c'] },
    D: { slug: 'd', cats: [4] },
  }, {
    1: { name: 'One' }, 2: { name: 'Two' }, 3: { name: 'Three' }, 4: { name: 'Four' }, 6: { name: 'Ecom' },
  })

  const raw = compiled.matchPageSignals({ html: 'low cart nb nc a b c' })
  const names = compiled.resolveDetections(raw).map(r => r.name)
  assert.ok(!names.includes('LowConf'))
  assert.ok(!names.includes('Cart'))
  assert.ok(!names.includes('NeedsBase'))
  assert.ok(!names.includes('NeedsCat'))
  assert.ok(names.includes('A'))
  assert.ok(!names.includes('B'))
  assert.ok(names.includes('C'))
  assert.ok(names.includes('D'))

  const withBase = compiled.resolveDetections([...raw, ...compiled.matchPageSignals({ html: 'base' })]).map(r => r.name)
  assert.ok(withBase.includes('NeedsBase'))
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { compileCatalog } from '../extension/lib/matcher.js'

test('scan batches, popup and badge stay in sync and navigation cancels pending results', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const tab = { id: 7, url: 'https://example.test/page' }
  const badges = new Map()
  const updates = []
  let onMessage, onUpdated, cookieReads = 0
  globalThis.chrome = {
    i18n: { getMessage: key => key },
    runtime: {
      id: 'test',
      onMessage: { addListener: fn => { onMessage = fn } },
      sendMessage: async message => updates.push(message),
    },
    action: { setBadgeText: async ({ tabId, text }) => badges.set(tabId, text) },
    cookies: { getAll: async () => { cookieReads++; return [] } },
    tabs: {
      query: async () => [tab],
      onUpdated: { addListener: fn => { onUpdated = fn } },
    },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  }
  t.after(() => { delete globalThis.chrome })
  const worker = await import('../extension/profile.js')
  worker.__configureForTest({
    compiled: compileCatalog({
      Alpha: { cats: [12], scriptSrc: 'alpha' },
      Beta: { cats: [12], js: { Beta: '' } },
      Gamma: { cats: [12], html: 'gamma' },
    }),
    options: { badge: true, disabledDomains: [], showCached: false },
  })
  const send = (signals, complete = false) => new Promise(resolve => {
    onMessage({ type: 'pageSignals', url: tab.url, signals, complete },
      { id: 'test', tab, frameId: 0 }, resolve)
  })
  const check = async (names, complete) => {
    assert.equal(badges.get(tab.id), String(names.length))
    const report = await worker.profileSnapshot()
    assert.deepEqual(report.items.map(item => item.name), names)
    assert.equal(report.complete, complete)
  }
  const advance = async () => {
    t.mock.timers.tick(120)
    await setImmediate()
  }
  await send({ scriptSrc: ['alpha.js'] })
  await send({ js: [{ name: 'Beta', chain: 'Beta', value: true }] })
  assert.equal(cookieReads, 0)
  await send({ html: 'gamma' }, true)
  assert.equal(cookieReads, 1)
  await check(['Alpha'], false)
  await advance()
  await check(['Alpha', 'Beta'], false)
  await advance()
  await check(['Alpha', 'Beta', 'Gamma'], true)
  assert.deepEqual(updates, Array(3).fill({ type: 'profileChanged', tabId: tab.id }))

  const navigate = async path => {
    tab.url = 'https://example.test/' + path
    onUpdated(tab.id, { status: 'loading', url: tab.url })
    await setImmediate()
  }
  await navigate('second')
  await send({ scriptSrc: ['alpha.js'] })
  await send({ html: 'gamma' }, true)
  await navigate('third')
  await advance()
  assert.equal(badges.get(tab.id), '')
  assert.deepEqual((await worker.profileSnapshot()).items, [])

  await send({ scriptSrc: ['alpha.js'] })
  await send({ html: 'gamma' }, true)
  await worker.setSiteEnabled({ host: 'example.test', enabled: false })
  await advance()
  assert.equal(badges.get(tab.id), '')
  assert.equal((await worker.profileSnapshot()).disabled, true)
})

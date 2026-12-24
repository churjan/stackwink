import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import sharp from 'sharp'

const root = new URL('../extension/', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const manifest = JSON.parse(await read('manifest.json'))
const dataTest = { skip: existsSync(new URL('data/source.json', root)) ? false : 'sync rules first (npm run rules)' }

test('manifest uses MV3 dual-world scripts, ES module worker, and minimal permissions', () => {
  assert.equal(manifest.manifest_version, 3)
  assert.deepEqual(manifest.permissions, ['storage', 'webRequest', 'cookies'])
  assert(!manifest.permissions.includes('activeTab'))
  assert.deepEqual(manifest.host_permissions, ['http://*/*', 'https://*/*'])
  assert.deepEqual(manifest.background, { service_worker: 'profile.js', type: 'module' })
  assert(!('web_accessible_resources' in manifest))
  assert.deepEqual(manifest.content_scripts, [
    {
      matches: manifest.host_permissions,
      js: ['content/main-probe.js'],
      run_at: 'document_idle',
      world: 'MAIN',
    },
    {
      matches: manifest.host_permissions,
      js: ['content/isolated.js'],
      run_at: 'document_idle',
      world: 'ISOLATED',
    },
  ])
  assert.equal(manifest.action.default_popup, 'popup.html')
  assert.equal(manifest.options_ui.page, 'options.html')
})

test('extension ships GPL-3.0 LICENSE and has no wappalyzer.com or legacy engine references', async () => {
  const license = await readFile(new URL('../LICENSE', import.meta.url), 'utf8')
  assert.match(license, /GNU GENERAL PUBLIC LICENSE/i)
  assert.match(license, /Version 3/i)
  assert(!existsSync(new URL('engine/', root)), 'legacy extension/engine/ directory must be removed')

  for (const file of [
    'manifest.json', 'profile.js', 'popup.html', 'popup.js', 'options.html', 'options.js',
    'content/isolated.js', 'content/main-probe.js', 'lib/matcher.js', 'lib/profile-report.js',
  ]) {
    const content = await read(file)
    assert(!/wappalyzer\.com/i.test(content), `unexpected wappalyzer.com link in ${file}`)
  }
})

test('worker rejects internal pages and both Chrome Web Store URLs', async () => {
  globalThis.chrome = { runtime: {} }
  const { canInspect } = await import('../extension/profile.js')
  for (const url of [
    null, '', 'chrome://settings', 'about:blank', 'file:///demo.html', 'chrome-extension://id/page',
    'https://chromewebstore.google.com/detail/whatever', 'https://chrome.google.com/webstore/foo',
  ]) assert.equal(canInspect(url), false, String(url))
  assert.ok(canInspect('https://example.test/page'))
  assert.ok(canInspect('http://localhost:8000/'))
})

test('synced HTTPArchive rules and WebP icon sprites are complete', dataTest, async () => {
  const source = JSON.parse(await read('data/source.json'))
  assert.equal(source.source, 'HTTPArchive/wappalyzer')
  assert.equal(source.license, 'GPL-3.0')
  const techs = JSON.parse(await read('data/technologies.json'))
  const cats = JSON.parse(await read('data/categories.json'))
  const iconsMeta = JSON.parse(await read('data/icons/manifest.json'))
  assert.equal(Object.keys(techs).length, source.technologies)
  assert.equal(Object.keys(cats).length, source.categories)
  assert.equal(iconsMeta.count, source.icons)
  assert.equal(iconsMeta.sheets, source.sheets)
  for (let i = 0; i < iconsMeta.sheets; i++) {
    assert(existsSync(new URL(`data/icons/sheet-${i}.webp`, root)), `missing sheet-${i}.webp`)
  }
})

test('toolbar icons are symmetric and 128px store icon has 16px transparent padding', async () => {
  const { icons, action } = manifest
  assert.deepEqual(action.default_icon, icons)
  assert.deepEqual(Object.keys(icons), ['16', '32', '48', '128'])
  const palette = new Set(['00000000', '048866ff', '0dd991ff', '9bf745ff', '212050ff', 'edffcaff'])
  for (const [size, path] of Object.entries(icons)) {
    const image = sharp(await readFile(new URL(path, root))).ensureAlpha()
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
    assert.equal(info.width, Number(size))
    assert.equal(info.height, Number(size))
    assert.ok(data.equals(await image.flop().raw().toBuffer()), path)
    const colors = new Set()
    for (let i = 0; i < data.length; i += 4) colors.add(data.toString('hex', i, i + 4))
    assert.deepEqual(colors, palette, path)

    if (Number(size) === 128) {
      // Verify 16px transparent border on all four edges (Chrome Web Store requirement).
      for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
          if (x < 16 || x >= 112 || y < 16 || y >= 112) {
            const alpha = data[(y * 128 + x) * 4 + 3]
            assert.equal(alpha, 0, `expected transparent pixel at (${x},${y}) in 128.png`)
          }
        }
      }
    }
  }
})

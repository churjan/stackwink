import assert from 'node:assert/strict'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync, zipSync } from 'fflate'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'extension')

const iconsManifest = JSON.parse(await readFile(join(source, 'data/icons/index.json'), 'utf8'))
assert(Number.isInteger(iconsManifest.sheets) && iconsManifest.sheets >= 1, '图标精灵表清单无效，请先运行 npm run rules')

// Pin the runtime file list. Legacy engine files and unrelated local artifacts stay out.
const required = new Set([
  'manifest.json', 'profile.js', 'common.css',
  'popup.html', 'popup.css', 'popup.js', 'options.html', 'options.css', 'options.js',
  'content/isolated.js', 'content/main-probe.js',
  'lib/i18n.js', 'lib/matcher.js', 'lib/primary-categories.js', 'lib/profile-report.js',
  'fonts/Geist-Variable.woff2', 'fonts/GeistMono-Variable.woff2', 'fonts/OFL.txt',
  'icons/mark.svg', 'icons/NOTICE.txt', ...[16, 32, 48, 128].map(size => 'icons/' + size + '.png'),
  ...['en', 'zh_CN', 'zh_TW'].map(locale => '_locales/' + locale + '/messages.json'),
  'data/source.json', 'data/categories.json', 'data/technologies.json', 'data/icons/index.json',
  ...Array.from({ length: iconsManifest.sheets }, (_, i) => `data/icons/sheet-${i}.webp`),
])

async function collect(directory, prefix = '') {
  const names = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name
    assert(!entry.isSymbolicLink() && !entry.name.includes('\\'), '禁止打包链接或异常路径 ' + name)
    if (entry.isDirectory()) names.push(...await collect(join(directory, entry.name), name + '/'))
    else if (entry.isFile() && required.has(name)) names.push(name)
  }
  return names
}

const names = (await collect(source)).sort()
const present = new Set(names)
for (const name of required) assert(present.has(name), '缺少文件或大小写不符 ' + name)

const files = Object.create(null)
for (const name of names) files[name] = await readFile(join(source, name))
files['LICENSE'] = await readFile(join(root, 'LICENSE'))
names.push('LICENSE')
names.sort()
assert.deepEqual(names.filter(name => /(^|\/)manifest\.json$/i.test(name)), ['manifest.json'], 'ZIP 中只能有一个根目录 manifest.json')

const manifest = JSON.parse(files['manifest.json'])
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const stats = JSON.parse(files['data/source.json'])
assert.equal(stats.source, 'HTTPArchive/wappalyzer', '规则来源不符')
assert.equal(stats.license, 'GPL-3.0', '规则协议必须为 GPL-3.0')
assert(stats.technologies > 1000 && stats.categories > 50, '规则数据异常，请先运行 npm run rules')
assert.equal(manifest.default_locale, 'en')
assert.equal(manifest.manifest_version, 3, '需要 Manifest V3')
assert.ok(manifest.name?.trim(), '扩展名称为空')
assert.equal(manifest.background?.type, 'module', 'Service Worker 需要 type: module')
assert(!manifest.permissions.includes('activeTab'), '不应包含冗余的 activeTab 权限')
assert(!('web_accessible_resources' in manifest), '不应声明 web_accessible_resources')

const v = manifest.version
assert(typeof v === 'string' && /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/.test(v)
  && v.split('.').every(part => Number(part) <= 65535) && /[1-9]/.test(v), '扩展版本无效')
assert.equal(v, pkg.version, 'manifest.json 与 package.json 版本不一致')

for (const path of [
  manifest.background.service_worker, manifest.options_ui.page, manifest.action.default_popup,
  ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
  ...manifest.content_scripts.flatMap(group => [...group.js, ...(group.css ?? [])]),
]) assert(present.has(path), 'manifest.json 引用了未打包的文件 ' + path)

// Static compliance checks across packaged extension code & HTML.
for (const name of names) {
  if (!/\.(js|html|json)$/i.test(name) || name.startsWith('data/')) continue
  const text = files[name].toString('utf8')
  assert(!/wappalyzer\.com/i.test(text), `禁止残留 wappalyzer.com 链接: ${name}`)
}
assert(/GNU GENERAL PUBLIC LICENSE/i.test(files['LICENSE'].toString('utf8')), 'LICENSE 必须是 GPL-3.0')

// fflate encodes ZIP timestamps using local calendar fields, not UTC instants.
const archive = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1, 0, 0, 0) })
const unpacked = unzipSync(archive)
assert.deepEqual(Object.keys(unpacked).sort(), names, '压缩包文件清单不一致')
for (const name of names) {
  assert(files[name].equals(unpacked[name]), '解压后文件内容不一致 ' + name)
}

const output = 'dist/stackwink-' + manifest.version + '.zip'
await mkdir(join(root, 'dist'), { recursive: true })
await writeFile(join(root, output), archive)
assert((await readFile(join(root, output))).equals(archive), '写入的 ZIP 与校验结果不一致')
console.log(`${output}  ·  ${names.length} 个文件  ·  ${(archive.length / 1024 / 1024).toFixed(2)} MB (${archive.length} 字节)  ·  校验通过`)

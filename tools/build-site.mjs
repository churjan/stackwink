// Build the standalone static category directory and copy self-hosted assets into site/.
// Usage: node tools/build-site.mjs
import assert from 'node:assert/strict'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { domainGlyphs, primaryCategory, primaryGroups, primaryLabels } from '../extension/lib/primary-categories.js'

const GROUP_LABELS = {
  '前端开发': { zh_CN: '前端开发', zh_TW: '前端開發', en: 'Frontend' },
  '应用开发': { zh_CN: '应用开发', zh_TW: '應用開發', en: 'App Dev' },
  '内容与建站': { zh_CN: '内容与建站', zh_TW: '內容與建站', en: 'Content & Sites' },
  '基础设施': { zh_CN: '基础设施', zh_TW: '基礎設施', en: 'Infrastructure' },
  '数据与运维': { zh_CN: '数据与运维', zh_TW: '資料與維運', en: 'Data & Ops' },
  '安全与身份': { zh_CN: '安全与身份', zh_TW: '安全與身分', en: 'Security & Identity' },
  '网站功能': { zh_CN: '网站功能', zh_TW: '網站功能', en: 'Web Features' },
  '营销与增长': { zh_CN: '营销与增长', zh_TW: '行銷與成長', en: 'Marketing & Growth' },
  '客户与企业服务': { zh_CN: '客户与企业服务', zh_TW: '客戶與企業服務', en: 'Business & Support' },
  '电子商务': { zh_CN: '电子商务', zh_TW: '電子商務', en: 'Ecommerce' },
}

const root = fileURLToPath(new URL('../', import.meta.url))
const extDir = join(root, 'extension')
const siteDir = join(root, 'site')
const assetsDir = join(siteDir, 'assets')
const dataDir = join(siteDir, 'data')

async function main() {
  const [pkgRaw, sourceRaw, catsRaw, techsRaw, iconsMetaRaw, enRaw, zhCnRaw, zhTwRaw] =
    await Promise.all([
      readFile(join(root, 'package.json'), 'utf8'),
      readFile(join(extDir, 'data/source.json'), 'utf8'),
      readFile(join(extDir, 'data/categories.json'), 'utf8'),
      readFile(join(extDir, 'data/technologies.json'), 'utf8'),
      readFile(join(extDir, 'data/icons/manifest.json'), 'utf8'),
      readFile(join(extDir, '_locales/en/messages.json'), 'utf8'),
      readFile(join(extDir, '_locales/zh_CN/messages.json'), 'utf8'),
      readFile(join(extDir, '_locales/zh_TW/messages.json'), 'utf8'),
    ])

  const pkg = JSON.parse(pkgRaw)
  const source = JSON.parse(sourceRaw)
  const upstreamCats = JSON.parse(catsRaw)
  const technologies = JSON.parse(techsRaw)
  const iconsMeta = JSON.parse(iconsMetaRaw)
  const locales = {
    en: JSON.parse(enRaw),
    zh_CN: JSON.parse(zhCnRaw),
    zh_TW: JSON.parse(zhTwRaw),
  }

  assert.equal(primaryGroups.length, 10, `Expected 10 top-level groups, got ${primaryGroups.length}`)

  const itemsByCat = new Map(primaryLabels.map(([id]) => [id, []]))
  const techNames = Object.keys(technologies).sort((a, b) => a.localeCompare(b))
  for (const name of techNames) {
    const def = technologies[name]
    const catId = primaryCategory(name, (def.cats || []).map(id => ({ id })))
    const bucket = itemsByCat.get(catId)
    assert(bucket, `Missing primary category bucket ${catId} for ${name}`)
    const site = typeof def.website === 'string' && /^https?:\/\//i.test(def.website) ? def.website : ''
    const icon = Number.isInteger(def.icon) ? def.icon : -1
    bucket.push(icon >= 0 ? [name, site, icon] : site ? [name, site] : [name])
  }

  const groups = primaryGroups.map(group => {
    const categories = group.categories.map(([id]) => {
      const upstream = id <= 111
        ? (upstreamCats[id]?.name || null)
        : id === 159
          ? 'AI site generation (112)'
          : null
      return {
        id,
        labels: {
          zh_CN: locales.zh_CN['category' + id].message,
          zh_TW: locales.zh_TW['category' + id].message,
          en: locales.en['category' + id].message,
        },
        upstream,
        items: itemsByCat.get(id) || [],
      }
    })
    return {
      id: group.key,
      domain: group.domain,
      labels: GROUP_LABELS[group.key],
      categories,
    }
  })

  const totalCats = groups.reduce((sum, g) => sum + g.categories.length, 0)
  const totalTechs = groups.reduce((sum, g) => sum + g.categories.reduce((s, c) => s + c.items.length, 0), 0)
  assert.equal(totalCats, primaryLabels.length, 'Category count mismatch')
  assert.equal(totalTechs, techNames.length, 'Technology count mismatch')

  // Prepare self-contained static assets for GitHub Pages deployment.
  await rm(assetsDir, { recursive: true, force: true })
  await rm(dataDir, { recursive: true, force: true })
  await mkdir(join(assetsDir, 'fonts'), { recursive: true })
  await mkdir(join(assetsDir, 'icons'), { recursive: true })
  await mkdir(dataDir, { recursive: true })

  await Promise.all([
    copyFile(join(extDir, 'fonts/Geist-Variable.woff2'), join(assetsDir, 'fonts/Geist-Variable.woff2')),
    copyFile(join(extDir, 'fonts/GeistMono-Variable.woff2'), join(assetsDir, 'fonts/GeistMono-Variable.woff2')),
    copyFile(join(extDir, 'fonts/OFL.txt'), join(assetsDir, 'fonts/OFL.txt')),
    copyFile(join(extDir, 'icons/mark.svg'), join(assetsDir, 'mark.svg')),
    copyFile(join(extDir, 'icons/32.png'), join(assetsDir, 'favicon.png')),
    ...Array.from({ length: iconsMeta.sheets }, (_, i) =>
      copyFile(join(extDir, `data/icons/sheet-${i}.webp`), join(assetsDir, `icons/sheet-${i}.webp`))),
  ])

  const catalog = {
    meta: {
      version: pkg.version,
      source: source.source,
      license: source.license,
      revision: source.revision,
      groupCount: groups.length,
      categoryCount: totalCats,
      technologyCount: totalTechs,
      icons: iconsMeta,
      glyphs: domainGlyphs,
    },
    groups,
  }

  await writeFile(join(dataDir, 'catalog.json'), JSON.stringify(catalog))
  console.log(`Built site catalog: ${groups.length} groups, ${totalCats} categories, ${totalTechs} technologies, ${iconsMeta.sheets} WebP sheets.`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})

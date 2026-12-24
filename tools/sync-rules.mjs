// Sync open-source rules, categories, icons, and GPL-3.0 LICENSE from HTTPArchive/wappalyzer.
// Usage: node tools/sync-rules.mjs [path/to/archive.zip]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strFromU8, unzipSync } from 'fflate'
import sharp from 'sharp'

const REPO = 'HTTPArchive/wappalyzer'
const TILE = 36
const SIDE = 16
const ICON_RE = /^[^/]+\/src\/images\/icons\/([^/]+\.(?:svg|png|webp|gif|jpe?g))$/i
const KEEP_FIELDS = [
  'cats', 'website', 'implies', 'requires', 'requiresCategory', 'excludes',
  'url', 'headers', 'cookies', 'html', 'text', 'css', 'meta',
  'scriptSrc', 'scripts', 'dom', 'js', 'xhr',
]
const FAMILY_ICON_FALLBACK = {
  'jQuery Sparklines': 'jQuery',
  'jQuery-pjax': 'jQuery',
  'Twitter Emoji (Twemoji)': 'Twitter',
  'WP Live Visitor Counter': 'WordPress',
  'Buy with Prime': 'Amazon Pay',
  'lite-youtube-embed': 'YouTube',
}

const root = fileURLToPath(new URL('../', import.meta.url))
const outDir = join(root, 'extension', 'data')
const iconsDir = join(outDir, 'icons')

function slugify(name) {
  return name.toLowerCase()
    .replace(/[^a-z0-9-]/g, ' ')
    .replace(/ +/g, '-')
    .replace(/^-|-$/g, '')
}

async function fetchArchiveBytes() {
  const localPath = process.argv[2] || process.env.HTTPARCHIVE_ZIP
  if (localPath) {
    const abs = resolve(localPath)
    const bytes = new Uint8Array(await readFile(abs))
    return { bytes, revision: 'local:' + abs.split(/[\\/]/).at(-1) }
  }

  let revision = 'main'
  let zipUrl = `https://codeload.github.com/${REPO}/zip/refs/heads/main`
  try {
    const commitRes = await fetch(`https://api.github.com/repos/${REPO}/commits/main`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'stackwink-sync-rules',
      },
    })
    if (commitRes.ok) {
      const info = await commitRes.json()
      if (typeof info?.sha === 'string' && /^[0-9a-f]{40}$/i.test(info.sha)) {
        revision = info.sha
        zipUrl = `https://codeload.github.com/${REPO}/zip/${revision}`
      }
    } else {
      console.warn(`Commit lookup returned HTTP ${commitRes.status}; falling back to main branch archive.`)
    }
  } catch (err) {
    console.warn(`Commit lookup failed (${err.message}); falling back to main branch archive.`)
  }

  console.log(`Downloading ${zipUrl} ...`)
  const res = await fetch(zipUrl, {
    headers: { 'User-Agent': 'stackwink-sync-rules' },
  })
  if (!res.ok) {
    throw new Error(`Failed to download ${REPO} archive: HTTP ${res.status}`)
  }
  return { bytes: new Uint8Array(await res.arrayBuffer()), revision }
}

function normalizeSvgBytes(bytes) {
  let text = strFromU8(bytes)
  const tagMatch = text.match(/<svg\b[^>]*>/i)
  if (!tagMatch) return bytes
  let tag = tagMatch[0]
  const vbMatch = tag.match(/\bviewBox\s*=\s*["']\s*([-\d.]+)[,\s]+([-\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)\s*["']/i)
  const widthMatch = tag.match(/\bwidth\s*=\s*["']([^"']+)["']/i)
  const heightMatch = tag.match(/\bheight\s*=\s*["']([^"']+)["']/i)

  const hasUnit = m => m && /(?:pt|mm|cm|in|em|ex|%)\s*$/i.test(m[1])
  const missingSize = !widthMatch || !heightMatch
  let targetW = 256
  let targetH = 256
  if (vbMatch) {
    const vbW = Number(vbMatch[3])
    const vbH = Number(vbMatch[4])
    if (vbW > 0 && vbH > 0) {
      const scale = 256 / Math.max(vbW, vbH)
      targetW = Math.max(1, Math.round(vbW * scale))
      targetH = Math.max(1, Math.round(vbH * scale))
    }
  } else if (widthMatch && heightMatch) {
    const w = parseFloat(widthMatch[1])
    const h = parseFloat(heightMatch[1])
    if (w > 0 && h > 0) {
      const scale = 256 / Math.max(w, h)
      targetW = Math.max(1, Math.round(w * scale))
      targetH = Math.max(1, Math.round(h * scale))
    }
  }

  if (missingSize || hasUnit(widthMatch) || hasUnit(heightMatch)) {
    tag = tag.replace(/\s+(?:width|height)\s*=\s*["'][^"']*["']/gi, '')
    tag = tag.replace(/^<svg\b/i, `<svg width="${targetW}" height="${targetH}"`)
    text = text.slice(0, tagMatch.index) + tag + text.slice(tagMatch.index + tagMatch[0].length)
  }
  return Buffer.from(text, 'utf8')
}

function extractEmbeddedRaster(bytes) {
  const text = strFromU8(bytes)
  const m = text.match(/data:image\/(?:png|jpe?g|webp);base64,([A-Za-z0-9+/=\s]+)/i)
  if (!m) return null
  return Buffer.from(m[1].replace(/\s+/g, ''), 'base64')
}

async function rawToTile(input) {
  const { data, info } = await input
    .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })

  let left = info.width
  let top = info.height
  let right = -1
  let bottom = -1
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 25) continue
    const p = i / 4
    const x = p % info.width
    const y = Math.floor(p / info.width)
    if (x < left) left = x
    if (y < top) top = y
    if (x > right) right = x
    if (y > bottom) bottom = y
  }
  if (right <= left || bottom <= top) return null

  const cropped = await sharp(data, { raw: info })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(TILE - 2, TILE - 2, { fit: 'contain', background: '#00000000' })
    .extend({ top: 1, right: 1, bottom: 1, left: 1, background: '#00000000' })
    .raw()
    .toBuffer()

  let weight = 0
  for (let i = 3; i < cropped.length; i += 4) weight += cropped[i] / 255
  if (weight < 6) return null
  return cropped
}

async function rasterizeTile(bytes, iconName = '') {
  const isSvg = /\.svg$/i.test(iconName)
  if (isSvg) {
    try {
      const normalized = normalizeSvgBytes(bytes)
      const tile = await rawToTile(sharp(normalized, { density: 72, limitInputPixels: 16_000_000 }))
      if (tile) return tile
    } catch {
      // Fall through to embedded bitmap extraction.
    }
    const embedded = extractEmbeddedRaster(bytes)
    if (embedded) {
      return rawToTile(sharp(embedded, { limitInputPixels: 16_000_000 }))
    }
    return null
  }
  return rawToTile(sharp(bytes, { limitInputPixels: 16_000_000 }))
}

async function main() {
  const { bytes, revision } = await fetchArchiveBytes()
  console.log(`Archive size: ${(bytes.length / 1024 / 1024).toFixed(2)} MB (revision: ${revision})`)

  const textFiles = unzipSync(bytes, {
    filter: f => /^[^/]+\/(?:src\/technologies\/[a-z_]\.json|src\/categories\.json|LICENSE)$/.test(f.name),
  })

  const rawTechnologies = {}
  let rawCategories = null
  let licenseText = null
  for (const name of Object.keys(textFiles).sort()) {
    const content = strFromU8(textFiles[name])
    if (/\/src\/technologies\/[a-z_]\.json$/.test(name)) {
      Object.assign(rawTechnologies, JSON.parse(content))
    } else if (name.endsWith('/src/categories.json')) {
      rawCategories = JSON.parse(content)
    } else if (name.endsWith('/LICENSE')) {
      licenseText = content
    }
  }

  assert(rawCategories && Object.keys(rawCategories).length > 0, 'Missing src/categories.json in archive')
  assert(Object.keys(rawTechnologies).length > 0, 'Missing src/technologies/*.json in archive')
  assert(licenseText && /GNU GENERAL PUBLIC LICENSE/i.test(licenseText) && /Version 3/i.test(licenseText),
    'Archive LICENSE is missing or not GNU GPL v3')

  const iconFiles = unzipSync(bytes, { filter: f => ICON_RE.test(f.name) })
  const iconBytes = new Map()
  for (const [fullName, data] of Object.entries(iconFiles)) {
    const match = fullName.match(ICON_RE)
    if (match) iconBytes.set(match[1], data)
  }

  // Deduplicate referenced icon filenames (skipping default.*).
  const referencedIcons = new Set()
  for (const def of Object.values(rawTechnologies)) {
    if (typeof def.icon === 'string' && def.icon && !/^default\./i.test(def.icon) && iconBytes.has(def.icon)) {
      referencedIcons.add(def.icon)
    }
  }

  const iconNames = [...referencedIcons].sort()
  console.log(`Rasterizing ${iconNames.length} referenced icons into ${TILE}px tiles (${SIDE}x${SIDE}/sheet) ...`)

  const frames = []
  const byDigest = new Map()
  const iconSlot = new Map()
  let skipped = 0
  const CONCURRENCY = 8

  for (let i = 0; i < iconNames.length; i += CONCURRENCY) {
    const batch = iconNames.slice(i, i + CONCURRENCY)
    const results = await Promise.all(batch.map(async iconName => {
      const data = iconBytes.get(iconName)
      const digest = createHash('sha256').update(data).digest('hex')
      if (!byDigest.has(digest)) {
        const promise = rasterizeTile(data, iconName).catch(() => null)
        byDigest.set(digest, promise)
      }
      const tile = await byDigest.get(digest)
      return { iconName, digest, tile }
    }))

    const digestSlot = new Map()
    for (const { iconName, digest, tile } of results) {
      if (!tile) {
        skipped++
        continue
      }
      let slot = digestSlot.get(digest)
      if (slot === undefined) {
        // Check if this exact Buffer object was already assigned a slot.
        const existing = tile.__slot
        if (existing !== undefined) {
          slot = existing
        } else {
          slot = frames.length
          tile.__slot = slot
          frames.push(tile)
        }
        digestSlot.set(digest, slot)
      }
      iconSlot.set(iconName, slot)
    }
    if ((i + CONCURRENCY) % 800 < CONCURRENCY) {
      console.log(`  processed ${Math.min(i + CONCURRENCY, iconNames.length)} / ${iconNames.length}`)
    }
  }

  await rm(outDir, { recursive: true, force: true })
  await mkdir(iconsDir, { recursive: true })

  const perSheet = SIDE * SIDE
  const sheetSize = SIDE * TILE
  const sheetCount = Math.ceil(frames.length / perSheet)
  for (let s = 0; s < sheetCount; s++) {
    const slice = frames.slice(s * perSheet, (s + 1) * perSheet)
    const canvas = Buffer.alloc(sheetSize * sheetSize * 4)
    for (let idx = 0; idx < slice.length; idx++) {
      const tile = slice[idx]
      const x = (idx % SIDE) * TILE
      const y = Math.floor(idx / SIDE) * TILE
      for (let row = 0; row < TILE; row++) {
        tile.copy(canvas, ((y + row) * sheetSize + x) * 4, row * TILE * 4, (row + 1) * TILE * 4)
      }
    }
    const webp = await sharp(canvas, { raw: { width: sheetSize, height: sheetSize, channels: 4 } })
      .webp({ lossless: true, effort: 4 })
      .toBuffer()
    await writeFile(join(iconsDir, `sheet-${s}.webp`), webp)
  }

  const categories = {}
  for (const [id, info] of Object.entries(rawCategories)) {
    categories[id] = {
      name: info.name,
      priority: info.priority ?? 0,
    }
  }

  const technologies = {}
  for (const name of Object.keys(rawTechnologies).sort()) {
    const raw = rawTechnologies[name]
    const clean = { slug: slugify(name) }
    for (const key of KEEP_FIELDS) {
      if (raw[key] !== undefined) clean[key] = raw[key]
    }
    if (typeof raw.icon === 'string' && iconSlot.has(raw.icon)) {
      clean.icon = iconSlot.get(raw.icon)
    }
    technologies[name] = clean
  }
  let reused = 0
  for (const [targetName, sourceName] of Object.entries(FAMILY_ICON_FALLBACK)) {
    const target = technologies[targetName]
    const src = technologies[sourceName]
    if (target && !Number.isInteger(target.icon) && Number.isInteger(src?.icon)) {
      target.icon = src.icon
      reused++
    }
  }

  const iconsManifest = {
    tile: TILE,
    side: SIDE,
    sheets: sheetCount,
    count: frames.length,
  }
  const sourceMeta = {
    source: REPO,
    license: 'GPL-3.0',
    revision,
    technologies: Object.keys(technologies).length,
    categories: Object.keys(categories).length,
    icons: frames.length,
    sheets: sheetCount,
  }

  await writeFile(join(outDir, 'categories.json'), JSON.stringify(categories))
  await writeFile(join(outDir, 'technologies.json'), JSON.stringify(technologies))
  await writeFile(join(iconsDir, 'manifest.json'), JSON.stringify(iconsManifest))
  await writeFile(join(outDir, 'source.json'), JSON.stringify(sourceMeta, null, 2) + '\n')
  await writeFile(join(root, 'LICENSE'), licenseText)

  console.log(`Synced ${sourceMeta.technologies} technologies, ${sourceMeta.categories} categories, ${frames.length} unique icons (${skipped} skipped, ${reused} brand-reused) across ${sheetCount} WebP sheets.`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})

import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const root = new URL('../extension/', import.meta.url)
const { icons } = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'))
const mark = await readFile(new URL('icons/mark.svg', root))
// Rasterize on the target pixel grid so the SVG's crisp edges stay sharp.
// Store listing icon (128x128) uses 96x96 artwork with 16px transparent padding.
const { width } = await sharp(mark).metadata()
for (const [sizeKey, path] of Object.entries(icons)) {
  const size = Number(sizeKey)
  if (size === 128) {
    const inner = 96
    const pad = (size - inner) / 2
    const png = await sharp(mark, { density: (72 * inner) / width })
      .resize(inner, inner, { fit: 'contain', background: '#00000000' })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#00000000' })
      .png()
      .toBuffer()
    await writeFile(new URL(path, root), png)
  } else {
    const png = await sharp(mark, { density: (72 * size) / width }).png().toBuffer()
    await writeFile(new URL(path, root), png)
  }
}

// Figure clips what it holds to its rounded corners in every engine, an iframe included: an embedded page that paints
// its whole canvas (the pattern the Figure README recommends) must not show square corners past the media box's
// radius. The stress page's painted embed fills its box with one colour; the check reads the screenshot's pixels at a
// corner just inside the box's square outline but outside its rounded one (it must not be the embed's colour) and at
// the centre (it must be: proof the embed painted, so the corner check is not passing on an empty box).
import { inflateSync } from 'node:zlib'
import { expect, test } from '@playwright/test'

const EMBED = [0xc4, 0x12, 0x2f] as const

/** RGBA pixels of a PNG screenshot (8-bit RGB or RGBA, not interlaced: what the engines write). */
function decodePng(png: Buffer): { width: number; height: number; at: (x: number, y: number) => [number, number, number] } {
  let pos = 8
  let width = 0
  let height = 0
  let channels = 0
  const data: Buffer[] = []
  while (pos < png.length) {
    const len = png.readUInt32BE(pos)
    const type = png.toString('ascii', pos + 4, pos + 8)
    const body = png.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8 || body[12] !== 0) throw new Error('decodePng: only 8-bit, non-interlaced')
      channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0
      if (!channels) throw new Error('decodePng: colour type ' + body[9])
    } else if (type === 'IDAT') data.push(body)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x += 1) {
      const v = raw[y * (stride + 1) + 1 + x] ?? 0
      const a = x >= channels ? (out[y * stride + x - channels] ?? 0) : 0
      const b = y > 0 ? (out[(y - 1) * stride + x] ?? 0) : 0
      const c = x >= channels && y > 0 ? (out[(y - 1) * stride + x - channels] ?? 0) : 0
      let p = 0
      if (filter === 1) p = a
      else if (filter === 2) p = b
      else if (filter === 3) p = (a + b) >> 1
      else if (filter === 4) {
        const e = a + b - c
        const pa = Math.abs(e - a)
        const pb = Math.abs(e - b)
        const pc = Math.abs(e - c)
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = (v + p) & 0xff
    }
  }
  return { width, height, at: (x, y) => [out[y * stride + x * channels] ?? 0, out[y * stride + x * channels + 1] ?? 0, out[y * stride + x * channels + 2] ?? 0] }
}

const near = (px: readonly number[], rgb: readonly number[]) => px.every((v, i) => Math.abs(v - (rgb[i] ?? 0)) <= 24)

for (const scheme of ['light', 'dark'] as const) {
  test(['an embed that paints its whole page is clipped to the rounded corners', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'stress', test: '', brand: 'munero', theme: scheme }).toString())
    const media = page.getByTestId('stress.painted-embed.media').first()
    await media.scrollIntoViewIfNeeded()
    await expect(media.locator('iframe')).toBeVisible()
    // the embed has painted once its document has loaded
    await expect.poll(() => media.locator('iframe').evaluate((f: HTMLIFrameElement) => f.contentDocument?.readyState ?? '')).toBe('complete')
    const box = await media.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      return { x: r.left, y: r.top, w: r.width, h: r.height, radius: parseFloat(s.borderTopLeftRadius), border: parseFloat(s.borderTopWidth) }
    })
    expect(box.radius).toBeGreaterThanOrEqual(6)
    const shot = decodePng(await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } }))
    const scale = shot.width / box.w
    // The first device pixel inside the border, on the diagonal: an unclipped iframe would paint it (the iframe starts
    // at the border), but its centre lies outside the rounded corner, more than the radius from the corner's centre.
    const i = Math.floor(box.border * scale)
    const c = (i + 0.5) / scale
    expect(Math.hypot(box.radius - c, box.radius - c)).toBeGreaterThan(box.radius + 0.75)
    const last = { x: shot.width - 1 - i, y: shot.height - 1 - i }
    const corners = {
      'top start': shot.at(i, i),
      'top end': shot.at(last.x, i),
      'bottom start': shot.at(i, last.y),
      'bottom end': shot.at(last.x, last.y),
    }
    expect(near(shot.at(Math.round(shot.width / 2), Math.round(shot.height * 0.8)), EMBED)).toBe(true)
    const square = Object.entries(corners)
      .filter(([, px]) => near(px, EMBED))
      .map(([where, px]) => where + ' shows the embed rgb(' + px.join(', ') + ')')
    expect(square).toEqual([])
  })
}

// Every control and list shows its states in one way, in every engine: read-only against disabled, the chosen and the
// focused option of an open Select, and loading, refreshing, failed and empty lists. Measured from pixels and boxes on
// the catalogue's single-state page, because jsdom paints and lays out nothing.
import { createRequire } from 'node:module'
import { expect, type Locator, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }

interface View {
  readonly scheme: 'light' | 'dark'
  readonly width?: number
  readonly forced?: boolean
}

async function open(page: Page, component: string, state: string, { scheme, width = 390, forced = false }: View) {
  const n = INDEX.components.find((c) => c.name === component)?.measured.states.findIndex((s) => s.name === state) ?? -1
  if (n < 0) throw new Error(component + ' has no catalogue state "' + state + '"')
  await page.setViewportSize({ width, height: 700 })
  await page.emulateMedia({ colorScheme: scheme, forcedColors: forced ? 'active' : 'none', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state: component.toLowerCase(), n: String(n), test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page).toHaveTitle(`Brickyard · ${component}, ${state}`)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

interface Clip {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** The strongest contrast between the commonest colour in a clip and any other, and the share of pixels at 3:1 or more to it. */
async function contrastIn(page: Page, clip: Clip): Promise<{ readonly best: number; readonly share: number }> {
  const shot = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async (src) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d canvas')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, img.width, img.height).data
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    const lum = new Map<string, { n: number; l: number }>()
    for (let i = 0; i < d.length; i += 4) {
      const [r = 0, g = 0, b = 0] = [d[i], d[i + 1], d[i + 2]]
      const key = [r, g, b].join()
      const seen = lum.get(key)
      if (seen) seen.n++
      else lum.set(key, { n: 1, l: 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) })
    }
    const all = [...lum.values()]
    const ground = all.reduce((a, b) => (b.n > a.n ? b : a))
    const ratio = (l: number) => (Math.max(l, ground.l) + 0.05) / (Math.min(l, ground.l) + 0.05)
    const strong = all.filter((c) => ratio(c.l) >= 3).reduce((n, c) => n + c.n, 0)
    return { best: Math.max(...all.map((c) => ratio(c.l))), share: strong / (d.length / 4) }
  }, shot)
}

/** The box of an element's words alone, where forced colours may paint a plate behind them. */
const wordsBox = (l: Locator) =>
  l.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

const look = (l: Locator) =>
  l.evaluate((el) => {
    const s = getComputedStyle(el)
    return { edge: s.borderTopColor, ground: s.backgroundColor, ink: s.color, opacity: s.opacity, height: el.getBoundingClientRect().height }
  })

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test('read-only: TextField, SearchField and Select draw one box, unlike an editable or a disabled one', async ({ page }) => {
      await open(page, 'TextField', 'read-only', { scheme })
      const text = await look(page.getByRole('textbox'))
      expect(text.opacity).toBe('1')
      expect(text.height).toBeCloseTo(44, 2)
      await open(page, 'Select', 'read-only', { scheme })
      expect(await look(page.getByRole('textbox'))).toEqual(text)
      await open(page, 'SearchField', 'read-only, with text', { scheme })
      expect(await look(page.getByRole('searchbox').locator('xpath=..'))).toEqual(text)
      await expect(page.getByRole('button')).toHaveCount(0)
      await open(page, 'TextField', 'with a hint', { scheme })
      const editable = await look(page.getByRole('textbox'))
      expect(editable.edge).not.toBe(text.edge)
      expect(editable.ground).not.toBe(text.ground)
      await open(page, 'TextField', 'disabled', { scheme })
      expect((await look(page.getByRole('textbox'))).opacity).toBe('0.55')
    })

    test('SearchField, disabled: no hand cursor anywhere on it', async ({ page }) => {
      await open(page, 'SearchField', 'disabled, with text', { scheme })
      const cursors = await page.locator('main [role=search] *').evaluateAll((all) => all.map((el) => getComputedStyle(el).cursor))
      expect(cursors).not.toContain('pointer')
    })

    test('Select: the chosen option stands out while another is focused, by a bar at 3:1 or more on its start edge', async ({ page }) => {
      await open(page, 'Select', 'open, with a chosen option', { scheme })
      await page.getByRole('option', { name: 'Beacon' }).waitFor()
      await page.keyboard.press('ArrowUp')
      await expect(page.getByRole('option', { name: 'Atlas' })).toBeFocused()
      for (const dir of ['ltr', 'rtl']) {
        // React Aria writes the locale's direction on the popover too, so the page's own is not enough.
        await page.evaluate((d) => {
          document.documentElement.dir = d
          for (const el of document.querySelectorAll<HTMLElement>('[dir]')) el.dir = d
        }, dir)
        const b = await page.getByRole('option', { name: 'Beacon' }).boundingBox()
        if (!b) throw new Error('no option')
        // The middle of the option's height, a strip from just outside its start edge to just inside.
        const x = dir === 'ltr' ? b.x - 3 : b.x + b.width - 8
        const { best } = await contrastIn(page, { x, y: b.y + b.height / 2 - 4, width: 11, height: 8 })
        expect(best, dir).toBeGreaterThanOrEqual(3)
      }
    })

    test('forced colours: the focused and the chosen option can be read, and look different', async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'WebKit has no forced colours')
      await open(page, 'Select', 'open, with a chosen option', { scheme, forced: true })
      await page.getByRole('option', { name: 'Beacon' }).waitFor()
      const label = (name: string) => page.getByRole('option', { name }).locator('[slot=label], span span').first()
      for (const [focused, press] of [
        ['Beacon', null],
        ['Atlas', 'ArrowUp'],
      ] as const) {
        if (press) await page.keyboard.press(press)
        await expect(page.getByRole('option', { name: focused })).toBeFocused()
        for (const name of ['Atlas', 'Beacon']) {
          const { best, share } = await contrastIn(page, await wordsBox(label(name)))
          expect(best, name + ' with ' + focused + ' focused').toBeGreaterThanOrEqual(4.5)
          expect(share, name + ' with ' + focused + ' focused').toBeGreaterThan(0.05)
        }
      }
      const grounds = await page.getByRole('option').evaluateAll((all) => all.map((el) => getComputedStyle(el).backgroundColor))
      expect(grounds[1]).not.toBe(grounds[0])
    })

    test('forced colours: the chosen segment of a RadioGroup can be read', async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'WebKit has no forced colours')
      for (const state of ['segmented', 'segmented, read-only']) {
        await open(page, 'RadioGroup', state, { scheme, forced: true })
        const { best, share } = await contrastIn(page, await wordsBox(page.locator('label[data-selected]')))
        expect(best, state).toBeGreaterThanOrEqual(4.5)
        // Enough of the clip is words: Firefox's thinner strokes cover just under 5% of it.
        expect(share, state).toBeGreaterThan(0.04)
      }
    })

    for (const forced of [false, true]) {
      test('a refresh draws a bar and moves nothing' + (forced ? ', in forced colours' : ''), async ({ page, browserName }) => {
        test.skip(forced && browserName === 'webkit', 'WebKit has no forced colours')
        for (const [component, state, content] of [
          ['RowList', 'refreshing: the rows stay', 'main li'],
          ['Table', 'refreshing: the rows stay', 'main thead'],
          ['ChapterList', 'refreshing: the chapters stay', 'main [role=option]'],
          ['StepList', 'refreshing: the steps stay', 'main li'],
        ] as const) {
          await open(page, component, state, { scheme, forced })
          const root = page.locator('main [data-refreshing]')
          const at = () => page.locator(content).first().evaluate((el) => el.getBoundingClientRect().top)
          const before = await at()
          const b = await root.boundingBox()
          if (!b) throw new Error(component + ' is not drawn')
          // Table draws the bar under its caption and ChapterList just above its strip; the rest at their top edge.
          const top = component === 'Table' ? before - 4 : component === 'ChapterList' ? b.y - 4 : b.y
          const bar = await contrastIn(page, { x: b.x + b.width - 60, y: top, width: 40, height: 4 })
          expect(bar.best, component + ': the bar').toBeGreaterThanOrEqual(3)
          await root.evaluate((el) => {
            el.removeAttribute('data-refreshing')
          })
          expect(await at(), component + ': content moved').toBe(before)
        }
      })
    }

    test('loading, empty and failed lists: no sideways scroll at 320 px, and only the failure has an icon and a way on', async ({ page }) => {
      for (const component of ['RowList', 'Table']) {
        for (const [state, icons, buttons] of [
          ['loading', 0, 0],
          ['empty', 0, 0],
          ['failed to load', 1, 1],
          ['failed to refresh: the rows stay', 1, 1],
        ] as const) {
          await open(page, component, state, { scheme, width: 320 })
          await expect(page.locator('main svg[data-name=alert]')).toHaveCount(icons)
          await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(buttons)
          expect(await page.evaluate(() => document.documentElement.scrollWidth), component + ', ' + state).toBeLessThanOrEqual(320)
        }
      }
    })
  })
}

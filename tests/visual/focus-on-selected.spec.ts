// Keyboard focus on a selected Row and on the current chapter is plain to see (WCAG 2.4.13): the pixels that focus
// changes by at least 3:1 cover at least the area of a 2 px line round the control. Counted from two pictures of the
// same element, before and after, because a selected bar and the ring can share a colour: a computed outline says
// nothing about what the eye can tell apart. Selected, plain and danger rows, both reading directions,
// light and dark, and forced colours.
import { createRequire } from 'node:module'
import { expect, type Locator, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }

function stateIndex(component: string, name: string): number {
  const at = INDEX.components.find((c) => c.name === component)?.measured.states.findIndex((s) => s.name === name) ?? -1
  if (at < 0) throw new Error(component + ' has no catalogue state "' + name + '"')
  return at
}

interface View {
  readonly brand: 'munero' | 'harbour'
  readonly scheme: 'light' | 'dark'
  readonly dir: 'ltr' | 'rtl'
  readonly forced?: boolean
}

async function open(page: Page, state: string, n: number, v: View) {
  await page.setViewportSize({ width: 800, height: 900 })
  await page.emulateMedia({ colorScheme: v.scheme, forcedColors: v.forced ? 'active' : 'none', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state, n: String(n), brand: v.brand, theme: v.scheme, test: '' }).toString())
  await page.locator('main li, main [role=option]').first().waitFor()
  await page.evaluate((dir) => {
    document.documentElement.dir = dir
    return document.fonts.ready.then(() => undefined)
  }, v.dir)
}

/** How many pixels differ by 3:1 or more between the two pictures. */
async function changed(page: Page, before: Buffer, after: Buffer): Promise<number> {
  return page.evaluate(
    async ([a, b]) => {
      const read = async (src: string) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + src
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('no 2d canvas')
        ctx.drawImage(img, 0, 0)
        return ctx.getImageData(0, 0, img.width, img.height).data
      }
      const x = await read(a)
      const y = await read(b)
      const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const lum = (d: Uint8ClampedArray, i: number) => 0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!)
      let n = 0
      for (let i = 0; i < x.length; i += 4) {
        const p = lum(x, i)
        const q = lum(y, i)
        if ((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05) >= 3) n++
      }
      return n
    },
    [before.toString('base64'), after.toString('base64')] as const,
  )
}

/** Moves keyboard focus to the control and measures what that changed on the screen. */
async function expectPlain(page: Page, control: Locator, focus: () => Promise<void>, where: string, shot: string) {
  const b = await control.boundingBox()
  if (!b) throw new Error(where + ' is not drawn')
  const room = 8
  const clip = { x: Math.max(0, Math.floor(b.x - room)), y: Math.max(0, Math.floor(b.y - room)), width: Math.ceil(b.width + 2 * room), height: Math.ceil(b.height + 2 * room) }
  const before = await page.screenshot({ clip })
  await focus()
  await expect(control).toBeFocused()
  const after = await page.screenshot({ clip, path: test.info().outputPath(shot + '.png') })
  // In CSS pixels: WebKit's profile draws two device pixels to each, both ways.
  const density = await page.evaluate(() => window.devicePixelRatio)
  const pixels = Math.round((await changed(page, before, after)) / (density * density))
  // A 2 px line along the control's own edge, which is shorter than its box's where the corners are round.
  const radius = await control.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
  const least = 2 * (2 * (b.width + b.height) - (8 - 2 * Math.PI) * radius)
  expect.soft(pixels, where + ': ' + pixels + ' px changed by 3:1, at least ' + Math.round(least) + ' needed').toBeGreaterThanOrEqual(least)
}

const ROWS = [
  ['a selected row', 'selected'],
  ['a row that is not selected', 'plain'],
  ['a selected danger row', 'danger'],
] as const

async function rows(page: Page, v: View) {
  for (const [at, [what, shot]] of ROWS.entries()) {
    // A fresh page each time, so the picture before it holds no focus and Tab starts at the top.
    await open(page, 'rowlist', stateIndex('RowList', 'selected rows, neutral and failed'), v)
    const links = page.locator('main li a')
    await expect(links).toHaveCount(3)
    await expectPlain(page, links.nth(at), async () => {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab')
        if (await links.nth(at).evaluate((el) => el === document.activeElement)) return
      }
    }, what, shot)
  }
}

async function chapters(page: Page, v: View) {
  await open(page, 'chapterlist', stateIndex('ChapterList', 'thumbnails, markers, current'), v)
  const current = page.locator('main [role=option][aria-current=true]')
  await expect(current).toHaveCount(1)
  await expectPlain(page, current, async () => {
    await page.keyboard.press('Tab')
    await page.keyboard.press('Home')
    // The arrows follow the app's locale, which this page leaves as it is: whichever one moves on from the first.
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) {
      await page.keyboard.press(key)
      if (await current.evaluate((el) => el === document.activeElement)) return
    }
  },'the current chapter', 'chapter')
}

for (const brand of ['munero'] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    for (const dir of ['ltr', 'rtl'] as const) {
      const v: View = { brand, scheme, dir }
      const where = [brand, scheme, dir].join(' · ')
      test('focus on a selected row · ' + where, ({ page }) => rows(page, v))
      test('focus on the current chapter · ' + where, ({ page }) => chapters(page, v))
    }
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test('forced colours: focus on a selected row and on the current chapter · ' + scheme, async ({ page }, info) => {
    const v: View = { brand: 'munero', scheme, dir: 'ltr', forced: true }
    await open(page, 'rowlist', 0, v)
    test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), info.project.name + ' cannot emulate forced-colors (Playwright emulateMedia forcedColors)')
    await rows(page, v)
    await chapters(page, v)
  })
}

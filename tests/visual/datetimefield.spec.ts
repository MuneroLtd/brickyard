// DateTimeField in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark,
// right to left and in forced colours; the calendar opens from the keyboard, fits the window, has 44 px days with a
// ring that shows on the chosen one, and gives focus back to its button; nothing animates under reduced motion.
import { expect, type Page, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

// The names of the days are in the browser's language.
test.use({ locale: 'en-GB' })

/** The calendar's buttons that are drawn. React Aria adds one more "Next" for screen readers, clipped to nothing. */
async function drawnButtons(page: Page) {
  const all = await page.getByRole('dialog').getByRole('button').all()
  const clipped = await Promise.all(all.map((b) => b.evaluate((el) => getComputedStyle(el.parentElement!).clip === 'rect(0px, 0px, 0px, 0px)')))
  expect(clipped.filter(Boolean).length, 'only the one hidden Next is left out').toBeLessThanOrEqual(1)
  return all.filter((_, i) => !clipped[i])
}

const OPEN = 'calendar open, days outside the limits crossed out'
const overlayOf = (state: string) => (state === OPEN ? { overlay: '[role="dialog"]' } : {})

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['DateTimeField: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('DateTimeField')) {
        for (const rtl of [false, true]) {
          await openState(page, 'DateTimeField', state, { scheme, width, rtl })
          expect(await problemsOf(page, overlayOf(state)), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })

    test(['DateTimeField: the calendar fits the window and its days are 44 px', scheme, width + 'px'].join(' · '), async ({ page }) => {
      await openState(page, 'DateTimeField', OPEN, { scheme, width })
      const box = await page.getByRole('dialog').boundingBox()
      if (!box) throw new Error('no calendar drawn')
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      for (const button of await drawnButtons(page)) {
        const size = await button.boundingBox()
        if (!size) continue
        // Firefox lays 44 px out at 43.99994.
        expect(size.width).toBeGreaterThanOrEqual(43.99)
        expect(size.height).toBeGreaterThanOrEqual(43.99)
      }
    })
  }

  test(['DateTimeField: the calendar fits a small phone in a theme with larger targets', scheme].join(' · '), async ({ page }) => {
    await openState(page, 'DateTimeField', OPEN, { scheme, width: 320, brand: 'harbour' })
    const box = await page.getByRole('dialog').boundingBox()
    if (!box) throw new Error('no calendar drawn')
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    for (const button of await drawnButtons(page)) {
      const size = await button.boundingBox()
      if (size) expect(size.width).toBeGreaterThanOrEqual(43.99)
    }
  })

  test(['DateTimeField: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('DateTimeField')) {
      await openState(page, 'DateTimeField', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { ...overlayOf(state), forced: true }), state).toEqual([])
    }
  })

  test(['DateTimeField: the calendar by keyboard', scheme].join(' · '), async ({ page }) => {
    await openState(page, 'DateTimeField', 'filled', { scheme, width: 390 })
    const field = page.getByRole('group', { name: 'Start time' })
    const button = page.getByRole('button', { name: /Open the calendar/ })
    await field.getByRole('spinbutton', { name: /^minute/ }).focus()
    await page.keyboard.press('Tab')
    // GMT is a stop too: it is read there, and cannot be changed.
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    await page.keyboard.press('Enter')
    const chosen = page.getByRole('button', { name: /\b2 January 2027/ })
    await expect(chosen).toBeFocused()
    const [ring, ground] = await chosen.evaluate((el) => [getComputedStyle(el).outlineColor, getComputedStyle(el).backgroundColor])
    expect(await chosen.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    expect(ring, 'the ring is drawn on the chosen day, not in its colour').not.toBe(ground)
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('button', { name: /\b3 January 2027/ })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(button).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(chosen).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(field).toContainText(/03\/01\/2027, \u2066?12:00\u2069? GMT/)
  })
}

test('DateTimeField: a part that is pressed is reversed out, under the pointer too', async ({ page }) => {
  await openState(page, 'DateTimeField', 'filled', { scheme: 'light', width: 390 })
  const field = page.getByRole('group', { name: 'Start time' })
  const hour = field.getByRole('spinbutton', { name: /^hour/ })
  const colours = (el: Element) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]
  await hour.focus()
  const focused = await hour.evaluate(colours)
  await hour.click()
  expect(await hour.evaluate(colours), 'the pointer over it changes nothing').toEqual(focused)
  expect(focused[1], 'it has a ground of its own').not.toBe('rgba(0, 0, 0, 0)')
})

for (const locale of ['en-GB', 'en-US']) {
  test.describe('DateTimeField, dates written as in ' + locale, () => {
    test.use({ locale })

    test('too narrow for one line, it breaks once, before the time', async ({ page }) => {
      for (const rtl of [false, true]) {
        await openState(page, 'DateTimeField', 'filled', { scheme: 'light', width: 320, rtl })
        const top = async (type: string) => Math.round((await page.locator(`[data-type="${type}"]`).first().boundingBox())?.y ?? Number.NaN)
        const [day, month, year, hour, minute, zone] = await Promise.all(['day', 'month', 'year', 'hour', 'minute', 'timeZoneName'].map(top))
        expect([month, year]).toEqual([day, day])
        expect([minute, zone]).toEqual([hour, hour])
        expect(hour).toBeGreaterThan(day ?? Number.NaN)
        const box = await page.getByRole('group', { name: 'Start time' }).boundingBox()
        const button = await page.getByRole('button', { name: /Open the calendar/ }).boundingBox()
        expect(button?.height, 'the calendar button stands beside both lines').toBeGreaterThanOrEqual((box?.height ?? Number.NaN) - 1)
      }
      await openState(page, 'DateTimeField', 'filled', { scheme: 'light', width: 1440 })
      const box = await page.getByRole('group', { name: 'Start time' }).boundingBox()
      expect(Math.round(box?.height ?? Number.NaN), 'one line where there is room').toBe(44)
    })
  })
}

test('DateTimeField: right to left, the hour stays before the minute', async ({ page }) => {
  await openState(page, 'DateTimeField', 'filled', { scheme: 'light', width: 390, rtl: true })
  const left = async (name: RegExp) => (await page.getByRole('spinbutton', { name }).boundingBox())?.x ?? Number.NaN
  expect(await left(/^hour/)).toBeLessThan(await left(/^minute/))
})

test('DateTimeField: under reduced motion the calendar does not animate', async ({ page }) => {
  await openState(page, 'DateTimeField', 'filled', { scheme: 'light', width: 390 })
  await page.getByRole('button', { name: /Open the calendar/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const running = await page.getByRole('dialog').evaluate((el) => el.parentElement!.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).length)
  expect(running).toBe(0)
})

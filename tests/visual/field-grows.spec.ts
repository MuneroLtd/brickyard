// A TextField with `grows` starts at its rows, is as tall as its text (there on load, typed or pasted), stops at maxRows
// and then scrolls. jsdom lays nothing out, so only a browser can measure it. Walked on the catalogue's single-state page.
import { expect, type Page, test } from '@playwright/test'

const N = 8 // its place in TextField.catalogue.tsx; the page's title fails here when it moves
const ROWS = 2
const MAX_ROWS = 6

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.goto('./?' + new URLSearchParams({ state: 'textfield', n: String(N), test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page).toHaveTitle('Brickyard · TextField, multiline, grows')
  await page.evaluate(() => document.fonts.ready)
  return page.getByRole('textbox', { name: 'Aim' })
}

// The rows the box shows, and whether its text is cut off.
const box = (page: Page) =>
  page.getByRole('textbox', { name: 'Aim' }).evaluate((el) => {
    const s = getComputedStyle(el)
    const inner = el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)
    return { height: el.getBoundingClientRect().height, rows: Math.round((inner / parseFloat(s.lineHeight)) * 10) / 10, cut: el.scrollHeight - el.clientHeight > 1 }
  })

const lines = (n: number) => Array.from({ length: n }, (_, i) => 'Line ' + String(i + 1)).join('\n')

for (const [width, scheme] of [[320, 'light'], [390, 'dark'], [1440, 'light']] as const) {
  test(['grows with its text', width + 'px', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const field = await open(page, scheme)
    // The text that was there on load is all in view.
    expect((await box(page)).cut).toBe(false)
    if (width === 320) expect((await box(page)).rows).toBeGreaterThan(ROWS)

    await field.fill('')
    expect((await box(page)).rows).toBe(ROWS)
    expect((await box(page)).height).toBeGreaterThanOrEqual(44)

    // Typed.
    await field.pressSequentially('One')
    expect((await box(page)).rows).toBe(ROWS)
    await field.press('Enter')
    await field.press('Enter')
    await field.press('Enter')
    expect(await box(page)).toMatchObject({ rows: 4, cut: false })

    // Put in at once, as a paste is: the most rows, then more than that.
    await field.fill(lines(MAX_ROWS))
    expect(await box(page)).toMatchObject({ rows: MAX_ROWS, cut: false })
    await field.fill(lines(MAX_ROWS + 6))
    expect(await box(page)).toMatchObject({ rows: MAX_ROWS, cut: true })

    // And back down.
    await field.fill('Short')
    expect((await box(page)).rows).toBe(ROWS)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

test('grows with its text at 200% text size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const field = await open(page, 'light')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await field.fill(lines(MAX_ROWS))
  expect(await box(page)).toMatchObject({ rows: MAX_ROWS, cut: false })
  await field.fill('')
  expect((await box(page)).rows).toBe(ROWS)
})

test('an error keeps the box its height and its rows; one row is still a full target; no most rows means no limit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const field = await open(page, 'light')
  const invalid = (on: boolean) => field.evaluate((el, v) => el.toggleAttribute('data-invalid', v), on)
  for (const n of [1, MAX_ROWS - 1, MAX_ROWS]) {
    await field.fill(lines(n))
    const before = await box(page)
    await invalid(true)
    const edge = await field.evaluate((el) => getComputedStyle(el).borderTopWidth)
    expect(edge).toBe('2px')
    const after = await box(page)
    expect(after.height).toBeCloseTo(before.height, 1)
    expect(after).toMatchObject({ rows: before.rows, cut: false })
    await invalid(false)
  }

  await field.fill('')
  await field.evaluate((el) => el.style.setProperty('--field-rows', '1'))
  expect((await box(page)).height).toBeCloseTo(44, 0)

  await field.evaluate((el) => el.style.removeProperty('--field-max-rows'))
  await field.fill(lines(20))
  expect(await box(page)).toMatchObject({ rows: 20, cut: false })
})

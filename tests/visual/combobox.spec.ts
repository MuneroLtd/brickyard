// Combobox in a browser, on each of its catalogue states: the audit and axe, on the page and on the open list, at 320,
// 390 and 1440, light and dark, right to left and in forced colours; the list is as wide as the box and inside the
// window; typing, the arrows, Escape twice and Try again by keyboard; the buttons are 44 px; the list does not move
// under reduced motion.
import { expect, type Page, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

const LIST = 'body > :not(#root) [role=listbox]'

/** What the page has, or the open list when there is one: the rest of the page is behind it. */
async function problems(page: Page, forced = false) {
  return (await page.locator(LIST).count()) ? problemsOf(page, { overlay: LIST, forced }) : problemsOf(page, { forced })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Combobox: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('Combobox')) {
        for (const rtl of [false, true]) {
          await openState(page, 'Combobox', state, { scheme, width, rtl })
          await expect(page.locator(LIST)).toHaveCount(state.startsWith('open') ? 1 : 0)
          expect(await problems(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['Combobox: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('Combobox')) {
      await openState(page, 'Combobox', state, { scheme, width: 390, forced: true })
      expect(await problems(page, true), state).toEqual([])
    }
  })
}

test('Combobox: the list is as wide as the box, inside the window, and the buttons are 44 px', async ({ page }) => {
  for (const width of WIDTHS) {
    await openState(page, 'Combobox', 'open, with a chosen option', { scheme: 'light', width })
    const box = await page.locator('[role=combobox]').locator('xpath=..').boundingBox()
    const list = await page.locator(LIST).locator('xpath=..').boundingBox()
    if (!box || !list) throw new Error('nothing drawn')
    expect(Math.abs(list.width - box.width)).toBeLessThanOrEqual(1)
    expect(list.x).toBeGreaterThanOrEqual(0)
    expect(list.x + list.width).toBeLessThanOrEqual(width)
    // By label: a state page draws its component with no test ID.
    for (const part of ['Clear Assignee', 'Show options']) {
      const button = await page.locator(`button[aria-label="${part}"]`).boundingBox()
      if (!button) throw new Error('no ' + part)
      // Firefox lays 44 px out at 43.99994.
      expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(43.99)
    }
  }
})

test('Combobox: by keyboard, focus stays in the box; Escape closes, then clears', async ({ page }) => {
  await openState(page, 'Combobox', 'empty, with a hint', { scheme: 'light', width: 390 })
  const box = page.getByRole('combobox', { name: 'Assignee' })
  await page.keyboard.press('Tab')
  await expect(box).toBeFocused()
  await page.keyboard.type('al')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(box).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(box).toHaveValue('Alan Turing')
  await expect(page.locator(LIST)).toHaveCount(0)

  await page.keyboard.press('ArrowDown')
  await expect(page.locator(LIST)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator(LIST)).toHaveCount(0)
  await expect(box).toHaveValue('Alan Turing')
  await page.keyboard.press('Escape')
  await expect(box).toHaveValue('')
  await expect(page.locator(LIST)).toHaveCount(0)
  await expect(box).toBeFocused()
})

test('Combobox: searched by a server, it loads, finds nothing, fails and is tried again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./?filter=Combobox')
  const field = page.getByTestId('catalog.people')
  const box = page.getByTestId('catalog.people.input')
  await box.focus()
  // The search answers after 700 ms, so the line is watched for from before the first key.
  const loading = page.getByTestId('catalog.people.loading').filter({ hasText: /^Looking for people…$/ }).waitFor()
  await page.keyboard.type('gr')
  await loading
  await expect(page.getByRole('option', { name: 'Grace Hopper' })).toBeVisible()
  await page.keyboard.type('zz')
  await expect(page.getByTestId('catalog.people.empty')).toHaveText('Nobody has that name.')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  await page.keyboard.type('x')
  await expect(field).toHaveAttribute('data-state', 'error')
  await expect(page.locator(LIST)).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('catalog.people.failure')).toHaveCount(0)
  await expect(box).toBeFocused()
  await expect(page.getByTestId('catalog.people.empty')).toHaveText('Nobody has that name.')
})

test('Combobox: under reduced motion the list arrives without moving', async ({ page }) => {
  await openState(page, 'Combobox', 'empty, with a hint', { scheme: 'light', width: 390 })
  await page.getByRole('combobox').focus()
  await page.keyboard.press('ArrowDown')
  const moving = await page
    .locator(LIST)
    .locator('xpath=..')
    .evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => Number(a.effect?.getComputedTiming().duration ?? 0) > 1).length)
  expect(moving).toBe(0)
})

test('Combobox: a box that takes focus off screen keeps its list as it is typed in', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 })
  await page.goto('./?filter=Combobox&brand=munero&theme=light')
  const box = page.getByTestId('catalog.people.input')
  await box.waitFor()
  expect(await box.evaluate((el) => el.getBoundingClientRect().top > window.innerHeight)).toBe(true)
  await box.focus()
  // WebKit scrolls by whole pixels, so a part of one can stay past the edge.
  await expect(box).toBeInViewport({ ratio: 0.97 })
  await box.pressSequentially('gr')
  await expect(page.getByTestId('catalog.people.option')).toHaveCount(1)
  // WebKit's own scroll came 0.4 to 0.8 s after the typing.
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('catalog.people.option')).toHaveCount(1)
})

test('Combobox: the page scrolling closes the list and leaves the words', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 })
  await page.goto('./?filter=Combobox&brand=munero&theme=light')
  const box = page.getByTestId('catalog.people.input')
  await box.focus()
  await box.pressSequentially('gr')
  await expect(page.getByTestId('catalog.people.option')).toHaveCount(1)
  await page.evaluate(() => window.scrollBy(0, 40))
  await expect(page.getByTestId('catalog.people.list')).toHaveCount(0)
  await expect(box).toHaveValue('gr')
})

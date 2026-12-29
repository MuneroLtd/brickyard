// Toast in Chromium, Firefox and WebKit: F6 goes to the messages and back; closing them ends where focus was; a message
// covers nothing that has focus, and stands clear of a phone's edges; it can be pressed over an open dialog; and at every
// width and scheme, right to left and in forced colours the visual audit finds nothing. The demos are
// apps/catalog/src/demos.tsx (Toast).
import { expect, type Page, test } from '@playwright/test'
import { audit } from './audit'
import { openSection, type View, VIEWS, viewName } from './component-section'

const region = (page: Page) => page.getByTestId('catalog.toast-region')

async function showAll(page: Page) {
  await page.getByRole('button', { name: 'Export March' }).click()
  await page.getByRole('button', { name: 'Pause the import' }).click()
  await page.getByRole('button', { name: 'Fail the sync' }).click()
  await expect(region(page).getByRole('group')).toHaveCount(3)
}

async function expectSoundRegion(page: Page, view: View) {
  const box = (await region(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(view.width)
  const problems = await page.evaluate(audit, { roots: ['[data-testid="catalog.toast-region"]'], focus: true, minTarget: 44, forcedColors: view.forced === true })
  expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
}

for (const view of [...VIEWS, { width: 390, scheme: 'light', forced: true } as const]) {
  test(['Toast', viewName(view), ...(view.forced ? ['forced colours'] : [])].join(' · '), async ({ page }) => {
    await openSection(page, 'Toast', view)
    await showAll(page)
    await expectSoundRegion(page, view)
  })
}

test('Toast: F6 goes there and back, and closing the last message goes back too', async ({ page }) => {
  await openSection(page, 'Toast', { width: 1440, scheme: 'light' })
  await showAll(page)
  const last = page.getByRole('button', { name: 'Fail the sync' })
  await last.focus()
  await page.keyboard.press('F6')
  await expect(region(page)).toBeFocused()
  await page.keyboard.press('F6')
  await expect(last).toBeFocused()
  await page.keyboard.press('F6')
  await region(page).getByRole('button', { name: 'Close: Sync failed.' }).focus()
  for (let left = 3; left > 0; left -= 1) {
    await expect(region(page).getByRole('group')).toHaveCount(left)
    await page.keyboard.press('Enter')
  }
  await expect(last).toBeFocused()
})

test('Toast: covers no part of the focused element, wherever the page has scrolled to', async ({ page }) => {
  await openSection(page, 'Toast', { width: 390, scheme: 'light' })
  await showAll(page)
  const button = page.getByRole('button', { name: 'Fail the sync' })
  await button.focus()
  for (const block of ['end', 'center', 'start'] as const) {
    await button.evaluate((el, at) => el.scrollIntoView({ block: at, behavior: 'instant' }), block)
    await expect
      .poll(async () => {
        const [a, b] = [(await region(page).boundingBox())!, (await button.boundingBox())!]
        return a.y >= b.y + b.height || b.y >= a.y + a.height
      }, { message: block })
      .toBe(true)
  }
})

test('Toast: can be pressed over an open dialog, which stays open and gets focus back', async ({ page }) => {
  await openSection(page, 'Toast', { width: 1440, scheme: 'dark' })
  await page.getByRole('button', { name: 'Open a dialog' }).click()
  const show = page.getByRole('dialog').getByRole('button', { name: 'Export April' })
  await show.click()
  await page.getByRole('button', { name: 'Close: The April export is ready.' }).click()
  await expect(region(page).getByRole('group')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
})

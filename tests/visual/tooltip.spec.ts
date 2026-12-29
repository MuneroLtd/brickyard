// Tooltip in Chromium, Firefox and WebKit: opens on keyboard focus, also when focus scrolls the page to its trigger, and
// when the mouse rests on the trigger; stays while the pointer is on the note, in a dialog too; closes on Escape; and at
// 320, 390 and 1440, light and dark, left to right, right to left and in forced colours it stays on the screen, covers no
// part of its trigger and the visual audit finds nothing. The demos are apps/catalog/src/demos.tsx (Tooltip).
import { expect, type Page, test } from '@playwright/test'
import { audit } from './audit'

const FIRST_RENDER = 60_000
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const
const TRIGGERS = [
  ['catalog.tooltip-icon', 'button', 'Export'],
  ['catalog.tooltip-long', 'button', 'Send to readers'],
  ['catalog.tooltip-link', 'link', 'the March report'],
] as const

async function open(page: Page, scheme: 'light' | 'dark' = 'light', testMode = true) {
  const q = new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, filter: 'Tooltip' })
  if (testMode) q.set('test', '')
  await page.goto('./?' + q.toString())
  await expect(page.locator('#tooltip').getByRole('button', { name: 'Export' })).toBeVisible({ timeout: FIRST_RENDER })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

test('Tooltip: opens on Tab where focus scrolls the page to its trigger, and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 })
  await open(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  const button = page.locator('#tooltip').getByRole('button', { name: 'Export' })
  for (let i = 0; i < 60; i += 1) {
    if (await button.evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(button).toBeFocused()
  // Longer than a scroll takes to settle: a note that the scroll closes is gone by now.
  await page.waitForTimeout(600)
  await expect(page.getByRole('tooltip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('Tooltip: the mouse can rest on the trigger, go over to the note and stay there', async ({ page }) => {
  await open(page)
  const button = page.locator('#tooltip').getByRole('button', { name: 'Export' })
  await button.scrollIntoViewIfNeeded()
  await hoverSlowly(page, 'Export')
  await overToTheNote(page)
})

test('Tooltip: in a dialog the pointer still reaches the note', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await hoverSlowly(page, 'Save settings')
  await overToTheNote(page)
  await expect(page.getByRole('dialog')).toBeVisible()
})

/** Onto the button by way of the page, as a hand does it. */
async function hoverSlowly(page: Page, name: string) {
  const box = (await page.getByRole('button', { name }).boundingBox())!
  await page.mouse.move(box.x - 20, box.y - 20)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 })
  await expect(page.getByRole('tooltip')).toBeVisible()
}

async function overToTheNote(page: Page) {
  const note = (await page.getByRole('tooltip').boundingBox())!
  await page.mouse.move(note.x + note.width / 2, note.y + note.height / 2, { steps: 8 })
  await page.waitForTimeout(1500)
  await expect(page.getByRole('tooltip')).toBeVisible()
  await page.mouse.move(2, 2)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    for (const dir of ['ltr', 'rtl'] as const) {
      test(['Tooltip', scheme, width + 'px', dir].join(' · '), async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await open(page, scheme)
        await page.evaluate((d) => document.documentElement.setAttribute('dir', d), dir)
        for (const [id, role, name] of TRIGGERS) {
          const trigger = page.locator('#tooltip').getByRole(role, { name })
          await trigger.focus()
          const note = page.getByTestId(id)
          await expect(note).toBeVisible()
          const n = (await note.boundingBox())!
          const t = (await trigger.boundingBox())!
          expect(n.x, id).toBeGreaterThanOrEqual(0)
          expect(n.x + n.width, id).toBeLessThanOrEqual(width)
          expect(n.y + n.height <= t.y || n.y >= t.y + t.height, id + ': clear of its trigger').toBe(true)
          expect(await page.evaluate(audit, { roots: [`[data-testid="${id}"]`], focus: false, minTarget: 44 }), id).toEqual([])
          await note.screenshot({ path: info.outputPath(id + '.png') })
          await page.keyboard.press('Escape')
          await expect(note).toHaveCount(0)
        }
      })
    }
  }
}

test('Tooltip: in forced colours it has an edge', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page)
  await page.locator('#tooltip').getByRole('button', { name: 'Export' }).focus()
  const edge = await page.getByRole('tooltip').evaluate((el) => getComputedStyle(el).borderTopStyle + ' ' + getComputedStyle(el).borderTopWidth)
  expect(edge).toBe('solid 1px')
})

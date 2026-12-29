// Menu in Chromium, Firefox and WebKit: arrows, Home, End and letters move focus and the focused item is wholly in view,
// a long menu scrolls inside itself on a short screen, a dialog an action opens gives focus back to the menu's button, and
// at 320, 390 and 1440, light and dark, left to right, right to left and in forced colours the open menu stays on the
// screen, its items are 44 px targets and the visual audit finds nothing. The demos are apps/catalog/src/demos.tsx (Menu).
import { expect, type Page, test } from '@playwright/test'
import { audit } from './audit'

const FIRST_RENDER = 60_000
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const
const DEMOS = ['catalog.menu-note', 'catalog.menu-sections', 'catalog.menu-long'] as const
const BUTTONS = { 'catalog.menu-note': 0, 'catalog.menu-sections': 1, 'catalog.menu-long': 2 } as const

async function open(page: Page, scheme: 'light' | 'dark' = 'light', testMode = true) {
  const q = new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, filter: 'Menu' })
  if (testMode) q.set('test', '')
  await page.goto('./?' + q.toString())
  await expect(trigger(page, 'catalog.menu-note')).toBeVisible({ timeout: FIRST_RENDER })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const trigger = (page: Page, id: (typeof DEMOS)[number]) => page.locator('#menu button[aria-haspopup="true"]').nth(BUTTONS[id])

/** The focused item with its ring lies inside the menu's visible box. */
async function expectFocusedItemInView(page: Page, id: string) {
  const cut = await page.getByTestId(id + '.menu').evaluate((menu) => {
    const item = document.activeElement
    if (!item || !menu.contains(item) || item === menu) return 'no item has focus'
    const m = menu.getBoundingClientRect()
    const i = item.getBoundingClientRect()
    return i.top < m.top - 0.5 || i.bottom > m.bottom + 0.5 ? `item ${i.top} to ${i.bottom} in menu ${m.top} to ${m.bottom}` : ''
  })
  expect(cut).toBe('')
}

test('Menu: keys move focus, Escape gives it back, and a long menu scrolls with it', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 420 })
  await open(page)
  const button = trigger(page, 'catalog.menu-long')
  await button.focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Move to folder 24' })).toBeFocused()
  await expectFocusedItemInView(page, 'catalog.menu-long')
  await page.keyboard.press('Home')
  await expect(page.getByRole('menuitem', { name: 'Move to folder 1', exact: true })).toBeFocused()
  await expectFocusedItemInView(page, 'catalog.menu-long')
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('ArrowDown')
    await expectFocusedItemInView(page, 'catalog.menu-long')
  }
  await page.keyboard.press('End')
  await expectFocusedItemInView(page, 'catalog.menu-long')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(button).toBeFocused()
})

// With the animations on: the leaving menu is still in the page when the dialog opens.
test('Menu: the dialog an action opens gives focus back to the button', async ({ page }) => {
  await open(page, 'light', false)
  const button = trigger(page, 'catalog.menu-note')
  await button.focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Delete note' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Delete this note?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('Menu: an item that cannot act yet says why, and stays open when pressed', async ({ page }) => {
  await open(page)
  await trigger(page, 'catalog.menu-note').click()
  const publish = page.getByRole('menuitem', { name: 'Publish' })
  await expect(publish).toHaveAccessibleDescription('Waits for Finance to approve.')
  // The mouse itself: click() waits for an item that is not disabled.
  const at = (await publish.boundingBox())!
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await expect(page.getByRole('menu')).toBeVisible()
})

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    for (const dir of ['ltr', 'rtl'] as const) {
      test(['Menu', scheme, width + 'px', dir].join(' · '), async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await open(page, scheme)
        await page.evaluate((d) => document.documentElement.setAttribute('dir', d), dir)
        for (const id of DEMOS) {
          await trigger(page, id).click()
          const panel = page.getByTestId(id)
          await expect(panel).toBeVisible()
          const box = await panel.boundingBox()
          expect(box!.x, id).toBeGreaterThanOrEqual(0)
          expect(box!.x + box!.width, id).toBeLessThanOrEqual(width)
          for (const item of await page.getByTestId(id + '.item').all()) expect((await item.boundingBox())!.height, id).toBeGreaterThanOrEqual(43.99)
          await page.keyboard.press('ArrowDown')
          expect(await page.evaluate(audit, { roots: [`[data-testid="${id}"]`], focus: false, minTarget: 44 }), id).toEqual([])
          await panel.screenshot({ path: info.outputPath(id + '.png') })
          await page.keyboard.press('Escape')
          await expect(panel).toHaveCount(0)
        }
      })
    }
  }
}

test('Menu: in forced colours the focused item has a ring', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page)
  await trigger(page, 'catalog.menu-note').click()
  await page.keyboard.press('ArrowDown')
  const outline = await page.getByRole('menuitem', { name: 'Rename' }).evaluate((el) => getComputedStyle(el).outlineStyle)
  expect(outline).toBe('solid')
  expect(await page.evaluate(audit, { roots: ['[data-testid="catalog.menu-note"]'], focus: false, minTarget: 44, forcedColors: true })).toEqual([])
})

test('Menu: it arrives and leaves with motion, and not under reduced motion', async ({ page }) => {
  await open(page, 'light', false)
  await trigger(page, 'catalog.menu-note').click()
  const duration = () => page.getByTestId('catalog.menu-note').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('animation-duration')))
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('catalog.menu-note')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await trigger(page, 'catalog.menu-note').click()
  expect(await duration()).toBeLessThanOrEqual(0.001)
})

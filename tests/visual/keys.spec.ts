// Key layers and the closing guard in real browsers, on the catalogue's Keymap demo (apps/catalog/src/demos.tsx): a
// page binding waits while an overlay is open and Esc closes the overlay, not the page; and Enter pressed just after
// Esc does not press the leaving Drawer's action. The unit tests hold the exit animation by hand, because jsdom has
// none; here the browser runs it, with motion and under reduced motion.
//
// Closed is read from the trigger (aria-expanded false), not from the overlay leaving the page: how long a closing
// overlay stays mounted is its exit animation's business, not this spec's.
import { expect, type Page, test } from '@playwright/test'

const MOTION = ['no-preference', 'reduce'] as const

async function openDemo(page: Page, reducedMotion: (typeof MOTION)[number]) {
  await page.emulateMedia({ reducedMotion })
  await page.goto('./?page=components&filter=Keymap')
  await expect(page.getByTestId('catalog.keymap')).toBeVisible()
  await expect(page.getByTestId('catalog.keymap.status')).toBeEmpty()
  // The catalogue starts with focus in another demo's text field, where the keymap rightly leaves N to the field.
  await page.getByTestId('catalog.keymap.menu-trigger').focus()
}

/** Two animation frames: anything a key press set off has rendered. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

for (const motion of MOTION) {
  test('a page binding waits while the menu is open; Esc closes the menu, not the page (' + motion + ')', async ({ page }) => {
    await openDemo(page, motion)
    const status = page.getByTestId('catalog.keymap.status')
    const trigger = page.getByTestId('catalog.keymap.menu-trigger')
    await page.keyboard.press('n')
    await expect(status).toHaveText('1 note added.')
    await trigger.click()
    await expect(page.getByRole('dialog', { name: 'Notes' })).toBeVisible()
    await expect(page.getByTestId('catalog.keymap.menu.count')).toHaveText('1 note on this preview.')
    await page.keyboard.press('n')
    await settle(page)
    await expect(status).toHaveText('1 note added.')
    await page.keyboard.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(status).toHaveText('1 note added.')
    await page.keyboard.press('n')
    await expect(status).toHaveText('2 notes added.')
  })

  test('Enter just after Esc does not press the leaving Drawer’s action (' + motion + ')', async ({ page }) => {
    await openDemo(page, motion)
    const status = page.getByTestId('catalog.keymap.status')
    await page.getByTestId('catalog.keymap.drawer-trigger').click()
    await expect(page.getByRole('dialog', { name: 'Notes' })).toBeVisible()
    const add = page.getByTestId('catalog.keymap.drawer.add')
    await add.focus()
    await expect(add).toBeFocused()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Enter')
    await settle(page)
    // Enter reached nothing while the drawer was leaving (or, once it had gone and focus was back on its trigger,
    // opened it again); it never pressed Add a note.
    await expect(status).toBeEmpty()
  })
}

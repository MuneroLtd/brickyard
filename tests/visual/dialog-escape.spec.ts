// Escape closes a dialog however and whenever it was opened: by pointer or by keyboard, at once or after its entrance
// has finished, and focus goes back to the button that opened it. On the site's front page, with motion on.
import { expect, test } from '@playwright/test'
import { hydrated, SITE } from './site-pages'

for (const by of ['pointer', 'Enter', 'Space'] as const) {
  for (const wait of ['at once', 'after the entrance'] as const) {
    test(`dialog: opened by ${by}, Escape ${wait} closes it`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(SITE + '/')
      await hydrated(page)
      const book = page.getByTestId('booking.light.book')
      if (by === 'pointer') await book.click()
      else {
        await book.focus()
        await page.keyboard.press(by)
      }
      const dialog = page.getByRole('dialog', { name: 'Book crossing' })
      await expect(dialog).toBeVisible()
      if (wait === 'after the entrance') {
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))))
      }
      const focus = await page.evaluate(() => {
        const el = document.activeElement
        return el ? `${el.tagName} ${el.getAttribute('data-testid') ?? el.getAttribute('role') ?? ''}` : 'none'
      })
      await page.keyboard.press('Escape')
      // The dialog leaves when its animation ends, which takes a drawn frame. A newly started WebKit can stop drawing for
      // seconds after a first overlay, on a page with none of this library too, so this waits for it to draw again.
      const patience = { timeout: 30_000 }
      await expect(dialog, `focus was on ${focus}`).toBeHidden(patience)
      await expect(book).toBeFocused(patience)
    })
  }
}

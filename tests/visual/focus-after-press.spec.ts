// No focus ring after Tab and then a pointer press, on the React Aria controls the library rule
// in base.css covers beyond Disclosure (disclosure.spec.ts has its triggers): Button, IconButton, Link, a ToggleGroup
// item and a TagGroup remove button, in the catalogue at 390, light and dark, in Chromium, Firefox and WebKit. A press
// that moves no focus leaves the browser's :focus-visible on, React Aria drops data-focus-visible, and the rule
// [data-rac]:focus-visible:not([data-focus-visible]) takes the ring away; the next key brings the control's own ring
// back. Each control must carry data-rac, so a React Aria upgrade that drops it fails here.
import { expect, type Locator, type Page, test } from '@playwright/test'

// Every action gives up after 15 s. Each control is found in the catalogue opened filtered to its component
// (?filter=), since the whole catalogue (16,092 nodes) takes WebKit 23-37 s to draw and over 15 s to relayout
// (measured in disclosure.spec.ts); that first render is the one wait allowed longer.
test.use({ actionTimeout: 15_000 })
const FIRST_RENDER = 60_000

const SCHEMES = ['light', 'dark'] as const

/** How the press is made: a link is clicked in place with navigation stopped (WebKit starts a native drag on a link
    dragged off); a button is pressed and released off it, so it does nothing. */
type Press = 'click' | 'drag-off'

const CASES: readonly (readonly [string, string, (page: Page) => Locator, Press])[] = [
  ['Button', 'Button', (page) => page.getByTestId('catalog.button-reasons.save'), 'drag-off'],
  ['IconButton', 'IconButton', (page) => page.locator('#iconbutton').getByRole('button', { name: 'Close' }), 'drag-off'],
  ['Link', 'Link', (page) => page.locator('#link').getByRole('link', { name: 'See every job' }), 'click'],
  ['ToggleGroup item', 'ToggleGroup', (page) => page.locator('#togglegroup').getByRole('button', { pressed: true }).first(), 'drag-off'],
  ['TagGroup remove', 'TagGroup', (page) => page.getByTestId('catalog.filters.remove').first(), 'drag-off'],
]

/** The catalogue filtered to the named component (the sections whose name or summary holds it). */
function url(scheme: 'light' | 'dark', filter: string): string {
  return './?' + new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, test: '', filter }).toString()
}

function outline(el: Locator): Promise<string> {
  return el.evaluate((e) => getComputedStyle(e).outlineStyle)
}

for (const scheme of SCHEMES) {
  test(['No ring after Tab then a press', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    // A link's click would follow its href; stop it at the window, after React Aria has seen the pointer.
    await page.addInitScript(() => window.addEventListener('click', (e) => e.preventDefault(), true))

    for (const [name, filter, find, press] of CASES) {
      await page.goto(url(scheme, filter))
      const el = find(page)
      await expect(el, name).toBeVisible({ timeout: FIRST_RENDER })
      await el.scrollIntoViewIfNeeded()
      await expect(el, name + ' is a React Aria element').toHaveAttribute('data-rac', '')
      // Tab to it: from the control itself back one stop and forward again.
      await el.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(el, name).toBeFocused()
      await expect(el, name).toHaveAttribute('data-focus-visible')
      expect(await outline(el), name + ': its own ring from the keyboard').toBe('solid')

      const box = await el.boundingBox()
      if (box === null) throw new Error(name + ' has no box')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      if (press === 'drag-off') await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200, { steps: 4 })
      await page.mouse.up()
      await expect(el, name).toBeFocused()
      await expect(el, name).not.toHaveAttribute('data-focus-visible')
      expect(await outline(el), name + ': no ring after a press').toBe('none')

      await page.keyboard.press('Escape')
      await expect(el, name).toHaveAttribute('data-focus-visible')
      expect(await outline(el), name + ': the ring back with the next key').toBe('solid')
    }
  })
}

// Where a press lands, in every engine: a Switch and a PageHeader back link end with their words, so blank page beside
// them does nothing, their focus ring goes round the words, and both stay at least 44 px high. The parents here are as
// wide as the page: a flex column stretches its children, which is what made each one page-wide.
import { expect, type Locator, type Page, test } from '@playwright/test'

async function open(page: Page, state: string, width: number, dir: 'ltr' | 'rtl') {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('./?' + new URLSearchParams({ state, n: '0', brand: 'munero', theme: 'light', test: '' }).toString())
  await page.locator('main > *').first().waitFor()
  await page.evaluate((d) => {
    document.documentElement.dir = d
    // The state page may size its one state to fit; a page or a card gives it the whole width.
    document.querySelector('main')!.style.display = 'block'
  }, dir)
}

/** The sides of the words inside an element, and the element's own box. */
function boxes(control: Locator) {
  return control.evaluate((el) => {
    const range = document.createRange()
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let start = Infinity
    let end = -Infinity
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!(n.textContent ?? '').trim()) continue
      range.selectNodeContents(n)
      const r = range.getBoundingClientRect()
      start = Math.min(start, r.left)
      end = Math.max(end, r.right)
    }
    const b = el.getBoundingClientRect()
    return { words: { left: start, right: end }, left: b.left, right: b.right, top: b.top, width: b.width, height: b.height }
  })
}

for (const dir of ['ltr', 'rtl'] as const) {
  for (const width of [390, 1440]) {
    test(['Switch: blank space beside the label does not toggle it', dir, width + 'px'].join(' · '), async ({ page }) => {
      await open(page, 'switch', width, dir)
      const input = page.getByRole('switch')
      await expect(input).not.toBeChecked()
      const b = await boxes(page.locator('main [class*="by-Switch-switch"]'))
      const y = b.top + b.height / 2
      await page.mouse.click(dir === 'ltr' ? b.words.right + 40 : b.words.left - 40, y)
      await expect(input).not.toBeChecked()
      // The target, and the ring drawn on it, end with the words; the label itself still toggles.
      expect(dir === 'ltr' ? b.right - b.words.right : b.words.left - b.left).toBeLessThanOrEqual(1)
      expect(b.height).toBeGreaterThanOrEqual(43.99)
      await page.mouse.click((b.words.left + b.words.right) / 2, y)
      await expect(input).toBeChecked()
    })

    test(['PageHeader: the back link ends with its words', dir, width + 'px'].join(' · '), async ({ page }) => {
      await open(page, 'pageheader', width, dir)
      const b = await boxes(page.getByRole('link', { name: 'Orders' }))
      expect(dir === 'ltr' ? b.right - b.words.right : b.words.left - b.left).toBeLessThanOrEqual(1)
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(43.99)
      const url = page.url()
      await page.mouse.click(dir === 'ltr' ? b.words.right + 40 : b.words.left - 40, b.top + b.height / 2)
      expect(page.url()).toBe(url)
    })
  }

  test(['words longer than the page wrap, with no sideways scroll at 320 px', dir].join(' · '), async ({ page }) => {
    for (const [state, selector] of [['switch', 'main [class*="by-Switch-label"]'], ['pageheader', 'main [class*="by-Link-back"]']] as const) {
      await open(page, state, 320, dir)
      for (const words of ['Send me a summary of everything that changed in the workshop each morning', 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkbauunterbeamten']) {
        await page.locator(selector).evaluate((el, w) => {
          el.lastChild!.textContent = w
        }, words)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), state + ': ' + words).toBeLessThanOrEqual(0)
      }
    }
  })
}

test('a short link on its own line is still 44 px each way inside a Stack', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  // The stress page's links sit in a Stack, which lets its children shrink; its shortest words are the Arabic ones.
  await page.goto('./?' + new URLSearchParams({ page: 'stress', test: '', brand: 'munero', theme: 'light', dir: 'rtl' }).toString())
  const links = page.locator('a[class*="by-Link-standalone"], a[class*="by-Link-back"]').filter({ visible: true })
  await links.first().waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  // Links in a menu that this width hides are no targets; the ones on the page are.
  expect(await links.count()).toBeGreaterThan(20)
  const small = await links.evaluateAll((all) => all.map((a) => ({ words: a.textContent, box: a.getBoundingClientRect() })).filter(({ box }) => Math.min(box.width, box.height) < 43.99).map(({ words, box }) => words + ' ' + box.width + ' x ' + box.height))
  expect(small).toEqual([])
})

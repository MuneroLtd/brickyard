// Every stop the Tab key makes on the catalogue's components page has something to say: a role a control or a named
// region has, and a name. Firefox makes any scrolling box a tab stop, so a strip whose items take the focus must keep
// its own box out of the order (WCAG 2.4.3 Focus Order, 4.1.2 Name, Role, Value).
import { expect, test } from '@playwright/test'

const LIMIT = 1500

for (const width of [390, 1440]) {
  test(`tab stops: none without a role and a name · ${width}`, async ({ page, browserName }) => {
    // WebKit follows the system setting that leaves links out of the order, so it says less; Firefox is the case.
    test.skip(browserName === 'webkit', 'WebKit makes no tab stop of a scrolling box')
    test.setTimeout(300_000)
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'components', sections: 'all', brand: 'munero', theme: 'light', test: '' }).toString())
    await expect(page.getByTestId('catalog.chapters')).toBeAttached()
    const silent = new Set<string>()
    let stops = 0
    for (; stops < LIMIT; stops++) {
      await page.keyboard.press('Tab')
      const at = await page.evaluate(() => {
        const el = document.activeElement
        if (!el || el === document.body) return 'end'
        // Inside a frame the page's own answer stays the frame, for every stop in it.
        if (el.tagName === 'IFRAME') return ''
        if (el.hasAttribute('data-stop-seen')) return 'end'
        el.setAttribute('data-stop-seen', '')
        const native = el.matches('a[href], button, input, select, textarea, summary, iframe, audio, video')
        const named = (el.getAttribute('aria-label') ?? el.getAttribute('aria-labelledby') ?? '') !== ''
        if (native || (el.hasAttribute('role') && (named || (el.textContent ?? '').trim() !== ''))) return ''
        return `${el.tagName.toLowerCase()}.${el.className} in ${el.closest('[data-testid]')?.getAttribute('data-testid') ?? '?'}`
      })
      if (at === 'end') break
      if (at) silent.add(at)
    }
    expect(stops, 'the walk went through the page').toBeGreaterThan(50)
    expect(stops, 'and came to its end').toBeLessThan(LIMIT)
    expect([...silent]).toEqual([])
  })
}

// The catalogue's test-ID tables (components page): a part name, and the data-testid it maps to, breaks only after a
// dot, after a | between alternatives, or at a space, never inside a word ('ro/ot'), and still fits a phone; inline
// code in a part's description stays inline in its sentence. On 29/11/26 (after 7d8f336 let the names wrap anywhere so
// the page fits a phone) "root" broke as "ro/ot" and description code such as data-key sat alone on its own line.
import { expect, test } from '@playwright/test'

for (const width of [320, 390, 1440]) {
  test(['test-ID names break only at a dot, a | or a space', width + 'px'].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'components', sections: 'all', test: '', brand: 'munero', theme: 'light' }).toString())
    await expect(page.locator('table.ids').first()).toBeAttached()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const bad = await page.evaluate(() => {
      // Where each line of an element's text starts, from the boxes of its characters.
      const breaks = (el: Element) => {
        const text = el.textContent ?? ''
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        const tops: number[] = []
        const range = document.createRange()
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          for (let i = 0; i < (n.textContent ?? '').length; i += 1) {
            range.setStart(n, i)
            range.setEnd(n, i + 1)
            const r = Array.from(range.getClientRects()).find((b) => b.width > 0)
            tops.push(r ? r.top : Number.NaN)
          }
        }
        const out: string[] = []
        for (let i = 1; i < text.length; i += 1) {
          const prev = tops[i - 1] as number
          const cur = tops[i] as number
          if (!Number.isNaN(prev) && !Number.isNaN(cur) && cur > prev + 2) {
            const before = text[i - 1] ?? ''
            const at = text[i] ?? ''
            if (!/[.| ]/.test(before) && at !== ' ') out.push(text.slice(0, i) + ' / ' + text.slice(i))
          }
        }
        return out
      }
      const names = Array.from(document.querySelectorAll('table.ids tbody th, table.ids tbody td > code'))
      return names.flatMap(breaks)
    })
    expect(bad).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

for (const brand of ['munero'] as const) {
  test(['every test-ID table stays inside its card on a 320 px phone, and stays a table', brand].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto('./?' + new URLSearchParams({ page: 'components', sections: 'all', test: '', brand, theme: 'light' }).toString())
    await expect(page.locator('table.ids').first()).toBeAttached()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const past = await page.locator('table.ids').evaluateAll((tables) =>
      tables.flatMap((t) => {
        const card = t.closest('section')!
        const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight)
        const over = Math.max(...Array.from(t.querySelectorAll('.nobreak, .el')).map((e) => e.getBoundingClientRect().right)) - edge
        return over > 1 ? [card.id + ' by ' + Math.round(over) + ' px'] : []
      }),
    )
    expect(past).toEqual([])
    await expect(page.locator('#dialog').getByRole('table').getByRole('rowheader').first()).toHaveText('root')
  })
}

test('inline code in a part description stays in its sentence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('./?' + new URLSearchParams({ page: 'components', sections: 'all', test: '', brand: 'munero', theme: 'light' }).toString())
  const code = page.locator('table.ids .el code')
  expect(await code.count()).toBeGreaterThan(0)
  const displays = await code.evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).display))])
  expect(displays).toEqual(['inline'])
})

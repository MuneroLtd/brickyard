// Tabs followSelected and edgeFade in real browsers, on the catalogue's Tabs demos
// (apps/catalog/src/demos.tsx): a long row of link tabs loaded on its last view (catalog.record-tabs), button tabs
// opened on a late view (catalog.report-tabs) and a right-to-left row loaded on its last view (catalog.rtl-tabs).
// jsdom has no layout, so this is where the follow and the fades are proved: the selected tab wholly inside the row
// with the page's scroll and focus untouched, instant with and without reduced motion and test mode, right to left;
// data-more-start / data-more-end matching the hidden ends at the start, middle and end of the row, neither at 1440;
// a tab focused at an edge never under a fade; Home and End unchanged; axe clean with the marks set. Light and dark.
import { createRequire } from 'node:module'
import { expect, type Locator, type Page, test } from '@playwright/test'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const SCHEMES = ['light', 'dark'] as const
const MODES = [
  { name: 'test mode, reduced motion', test: true, reducedMotion: 'reduce' },
  { name: 'no test mode, motion allowed', test: false, reducedMotion: 'no-preference' },
] as const

async function open(page: Page, scheme: (typeof SCHEMES)[number], width: number, mode: (typeof MODES)[number] = MODES[0]) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: mode.reducedMotion })
  const q = new URLSearchParams({ page: 'components', filter: 'Tabs', brand: 'munero', theme: scheme })
  if (mode.test) q.set('test', '')
  // No hash: the page stays at its top, so any page scroll the follow made would show in window.scrollY.
  await page.goto('./?' + q.toString())
  await expect(page.getByTestId('catalog.record-tabs.list')).toBeAttached()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await settle(page)
}

/** Two animation frames: whatever the last action set off has rendered. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

/** The row (the list's scroller), its selected and focused tabs against it, the marks and the page's own state. */
function row(list: Locator) {
  return list.evaluate((el) => {
    const scroller = el.parentElement as HTMLElement
    const s = scroller.getBoundingClientRect()
    const fade = parseFloat(getComputedStyle(scroller).scrollPaddingInlineStart) || 0
    const box = (t: Element | null) => {
      if (!t) return null
      const r = t.getBoundingClientRect()
      return { name: t.textContent ?? '', left: r.left - s.left, right: s.right - r.right }
    }
    return {
      overflows: scroller.scrollWidth > scroller.clientWidth + 1,
      scrollLeft: scroller.scrollLeft,
      fade,
      mask: getComputedStyle(scroller).maskImage,
      start: el.hasAttribute('data-more-start'),
      end: el.hasAttribute('data-more-end'),
      selected: box(el.querySelector('[role="tab"][aria-selected="true"]')),
      focused: box(el.querySelector('[role="tab"]:focus')),
      pageY: window.scrollY,
      pageX: window.scrollX,
      // The catalogue's TypedConfirm demo takes focus on load; the follow must take none.
      focusInRow: scroller.contains(document.activeElement),
    }
  })
}

const wholly = (b: { left: number; right: number } | null) => b !== null && b.left >= -0.5 && b.right >= -0.5

for (const scheme of SCHEMES) {
  for (const mode of MODES) {
    test(['followSelected: loaded on the last of many link tabs at 390, the row alone brings it into view, instantly', scheme, mode.name].join(' · '), async ({ page }, info) => {
      await open(page, scheme, 390, mode)
      const list = page.getByTestId('catalog.record-tabs.list')
      const at = await row(list)
      // The instrument sees a row that really overflows, loaded on Settings, its last tab.
      expect(at.overflows).toBe(true)
      expect(at.selected?.name).toBe('Settings')
      expect(at.scrollLeft).toBeGreaterThan(0)
      expect(wholly(at.selected)).toBe(true)
      // Only the row moved: the page is still at its top, and no tab took focus.
      expect(at.pageY).toBe(0)
      expect(at.pageX).toBe(0)
      expect(at.focusInRow).toBe(false)
      await list.scrollIntoViewIfNeeded()
      await page.screenshot({ path: info.outputPath('record-tabs-loaded.png') })

      // A change in place, instant: two frames after an arrow key the newly selected button tab is already clear of
      // the fade (a smooth scroll would still be on its way).
      const report = page.getByTestId('catalog.report-tabs.list')
      await report.scrollIntoViewIfNeeded()
      const before = await row(report)
      expect(before.selected?.name).toMatch(/^Exceptions/)
      expect(wholly(before.selected)).toBe(true)
      await report.getByRole('tab', { selected: true }).focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('ArrowRight')
      await settle(page)
      const after = await row(report)
      expect(after.selected?.name).toBe('Forecast')
      expect(after.scrollLeft).toBeGreaterThan(before.scrollLeft)
      expect(after.focused?.name).toBe('Forecast')
      if (after.end) expect(after.focused?.right).toBeGreaterThanOrEqual(after.fade - 0.5)
      expect(wholly(after.focused)).toBe(true)
    })
  }

  test(['followSelected right to left: a negative scrollLeft, the last tab in view, the start (on the right) faded', scheme].join(' · '), async ({ page }, info) => {
    await open(page, scheme, 390)
    const list = page.getByTestId('catalog.rtl-tabs.list')
    const at = await row(list)
    expect(at.overflows).toBe(true)
    expect(at.scrollLeft).toBeLessThan(0)
    // Scrolled as far as it goes, and a row scrolls by whole pixels: its last tab may stand a fraction of one outside.
    expect(at.selected?.left, JSON.stringify(at.selected)).toBeGreaterThan(-1)
    expect(at.selected?.right, JSON.stringify(at.selected)).toBeGreaterThan(-1)
    expect([at.start, at.end]).toEqual([true, false])
    expect(at.pageY).toBe(0)
    await list.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('rtl-tabs-loaded.png') })
  })

  test(['edgeFade: the marks match the hidden ends at the start, middle and end; a focused tab is never under a fade; Home and End', scheme].join(' · '), async ({ page }, info) => {
    await open(page, scheme, 390)
    const list = page.getByTestId('catalog.record-tabs.list')
    await list.scrollIntoViewIfNeeded()
    const scrollTo = (where: 'start' | 'middle' | 'end') =>
      list.evaluate((el, w) => {
        const s = el.parentElement as HTMLElement
        const max = s.scrollWidth - s.clientWidth
        s.scrollLeft = w === 'start' ? 0 : w === 'end' ? max : max / 2
      }, where)
    // Loaded at the end: the start hides tabs and fades, the end does not.
    let at = await row(list)
    expect([at.start, at.end]).toEqual([true, false])
    expect(at.mask).not.toBe('none')
    expect(at.fade).toBeGreaterThanOrEqual(44)
    for (const [where, marks] of [
      ['start', [false, true]],
      ['middle', [true, true]],
      ['end', [true, false]],
    ] as const) {
      await scrollTo(where)
      await expect.poll(async () => {
        const r = await row(list)
        return [r.start, r.end]
      }).toEqual(marks)
      await page.screenshot({ path: info.outputPath(`record-tabs-${where}.png`) })
    }

    // Keyboard along the button tabs: every focused tab lies clear of whichever fade is drawn.
    const report = page.getByTestId('catalog.report-tabs.list')
    await report.scrollIntoViewIfNeeded()
    await report.getByRole('tab', { selected: true }).focus()
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) {
      await page.keyboard.press(key)
      await settle(page)
      at = await row(report)
      expect(at.focused).not.toBeNull()
      if (at.start) expect(at.focused?.left).toBeGreaterThanOrEqual(at.fade - 0.5)
      if (at.end) expect(at.focused?.right).toBeGreaterThanOrEqual(at.fade - 0.5)
      expect(wholly(at.focused)).toBe(true)
    }
    await page.screenshot({ path: info.outputPath('report-tabs-focus-edge.png') })
    await page.keyboard.press('Home')
    await settle(page)
    at = await row(report)
    expect(at.selected?.name).toBe('Summary')
    expect([at.start, at.end]).toEqual([false, true])
    await page.keyboard.press('End')
    await settle(page)
    at = await row(report)
    expect(at.selected?.name).toBe('Notes')
    expect([at.start, at.end]).toEqual([true, false])

    // axe on the Tabs section with the marks set.
    await page.addScriptTag({ path: AXE })
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
      const section = document.querySelector('[data-testid="catalog.tabs"]')
      if (!section) return ['no Tabs section']
      const result = await axe.run({ include: [section] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } })
      return result.violations.flatMap((v) => v.nodes.map((n) => v.id + ' · ' + n.target.join(' ')))
    })
    expect(violations).toEqual([])
  })

  test(['at 1440 every tab fits: no scroll, no mark, no mask', scheme].join(' · '), async ({ page }, info) => {
    await open(page, scheme, 1440)
    for (const id of ['catalog.record-tabs.list', 'catalog.report-tabs.list', 'catalog.rtl-tabs.list']) {
      const at = await row(page.getByTestId(id))
      expect(at.overflows, id).toBe(false)
      expect([at.start, at.end], id).toEqual([false, false])
      expect(at.mask, id).toBe('none')
      expect(at.scrollLeft, id).toBe(0)
    }
    await page.getByTestId('catalog.record-tabs.list').scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('record-tabs-1440.png') })
  })
}

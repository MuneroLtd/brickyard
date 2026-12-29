// Split stacks when the main part would fall under half its width (Every Layout's Sidebar, P56): on a phone the side
// goes below main and both take the full width; on a wide page they sit side by side. The catalogue's app page
// (?page=shell) has a Split of a work list and a facts aside. On 29/11/26 it stayed side by side at 390 px with a
// ~100 px list, because .main's min-width: 0 overrode its min-inline-size: 50 % (the same property in a horizontal
// writing mode), so nothing ever made it wrap.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

for (const width of [320, 390, 1280]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['split stacks when main would be under half', width + 'px', scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'shell', test: '', brand: 'munero', theme: scheme }).toString())
      const side = page.getByRole('complementary', { name: 'Project facts' })
      await expect(side).toBeVisible()
      const g = await side.evaluate((el) => {
        const split = el.parentElement as HTMLElement
        const main = Array.from(split.children).find((c) => c !== el) as HTMLElement
        const r = (e: Element) => e.getBoundingClientRect()
        return { split: r(split).width, main: r(main), side: r(el), sideBasis: getComputedStyle(el).flexBasis }
      })
      const stacked = g.side.top >= g.main.bottom - 0.5
      if (stacked) {
        // Stacked: both full width.
        expect(Math.round(g.main.width)).toBe(Math.round(g.split))
        expect(Math.round(g.side.width)).toBe(Math.round(g.split))
      } else {
        // Side by side only while main keeps at least half the width.
        expect(g.main.width).toBeGreaterThanOrEqual(g.split / 2 - 0.5)
      }
      // A phone-wide split cannot hold main at half beside the side's basis, so it must stack.
      if (width <= 390) expect(stacked).toBe(true)
      if (width >= 1280) expect(stacked).toBe(false)
    })
  }
}

// Split sideSticky, on the app page with its page action (?page=shell&actions=…): split-tall, a pinned side
// taller than the window; split, one that fits; split-start, the side first. jsdom has no layout, so this is where the
// side is proved to stick only while side by side, the action (side-action) to stay on screen while the rest of the
// side (side-body) scrolls on its own, a named tab stop only while it overflows, and the wheel at the end of that scroll
// to move the page (no overscroll-behavior, UX review U1). Light and dark, three engines.
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

async function openSplit(page: Page, actions: 'split' | 'split-tall' | 'split-start', width: number, height: number, scheme: 'light' | 'dark') {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'shell', actions, test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page.getByTestId('shell.split')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

function sideState(page: Page) {
  return page.evaluate(() => {
    const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    const side = q('shell.split.side')
    const body = q('shell.split.side-body')
    const action = q('shell.split.side-action')
    const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    return {
      position: side ? getComputedStyle(side).position : '',
      inset: side ? parseFloat(getComputedStyle(side).top) : NaN,
      side: r(side),
      action: r(action),
      tabStop: body?.getAttribute('tabindex') ?? null,
      overflows: body ? body.scrollHeight - body.clientHeight > 1 : false,
      overscroll: body ? getComputedStyle(body).overscrollBehaviorY : '',
      height: innerHeight,
      scrollY,
    }
  })
}

for (const scheme of ['light', 'dark'] as const) {
  test(['sticky side taller than the window: held to it, the action on screen while the rest scrolls on its own', scheme].join(' · '), async ({ page }) => {
    await openSplit(page, 'split-tall', 1440, 600, scheme)
    await expect(page.getByTestId('shell.split')).toHaveAttribute('data-pinned')
    // Scrolled past the Split's top, so the side is stuck (before that it sits where the page puts it, its max-height
    // already the window less the two insets).
    await page.evaluate(() => {
      const split = document.querySelector('[data-testid="shell.split"]')
      if (split) scrollTo(0, split.getBoundingClientRect().top + scrollY + 40)
    })
    let s = await sideState(page)
    expect(s.scrollY).toBeGreaterThan(0)
    expect(s.position).toBe('sticky')
    // Held to the window: stuck at its top inset, its bottom inside the window.
    expect(s.side && Math.abs(s.side.top - s.inset) <= 0.5 && s.side.bottom <= s.height + 0.5).toBe(true)
    expect(s.action && s.action.top >= 0 && s.action.bottom <= s.height).toBe(true)
    expect(s.overflows).toBe(true)
    expect(s.tabStop).toBe('0')
    expect(s.overscroll).toBe('auto')
    await expect(page.getByRole('group', { name: 'Before you send' })).toHaveAttribute('data-testid', 'shell.split.side-body')
    // The side's scrolling part at its end: the action is still at the top of the side, on screen.
    await page.getByTestId('shell.split.side-body').evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    s = await sideState(page)
    expect(s.action && s.side && s.action.top >= s.side.top && s.action.top >= 0 && s.action.bottom <= s.height).toBe(true)
    // At the end of that scroll the wheel moves the page.
    await page.evaluate(() => scrollTo(0, 0))
    const body = page.getByTestId('shell.split.side-body')
    await body.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await body.hover()
    const before = await page.evaluate(() => scrollY)
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
    // axe on the Split: the scrolling part is focusable (scrollable-region-focusable) and named.
    await page.addScriptTag({ path: AXE })
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
      const split = document.querySelector('[data-testid="shell.split"]')
      if (!split) return ['no Split']
      const result = await axe.run({ include: [split] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, rules: { 'color-contrast-enhanced': { enabled: false } } })
      return result.violations.flatMap((v) => v.nodes.map((n) => v.id + ' · ' + n.target.join(' ')))
    })
    expect(violations).toEqual([])
  })

  test(['sticky side that fits: sticks, and its scrolling part is no tab stop', scheme].join(' · '), async ({ page }) => {
    await openSplit(page, 'split', 1440, 900, scheme)
    await expect(page.getByTestId('shell.split')).toHaveAttribute('data-pinned')
    const s = await sideState(page)
    expect(s.position).toBe('sticky')
    expect(s.overflows).toBe(false)
    expect(s.tabStop).toBeNull()
  })

  for (const actions of ['split', 'split-start'] as const) {
    test(['stacked never pins, and the side holds no action where the bar is rendered', actions, scheme].join(' · '), async ({ page }) => {
      await openSplit(page, actions, 390, 760, scheme)
      await expect(page.getByTestId('shell.split')).not.toHaveAttribute('data-pinned')
      await expect(page.getByTestId('shell.app.action-bar')).toBeVisible()
      await expect(page.getByTestId('shell.split.side-action')).toHaveCount(0)
      const s = await sideState(page)
      expect(s.position).toBe('static')
      expect(s.tabStop).toBeNull()
      const first = await page.getByTestId('shell.split').evaluate((el) => el.firstElementChild?.getAttribute('data-testid'))
      expect(first).toBe(actions === 'split-start' ? 'shell.split.side' : 'shell.split.main')
    })
  }
}

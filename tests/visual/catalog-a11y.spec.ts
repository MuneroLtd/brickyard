// The catalogue's accessibility fixes, in a real browser, light
// and dark, on a phone and a desktop:
// - nothing takes focus at load, so the first Tab is the skip link (WCAG 2.4.3, 2.4.1); the TypedConfirm body shown in
//   the page passes initialFocus="none" (it took focus 22,000 px down the page before);
// - a page link moves focus to the new view's main, and Back and Forward bring back the view the URL names, its
//   aria-current and title with it (2.4.3, 2.4.2, 3.2.3);
// - on a phone the Jump select moves focus to the chosen component's heading, so the next Tab starts there (2.4.3);
// - axe finds no WCAG 2.x A or AA violation on the components and stress pages, label-in-name (2.5.3, experimental
//   in axe so asked for by name) and landmarks ('region') included: a pending ToggleGroup's items are aria-disabled,
//   so their dimmed look is an inactive control's (1.4.3), and an item with a detail line is named by all it shows.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [390, 1440] as const

// `all` draws every component's examples; without it the page draws them as they come near the window, as a reader has it.
const open = async (page: Page, scheme: string, width: number, view = 'components', all = false) => {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme as 'light' | 'dark', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ ...(view === 'components' ? {} : { page: view }), ...(all ? { sections: 'all' } : {}), test: '', brand: 'munero', theme: scheme }).toString())
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

type Violation = { id: string; impact: string; nodes: { target: string[]; html: string; failureSummary?: string }[] }
const axeRun = async (page: Page): Promise<string[]> => {
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: Violation[] }> } }).axe
    // Nothing is left out: a disabled component marks itself inactive (a disabled Slider's group root is aria-disabled),
    // so axe applies the 1.4.3 exemption to its dimmed label and value itself.
    const ctx = document
    const tags = await axe.run(ctx, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    const named = await axe.run(ctx, { runOnly: { type: 'rule', values: ['label-content-name-mismatch'] } })
    // 'region' is a page-level rule: axe runs it only on the whole document.
    const region = await axe.run(document, { runOnly: { type: 'rule', values: ['region'] } })
    return [...tags.violations, ...named.violations, ...region.violations].map((v) => v.id + ' (' + v.impact + '): ' + v.nodes.slice(0, 5).map((n) => n.target.join(' ') + ' ' + n.html.slice(0, 160) + ' ' + (n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 200)).join(' | '))
  })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['catalogue: nothing takes focus at load; the first Tab is the skip link', scheme, width + 'px'].join(' · '), async ({ page }) => {
      await open(page, scheme, width, 'components', true)
      await expect(page.locator('#typedconfirm')).toBeAttached()
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    })

    test(['catalogue: a page link moves focus to the view; Back and Forward restore the view', scheme, width + 'px'].join(' · '), async ({ page }) => {
      await open(page, scheme, width)
      const nav = page.getByRole('navigation', { name: 'Catalogue pages' })
      await nav.getByRole('link', { name: 'Dashboard' }).click()
      await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
      await expect(page).toHaveTitle('Brickyard · dashboard')
      await expect(page.locator('#main')).toBeFocused()
      await page.goBack()
      await expect(page).toHaveURL(/\/\?test=/)
      await expect(nav.getByRole('link', { name: 'Every state' })).toHaveAttribute('aria-current', 'page')
      await expect(nav.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
      await expect(page).toHaveTitle('Brickyard · catalogue')
      await expect(page.getByRole('heading', { level: 1, name: 'Catalogue', exact: true })).toBeVisible()
      await expect(page.locator('#main')).toBeFocused()
      await page.goForward()
      await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
      await expect(page).toHaveTitle('Brickyard · dashboard')
    })

    test(['catalogue and stress page: axe finds no WCAG A/AA, label-in-name or region violation', scheme, width + 'px'].join(' · '), async ({ page }) => {
      test.setTimeout(240_000)
      await open(page, scheme, width, 'components', true)
      // The pending ToggleGroup (the state axe flagged): its items are inactive while it is busy.
      const busy = page.locator('#togglegroup [role="toolbar"][aria-busy="true"]').first()
      await expect(busy).toBeAttached()
      for (const b of await busy.getByRole('button').all()) await expect(b).toHaveAttribute('aria-disabled', 'true')
      expect(await axeRun(page)).toEqual([])
      await open(page, scheme, width, 'stress')
      expect(await axeRun(page)).toEqual([])
    })
  }

  test(['catalogue on a phone: the Jump select moves focus to the chosen component', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, 390)
    const jump = page.getByRole('navigation', { name: 'Jump to a component' })
    await jump.getByRole('button', { name: /Jump to a component/ }).click()
    await page.getByRole('option', { name: 'AppShell', exact: true }).click()
    await expect(page.locator('#appshell-h')).toBeFocused()
    await expect(page).toHaveURL(/#appshell$/)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('#appshell')))).toBe(true)
  })

  test(['catalogue: components are drawn as they come near, and the page holds still when one above is drawn', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, 390)
    const drawn = () => page.locator('section.component .stage').count()
    const all = await page.locator('section.component').count()
    expect(await drawn()).toBeLessThan(all / 4)
    await page.evaluate(() => (window.location.hash = '#dialog'))
    await expect(page.locator('#dialog .stage')).toBeAttached()
    // The section just above comes within reach of the window, is drawn, and the one being read stays where it is.
    const before = page.locator('section.component:has(+ section#dialog)')
    // WebKit's first frames in a cold browser took up to 14 s here (27/12/26), and nothing is reported near before one.
    await expect(before.locator('.stage')).toBeAttached({ timeout: 40_000 })
    await expect.poll(() => page.locator('#dialog').evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top)))).toBeLessThanOrEqual(24)
    expect(await drawn()).toBeLessThan(all / 2)
  })
}

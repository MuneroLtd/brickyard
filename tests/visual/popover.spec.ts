// Every Popover on the catalogue's components and stress pages, opened, passes axe in a real browser, with the
// page-level rule the component tests switch off included: 'region' (all content inside a landmark, or inside the
// dialog). An open Popover is a live part of an app's page, so a part of it outside every landmark fails that page.
// On 29/11/26 the panel around the dialog carried the trigger's id as aria-labelledby (React Aria's DialogTrigger
// hands it to the Popover for a Popover that is itself the dialog), so axe counted the panel as named content outside
// any landmark. The rules run on the open Popover's top-level node (body's child); 'region' runs on the whole page.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
// Each page with the sections that hold Popovers: the Popover's own and the AppBar's (a switcher and an account menu).
const PAGES = { components: '#popover, #appbar', stress: '#stress-popover, #stress-appbar' } as const
const SCHEMES = ['light', 'dark'] as const
// The open Popover: React Aria marks the panel with the trigger kind; Dialog and Drawer are modals, not popovers.
const OPEN = '[data-trigger="DialogTrigger"]'

async function auditOpenPopover(page: Page): Promise<string[]> {
  return page.evaluate(async (open) => {
    const panel = document.querySelector(open)
    if (!panel) return ['no open popover']
    let top: Element = panel
    while (top.parentElement && top.parentElement !== document.body) top = top.parentElement
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
    const result = await axe.run(
      { include: [top] },
      { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } },
    )
    // 'region' is a page-level rule: axe runs it only on the whole document, so it gets its own run.
    const page = await axe.run(document, { runOnly: { type: 'rule', values: ['region'] } })
    return [...result.violations, ...page.violations].flatMap((v) => v.nodes.map((n) => v.id + ' · ' + n.target.join(' ')))
  }, OPEN)
}

for (const [pageId, sections] of Object.entries(PAGES)) {
  for (const scheme of SCHEMES) {
    test(['open popovers pass axe incl. region', pageId, scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: pageId, test: '', brand: 'munero', theme: scheme }).toString())
      await page.locator('main, [data-testid$=".page"]').first().waitFor()
      await page.addScriptTag({ path: AXE })
      // Number the triggers once: a locator by state would re-resolve to another button as states change.
      const count = await page
        .locator(sections)
        .locator('button[aria-expanded]')
        .evaluateAll((buttons) => buttons.map((b, i) => b.setAttribute('data-audit-trigger', String(i))).length)
      let audited = 0
      const problems: string[] = []
      for (let i = 0; i < count; i += 1) {
        const trigger = page.locator(`[data-audit-trigger="${i}"]`)
        if (!(await trigger.isVisible())) continue
        await trigger.click()
        // Every disclosure trigger in these sections opens a Popover. The wait is long because the suite shares a
        // busy test host: a slow engine opens it late, never not at all.
        await expect(page.locator(OPEN)).toHaveCount(1, { timeout: 30_000 })
        audited += 1
        const label = (await trigger.getAttribute('aria-label')) ?? (await trigger.innerText()).replace(/\s+/g, ' ').slice(0, 60)
        for (const p of await auditOpenPopover(page)) problems.push(label + ' · ' + p)
        await page.keyboard.press('Escape')
        await expect(page.locator(OPEN)).toHaveCount(0, { timeout: 30_000 })
        await expect(page.locator('[role="dialog"]')).toHaveCount(0)
      }
      // The check has to see popovers: a page where none opened proves nothing.
      expect(audited).toBeGreaterThan(0)
      expect(problems).toEqual([])
    })
  }
}

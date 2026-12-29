// The site suite's axe step (site-pages.ts, axeViolations) judges each target-size report again with the target in
// view. These page-built cases prove both halves on a page that needs no site: a 44 px link that
// sits under a sticky bottom bar at load is reported by axe's own run (dequelabs/axe-core#3720, the precondition) and
// not by axeViolations; a link under 24 px beside another is reported by both, so the second look never hides a real
// failure.
import { expect, test } from '@playwright/test'
import { createRequire } from 'node:module'
import { axeViolations } from './site-pages'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const PAGE = (body: string) => `<!doctype html><html lang="en"><head><title>Targets</title>
<style>
  body { margin: 0; font: 16px/1.5 sans-serif; color: #111; background: #fff; }
  main { padding: 16px; }
  h1 { margin: 0; font-size: 24px; line-height: 32px; }
  .big { display: inline-flex; align-items: center; min-width: 44px; min-height: 44px; }
  .small { display: inline-block; width: 12px; height: 12px; overflow: hidden; font-size: 8px; }
  .bar { position: sticky; bottom: 0; height: 64px; background: #eee; }
  .bar .big { display: flex; width: 100%; height: 64px; }
</style></head><body><main><h1>Targets</h1>${body}</main>
<nav class="bar" aria-label="Tabs"><a class="big" href="#home">Home</a></nav></body></html>`

/** axe's own target-size verdicts, with no second look: the targets of its violations. */
async function rawTargetSize(page: import('@playwright/test').Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: { nodes: { target: string[] }[] }[] }> } }).axe
    const r = await axe.run(document, { runOnly: { type: 'rule', values: ['target-size'] } })
    return r.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))
  })
}

test.describe('axeViolations: target-size judged in view', () => {
  test.use({ viewport: { width: 320, height: 400 } })

  test('a 44 px link under a sticky bottom bar at load is reported by axe alone, not by axeViolations', async ({ page }) => {
    // At load the bar and its one tab run from 336 to 400 px; the link runs from 318 to 362, so only its top 18 px
    // show above the tab, as the on-this-page link under the site's tab bar did at 320 px (probe, 18/12/26:
    // "partially obscured", related node the bar's Start tab). The rest of the page follows, so it can scroll clear.
    await page.setContent(PAGE('<div style="height: 270px"></div><a class="big" id="under" href="#a">Recent changes</a><div style="height: 900px"></div>'))
    expect(await rawTargetSize(page), 'precondition: axe reports the link under the bar').toContain('#under')
    expect((await axeViolations(page)).filter((l) => l.startsWith('target-size'))).toEqual([])
    expect(await page.evaluate(() => window.scrollY), 'the scroll position is put back').toBe(0)
  })

  test('a link under 24 px beside another is reported by both', async ({ page }) => {
    await page.setContent(PAGE('<p><a class="small" id="one" href="#1">one</a><a class="small" id="two" href="#2">two</a></p><div style="height: 900px"></div>'))
    expect(await rawTargetSize(page), 'precondition: axe reports the small links').toEqual(expect.arrayContaining(['#one']))
    const lines = (await axeViolations(page)).filter((l) => l.startsWith('target-size'))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('#one')
  })
})

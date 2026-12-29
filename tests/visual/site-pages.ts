// What the site specs (site.spec.ts, site-routes.spec.ts, site-search.spec.ts) share: where the built site is served
// (playwright.config.ts), every route it has, and axe at WCAG 2.2 A, AA and AAA.
//
// The routes are derived, never listed by hand: the components from index.json and the guides and docs from
// apps/site/src/docs/sources.ts, the same two sources the route table (apps/site/src/routes.tsx) reads. A hand list
// went stale once already (it missed /docs/overview/ and /docs/contributing/); site-routes.spec.ts also holds this
// list equal to the pages the build wrote, so a route added to the table without reaching here fails there.
import { createRequire } from 'node:module'
import type { Page } from '@playwright/test'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from '../../apps/site/src/docs/sources'
import { EXAMPLES, examplePath } from '../../apps/site/src/examples'

export const SITE = 'http://127.0.0.1:5196'

const INDEX = createRequire(import.meta.url)('../../index.json') as { components: { name: string }[] }

/** Every component's slug, as routes.tsx builds its path. */
export const SLUGS: readonly string[] = INDEX.components.map((c) => c.name.toLowerCase())

/** Every page of the site at its path, in the route table's order. The not-found page is NOT_FOUND below. */
export const ROUTES: readonly string[] = [
  '/',
  ...GUIDE_SOURCES.map((d) => d.path),
  '/components/',
  ...SLUGS.map((s) => `/components/${s}/`),
  '/examples/',
  ...EXAMPLES.map((e) => examplePath(e.id)),
  '/docs/',
  ...DOC_SOURCES.map((d) => d.path),
  '/accessibility/',
  CHANGELOG_SOURCE.path,
]

/** The file the host answers any unknown address with (nginx error_page): the not-found page, in the shell. */
export const NOT_FOUND = '/404.html'

export const WIDTHS = [320, 390, 1440] as const
export const SCHEMES = ['light', 'dark'] as const

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/**
 * axe's violations on the whole document at WCAG 2.0, 2.1 and 2.2 A, AA and AAA, one line per rule.
 *
 * target-size stays on, with each target it reports judged again in view: axe treats position: sticky as relative
 * (dequelabs/axe-core#3720, open), so a link that happens to sit under AppShell's sticky tab bar at load is reported
 * as obscured though focus and scroll-padding bring it clear (AppShell README, Accessibility; tests/visual/audit.ts).
 * Each reported target is scrolled to the middle of the window, clear of both sticky bars, and axe's target-size rule
 * runs on it alone, as input-target.spec.ts does; it stays a violation if it fails there too, so a target that is
 * small, or crowded by a neighbour, is still reported. The page's scroll position is put back afterwards.
 */
export async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    type Violation = { id: string; nodes: { target: string[] }[] }
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: Violation[] }> } }).axe
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    const [x, y] = [window.scrollX, window.scrollY]
    const lines: string[] = []
    for (const v of r.violations) {
      let nodes = v.nodes
      if (v.id === 'target-size') {
        const kept: Violation['nodes'] = []
        for (const n of nodes) {
          // A one-part target is a selector in this document (more parts would lead into a frame or a shadow root).
          const el = n.target.length === 1 ? document.querySelector(n.target[0] ?? '') : null
          if (!el) {
            kept.push(n)
            continue
          }
          el.scrollIntoView({ block: 'center', inline: 'nearest' })
          const again = await axe.run({ include: [n.target] }, { runOnly: { type: 'rule', values: ['target-size'] } })
          if (again.violations.length) kept.push(n)
        }
        window.scrollTo(x, y)
        nodes = kept
      }
      if (nodes.length) lines.push(v.id + ': ' + nodes.map((n) => n.target.join(' ')).join(', '))
    }
    return lines
  })
}

/**
 * Waits until the page is hydrated and idle: the static HTML shows first, and focus rings, ?theme= and the search
 * Drawer come with hydration. data-search="ready" (SiteActions.tsx) is set once the page is hydrated and idle.
 */
export async function hydrated(page: Page): Promise<void> {
  await page.locator('[data-search="ready"]').first().waitFor({ state: 'attached' })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** The largest screenshot Firefox and WebKit take, in device pixels a side (Playwright refuses a larger one). */
export const SHOT_LIMIT = 32_767

/**
 * A page `height` CSS px tall cut into slices top to bottom, each at most SHOT_LIMIT device pixels tall at `scale`
 * device pixels per CSS px, for screenshots that between them hold the whole page.
 */
export function shotSlices(height: number, scale: number, limit = SHOT_LIMIT): { y: number; height: number }[] {
  const step = Math.floor(limit / scale)
  const slices: { y: number; height: number }[] = []
  for (let y = 0; y < height; y += step) slices.push({ y, height: Math.min(step, height - y) })
  return slices
}

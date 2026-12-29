// Every component on the stress page, in every scheme, width and direction, and under the WCAG stress conditions:
// 200% zoom, 1.4.12 text spacing and forced colours. Harbour, the example of an app's own theme, is measured at the
// narrowest and the widest. Failures are fixed in the components, never here.
import { writeFile } from 'node:fs/promises'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { audit, type AuditOptions, pageOverflow, type Problem, proseTwins } from './audit'
import { TEXT_SPACING } from './conditions'
import { expectFirstRender } from './first-render'

const THEMES = ['munero', 'harbour'] as const
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 768, 1024, 1440] as const
const DIRS = ['ltr', 'rtl'] as const
// WCAG 2.5.5 Target Size (Enhanced), AAA.
const MIN_TARGET = 44

interface Run {
  readonly theme: (typeof THEMES)[number]
  readonly scheme: (typeof SCHEMES)[number]
  readonly width: number
  readonly height: number
  readonly dir: (typeof DIRS)[number]
  readonly mode: 'plain' | 'text spacing' | 'zoom 200%' | 'forced colours'
}

const runs: Run[] = []
for (const dir of DIRS) for (const scheme of SCHEMES) for (const width of [320, 1440]) runs.push({ theme: 'harbour', scheme, width, height: 900, dir, mode: 'plain' })
for (const theme of ['munero'] as const) {
  for (const dir of DIRS) {
    for (const scheme of SCHEMES) for (const width of WIDTHS) runs.push({ theme, scheme, width, height: 900, dir, mode: 'plain' })
    // 1.4.12 text spacing at every width (light; the scheme does not change geometry).
    for (const width of WIDTHS) runs.push({ theme, scheme: 'light', width, height: 900, dir, mode: 'text spacing' })
    // 200% zoom of a 1280 x 800 window lays out in 640 x 400 CSS px (Understanding 1.4.10: zoom shrinks the
    // viewport in CSS pixels; 1280 at 400% is the 320 px reflow width, already in WIDTHS).
    runs.push({ theme, scheme: 'light', width: 640, height: 400, dir, mode: 'zoom 200%' })
    // Forced colours (Windows contrast themes) with a light and a dark system palette, phone and desktop.
    for (const scheme of SCHEMES) for (const width of [320, 1024]) runs.push({ theme, scheme, width, height: 900, dir, mode: 'forced colours' })
  }
}

const fmt = (ps: readonly Problem[]) => ps.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail).join('\n')

/** The stress page as the run asks for it: all of it, or only the components named. */
async function open(page: Page, r: Run, project: string, only?: readonly string[]) {
  await page.setViewportSize({ width: r.width, height: r.height })
  await page.emulateMedia({ colorScheme: r.scheme, forcedColors: r.mode === 'forced colours' ? 'active' : 'none', reducedMotion: 'reduce' })
  const q = new URLSearchParams({ page: 'stress', test: '', brand: r.theme, theme: r.scheme })
  if (r.dir === 'rtl') q.set('dir', 'rtl')
  if (only) q.set('only', only.join(','))
  await page.goto('./?' + q.toString())
  await expectFirstRender(page, 'stress.page', project)
  if (r.mode === 'text spacing') await page.addStyleTag({ content: TEXT_SPACING })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  if (r.dir === 'rtl') await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  else await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl')
  // Show every error state: submit each stress form empty.
  for (const submit of await page.locator('[data-press-demo] button[type=submit]').all()) await submit.click()
  // Park the pointer off the content, so no hover style is left on whatever the last click left it over.
  await page.mouse.move(0, 0)
  // Keyboard modality, so :focus-visible and React Aria's data-focus-visible draw the rings the audit measures
  // (React Aria ignores modifier keys, so a real Tab).
  await page.keyboard.press('Tab')
}

// On the page that holds every component, headless WebKit takes 2 to 5.5 s to open one overlay (measured 27/12/26), so most
// open on the small page. A case takes 4.5 to 6 minutes there with four workers (28/12/26).
const OVERLAY = { timeout: 30_000 }
const WHOLE_PAGE = 1_500_000

const DEMO = '[data-overlay-demo]'
const ON_THE_WHOLE_PAGE = ['dialog', 'drawer', 'menu'] as const

/** Opens a demo's overlay from the keyboard, audits what opened (portalled to <body>) and closes it. */
async function openAndAudit(page: Page, demo: Locator, project: string): Promise<Problem[]> {
  const popup = demo.locator('[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded]')
  const box = demo.locator('input[role=combobox]')
  const isCombobox = (await box.count()) > 0
  const trigger = isCombobox ? box : (await popup.count()) ? popup.last() : demo.locator('button').first()
  // Scrolled there first, and the scroll over: an open list closes when the page scrolls.
  await trigger.scrollIntoViewIfNeeded()
  const where = await demo.evaluate((d) => (d.closest('[data-testid^="stress."]')?.getAttribute('data-testid') ?? '') + ' [' + (d.closest('figure')?.querySelector('figcaption')?.textContent ?? '') + ']')
  await trigger.focus()
  await expect(trigger, `${where}: focus is on its control`).toBeFocused(OVERLAY)
  // A tooltip opens on focus from the keyboard. WebKit reports a mouse move when the page scrolls under the pointer, and
  // focus() after one counts as the mouse's: so the focus leaves with Shift+Tab and comes back with Tab.
  if (where.startsWith('stress.tooltip')) {
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(trigger, `${where}: Tab comes back to its control`).toBeFocused()
  } else await page.keyboard.press(isCombobox ? 'ArrowDown' : 'Enter')
  // A toast is a group in its region, and stays until it is closed.
  const layer = 'body > :not(#root):not(script):not(style)'
  const overlay = page.locator(['[role=dialog]', '[role=listbox]', '[role=tooltip]', '[class*="Toast-toast"]'].map((kind) => layer + ' ' + kind).join(', ')).first()
  await expect(overlay, `${where}: opens`).toBeVisible(OVERLAY)
  const t0 = Date.now()
  const found = await page.evaluate(audit, { roots: [layer], focus: true, minTarget: MIN_TARGET })
  if (process.env.VISUAL_TIMING) console.log(project, where, Date.now() - t0, 'ms')
  const closeToast = page.locator(layer + ' [class*="Toast-toast"] button').last()
  if (await closeToast.count()) await closeToast.press('Enter')
  else await page.keyboard.press('Escape')
  await expect(overlay, `${where}: closes`).toBeHidden(OVERLAY)
  // It gives focus back in a frame of its own, which may come late: the next one opens only after that.
  await expect(trigger, `${where}: focus comes back to its control`).toBeFocused(OVERLAY)
  // And it stays there: focus given back and then lost is a fault too, seen within two frames.
  const stays = await trigger.evaluate((el) => new Promise<boolean>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(el === document.activeElement)))))
  expect(stays, `${where}: focus stays on its control`).toBe(true)
  return found.map((p) => ({ ...p, where: where + ' overlay → ' + p.where.replace(/^overlay /, '') }))
}

for (const r of runs) {
  const name = [r.theme, r.scheme, r.width + 'px', r.dir, r.mode].join(' · ')
  test(name, async ({ page }, info) => {
    test.setTimeout(WHOLE_PAGE)
    await open(page, r, info.project.name)
    if (r.mode === 'forced colours') {
      const active = await page.evaluate(() => matchMedia('(forced-colors: active)').matches)
      test.skip(!active, info.project.name + ' cannot emulate forced-colors (Playwright emulateMedia forcedColors)')
    }

    const problems: Problem[] = []
    const page0 = await page.evaluate(pageOverflow)
    if (page0) problems.push({ check: 'page-overflow', where: 'document', detail: page0 })
    const main: AuditOptions = { roots: ['[data-testid="stress.page"]'], frame: '.cell-body', focus: true, minTarget: MIN_TARGET, forcedColors: r.mode === 'forced colours' }
    const t0 = Date.now()
    problems.push(...(await page.evaluate(audit, main)))
    if (process.env.VISUAL_TIMING) console.log(info.project.name, 'main audit', Date.now() - t0, 'ms')
    problems.push(...(await page.evaluate(proseTwins)))

    // One dialog, one drawer and one menu open here, over a page that holds everything. All of them open on a page that
    // holds only the components with an overlay.
    const holders = await page.locator('section:has([data-overlay-demo])').evaluateAll((all) => all.map((section) => section.id.replace('stress-', '')))
    expect(holders).toEqual(expect.arrayContaining([...ON_THE_WHOLE_PAGE]))
    for (const name of ON_THE_WHOLE_PAGE) problems.push(...(await openAndAudit(page, page.locator(`#stress-${name} [data-overlay-demo]`).first(), info.project.name)))
    const all = await page.locator(DEMO).count()
    await open(page, r, info.project.name, holders)
    const demos = page.locator(DEMO)
    expect(await demos.count(), 'every overlay is on the small page').toBe(all)
    for (let i = 0; i < all; i += 1) problems.push(...(await openAndAudit(page, demos.nth(i), info.project.name)))

    const unique = [...new Map(problems.map((p) => [p.check + p.where + p.detail, p])).values()]
    if (unique.length) {
      const path = info.outputPath('problems.txt')
      await writeFile(path, fmt(unique) + '\n')
      await info.attach('problems.txt', { path, contentType: 'text/plain' })
    }
    expect(unique.length, fmt(unique)).toBe(0)
  })
}

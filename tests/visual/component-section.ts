// One component's section of the catalogue, alone on its page (?filter=<name>), in the view a spec asks for, and the
// checks every component's own spec makes there: nothing cut, covered or under 44 px, a focus ring that shows, and no
// sideways scroll. stress.spec.ts makes the same checks on content that breaks layouts.
import { expect, type Page } from '@playwright/test'
import { audit, pageOverflow } from './audit'
import { FIRST_RENDER_MS } from './first-render'

export interface View {
  readonly width: 320 | 390 | 1440
  readonly scheme: 'light' | 'dark'
  readonly dir?: 'ltr' | 'rtl'
  readonly forced?: boolean
  /** Let motion run: no test mode and no reduced motion. */
  readonly motion?: boolean
}

/** Every width in both schemes, and both schemes right to left at 390. */
export const VIEWS: readonly View[] = [
  ...([320, 390, 1440] as const).flatMap((width) => (['light', 'dark'] as const).map((scheme) => ({ width, scheme }))),
  { width: 390, scheme: 'light', dir: 'rtl' },
  { width: 390, scheme: 'dark', dir: 'rtl' },
]

export const viewName = (v: View): string => [v.scheme, v.width + 'px', ...(v.dir === 'rtl' ? ['rtl'] : [])].join(' · ')

export async function openSection(page: Page, name: string, view: View): Promise<void> {
  await page.setViewportSize({ width: view.width, height: view.width === 1440 ? 900 : 844 })
  await page.emulateMedia({ colorScheme: view.scheme, forcedColors: view.forced ? 'active' : 'none', reducedMotion: view.motion ? 'no-preference' : 'reduce' })
  const query = new URLSearchParams({ page: 'components', brand: 'munero', theme: view.scheme, filter: name })
  if (!view.motion) query.set('test', '')
  await page.goto('./?' + query.toString())
  await expect(page.locator('#' + name.toLowerCase())).toBeVisible({ timeout: FIRST_RENDER_MS })
  await page.evaluate((dir) => {
    document.documentElement.dir = dir
    return document.fonts.ready.then(() => undefined)
  }, view.dir ?? 'ltr')
}

/** The visual audit of the section's stage, focus rings included, and the page's width. */
export async function expectSound(page: Page, name: string, view: View): Promise<void> {
  await page.mouse.move(0, 0)
  const problems = await page.evaluate(audit, { roots: ['#' + name.toLowerCase()], focus: true, minTarget: 44, forcedColors: view.forced === true })
  expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
  expect(await page.evaluate(pageOverflow), 'sideways scroll').toBeNull()
}

// The first wait after page.goto on a catalogue page: React mounts the whole page in one render, so this wait is
// where the page's render time is spent, and it grows with the page and with the host's load.
import { expect, type Page } from '@playwright/test'

/**
 * Budget for a page's first render. Measured on a 16-core host for the stress page in WebKit, the whole webkit
 * stress project with VISUAL_TIMING=1 (80 runs, load average 30-40, the load of the in-depth run that flaked):
 * min 6.7 s, median 12.2 s, p90 16.1 s, max 19.6 s. Expect's default 5 s was below every one of them; it passed only
 * while WebKit's main thread was busy rendering and so could not answer the poll, and failed when the timer ran out
 * first. Three times the slowest measured render, so a busy host passes and a page that never renders still fails
 * within a minute rather than at the 10-minute test timeout.
 */
export const FIRST_RENDER_MS = 60_000

/** Waits for the element with testId (the page's root) to be visible after a goto; VISUAL_TIMING=1 logs how long. */
export async function expectFirstRender(page: Page, testId: string, project: string) {
  const t0 = Date.now()
  await expect(page.getByTestId(testId), 'first render of ' + testId).toBeVisible({ timeout: FIRST_RENDER_MS })
  if (process.env.VISUAL_TIMING) console.log(project, 'first render', testId, Date.now() - t0, 'ms')
}

// The deployed site, as its visitors get it: the landing page (/) and the catalogue (/components/) on the live URL, in
// light and dark (the visitor's own colour scheme: no ?theme=), at 320, 390 and 1440 px. Neither page scrolls sideways
// (1.4.10), each really renders in the scheme asked for, the version figure each shows is the release (this checkout's
// package.json version, which the served components/index.json must also say), nothing the page requests from the site
// fails, and a screenshot of each is attached to the run.
//
// It reads a deployed site, not this checkout's build, so it runs only when SITE_LIVE_URL names one:
//   SITE_LIVE_URL=https://brickyard.munero.co.uk npx playwright test -c tests/visual/playwright.config.ts site-live --project=chromium
// Without SITE_LIVE_URL every test here is skipped: the rest of the suite proves the build (site.spec.ts, pages.spec.ts).
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pageOverflow } from './audit'
import { FIRST_RENDER_MS } from './first-render'

const LIVE = (process.env.SITE_LIVE_URL ?? '').replace(/\/+$/, '')
const { version } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../package.json'), 'utf8')) as { version: string }
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const

interface LivePage {
  id: string
  path: string
  /** The element whose appearance means React has rendered the page. */
  ready: string
  /** Asserts the version figure the page shows. */
  version: (page: Page) => Promise<void>
}

const PAGES: LivePage[] = [
  {
    id: 'landing',
    path: '/',
    ready: 'site.shell',
    version: async (page) => {
      const release = page.getByTestId('site.whats-new').getByRole('link')
      await expect(release, 'the release line').toHaveText('What changed in version ' + version)
      await expect(release).toBeVisible()
    },
  },
  {
    id: 'catalogue',
    path: '/catalogue/',
    ready: 'catalog.pages',
    version: async (page) => {
      const served = (await (await page.request.get(new URL('index.json', page.url()).href)).json()) as { version: string }
      expect(served.version, 'the index the catalogue serves').toBe(version)
    },
  },
]

/** Waits for the page's root, and when it does not come says which state the page is in, quoting what it shows. */
async function waitForLivePage(page: Page, testId: string) {
  try {
    await page.getByTestId(testId).first().waitFor({ state: 'visible', timeout: FIRST_RENDER_MS })
  } catch {
    const body = (await page.locator('body').innerText()).trim().slice(0, 300)
    const state = body === '' ? 'blank (the script did not render)' : /404|not found|bad gateway|forbidden|sign in|log in/i.test(body) ? 'error or sign-in page' : 'unknown'
    throw new Error('page not ready: ' + testId + ' never appeared; state: ' + state + '; title: ' + (await page.title()) + '; body: ' + body)
  }
}

/** Relative luminance (0 black, 1 white) of the colour painted behind the element: the first opaque background up the tree. */
function backdropLuminance(el: Element): number {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('no 2d canvas')
  // Start from the canvas colour of the scheme in use, then paint each background from the root down to the element.
  ctx.fillStyle = matchMedia('(prefers-color-scheme: dark)').matches ? '#000' : '#fff'
  ctx.fillRect(0, 0, 1, 1)
  const chain: Element[] = []
  for (let n: Element | null = el; n; n = n.parentElement) chain.unshift(n)
  for (const n of chain) {
    ctx.fillStyle = getComputedStyle(n).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
  }
  const [r = 0, g = 0, b = 0] = Array.from(ctx.getImageData(0, 0, 1, 1).data).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test.describe('the live site', () => {
  test.skip(LIVE === '', 'SITE_LIVE_URL is not set: this spec reads a deployed site, not this build')

  test('the served index says the release', async ({ request }) => {
    const res = await request.get(LIVE + '/components/index.json')
    expect(res.status()).toBe(200)
    expect(((await res.json()) as { version: string }).version).toBe(version)
  })

  for (const live of PAGES) {
    for (const scheme of SCHEMES) {
      for (const width of WIDTHS) {
        test(['live', live.id, scheme, width + 'px'].join(' · '), async ({ browser, browserName }, testInfo) => {
          const phone = width < 600 && browserName !== 'firefox'
          const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
          const page = await context.newPage()
          // What a visitor would see go wrong without the layout changing: a failed request to the site, a script error.
          const failed: string[] = []
          const errors: string[] = []
          page.on('response', (r) => {
            if (r.url().startsWith(LIVE) && r.status() >= 400) failed.push(r.status() + ' ' + r.url())
          })
          page.on('requestfailed', (r) => {
            if (r.url().startsWith(LIVE)) failed.push((r.failure()?.errorText ?? 'failed') + ' ' + r.url())
          })
          page.on('pageerror', (e) => errors.push(e.message))
          page.on('console', (m) => {
            if (m.type() === 'error') errors.push(m.text())
          })

          const res = await page.goto(LIVE + live.path)
          expect(res?.status(), live.path).toBe(200)
          await waitForLivePage(page, live.ready)
          await page.evaluate(() => document.fonts.ready.then(() => undefined))

          // The page is there, not only its frame: its headline and more than a screen of content.
          await expect(page.locator('h1').first()).toBeVisible()
          expect(await page.locator('h1').first().innerText()).not.toBe('')
          expect(await page.locator('#main').evaluate((el) => (el as HTMLElement).innerText.length), 'text in main').toBeGreaterThan(400)

          // The viewport is the width asked for (a phone's layout viewport, not a desktop one scaled down), and the page fits it.
          expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width)
          expect(await page.evaluate(pageOverflow)).toBeNull()

          // It renders in the scheme asked for: a light backdrop in light, a dark one in dark.
          expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(scheme === 'dark')
          const backdrop = await page.locator('h1').first().evaluate(backdropLuminance)
          if (scheme === 'dark') expect(backdrop, 'backdrop luminance in dark').toBeLessThan(0.1)
          else expect(backdrop, 'backdrop luminance in light').toBeGreaterThan(0.7)

          await live.version(page)

          const shot = testInfo.outputPath(['live', live.id, scheme, String(width)].join('-') + '.png')
          await page.screenshot({ path: shot, animations: 'disabled' })
          await testInfo.attach(path.basename(shot), { path: shot, contentType: 'image/png' })

          expect(failed, 'requests to the site that failed').toEqual([])
          expect(errors, 'script and console errors').toEqual([])
          await context.close()
        })
      }
    }
  }
})

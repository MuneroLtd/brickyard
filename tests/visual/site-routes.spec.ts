// The site's routes on the built site (apps/site, served on its own port by playwright.config.ts). Every
// route answers 200 with its main content in the HTML before any JavaScript runs (the browser here runs none), inside
// the one shell: the skip link first, the banner, the site navigation, one main holding the h1. An unknown path is a
// 404 carrying the not-found page. Every address the old one-page catalogue answered at /components/ lands on
// its new path once the page runs.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'
import { ROUTES, SITE, SLUGS } from './site-pages'

// The built site the server serves (playwright.config.ts builds it before any test runs).
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps/site/dist')

// Every page the build wrote, as the path it is served at: each index.html, by its folder.
function builtPages(dir = DIST, at = '/'): string[] {
  const out: string[] = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...builtPages(path.join(dir, e.name), `${at}${e.name}/`))
    else if (e.name === 'index.html') out.push(at)
  }
  return out
}

// The suite's route list (site-pages.ts, which site.spec.ts's matrix walks) is every page the build wrote, no more
// and no less: a page added to the route table that the suite does not know fails here.
test('the suite covers every page the build wrote', () => {
  expect(builtPages().sort()).toEqual([...ROUTES].sort())
})

test.describe('every route is static HTML', () => {
  test.use({ javaScriptEnabled: false })

  test('each route answers 200 with its content, in the shell, with no JavaScript', async ({ page }) => {
    const titles = new Set<string>()
    for (const route of ROUTES) {
      const res = await page.goto(SITE + route)
      expect(res?.status(), route).toBe(200)
      const main = page.getByRole('main')
      await expect(main, route).toHaveCount(1)
      await expect(main.getByRole('heading', { level: 1 }), route).toHaveCount(1)
      await expect(page.getByRole('navigation', { name: 'Site' }), route).toBeVisible()
      await expect(page.getByRole('banner'), route).toBeVisible()
      // The skip link is the first thing a keyboard reaches and goes to main.
      const skip = page.getByRole('link', { name: 'Skip to content' })
      await expect(skip, route).toHaveCount(1)
      const target = (await skip.getAttribute('href'))?.slice(1) ?? ''
      await expect(main, route).toHaveAttribute('id', target)
      expect(await page.evaluate(() => document.querySelector('a[href]')?.textContent), route).toBe('Skip to content')
      expect((await main.innerText()).length, route).toBeGreaterThan(200)
      titles.add(await page.title())
    }
    expect(titles.size, 'every page its own title').toBe(ROUTES.length)
  })

  test('an unknown path is a 404 with the not-found page', async ({ page, request }) => {
    expect((await request.get(SITE + '/no-such-page/')).status()).toBe(404)
    expect((await request.get(SITE + '/components/no-such-component/')).status()).toBe(404)
    // The file the host answers a 404 with (nginx error_page) is the not-found page, in the shell.
    const res = await page.goto(SITE + '/404.html')
    expect(res?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })
})

// An old address lands by a second navigation: /components/'s inline script runs location.replace before anything paints
// (apps/site/src/redirect.ts). Each case waits for that navigation to commit at the new address, which Playwright sees
// from the browser's own navigation events. Not toHaveURL: with a string it reads document.location.href inside the
// page, so it has nothing to read until the new page's HTML has parsed and Playwright's script is set up in it. With the
// renderer's CPU throttled 30 times that came 2.5 to 5 s after the redirect committed, and toHaveURL missed 7 of 8
// redirects within expect's 5 s, as 'Received: ""' (nothing read, not an empty address), as the full three-engine run
// did twice on a loaded host. The commit itself came within 2 s of goto at that throttle. The address must be equal,
// so a predicate: waitForURL reads a string as a glob, where "?" and "{" are not literal.
const lands = (page: Page, to: string) => page.waitForURL((url) => url.href === SITE + to, { waitUntil: 'commit', timeout: 5_000 })

test.describe('old addresses redirect', () => {
  const OLD: readonly (readonly [string, string])[] = [
    ['/components/#tag', '/components/tag/'],
    ['/components/?page=components#button', '/components/button/'],
    ['/components/?page=components&brand=harbour&theme=dark#dialog', '/components/dialog/?brand=harbour&theme=dark'],
    ['/components/?page=components', '/components/'],
    ['/components/?page=layout', '/catalogue/?page=layout'],
    ['/components/?page=dashboard', '/catalogue/?page=dashboard'],
    ['/components/?page=stress&dir=rtl', '/catalogue/?page=stress&dir=rtl'],
    ['/components/?page=shell', '/catalogue/?page=shell'],
    ['/components/?page=site', '/catalogue/?page=site'],
    ['/components/?test', '/catalogue/?test='],
  ]
  for (const [from, to] of OLD) {
    test(`${from} lands on ${to}`, async ({ page }) => {
      await page.goto(SITE + from, { waitUntil: 'commit' })
      await lands(page, to)
    })
  }

  test('every component anchor lands on that component’s page, and Back skips the old address', async ({ page }) => {
    await page.goto(SITE + '/')
    for (const s of SLUGS) {
      await page.goto(SITE + `/components/#${s}`, { waitUntil: 'commit' })
      await lands(page, `/components/${s}/`)
    }
    // location.replace took the old address out of the history: Back goes to the component before the last one.
    await page.goBack()
    expect(page.url()).toBe(SITE + `/components/${SLUGS[SLUGS.length - 2]}/`)
  })

  test('an old address followed from a page lands on the new one, and Back returns to that page', async ({ page }) => {
    await page.goto(SITE + '/components/button/')
    await page.evaluate(() => {
      const link = Object.assign(document.createElement('a'), { href: '/components/?old#tag', textContent: 'An old link' })
      document.body.append(link)
      link.click()
    })
    await lands(page, '/components/tag/')
    await expect(page.getByRole('heading', { level: 1, name: 'Tag' })).toBeVisible()
    await page.goBack()
    expect(page.url()).toBe(SITE + '/components/button/')
  })

  test('the component index itself stays put', async ({ page }) => {
    await page.goto(SITE + '/components/')
    await expect(page).toHaveURL(SITE + '/components/')
    await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible()
  })
})

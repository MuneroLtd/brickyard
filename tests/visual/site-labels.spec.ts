// The New and Updated labels on the built site (apps/site, served on its own port by playwright.config.ts).
// At 320, 390 and 1440 px in light and dark, /components/ shows "New" and "Updated" beside exactly the components
// recentLabel gives over the shipped CHANGELOG.md and index.json, and a component page's side list shows the same word
// for the same names, also after filtering (the side list shows from 840 px); axe at AAA passes; no sideways scroll at
// 320 px; the intro's link opens the window's newest release on /changelog/; no JavaScript the index or a component
// page loads carries a CHANGELOG bullet's text. On /changelog/, 0.10.0 opens with its linked components and
// their Tags (Disclosure and StepList New), 0.10.1 with "No component changed" and its bullet lead, every name links
// its component page, axe at AAA passes and nothing scrolls sideways at 320 px.
// Each page is saved as a screenshot at 390 and 1440 px in both schemes, in the test's output folder (newlabels-*.png).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'
import { pageOverflow } from './audit'
import { axeViolations } from './site-pages'
import { changelogReleases, changelogSection, datedReleases, recentLabel, recentWindow } from '../../scripts/changelog.mjs'

const SITE = 'http://127.0.0.1:5196'
const require = createRequire(import.meta.url)
const INDEX = require('../../index.json') as { components: { name: string; addedIn: string }[] }
const CHANGELOG = fs.readFileSync(path.join(import.meta.dirname, '../../CHANGELOG.md'), 'utf8')
const RELEASES = changelogReleases(CHANGELOG)
const WINDOW = recentWindow(RELEASES, INDEX.components)
const WORD = { new: 'New', updated: 'Updated' } as const
const EXPECTED = new Map(INDEX.components.flatMap((c) => {
  const label = recentLabel(WINDOW, c)
  return label ? [[c.name, WORD[label]] as const] : []
}))

// The library's own text (index.json and the source: READMEs, catalogues, meta), which a page loads on its own account
// and a changelog bullet may quote ("at the reading measure, in muted ink"): a needle found there proves nothing.
const SRC = path.join(import.meta.dirname, '../../src')
const ELSEWHERE = [
  fs.readFileSync(path.join(import.meta.dirname, '../../index.json'), 'utf8'),
  ...fs.readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(tsx?|md|json|css)$/.test(f)).map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')),
].join('\n')

/** Text from the body of each bullet in the window's releases (after its bold lead): what no page script may carry. */
const BULLET_TEXT = (WINDOW?.releases ?? []).flatMap((r) =>
  (changelogSection(CHANGELOG, r.version) ?? '')
    .split('\n')
    // a bullet's wrapped lines: its body, past the bold lead, one source line each (a line holds no soft break)
    .filter((line) => /^ {2}\S/.test(line))
    .map((line) => line.trim().slice(0, 40))
    .filter((text) => text.length >= 30 && !/[`*\\"'<>]/.test(text)),
).filter((text) => !ELSEWHERE.includes(text))

async function open(page: Page, route: string, scheme: 'light' | 'dark') {
  await page.goto(`${SITE}${route}?theme=${scheme}`)
  await page.locator('[data-search="ready"]').first().waitFor({ state: 'attached' })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

async function shot(page: Page, name: string, width: number, scheme: string) {
  if (width !== 390 && width !== 1440) return
  await page.screenshot({ path: test.info().outputPath(`newlabels-${name}-${width}-${scheme}.png`) })
}

test('the window and its labels come from the shipped changelog', () => {
  expect(WINDOW?.line).toMatch(/^\d+\.\d+\.x$/)
  expect(EXPECTED.size).toBeGreaterThan(0)
  expect(EXPECTED.size).toBeLessThan(INDEX.components.length)
  // How many there are follows the changelog: enough that a script holding the text would be seen.
  expect(BULLET_TEXT.length).toBeGreaterThan(5)
})

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [320, 390, 1440] as const) {
    test(`labels · ${scheme} · ${width}px`, async ({ browser, browserName }) => {
      const phone = width < 600 && browserName !== 'firefox'
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
      const page = await context.newPage()
      const loading: Promise<string>[] = []
      // The changelog's scripts from the visit at 1440: a browser that has them in its cache does not fetch them again.
      const visited: Promise<string>[] = []
      page.on('response', (res) => {
        if (res.url().endsWith('.js')) loading.push(res.text().catch(() => ''))
      })

      // /components/: the label beside exactly the expected names.
      await open(page, '/components/', scheme)
      const rows = await page.getByTestId('components.tile').evaluateAll((els) =>
        els.map((el) => [(el.querySelector('[data-testid="components.tile.link"]')?.textContent ?? '').replace(' component', ''), el.querySelector('[data-testid="components.tile.recent"]')?.textContent ?? null] as const),
      )
      expect(rows).toHaveLength(INDEX.components.length)
      expect(Object.fromEntries(rows.filter(([, w]) => w !== null))).toEqual(Object.fromEntries(EXPECTED))
      const intro = page.getByTestId('components.recent')
      await expect(intro).toContainText(`marked New or Updated last changed in ${WINDOW?.line.replace('.x', '') ?? ''}.`)
      expect(await page.evaluate(pageOverflow)).toBeNull()
      expect(await axeViolations(page)).toEqual([])
      await page.getByTestId('components.tile.recent').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await shot(page, 'components', width, scheme)
      await page.evaluate(() => window.scrollTo(0, 0))
      if (width === 1440) {
        // This visit loads the changelog's own script, which is no part of what the index or a component page loads.
        await page.waitForLoadState('networkidle')
        const before = [...loading]
        await intro.getByRole('link').click()
        const newest = WINDOW?.releases[0]?.version ?? 'x'
        await expect(page).toHaveURL(new RegExp(`/changelog/#${newest.replace(/\./g, '')}-\\d{4}-\\d{2}-\\d{2}$`))
        await expect(page.getByRole('heading', { level: 2, name: new RegExp(`^${newest.replace(/\./g, '\\.')} `) })).toBeInViewport()
        await page.waitForLoadState('networkidle')
        visited.push(...loading.slice(before.length))
        loading.splice(0, loading.length, ...before)
      }

      // A component page: the side list (from 840 px) carries the same word for the same names, after filtering too.
      await open(page, '/components/button/', scheme)
      if (width >= 840) {
        const side = page.getByRole('navigation', { name: 'Components' })
        const links = await side.getByRole('link').evaluateAll((els) => els.map((a) => [a.getAttribute('href') ?? '', a.textContent ?? ''] as const))
        // the page's own row is text, not a link to itself
        const expectedLinks = INDEX.components.filter((c) => c.name !== 'Button').map((c) => [`/components/${c.name.toLowerCase()}/`, EXPECTED.has(c.name) ? `${c.name} ${EXPECTED.get(c.name) ?? ''} component` : `${c.name} component`] as const)
        expect(links).toEqual(expectedLinks)
        const [first, word] = [...EXPECTED][0] ?? ['', '']
        await expect(side.getByRole('link', { name: `${first} ${word} component`, exact: true })).toBeVisible()
        await page.getByRole('searchbox', { name: 'Filter components' }).fill(first)
        await expect(side.getByRole('link', { name: `${first} ${word} component`, exact: true })).toBeVisible()
        await page.getByRole('searchbox', { name: 'Filter components' }).fill('')
      }
      expect(await page.evaluate(pageOverflow)).toBeNull()
      expect(await axeViolations(page)).toEqual([])
      await shot(page, 'component-page', width, scheme)

      // No script the index or a component page loaded carries a bullet's text: the labels came from the build.
      await page.waitForLoadState('networkidle')
      const scripts = await Promise.all(loading)
      expect(scripts.length).toBeGreaterThan(0)
      for (const text of BULLET_TEXT) expect(scripts.some((s) => s.includes(text)), text).toBe(false)

      // /changelog/: each release opens with its summary. Its own script holds the changelog, so the needle above does
      // match the text as the built JavaScript carries it.
      loading.length = 0
      await open(page, '/changelog/', scheme)
      await page.waitForLoadState('networkidle')
      const changelogScripts = await Promise.all([...visited, ...loading])
      expect(BULLET_TEXT.filter((text) => changelogScripts.some((s) => s.includes(text)))).toEqual(BULLET_TEXT)
      const summaryOf = (id: string) => page.locator(`[id="${id}"] + [data-testid="changelog.summary"]`)
      const ten = datedReleases(RELEASES).find((r) => r.version === '0.10.0')
      const tenOne = datedReleases(RELEASES).find((r) => r.version === '0.10.1')
      expect(ten && tenOne).toBeTruthy()
      const tenSummary = summaryOf('0100-2026-12-17')
      await expect(tenSummary.getByRole('listitem').nth(0)).toHaveText('Disclosure component New')
      await expect(tenSummary.getByRole('listitem').nth(1)).toHaveText('StepList component New')
      for (const link of await tenSummary.getByRole('link').all()) {
        // The link says what it is out of its list too: "Disclosure component".
        const name = ((await link.textContent()) ?? '').replace(/ component$/, '')
        await expect(link).toHaveAttribute('href', `/components/${name.toLowerCase()}/`)
      }
      await expect(summaryOf('0101-2026-12-18')).toHaveText('No component changed · Five named colour primitives in the Munero theme')
      expect(await page.evaluate(pageOverflow)).toBeNull()
      expect(await axeViolations(page)).toEqual([])
      if (width === 390 || width === 1440) {
        await page.locator('[id="0101-2026-12-18"]').evaluate((h) => h.scrollIntoView({ block: 'start' }))
        await shot(page, 'changelog', width, scheme)
      }
      await context.close()
    })
  }
}

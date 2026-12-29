// Principles, Theming, Inventory, the Overview, Contributing and the changelog
// render from their markdown with the headings in order, tables and code blocks, links between docs at site paths, no
// raw HTML, the side list and the on-this-page list as named navigation, and no axe violations.
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { matchRoute } from '../routes'
import { SiteApp } from '../SiteApp'
import { asWideWindow } from '../test/wide-window'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('../search/SearchDrawer')

asWideWindow()

/** What the markdown renderer may put in an article: Prose's plain elements, Link's a and Code's code. */
const ALLOWED = new Set(['H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'A', 'CODE', 'PRE', 'EM', 'STRONG', 'DEL', 'BR', 'BLOCKQUOTE', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD'])

async function renderPath(path: string) {
  const route = matchRoute(path)
  const page = await route.load()
  return render(<SiteApp route={route}>{page}</SiteApp>)
}

const PAGES = [
  ['/docs/principles/', 'Design rules', { table: true, code: false }],
  ['/docs/theming/', 'Theming Brickyard', { table: true, code: true }],
  ['/docs/inventory/', 'Which component to choose', { table: true, code: false }],
  ['/docs/overview/', 'How Brickyard is built', { table: true, code: true }],
  ['/docs/contributing/', 'Contributing to Brickyard', { table: true, code: true }],
  ['/changelog/', 'Changelog', { table: false, code: false }],
] as const

describe.each(PAGES)('%s', (path, title, has) => {
  it('renders the doc under its h1, headings in order, with no raw HTML and links at site paths', async () => {
    const { container } = await renderPath(path)
    expect(screen.getByRole('heading', { level: 1, name: title }).isConnected).toBe(true)
    const article = container.querySelector('article')
    expect(article).not.toBeNull()
    // Headings in order: none skips a level on the way down (WCAG 1.3.1, 2.4.10).
    const levels = [...container.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')].map((h) => Number(h.tagName[1]))
    expect(levels[0]).toBe(1)
    levels.reduce((previous, level) => {
      expect(level, `h${level} after h${previous}`).toBeLessThanOrEqual(previous + 1)
      return level
    })
    // A release's summary line on /changelog/ (Changelog.test.tsx) is the page's own markup, not the markdown's.
    for (const el of article?.querySelectorAll('*:not([data-testid="changelog.summary"], [data-testid="changelog.summary"] *)') ?? []) expect(ALLOWED.has(el.tagName), `<${el.tagName.toLowerCase()}> in the article`).toBe(true)
    if (has.table) expect(article?.querySelector('table th[scope="col"]')).not.toBeNull()
    if (has.code) expect(article?.querySelector('pre > code')).not.toBeNull()
    for (const a of article?.querySelectorAll('a:not([href*=":"])') ?? []) expect(a.getAttribute('href'), a.textContent ?? '').not.toMatch(/\.md(?:#|$)/)
    // The longest docs render in about 5 s alone (/docs/principles/ 5.4 s, /changelog/ 4.9 s) and have passed
    // 15 s on a busy shared host; same checks, a budget that holds there.
  }, 30_000)

  it('has no axe violations', async () => {
    const { container } = await renderPath(path)
    await expectNoAxeViolations(container)
  }, 60_000)
})

describe('the docs navigation', () => {
  it('lists every doc beside the page, the current one marked, and a back link to Docs for a phone', async () => {
    await renderPath('/docs/theming/')
    const side = screen.getByRole('navigation', { name: 'Docs' })
    expect(within(side).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Which component to choose', 'Testing', 'Theming', 'How Brickyard is built', 'Accessibility', 'Changelog', 'Design rules', 'Contributing'])
    // The current page is marked, and is not a link to itself.
    expect(within(side).getByText('Theming').getAttribute('aria-current')).toBe('page')
    expect(within(side).queryByRole('link', { name: 'Theming' })).toBeNull()
    expect(within(side).getAllByRole('link')).toHaveLength(7)
    expect(within(side).getByRole('link', { name: 'How Brickyard is built' }).getAttribute('href')).toBe('/docs/overview/')
    expect(screen.getByTestId('doc.header.back').getAttribute('href')).toBe('/docs/')
  })

  it("lists the doc's sections on this page, as in-page links to their headings", async () => {
    const { container } = await renderPath('/docs/theming/')
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    const links = within(toc).getAllByRole('link')
    expect(links.map((a) => a.textContent)).toEqual(['Using themes', 'Making a theme', 'Component tokens', 'Token reference', 'How the CSS is generated'])
    for (const a of links) expect(container.querySelector(`[id="${a.getAttribute('href')?.slice(1)}"]`)?.tagName).toBe('H2')
  })

  it('lists the releases beside the changelog, each linking its heading', async () => {
    const { container } = await renderPath('/changelog/')
    const releases = screen.getByRole('navigation', { name: 'Releases' })
    const links = within(releases).getAllByRole('link')
    // Unreleased leads while the changelog has that section; right after a release the newest version leads.
    const newest = container.querySelector('#unreleased') ? 'Unreleased' : container.querySelector('main h2[id]')?.textContent?.match(/^\d+\.\d+\.\d+/)?.[0]
    expect(links[0]?.textContent).toBe(newest)
    expect(links.some((a) => /^\d+\.\d+\.\d+$/.test(a.textContent ?? ''))).toBe(true)
    for (const a of links) expect(container.querySelector(`[id="${a.getAttribute('href')?.slice(1)}"]`)?.tagName).toBe('H2')
  })

  it('rewrites a link between docs to the page that shows it', async () => {
    await renderPath('/docs/theming/')
    const article = document.querySelector('article') as HTMLElement
    expect(within(article).getAllByRole('link', { name: 'PRINCIPLES.md' })[0]?.getAttribute('href')).toBe('/docs/principles/')
  })
})

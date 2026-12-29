/// <reference types="@testing-library/jest-dom/vitest" />
// Each component and doc page links its markdown twin in its head and has "Copy page", which puts
// the twin's exact text (what siteFiles() serves at <route>index.md) on the clipboard and says "Copied" in a polite
// status line; a refused clipboard write is shown and announced as a failure, with the twin linked.
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { siteFiles } from '../../../scripts/gen-llms-txt.mjs'
import { COPIED, REFUSED } from './CopyPage'
import { renderPage } from './render'
import { matchRoute, ROUTES } from './routes'
import { SiteApp } from './SiteApp'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('./search/SearchDrawer')

const FILES = siteFiles(path.resolve(import.meta.dirname, '../../..'))
const TEMPLATE = '<!doctype html><html><head><!--app-head--></head><body><div id="root"><!--app-html--></div></body></html>'

async function renderPath(pathname: string) {
  const route = matchRoute(pathname)
  const page = await route.load()
  return render(<SiteApp route={route}>{page}</SiteApp>)
}

/** A clipboard whose writeText resolves, or rejects as a browser does when it refuses the write. */
function clipboard(refuse = false) {
  const writeText = vi.fn<(text: string) => Promise<void>>(() => (refuse ? Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')) : Promise.resolve()))
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  return writeText
}
afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('a page with a markdown twin', () => {
  it('is every component, guide and doc page, each linking its twin in its head; the other pages have none', async () => {
    const withTwin = ROUTES.filter((r) => /^\/((components|docs)\/[^/]+|start|testing)\/$/.test(r.path))
    expect(withTwin.length).toBeGreaterThan(50)
    for (const r of ROUTES) expect(r.twin, r.path).toBe(withTwin.includes(r) ? `${r.path}index.md` : undefined)
    for (const r of withTwin) expect(Object.keys(FILES), r.path).toContain(`${r.path.slice(1)}index.md`)
    for (const p of ['/components/button/', '/docs/theming/', '/start/', '/testing/']) {
      const html = await renderPage(TEMPLATE, matchRoute(p))
      expect(html).toContain(`<link rel="alternate" type="text/markdown" href="${p}index.md" />`)
    }
    expect(await renderPage(TEMPLATE, matchRoute('/components/'))).not.toContain('text/markdown')
  })
})

describe.each([
  ['/components/button/', 'component.copy-page'],
  ['/docs/theming/', 'doc.copy-page'],
  ['/start/', 'start.copy-page'],
  ['/testing/', 'testing.page.copy-page'],
])('Copy page on %s', (pathname, testId) => {
  it("puts the twin's exact text on the clipboard and says Copied politely", async () => {
    // userEvent.setup() installs a clipboard of its own, so the stand-in goes in after it.
    const user = userEvent.setup()
    const writeText = clipboard()
    await renderPath(pathname)
    await user.click(screen.getByRole('button', { name: 'Copy page' }))
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText).toHaveBeenCalledWith(FILES[`${pathname.slice(1)}index.md`])
    const status = screen.getByTestId(`${testId}.status`)
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveTextContent(COPIED)
    expect(screen.queryByTestId(`${testId}.markdown`)).toBeNull()
  })

  it('shows and announces a refused clipboard write, and links the twin', async () => {
    const user = userEvent.setup()
    clipboard(true)
    await renderPath(pathname)
    await user.click(screen.getByRole('button', { name: 'Copy page' }))
    const status = screen.getByTestId(`${testId}.status`)
    expect(await screen.findByText(REFUSED)).toBeVisible()
    expect(status).toHaveTextContent(REFUSED)
    expect(screen.getByRole('link', { name: 'The page as markdown' })).toHaveAttribute('href', `${pathname}index.md`)
  })
})

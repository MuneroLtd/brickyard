// @vitest-environment node
// Every route of the site renders on the server (no DOM), with its main content, inside the one
// shell (skip link, banner, the site navigation, main), and the build's prerender writes it to its own static file.
import { beforeAll, describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { matchRoute, NOT_FOUND, ROUTES } from './routes'
import { prerender, renderRoute } from './render'
import { withoutInert } from '../page-styles'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('./search/SearchDrawer')

const SLUGS = index.components.map((c) => c.name.toLowerCase())
const TEMPLATE = '<!doctype html><html lang="en-GB"><head><meta charset="utf-8" /><!--app-head--></head><body><div id="root"><!--app-html--></div></body></html>'

describe('the route table', () => {
  const paths = ROUTES.map((r) => r.path)

  it('has the real paths: home, get started, the component index and a page per component, docs, changelog', () => {
    for (const p of ['/', '/start/', '/testing/', '/components/', '/examples/', '/examples/dashboard/', '/examples/agent/', '/examples/app/', '/examples/publication/', '/docs/', '/docs/principles/', '/docs/theming/', '/docs/inventory/', '/docs/overview/', '/docs/contributing/', '/accessibility/', '/changelog/']) expect(paths).toContain(p)
    for (const s of SLUGS) expect(paths).toContain(`/components/${s}/`)
  })

  it('gives every path one route, written with a slash at each end, and every page its own title', () => {
    expect(new Set(paths).size).toBe(paths.length)
    for (const p of paths) expect(p).toMatch(/^\/(?:[a-z0-9-]+\/)*$/)
    const titles = ROUTES.map((r) => r.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('finds a route with or without its last slash, and anything else is not found', () => {
    expect(matchRoute('/components/tag/').path).toBe('/components/tag/')
    expect(matchRoute('/components/tag').path).toBe('/components/tag/')
    expect(matchRoute('/').path).toBe('/')
    expect(matchRoute('/components/no-such-thing/')).toBe(NOT_FOUND)
    expect(matchRoute('/404.html')).toBe(NOT_FOUND)
  })
})

describe('every route, rendered on the server', () => {
  it.each([...ROUTES, NOT_FOUND].map((r) => [r.path || '(not found)', r] as const))('%s', async (_, route) => {
    const html = await renderRoute(route)
    // The shell: the skip link first, pointing at main; a banner; the site navigation; one main.
    const skip = html.match(/<a [^>]*href="#([^"]+)"[^>]*>Skip to content<\/a>/)
    expect(skip, 'a skip link').not.toBeNull()
    expect(html.indexOf('Skip to content')).toBeLessThan(html.indexOf('<header'))
    expect(html.match(/<main[\s>]/g)).toHaveLength(1)
    expect(html).toMatch(new RegExp(`<main [^>]*id="${skip?.[1]}"`))
    expect(html).toMatch(/<nav [^>]*aria-label="Site"/)
    // The main content is in the HTML: one h1 (a picture of a PageHeader has its own, inert), and text under it.
    expect(withoutInert(html).match(/<h1[\s>]/g)).toHaveLength(1)
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
    expect(main.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length).toBeGreaterThan(200)
  })

  it('marks the section the page is in on the site navigation', async () => {
    const html = await renderRoute(matchRoute('/components/tag/'))
    expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*href="\/components\/"|<a [^>]*href="\/components\/"[^>]*aria-current="page"/)
  })
})

describe('prerender', () => {
  let files: Awaited<ReturnType<typeof prerender>> = []
  beforeAll(async () => {
    files = await prerender(TEMPLATE)
  }, 120_000)

  it('draws every component on the component index once, out of reach of Tab and of a screen reader', () => {
    const html = files.find((f) => f.file === 'components/index.html')?.html ?? ''
    const pictures = [...html.matchAll(/<div class="[^"]*picture[^"]*" data-fit="(?:content|width|frame)" inert="" aria-hidden="true">(.)/g)]
    expect(pictures).toHaveLength(index.components.length)
    for (const [, first] of pictures) expect(first).toBe('<')
  })

  it('writes each route to its own index.html, and the not-found page to 404.html', () => {
    const names = files.map((f) => f.file)
    expect(names).toContain('index.html')
    expect(names).toContain('start/index.html')
    expect(names).toContain('components/tag/index.html')
    expect(names).toContain('404.html')
    expect(names).toHaveLength(ROUTES.length + 1)
  })

  it('puts the page in #root and its title and description in the head', () => {
    const tag = files.find((f) => f.file === 'components/tag/index.html')?.html ?? ''
    expect(tag).toMatch(/<title>Tag · Brickyard components<\/title>/)
    expect(tag).toMatch(/<meta name="description" content="[^"]+"/)
    expect(tag).toMatch(/<div id="root"><div [^>]*><div [^>]*data-testid="site.shell"/)
    expect(tag).not.toContain('<!--app-')
  })

  it('carries the old-address redirect on the component index only', () => {
    const has = (file: string) => (files.find((f) => f.file === file)?.html ?? '').includes('location.replace')
    expect(has('components/index.html')).toBe(true)
    expect(has('components/tag/index.html')).toBe(false)
    expect(has('index.html')).toBe(false)
  })
})

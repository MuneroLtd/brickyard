// Every page of the site, at its real path. The build renders each one to its own static HTML file (render.tsx,
// vite.config.ts) and the browser hydrates it (main.tsx); each page's code is loaded only on its own route.
//
//   /                       the landing page
//   /start/                 get started, from docs/START.md
//   /testing/               testing an app built with Brickyard, from docs/TESTING.md
//   /components/            the component index (and the redirect for the old one-page catalogue's addresses)
//   /components/<slug>/     one component, from index.json
//   /examples/              whole screens made of the components
//   /examples/<id>/         one of them, live
//   /docs/                  the docs
//   /docs/<doc>/            one doc, from its markdown
//   /changelog/             CHANGELOG.md
//   /accessibility/         what was tested for accessibility, and the result
//   anything else           not found (served as 404.html)
//
// The catalogue (every component live in every state on one page) is a build of its own (apps/catalog), in the same frame,
// served at /catalogue/. It is for checking the components: the site's pages show the same states, so the menu leaves it out.
import type { ReactElement } from 'react'
import componentEntries from 'virtual:brickyard/component-entries'
import twins from 'virtual:brickyard/twins'
import { loadCatalogue } from './catalogues'
import { COMPONENTS } from './components'
import type { DocTree } from './docs/mdast'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from './docs/sources'
import { EXAMPLES, type ExampleEntry, examplePath } from './examples'
import type { NavId } from './Shell'

export interface Route {
  /** The path, with a slash at each end. Empty for the not-found page, which answers at any address. */
  readonly path: string
  /** The document title. */
  readonly title: string
  /** The meta description. */
  readonly description: string
  /** The site navigation section the page belongs to. */
  readonly nav: NavId | undefined
  /** The front page runs the full width of the window (Shell.tsx, isFront). */
  readonly frame?: 'front'
  /** The page, its code and data loaded on demand. */
  readonly load: () => Promise<ReactElement>
  /**
   * Where the page's markdown twin is served (<path>index.md), for a component, guide or doc page: its head links it and its
   * "Copy page" control copies it. scripts/gen-llms-txt.mjs siteFiles() writes the file; npm run llms:check:built fails
   * when a page with a twin does not link it.
   */
  readonly twin?: string
}

/** A page's markdown twin, as the build serves it (virtual:brickyard/twins, from siteFiles()). */
function twinText(path: string): Promise<string> {
  const load = twins[path]
  if (!load) throw new Error(`no markdown twin for ${path} (scripts/gen-llms-txt.mjs siteFiles)`)
  return load()
}

/**
 * Each doc's finished tree (docs/plugin.ts builds it from the markdown at build time), loaded with its page. Listed
 * one by one so the bundler gives each doc its own chunk; docs/sources.ts says which file each comes from.
 */
const DOC_TREES: Record<string, () => Promise<DocTree>> = {
  principles: () => import('virtual:brickyard-doc/principles').then((m) => m.default),
  theming: () => import('virtual:brickyard-doc/theming').then((m) => m.default),
  inventory: () => import('virtual:brickyard-doc/inventory').then((m) => m.default),
  overview: () => import('virtual:brickyard-doc/overview').then((m) => m.default),
  contributing: () => import('virtual:brickyard-doc/contributing').then((m) => m.default),
}

/** Each guide's page, with its tree. */
const GUIDES: Readonly<Record<string, { readonly nav: NavId | undefined; readonly load: (markdown: string) => Promise<ReactElement> }>> = {
  start: {
    nav: 'start',
    load: (markdown) => Promise.all([import('./pages/Start'), import('virtual:brickyard-doc/start')]).then(([m, doc]) => <m.Start doc={doc.default} markdown={markdown} />),
  },
  testing: {
    nav: 'docs',
    load: (markdown) => Promise.all([import('./pages/Testing'), import('virtual:brickyard-doc/testing')]).then(([m, doc]) => <m.Testing doc={doc.default} markdown={markdown} />),
  },
}

/** An example's screen, where it is part of the page: the catalogue's own code. One with a frame of its own has none. */
async function exampleScreen(e: ExampleEntry): Promise<ReactElement | null> {
  if (e.id === 'dashboard') return import('../../catalog/src/showcase').then((m) => <m.DashboardExample />)
  if (e.id === 'agent') return import('../../catalog/src/agent').then((m) => <m.AgentExample />)
  if (!e.frame) throw new Error(`no screen for the example "${e.id}" in routes.tsx`)
  return null
}

/** The docs on the site, in the order the docs index lists them. */
export const DOCS = DOC_SOURCES

export const slug = (name: string) => name.toLowerCase()

/** Inline code in index.json text is marked with backticks; a meta description is plain text. */
const plain = (text: string) => text.replace(/`/g, '')

export const ROUTES: readonly Route[] = [
  {
    path: '/',
    title: 'Brickyard · Accessible React components that tell your tests their state',
    description: `${COMPONENTS.length} React 19 components built to WCAG 2.2 AAA. They put their state in an HTML attribute, so a test waits for a state and not for a timer.`,
    nav: undefined,
    frame: 'front',
    load: () => import('./pages/Landing').then((m) => <m.Landing />),
  },
  ...GUIDE_SOURCES.map((d): Route => {
    const guide = GUIDES[d.id]
    if (!guide) throw new Error(`no page for the guide "${d.id}" in routes.tsx GUIDES`)
    return {
      path: d.path,
      title: `${d.label} · Brickyard`,
      description: d.about,
      nav: guide.nav,
      twin: `${d.path}index.md`,
      load: () => twinText(d.path).then(guide.load),
    }
  }),
  {
    path: '/components/',
    title: 'Components · Brickyard',
    description: `Brickyard's ${COMPONENTS.length} components, grouped by what they are for.`,
    nav: 'components',
    // The pictures are drawn on the server only; the dev server has no stylesheet to link for them, so it loads one.
    load: async () => {
      const [m, drawn] = await Promise.all([
        import('./pages/ComponentIndex'),
        import.meta.env.SSR ? import('./previews') : undefined,
        import.meta.env.DEV && !import.meta.env.SSR ? import('./previewStyles') : undefined,
      ])
      return <m.ComponentIndex previews={drawn?.PREVIEWS} />
    },
  },
  ...COMPONENTS.map(
    (c): Route => ({
      path: `/components/${slug(c.name)}/`,
      title: `${c.name} · Brickyard components`,
      description: plain(c.summary),
      nav: 'components',
      twin: `/components/${slug(c.name)}/index.md`,
      load: () => {
        const entry = componentEntries[c.name]
        if (!entry) throw new Error(`no index.json entry for ${c.name}`)
        const path = `/components/${slug(c.name)}/`
        return Promise.all([import('./pages/ComponentPage'), entry(), loadCatalogue(c.name), import('virtual:brickyard/component-changes'), twinText(path)]).then(
          ([m, e, catalogue, changes, markdown]) => <m.ComponentPage entry={e} catalogue={catalogue} changes={changes.default[c.name] ?? []} markdown={markdown} />,
        )
      },
    }),
  ),
  {
    path: '/examples/',
    title: 'Examples · Brickyard',
    description: `Whole screens made of Brickyard components: ${EXAMPLES.map((e) => e.label.toLowerCase()).join(', ')}.`,
    nav: 'examples',
    load: () => import('./pages/ExamplesIndex').then((m) => <m.ExamplesIndex />),
  },
  ...EXAMPLES.map(
    (e): Route => ({
      path: examplePath(e.id),
      title: `${e.label} · Brickyard examples`,
      description: e.about,
      nav: 'examples',
      load: () => Promise.all([import('./pages/Example'), exampleScreen(e)]).then(([m, screen]) => <m.Example example={e}>{screen}</m.Example>),
    }),
  ),
  {
    path: '/docs/',
    title: 'Docs · Brickyard',
    description: 'Testing, theming, choosing a component, accessibility results and how Brickyard is built.',
    nav: 'docs',
    load: () => import('./pages/DocsIndex').then((m) => <m.DocsIndex />),
  },
  ...DOCS.map(
    (d): Route => ({
      path: d.path,
      title: `${d.label} · Brickyard docs`,
      description: d.about,
      nav: 'docs',
      twin: `${d.path}index.md`,
      load: () => {
        const tree = DOC_TREES[d.id]
        if (!tree) throw new Error(`no tree for the doc "${d.id}" in routes.tsx DOC_TREES`)
        return Promise.all([import('./pages/DocPage'), tree(), twinText(d.path)]).then(([m, doc, markdown]) => <m.DocPage id={d.id} doc={doc} markdown={markdown} />)
      },
    }),
  ),
  {
    path: '/accessibility/',
    title: 'Accessibility · Brickyard',
    description: 'What was tested for accessibility in this version of Brickyard, the contrast of each theme and the known gaps.',
    nav: 'docs',
    load: () => Promise.all([import('./pages/Accessibility'), import('virtual:brickyard/accessibility')]).then(([m, data]) => <m.Accessibility data={data.default} />),
  },
  {
    path: CHANGELOG_SOURCE.path,
    title: 'Changelog · Brickyard',
    description: CHANGELOG_SOURCE.about,
    nav: 'docs',
    load: () =>
      Promise.all([import('./pages/Changelog'), import('virtual:brickyard-doc/changelog')]).then(([m, doc]) => <m.Changelog doc={doc.default} />),
  },
]

export const NOT_FOUND: Route = {
  path: '',
  title: 'Page not found · Brickyard',
  description: 'There is no page at this address.',
  nav: undefined,
  load: () => import('./pages/NotFound').then((m) => <m.NotFound />),
}

/** The route for a pathname, with or without its last slash; not found for anything else. */
export function matchRoute(pathname: string): Route {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`
  return ROUTES.find((r) => r.path === path) ?? NOT_FOUND
}

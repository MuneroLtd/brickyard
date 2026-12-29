// The server side of the site: each route rendered to HTML (react-dom/server) and written into the built page template,
// so every page answers with its content before any JavaScript runs. Run by the build (vite.config.ts,
// prerender) and by the dev server for each request; main.tsx hydrates what this renders.
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import index from '@munero/brickyard/index.json'
import { redirectScript } from './redirect'
import { NOT_FOUND, type Route, ROUTES, slug } from './routes'
import { SiteApp } from './SiteApp'

/** The route's page as main.tsx hydrates it. */
export async function renderRoute(route: Route): Promise<string> {
  const page = await route.load()
  return renderToString(
    <StrictMode>
      <SiteApp route={route}>{page}</SiteApp>
    </StrictMode>,
  )
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * One page: the template (the built index.html, holding the hashed script and stylesheet) with the route's head at
 * <!--app-head--> and its HTML at <!--app-html-->. The component index also carries the old-address redirect.
 */
export async function renderPage(template: string, route: Route): Promise<string> {
  const head = [
    `<title>${escape(route.title)}</title>`,
    `<meta name="description" content="${escape(route.description)}" />`,
    `<meta property="og:title" content="${escape(route.title)}" />`,
    `<meta property="og:description" content="${escape(route.description)}" />`,
    // The page as markdown (llmstxt.org); every page also links /llms.txt (rel="describedby", in index.html).
    route.twin ? `<link rel="alternate" type="text/markdown" href="${escape(route.twin)}" />` : '',
    route.path === '/components/' ? redirectScript(index.components.map((c) => slug(c.name))) : '',
  ].join('\n    ')
  const html = await renderRoute(route)
  // A function as the replacement, so a "$" in the page is never read as a replacement pattern.
  return template.replace('<!--app-head-->', () => head).replace('<!--app-html-->', () => html)
}

/** The file a route is served from: <path>index.html, and 404.html for not found. */
export const fileFor = (route: Route) => (route === NOT_FOUND ? '404.html' : `${route.path.slice(1)}index.html`)

/** Every page of the site, rendered into the template. */
export async function prerender(template: string): Promise<{ readonly file: string; readonly html: string }[]> {
  return Promise.all([...ROUTES, NOT_FOUND].map(async (route) => ({ file: fileFor(route), html: await renderPage(template, route) })))
}

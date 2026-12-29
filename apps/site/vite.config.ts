// The Brickyard site (https://brickyard.munero.co.uk/), built from Brickyard's source like the catalogue, so it shows
// what is in this repo. Every route (src/routes.tsx) is rendered to its own static HTML file at build time and
// hydrated in the browser; the catalogue is served beside it at /catalogue/. Paths are absolute (base '/'): a page two
// folders deep loads the same /assets/ as the home page.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { createServer, defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import { siteFiles } from '../../scripts/gen-llms-txt.mjs'
import { sourceAliases } from '../source-aliases'
import { accessibilityModule } from './accessibility-module'
import { changelogModules } from './changelog-modules'
import { componentEntries } from './component-entries'
import { lookPlugin } from './look-before-paint'
import { linkStylesheets, preloadFonts, stylesheetOrder, stylesheetOwners } from './page-styles'
import { themeContrastModule } from './theme-contrast'
import { twinModules } from './twin-modules'
import { docsPlugin } from './src/docs/plugin'

const root = path.resolve(import.meta.dirname, '../..')
const here = import.meta.dirname

/**
 * /llms.txt (llmstxt.org), the testing pages it links (testing.md, testing/*.md), each component's and doc's markdown
 * twin (<route>index.md, served as text/markdown with utf-8: RFC 7763), /sitemap.xml and /robots.txt, all from
 * scripts/gen-llms-txt.mjs siteFiles(): emitted into the build, and served by the dev and preview servers, at the paths llms.txt links, with the Content-Type the
 * live host sends (charset=utf-8: without it a browser shows testing.md's arrows as mojibake). A committed llms.txt that
 * differs from what the generator gives fails the build (npm run llms rewrites it), so the site and the package ship one
 * file.
 */
function llmsTxt(): Plugin {
  const type = (file: string) =>
    file.endsWith('.md') ? 'text/markdown; charset=utf-8' : file.endsWith('.xml') ? 'application/xml; charset=utf-8' : 'text/plain; charset=utf-8'
  const serve = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      const file = (req.url ?? '').split('?')[0]?.slice(1) ?? ''
      // siteFiles() writes every text of the site, so only a request for a text asks it: a page loads some 60 other files.
      if (!/\.(?:md|txt|xml)$/.test(file)) return next()
      const text = siteFiles(root)[file]
      if (text === undefined) return next()
      res.setHeader('Content-Type', type(file))
      res.end(text)
    })
  }
  return {
    name: 'brickyard-llms-txt',
    buildStart() {
      const committed = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8')
      if (committed !== siteFiles(root)['llms.txt']) this.error('llms.txt is stale: run npm run llms')
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(siteFiles(root))) this.emitFile({ type: 'asset', fileName, source })
    },
    configureServer: serve,
    configurePreviewServer: serve,
  }
}

/**
 * The component index (index.json) and its JSON Schema at /components/, where index.json's $schema and every consumer
 * read them, and where ./ctl.sh's served-version check asks. The page layout's schema (WidgetGrid) is beside them, at the
 * address its $id gives.
 */
function componentIndex(): Plugin {
  return {
    name: 'brickyard-component-index',
    generateBundle() {
      for (const file of ['index.json', 'index.schema.json']) {
        this.emitFile({ type: 'asset', fileName: `components/${file}`, source: fs.readFileSync(path.join(root, file), 'utf8') })
      }
      const layout = fs.readFileSync(path.join(root, 'src/WidgetGrid/page-layout.schema.json'), 'utf8')
      this.emitFile({ type: 'asset', fileName: new URL((JSON.parse(layout) as { $id: string }).$id).pathname.slice(1), source: layout })
    },
  }
}

interface RenderModule {
  prerender: (template: string) => Promise<{ readonly file: string; readonly html: string }[]>
  renderPage: (template: string, route: unknown) => Promise<string>
}
interface SearchModule {
  siteSearchIndex: () => Promise<unknown[]>
}
interface RoutesModule {
  matchRoute: (pathname: string) => unknown
  NOT_FOUND: unknown
}

/**
 * Pre-rendering: after the client build, src/render.tsx renders every route into the built index.html (which holds the
 * hashed script and stylesheet) and writes each page to <path>index.html, and not found to 404.html, each with what
 * its first paint needs in its head (page-styles.ts). The dev server
 * renders each request the same way, so a page in development is the page the build ships. The site's search index
 * (src/search/build.ts) is written beside the pages as /search.json, and the dev server answers that path the same way.
 */
function prerender(): Plugin {
  let outDir = ''
  let order: readonly string[] = []
  return {
    name: 'brickyard-prerender',
    configResolved(config) {
      // Only a client build pre-renders; the render server below loads this config too, in serve mode.
      if (config.command === 'build' && !config.build.ssr) outDir = path.resolve(config.root, config.build.outDir)
    },
    buildEnd(error) {
      // A failed build (a broken doc link, say) pre-renders nothing, so its own error is the one reported.
      if (error) outDir = ''
    },
    writeBundle(_, bundle) {
      order = stylesheetOrder(bundle)
    },
    async closeBundle() {
      if (!outDir) return
      const server = await createServer({ configFile: path.join(here, 'vite.config.ts'), root: here, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
      try {
        const render = (await server.ssrLoadModule('/src/render.tsx')) as unknown as RenderModule
        const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
        const assets = path.join(outDir, 'assets')
        const built = fs.readdirSync(assets)
        const sheets = built.filter((f) => f.endsWith('.css'))
        const owners = stylesheetOwners(Object.fromEntries(sheets.map((f) => [f, fs.readFileSync(path.join(assets, f), 'utf8')])))
        const join = (parts: readonly string[]) => {
          const text = parts.map((f) => fs.readFileSync(path.join(assets, f), 'utf8')).join('\n')
          const name = `pictures-${createHash('sha256').update(text).digest('hex').slice(0, 8)}.css`
          fs.writeFileSync(path.join(assets, name), text)
          return name
        }
        for (const { file, html } of await render.prerender(template)) {
          fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true })
          fs.writeFileSync(path.join(outDir, file), preloadFonts(linkStylesheets(html, owners, order, file === 'components/index.html' ? join : undefined), built))
        }
        const search = (await server.ssrLoadModule('/src/search/build.ts')) as unknown as SearchModule
        fs.writeFileSync(path.join(outDir, 'search.json'), JSON.stringify(await search.siteSearchIndex()))
      } finally {
        await server.close()
      }
    },
    configureServer(server) {
      // Before Vite's own HTML handling, which would serve index.html unrendered; files (a path with an extension) and
      // Vite's own modules (/@vite/client, /@fs/…) pass through.
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/'
        const pathname = url.split(/[?#]/)[0] ?? '/'
        if (req.method === 'GET' && pathname === '/search.json') {
          void (async () => {
            const search = (await server.ssrLoadModule('/src/search/build.ts')) as unknown as SearchModule
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(await search.siteSearchIndex()))
          })().catch(next)
          return
        }
        if (req.method !== 'GET' || path.extname(pathname) || pathname.startsWith('/@')) return next()
        void (async () => {
          const template = await server.transformIndexHtml(url, fs.readFileSync(path.join(here, 'index.html'), 'utf8'))
          const render = (await server.ssrLoadModule('/src/render.tsx')) as unknown as RenderModule
          const routes = (await server.ssrLoadModule('/src/routes.tsx')) as unknown as RoutesModule
          const route = routes.matchRoute(pathname)
          res.statusCode = route === routes.NOT_FOUND ? 404 : 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(await render.renderPage(template, route))
        })().catch(next)
      })
    },
  }
}

export default defineConfig({
  base: '/',
  // Static files only, no client-side fallback: a path the build has no page for is a 404, as on the live host.
  appType: 'mpa',
  plugins: [react(), lookPlugin(), docsPlugin(root), llmsTxt(), componentIndex(), accessibilityModule(root), changelogModules(root), componentEntries(root), themeContrastModule(), twinModules(root), prerender()],
  resolve: { alias: sourceAliases(root) },
  css: {
    modules: {
      generateScopedName: (name, filename) => `by-${path.basename(filename).replace(/\.module\.css$/, '')}-${name}`,
    },
  },
  // The package's CSS uses :dir(), which Vite's default target rewrites to a list of right-to-left languages: a page
  // with dir="rtl" and no such language would then keep its left-to-right rules. Chrome and Edge have it from 120.
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, cssTarget: ['chrome120', 'edge120', 'firefox114', 'safari16.4'] },
  server: { fs: { allow: [root] }, port: 5197 },
})

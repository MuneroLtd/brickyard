#!/usr/bin/env node
// shots.mjs <dist-dir> <out-dir>: screenshots of a built site (the catalogue by default), light and dark, in test mode
// (no animation, fixed clock). For before/after comparisons. Serves <dist-dir> itself on a
// free port and draws SHOTS_WORKERS pages at a time (default 4). Needs Playwright (PLAYWRIGHT=<path to playwright
// index.mjs>, default 'playwright'; CHANNEL=chrome for installed Chrome); run it in Playwright's image
// (scripts/shots-docker.sh) or a render image on another host (scripts/shots-vm.sh).
//
// What it draws, each a comma-separated list in the environment:
//   PAGES       catalogue pages: components, shell, site, layout, dashboard (whole pages); overlays (the components
//               page with a Popover, a Select list, a Dialog and a Drawer open); states (one sheet per component: every
//               state in its catalogue file, each in a frame of the width asked for); interact (each component's first
//               state with keyboard focus, then the pointer, on its first control). Default: the whole pages and
//               overlays.
//   PATHS       instead of PAGES: paths of the site to draw whole ("/,/start/"), for apps/site/dist.
//   WIDTHS      default 390,1440.  BRANDS  default munero; harbour is the example theme.  COMPONENTS  limits states and interact.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const [dist, out] = process.argv.slice(2)
if (!dist || !out) {
  console.error('usage: shots.mjs <dist-dir> <out-dir>')
  process.exit(2)
}
const list = (name, fallback) => (process.env[name] || fallback).split(',').filter(Boolean)
const PATHS = list('PATHS', '')
const PAGES = PATHS.length ? [] : list('PAGES', 'components,overlays,shell,site,layout,dashboard')
const WIDTHS = list('WIDTHS', '390,1440').map(Number)
const BRANDS = list('BRANDS', 'munero')
const ONLY = list('COMPONENTS', '').map((n) => n.toLowerCase())
const WORKERS = Number(process.env.SHOTS_WORKERS || 4)
if (!Number.isInteger(WORKERS) || WORKERS < 1 || WIDTHS.some((w) => !Number.isInteger(w) || w < 1)) {
  console.error('shots.mjs: SHOTS_WORKERS and WIDTHS are whole numbers of 1 or more')
  process.exit(2)
}

const COMPONENTS = PAGES.some((p) => p === 'states' || p === 'interact')
  ? JSON.parse(fs.readFileSync(path.join(dist, 'index.json'), 'utf8'))
      .components.map((c) => ({ name: c.name, states: c.measured.states.map((s) => s.name) }))
      .filter((c) => ONLY.length === 0 || ONLY.includes(c.name.toLowerCase()))
  : []

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// One component's states, each named above a frame of its own at the width asked for, so its breakpoints are real.
function sheet(q) {
  const component = COMPONENTS.find((c) => c.name.toLowerCase() === q.get('of'))
  if (!component) return null
  const width = Number(q.get('width'))
  const dark = q.get('theme') === 'dark'
  const frames = component.states.map((name, n) => {
    const src = new URLSearchParams({ test: '', brand: q.get('brand'), theme: q.get('theme'), state: q.get('of'), n: String(n) })
    return `<figure><figcaption>${n}. ${escape(name)}</figcaption><iframe src="/?${escape(src.toString())}" width="${width}" height="600"></iframe></figure>`
  })
  const style = `body{margin:0;padding:12px;display:flex;flex-wrap:wrap;gap:12px;align-items:start;background:${dark ? '#2b2b2b' : '#d8d8d8'};color:${dark ? '#fff' : '#000'};font:14px/1.4 monospace}figure{margin:0;width:${width}px}iframe{border:0;display:block}`
  return `<!doctype html><meta charset="utf-8"><title>${escape(component.name)}</title><style>${style}</style>${frames.join('')}`
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (url.pathname === '/__sheet') {
    const html = sheet(url.searchParams)
    res.writeHead(html ? 200 : 404, { 'content-type': 'text/html' }).end(html ?? '')
    return
  }
  const root = path.resolve(dist)
  let file = path.join(root, decodeURIComponent(url.pathname))
  if (!file.startsWith(root)) file = path.join(root, 'index.html')
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!fs.existsSync(file)) {
    res.writeHead(404).end()
    return
  }
  // The bundle's files carry their hash in the name, so the frames of a sheet share one copy.
  const cache = url.pathname.includes('/assets/') ? { 'cache-control': 'max-age=3600, immutable' } : {}
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', ...cache })
  fs.createReadStream(file).pipe(res)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}/`

const pw = await import(process.env.PLAYWRIGHT ?? 'playwright')
const browser = await pw.chromium.launch({ headless: true, ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}), args: ['--no-sandbox'] })
fs.mkdirSync(out, { recursive: true })
// What the overlays page opens: [file suffix, the trigger on the components page (role and name, or a selector)].
const OVERLAYS = [
  ['popover', { role: 'button', name: 'Account' }],
  ['select', { css: 'button[aria-haspopup=listbox]' }],
  ['dialog', { role: 'button', name: 'Delete note…' }],
  ['drawer', { role: 'button', name: 'Open note 4' }],
]
const OPEN = '[role=dialog], [role=listbox], [role=alertdialog]'
const CONTROL = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]'
let failures = 0

async function open(tab, url) {
  await tab.goto(base + url, { waitUntil: 'networkidle' })
  await tab.evaluate(() => document.fonts.ready.then(() => undefined))
}

// The whole page. Chrome cannot encode a capture taller than 16384 px: a long page is saved in parts of 8000 px.
async function whole(tab, name, width) {
  const height = await tab.evaluate(() => document.documentElement.scrollHeight)
  const PART = 8000
  for (let y = 0, i = 1; y < height; y += PART, i++) {
    const suffix = height > PART ? '-' + i : ''
    await tab.screenshot({ path: path.join(out, name + suffix + '.jpg'), fullPage: true, clip: { x: 0, y, width, height: Math.min(PART, height - y) }, quality: 80, type: 'jpeg' })
  }
}

const DRAW = {
  async page(tab, { name, width, url }) {
    await open(tab, url)
    await tab.locator('main').first().waitFor()
    await whole(tab, name, width)
    await tab.screenshot({ path: path.join(out, name + '-top.png') })
  },
  async overlays(tab, { name, url }) {
    await open(tab, url)
    await tab.locator('main').first().waitFor()
    for (const [what, trigger] of OVERLAYS) {
      const button = (trigger.css ? tab.locator(trigger.css) : tab.getByRole(trigger.role, { name: trigger.name })).first()
      // Counted, not "the last one": a component on the page may be a listbox that never closes (ChapterList).
      const resting = await tab.locator(OPEN).count()
      const settle = (opened) => tab.waitForFunction(([css, n, more]) => (more ? document.querySelectorAll(css).length > n : document.querySelectorAll(css).length === n), [OPEN, resting, opened], { timeout: 10_000 })
      await button.scrollIntoViewIfNeeded()
      await button.click()
      await settle(true)
      await tab.screenshot({ path: path.join(out, `${name}-${what}.png`) })
      await tab.keyboard.press('Escape')
      await settle(false)
    }
  },
  async states(tab, { name, url, width }) {
    // Not "network idle": a dozen frames loading at once keep the connections busy past any sensible wait.
    await tab.goto(base + url, { waitUntil: 'load', timeout: 60_000 })
    await tab.waitForFunction(() => [...document.querySelectorAll('iframe')].every((f) => f.contentDocument?.readyState === 'complete' && f.contentDocument.querySelector('main')?.childElementCount), undefined, { timeout: 60_000 })
    // Each frame is as tall as its content; one that draws over the page (an open overlay) keeps a window's height.
    await tab.evaluate(async (overlay) => {
      for (const frame of document.querySelectorAll('iframe')) {
        const doc = frame.contentDocument
        await doc.fonts.ready
        await Promise.all([...doc.images].map((img) => img.decode().catch(() => undefined)))
        if (doc.querySelector(overlay)) continue
        const bottom = doc.querySelector('main')?.getBoundingClientRect().bottom ?? 600
        frame.height = String(Math.max(48, Math.ceil(bottom)))
      }
    }, OPEN)
    await whole(tab, name, width)
  },
  async interact(tab, { name, url }) {
    await open(tab, url)
    if ((await tab.locator(CONTROL).count()) === 0) return
    await tab.keyboard.press('Tab')
    await tab.screenshot({ path: path.join(out, `${name}-focus.png`) })
    await tab.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    // The first control on the screen: a skip link waits outside it until it has focus.
    const at = await tab.locator(CONTROL).evaluateAll((all) => all.findIndex((el) => {
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
    }))
    if (at === -1) return
    const control = tab.locator(CONTROL).nth(at)
    // force: an input under its own label or a drawn track still takes the pointer.
    await control.hover({ force: true, timeout: 5000 })
    await tab.screenshot({ path: path.join(out, `${name}-hover.png`) })
  },
}

const jobs = []
for (const scheme of ['light', 'dark']) {
  for (const width of WIDTHS) {
    const viewport = { width, height: width < 600 ? 844 : 900 }
    for (const at of PATHS) {
      const bare = at.replace(/^\//, '')
      const slug = bare.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '') || 'home'
      jobs.push({ draw: 'page', name: `${slug}-${scheme}-${width}`, scheme, width, viewport, url: `${bare}?theme=${scheme}` })
    }
    for (const brand of PATHS.length ? [] : BRANDS) {
      for (const page of PAGES) {
        const q = new URLSearchParams({ test: '', brand, theme: scheme })
        if (page === 'states') {
          for (const c of COMPONENTS) {
            const of = c.name.toLowerCase()
            // Phone frames sit side by side; a desktop frame takes the row.
            const wide = width < 600 ? Math.min(c.states.length, 4) * (width + 12) + 12 : width + 24
            const sheetQuery = new URLSearchParams({ of, width: String(width), brand, theme: scheme })
            jobs.push({ draw: 'states', name: `states-${of}-${brand}-${scheme}-${width}`, scheme, width: wide, viewport: { width: wide, height: 900 }, url: `__sheet?${sheetQuery}` })
          }
          continue
        }
        if (page === 'interact') {
          for (const c of COMPONENTS) {
            const of = c.name.toLowerCase()
            q.set('state', of)
            q.set('n', '0')
            jobs.push({ draw: 'interact', name: `interact-${of}-${brand}-${scheme}-${width}`, scheme, width, viewport: { width, height: 480 }, url: `?${q}` })
          }
          continue
        }
        if (page !== 'components' && page !== 'overlays') q.set('page', page)
        if (page === 'components' || page === 'overlays') q.set('sections', 'all')
        if (width < 600) q.set('width', 'phone')
        jobs.push({ draw: page === 'overlays' ? 'overlays' : 'page', name: `${page}-${brand}-${scheme}-${width}`, scheme, width, viewport, url: `?${q}` })
      }
    }
  }
}

const total = jobs.length
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name } = job
    const tab = await browser.newPage({ viewport: job.viewport, colorScheme: job.scheme })
    tab.on('console', (m) => {
      if (m.type() === 'error') console.error(`CONSOLE ${name}: ${m.text()}`)
    })
    tab.on('requestfailed', (r) => console.error(`REQFAIL ${name}: ${r.url()}`))
    tab.on('pageerror', (e) => {
      failures += 1
      console.error(`PAGEERROR ${name}: ${e.message}`)
    })
    try {
      await DRAW[job.draw](tab, job)
    } catch (e) {
      failures += 1
      console.error(`FAILED ${name}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`)
    }
    await tab.close()
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker))
await browser.close()
server.close()
console.log(`wrote ${out}: ${total} drawn, ${failures} failed`)
process.exit(failures ? 1 : 0)

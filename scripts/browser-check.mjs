#!/usr/bin/env node
// browser-check.mjs <dist-dir> <out-dir>: the catalogue in a real browser. Serves <dist-dir> on 127.0.0.1, then for
// every page (components, layout, dashboard) x theme (every shipped theme) x scheme (light, dark) x width (390, 1440):
// loads it in test mode, runs axe-core with every WCAG 2.2 A/AA/AAA rule including colour contrast (which jsdom
// cannot measure), and saves a screenshot of the first screen. On the dashboard it also walks edit mode with the
// keyboard (Edit layout, ArrowRight on a handle, or the Arrange menu on a phone, the status line, Undo, Done) and runs axe while editing.
// Writes <out-dir>/report.json and exits 1 on any violation, page error or failed step.
//
// Needs Playwright (PLAYWRIGHT=<path to playwright index.mjs>; CHANNEL=chrome to use installed Chrome) and axe-core
// (AXE=<path to axe.min.js>, default node_modules/axe-core/axe.min.js).
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const [dist, out] = process.argv.slice(2)
if (!dist || !out) {
  console.error('usage: browser-check.mjs <dist-dir> <out-dir>')
  process.exit(2)
}
const here = path.dirname(new URL(import.meta.url).pathname)
const axeSource = fs.readFileSync(process.env.AXE ?? path.join(here, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright')
const index = JSON.parse(fs.readFileSync(path.join(dist, 'index.json'), 'utf8'))
const THEMES = index.themes.map((t) => t.id)
fs.mkdirSync(out, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  let file = path.join(dist, decodeURIComponent(url.pathname))
  if (!file.startsWith(path.resolve(dist))) file = path.join(dist, 'index.html')
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!fs.existsSync(file)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/`

const browser = await pw.chromium.launch({ headless: true, ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}), args: ['--no-sandbox'] })
const report = []
let failures = 0
const fail = (where, what) => {
  failures += 1
  report.push({ where, problem: what })
  console.error(`FAIL ${where}: ${what}`)
}

// The components page shows PageHeader demos, each with its own h1, between the sections' h2/h3 headings: heading
// order is checked on the other pages only.
async function axe(page, where) {
  const skipHeadingOrder = where.startsWith('components/')
  await page.addScriptTag({ content: axeSource })
  const result = await page.evaluate(async (skip) => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      rules: { 'color-contrast-enhanced': { enabled: true }, region: { enabled: false }, 'heading-order': { enabled: !skip } },
    })
    return r.violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }))
  }, skipHeadingOrder)
  for (const v of result) fail(where, `axe ${v.id}: ${v.help} (${v.nodes.join(', ')})`)
  return result.length
}

const SIZES = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } }
for (const pageId of ['components', 'layout', 'dashboard', 'shell']) {
  for (const theme of THEMES) {
    for (const scheme of ['light', 'dark']) {
      for (const [w, viewport] of Object.entries(SIZES)) {
        const where = `${pageId}/${theme}/${scheme}/${w}`
        const page = await browser.newPage({ viewport, colorScheme: scheme, deviceScaleFactor: 1 })
        page.on('pageerror', (e) => fail(where, `page error: ${e.message}`))
        page.on('console', (m) => {
          if (m.type() === 'error') fail(where, `console error: ${m.text()}`)
        })
        const q = new URLSearchParams({ test: '', sections: 'all', theme: scheme, brand: theme, ...(pageId === 'components' ? {} : { page: pageId }), ...(w === '390' ? { width: 'phone' } : {}) })
        await page.goto(`${base}?${q}`, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        const attr = await page.evaluate(() => document.documentElement.getAttribute('data-by-theme'))
        if (attr !== theme) fail(where, `html data-by-theme is ${attr}`)
        const n = await axe(page, where)
        await page.screenshot({ path: path.join(out, `${pageId}-${theme}-${w}-${scheme}.png`) })
        if (pageId === 'dashboard') {
          try {
            await page.getByRole('button', { name: 'Edit layout' }).click()
            // A phone grid has no handle: the Arrange menu steps through the stacked order. Wider grids: arrows on the handle.
            const control = w === '390' ? page.getByRole('button', { name: 'Arrange Waiting on you', exact: true }) : page.getByRole('button', { name: 'Move Waiting on you', exact: true })
            if (w === '390') {
              await control.click()
              await page.getByRole('button', { name: 'Move up', exact: true }).click()
            } else {
              await control.focus()
              await page.keyboard.press('ArrowRight')
            }
            const said = await page.getByTestId('dashboard.widgets.status').innerText()
            if (!/Moved Waiting on you|can't move/.test(said)) fail(where, `status after a move said "${said}"`)
            if (!(await control.evaluate((el) => el === document.activeElement))) fail(where, 'focus left the control that made the move')
            await axe(page, `${where}/editing`)
            await page.screenshot({ path: path.join(out, `dashboard-editing-${theme}-${w}-${scheme}.png`) })
            await page.getByRole('button', { name: /^Undo/ }).click()
            await page.getByRole('button', { name: 'Done' }).click()
          } catch (e) {
            fail(where, `edit-mode walk: ${e.message.split('\n')[0]}`)
          }
        }
        report.push({ where, axeViolations: n })
        await page.close()
      }
    }
  }
}
await browser.close()
server.close()
fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify({ failures, report }, null, 2)}\n`)
console.log(`${failures ? `${failures} problem(s)` : 'every page passes'}: ${report.filter((r) => 'axeViolations' in r).length} page views checked; screenshots in ${out}`)
process.exit(failures ? 1 : 0)

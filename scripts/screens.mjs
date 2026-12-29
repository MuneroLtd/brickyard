#!/usr/bin/env node
// screens.mjs <base-url> <out-dir> [--sections]: screenshots of the catalogue at 390 and 1440 px, light and dark, in
// test mode (no animation, fixed clock). Full-page shots go to <out-dir>/catalog-<width>-<scheme>.jpg, the first screen to
// catalog-top-<width>-<scheme>.png; --sections also
// writes one shot per component section (<out-dir>/sections/<name>-<width>-<scheme>.png) for close inspection.
//
// Needs Playwright: PLAYWRIGHT=<path to playwright or playwright-core index.mjs>; CHROME=<chromium binary> if
// Playwright's own browser is not installed. Fails (exit 1) on any page error or console error.
import fs from 'node:fs'
import path from 'node:path'

const [base, out] = process.argv.slice(2)
if (!base || !out) {
  console.error('usage: screens.mjs <base-url> <out-dir> [--sections]')
  process.exit(2)
}
const sections = process.argv.includes('--sections')
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright')
const browser = await pw.chromium.launch({ headless: true, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] })
fs.mkdirSync(path.join(out, 'sections'), { recursive: true })

const SIZES = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } }
let failures = 0
for (const scheme of ['light', 'dark']) {
  for (const [w, viewport] of Object.entries(SIZES)) {
    const page = await browser.newPage({ viewport, colorScheme: scheme, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => {
      failures += 1
      console.error(`PAGEERROR ${w}/${scheme}: ${e.message}`)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        failures += 1
        console.error(`CONSOLE ${w}/${scheme}: ${m.text()}`)
      }
    })
    const url = `${base}?test&sections=all&theme=${scheme}${w === '390' ? '&width=phone' : ''}`
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    // Full pages as JPEG (they are long); the top of the page as PNG.
    await page.screenshot({ path: path.join(out, `catalog-${w}-${scheme}.jpg`), fullPage: true, type: 'jpeg', quality: 82 })
    await page.screenshot({ path: path.join(out, `catalog-top-${w}-${scheme}.png`) })
    if (sections) {
      for (const el of await page.locator('section.component').all()) {
        const id = await el.getAttribute('id')
        await el.screenshot({ path: path.join(out, 'sections', `${id}-${w}-${scheme}.png`) })
      }
    }
    await page.close()
  }
}
await browser.close()
console.log(`screenshots in ${out}${failures ? `; ${failures} page/console error(s)` : ''}`)
process.exit(failures ? 1 : 0)

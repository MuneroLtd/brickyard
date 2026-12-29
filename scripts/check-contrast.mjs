#!/usr/bin/env node
// check-contrast.mjs: every shipped theme must pass WCAG 2.2 AAA on every pair Brickyard components draw, in every mode
// (docs/PRINCIPLES.md P23). The pairs and their floors are in theme-lib.mjs, which checks an app's own theme the same way.
// Exits 1 on any failure and prints the lowest text pair per mode. `--table` prints every pair.
import { contrastPairs, contrastProblems, listThemes, loadTheme, themeId, toCss } from './theme-lib.mjs'

const table = process.argv.includes('--table')
let failures = 0
for (const file of listThemes()) {
  const theme = loadTheme(file)
  const id = themeId(theme, file)
  const css = toCss(theme)
  for (const p of [...css.problems, ...contrastProblems(css)]) {
    console.error(`FAIL ${id}: ${p.where} ${p.what} ${p.fix}`)
    failures += 1
  }
  for (const [mode, colors] of Object.entries(css.modes)) {
    const pairs = contrastPairs(colors)
    if (table) for (const p of pairs) console.log(`${id}/${mode}\t${p.fg}\ton ${p.bg}\t${p.ratio.toFixed(2)}\t${p.ratio >= p.min ? 'ok' : 'FAIL'}`)
    const lowest = pairs.filter((p) => p.min === 7).sort((a, b) => a.ratio - b.ratio)[0]
    console.log(`${id}/${mode}: ${pairs.length} pairs; lowest text pair ${lowest.fg} on ${lowest.bg} = ${lowest.ratio.toFixed(3)}:1`)
  }
}
if (failures) {
  console.error(`${failures} contrast failure(s)`)
  process.exit(1)
}
console.log('AAA contrast: every pair passes')

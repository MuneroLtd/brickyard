// node scripts/visual-counts.mjs <log>: how many tests each spec file ran, from the visual suite's list output.
// Prints one tab-separated line per spec file and browser (spec, browser, passed, failed, skipped, seconds), then a
// total line. Exit 1 when the log's own summary does not agree with the lines, or when no test ran: a count that
// cannot be trusted is not evidence.
import fs from 'node:fs'
import { isMain } from './is-main.mjs'

const LINE = /^\s*(✓|✘|-)\s+\d+ \[(\w+)\] › (?:tests\/visual\/)?([\w-]+)\.spec\.ts.*?(?:\((\d+(?:\.\d+)?)(ms|s|m)\))?\s*$/
const SECONDS = { ms: 0.001, s: 1, m: 60 }
const KIND = { '✓': 'passed', '✘': 'failed', '-': 'skipped' }

/** The rows, their total, and what is wrong with them (null when the log's summary agrees). */
export function counts(log) {
  const rows = new Map()
  const total = { passed: 0, failed: 0, skipped: 0, seconds: 0 }
  for (const line of log.split('\n')) {
    const m = LINE.exec(line)
    if (!m) continue
    const key = `${m[3]}\t${m[2]}`
    const row = rows.get(key) ?? { passed: 0, failed: 0, skipped: 0, seconds: 0 }
    const seconds = m[4] ? Number(m[4]) * SECONDS[m[5]] : 0
    for (const r of [row, total]) {
      r[KIND[m[1]]] += 1
      r.seconds += seconds
    }
    rows.set(key, row)
  }
  const said = (word) => Number(new RegExp(`^\\s+(\\d+) ${word}\\b`, 'm').exec(log)?.[1] ?? 0)
  const off = ['passed', 'failed', 'skipped'].filter((word) => said(word) !== total[word])
  const cut = ['interrupted', 'did not run'].filter((word) => said(word) > 0)
  let problem = null
  if (total.passed + total.failed === 0) problem = 'no test ran'
  else if (cut.length) problem = `the run was cut short: ${cut.map((w) => `${said(w)} ${w}`).join(', ')}`
  else if (off.length) problem = `the summary differs from the lines: ${off.map((w) => `${said(w)} ${w}, counted ${total[w]}`).join('; ')}`
  return { rows: [...rows].sort(([a], [b]) => (a < b ? -1 : 1)), total, problem }
}

if (isMain(import.meta.url)) {
  const { rows, total, problem } = counts(fs.readFileSync(process.argv[2], 'utf8'))
  const cells = (r) => [r.passed, r.failed, r.skipped, Math.round(r.seconds)].join('\t')
  console.log('spec\tbrowser\tpassed\tfailed\tskipped\tseconds')
  for (const [key, row] of rows) console.log(`${key}\t${cells(row)}`)
  console.log(`total\t\t${cells(total)}`)
  if (problem) {
    console.error(`visual-counts: ${problem}`)
    process.exit(1)
  }
}

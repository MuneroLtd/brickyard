// What the visual suite's log is turned into as evidence: counts per spec file and browser, refused when they do not
// agree with the run's own summary.
import { describe, expect, it } from 'vitest'
import { counts } from './visual-counts.mjs'

const LOG = [
  'Running 5 tests using 2 workers',
  '  ✓  1 [chromium] › tests/visual/button.spec.ts:10:5 › a press (1.5s)',
  '  ✘  2 [chromium] › tests/visual/button.spec.ts:20:5 › a ring (500ms)',
  '  ✓  3 [webkit] › tests/visual/button.spec.ts:10:5 › a press · 320 (2) (1.0m)',
  '  -  4 [webkit] › tests/visual/site-axe.spec.ts:5:5 › only elsewhere',
  '  ✓  5 [chromium] › tests/visual/site-axe.spec.ts:5:5 › a page (2.0s)',
  '',
  '  1 failed',
  '    [chromium] › tests/visual/button.spec.ts:20:5 › a ring',
  '  1 skipped',
  '  3 passed (1.2m)',
].join('\n')

describe('visual-counts', () => {
  it('counts each spec file in each browser', () => {
    const { rows, total, problem } = counts(LOG)
    expect(problem).toBeNull()
    expect(rows).toEqual([
      ['button\tchromium', { passed: 1, failed: 1, skipped: 0, seconds: 2 }],
      ['button\twebkit', { passed: 1, failed: 0, skipped: 0, seconds: 60 }],
      ['site-axe\tchromium', { passed: 1, failed: 0, skipped: 0, seconds: 2 }],
      ['site-axe\twebkit', { passed: 0, failed: 0, skipped: 1, seconds: 0 }],
    ])
    expect(total).toEqual({ passed: 3, failed: 1, skipped: 1, seconds: 64 })
  })

  it('refuses a log whose summary differs from its lines', () => {
    expect(counts(LOG.replace('3 passed', '4 passed')).problem).toBe('the summary differs from the lines: 4 passed, counted 3')
  })

  it('refuses a run that was cut short, and one in which nothing ran', () => {
    expect(counts(`${LOG}\n  2 did not run`).problem).toBe('the run was cut short: 2 did not run')
    expect(counts('Error: No tests found').problem).toBe('no test ran')
  })
})

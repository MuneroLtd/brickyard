// axe-core check for component tests (P43). Runs WCAG 2.0/2.1/2.2 A, AA and AAA rules plus best practices. Which rules
// run, and why each one that does not is off, is axe-rules.json: the site's accessibility page reads it too.
// jsdom cannot compute colour, so colour-contrast is off here: contrast is enforced on the theme by
// scripts/check-contrast.mjs (P23) and checked by eye on the catalogue screenshots.
import axe from 'axe-core'
import { expect } from 'vitest'
import rules from './axe-rules.json'

export async function expectNoAxeViolations(root: Element = document.body): Promise<void> {
  // React Aria's live announcer (appended to <body> once something announces) is RAC's own node, not ours.
  const result = await axe.run({ include: [root], exclude: [['[data-live-announcer]']] } as unknown as axe.ElementContext, {
    runOnly: { type: 'tag', values: rules.tags },
    rules: Object.fromEntries(rules.off.map(({ rule }) => [rule, { enabled: false }])),
  })
  const summary = result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
  expect(summary).toEqual([])
}

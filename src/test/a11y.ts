// axe-core check for component tests (P43). Runs WCAG 2.0/2.1/2.2 A, AA and AAA rules plus best practices. Which rules
// run, and why each one that does not is off, is axe-rules.json: the site's accessibility page reads it too.
// jsdom cannot compute colour, so colour-contrast is off here: contrast is enforced on the theme by
// scripts/check-contrast.mjs (P23) and checked by eye on the catalogue screenshots.
import axe from 'axe-core'
import { expect } from 'vitest'
import rules from './axe-rules.json'

// Runs `check` with each element's computed style worked out once. axe asks for the same style several times, and jsdom
// goes through every style rule again each time: most of the time a long page's check took. axe judges the page as it
// stands when the run starts, so the first answer holds until the run ends. Inline code with the same attributes in the
// same parent shares one answer: no rule styles it by its place among its siblings, and /changelog/ has over 2,000.
async function withStylesKept<T>(check: () => Promise<T>): Promise<T> {
  const original = window.getComputedStyle
  const kept = new WeakMap<Element, CSSStyleDeclaration>()
  const codeIn = new WeakMap<Element, Map<string, CSSStyleDeclaration>>()
  const read = (element: Element): CSSStyleDeclaration => {
    const parent = element.parentElement
    if (element.localName !== 'code' || element.childElementCount > 0 || !parent) return original.call(window, element)
    const siblings = codeIn.get(parent) ?? new Map<string, CSSStyleDeclaration>()
    codeIn.set(parent, siblings)
    const attributes = JSON.stringify([...element.attributes].map(({ name, value }) => [name, value]))
    const style = siblings.get(attributes) ?? original.call(window, element)
    siblings.set(attributes, style)
    return style
  }
  window.getComputedStyle = (element, pseudo) => {
    if (pseudo) return original.call(window, element, pseudo)
    const style = kept.get(element) ?? read(element)
    kept.set(element, style)
    return style
  }
  try {
    return await check()
  } finally {
    window.getComputedStyle = original
  }
}

export async function expectNoAxeViolations(root: Element = document.body): Promise<void> {
  // React Aria's live announcer (appended to <body> once something announces) is RAC's own node, not ours.
  const context = { include: [root], exclude: [['[data-live-announcer]']] } as unknown as axe.ElementContext
  const result = await withStylesKept(() =>
    axe.run(context, {
      runOnly: { type: 'tag', values: rules.tags },
      rules: Object.fromEntries(rules.off.map(({ rule }) => [rule, { enabled: false }])),
    }),
  )
  const summary = result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
  expect(summary).toEqual([])
}

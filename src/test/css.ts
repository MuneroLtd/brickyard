// Reads the CSS Modules vitest loads (vitest.config.ts: css.include), so a test can prove a rule a component relies
// on is there and applies to the element: jsdom does not lay out, but it parses the stylesheets and matches selectors.

/** Every style rule in the document, including those inside @layer, @media and @container blocks. */
export function styleRules(): CSSStyleRule[] {
  const out: CSSStyleRule[] = []
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if ('selectorText' in r) out.push(r as CSSStyleRule)
      else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
    }
  }
  for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules)
  return out
}

/** The values a component's own rules (class prefix `by-<Component>`) declare for `prop` on `el`, in source order. */
export function declared(el: Element, component: string, prop: string): string[] {
  return styleRules()
    .filter((r) => r.selectorText.includes('by-' + component + '-') && r.style.getPropertyValue(prop) !== '' && safeMatches(el, r.selectorText))
    .map((r) => r.style.getPropertyValue(prop))
}

/** The rule (and the @container or @media condition around it) declaring `prop` whose selector text contains `part`. */
export function ruleWith(part: string, prop: string): { readonly rule: CSSStyleRule; readonly condition: string } | undefined {
  for (const rule of styleRules()) {
    if (!rule.selectorText.includes(part) || rule.style.getPropertyValue(prop) === '') continue
    const parent = rule.parentRule as (CSSRule & { conditionText?: string }) | null
    return { rule, condition: parent?.conditionText ?? '' }
  }
  return undefined
}

/** Says whether an @media or @container condition holds in the environment a test models; throws on one it does not. */
export type ConditionCheck = (kind: 'media' | 'container' | 'supports', condition: string) => boolean

/**
 * The value the cascade gives `prop` on `el` from a component's own rules (class prefix `by-<Component>`), or undefined
 * when none of them sets it (the element inherits or keeps the initial value). jsdom parses and matches the stylesheets
 * but resolves no cascade, so this does: the matching rule of highest specificity wins, a later one wins a tie, and a
 * rule inside @media, @container or @supports counts only where `holds` says its condition is true. It throws rather
 * than guess at what it does not model: !important, rules in more than one cascade layer, a shorthand and its longhand
 * disagreeing in one rule. `prop` is `color`, `background-color` (also read from `background`) or `border-color`
 * (also read from the colour in a `border` shorthand), or any other longhand, read as written.
 */
export function cascaded(el: Element, component: string, prop: string, holds: ConditionCheck): string | undefined {
  const own = styleRules().filter((r) => r.selectorText.includes('by-' + component + '-'))
  const layers = new Set(own.map(layerOf))
  if (layers.size > 1) throw new Error('cascaded: ' + component + ' rules sit in more than one layer (' + [...layers].join(', ') + '); layer order is not modelled')
  return winning(own, (s) => el.matches(s), prop, holds)
}

/**
 * The outline a focused element draws while the browser matches :focus-visible, as it still does after Tab and then a
 * pointer press that moves no focus. The component's own rules (class prefix `by-<Component>`, one layer, as in
 * `cascaded`) sit in the components layer, so any of them that sets `outline` wins; otherwise the reset layer of
 * base.css (`baseCss`, the file's text) decides. jsdom keeps its own idea of :focus-visible, so every :focus-visible in
 * either is read as :focus, and the element must be the focused one. Undefined when no rule sets an outline.
 */
export function focusVisibleOutline(el: Element, component: string, baseCss: string, holds: ConditionCheck): string | undefined {
  if (el.ownerDocument.activeElement !== el) throw new Error('focusVisibleOutline: the element is not focused')
  const matches = (s: string) => el.matches(s.replaceAll(':focus-visible', ':focus'))
  const own = styleRules().filter((r) => r.selectorText.includes('by-' + component + '-'))
  const layers = new Set(own.map(layerOf))
  if (layers.size > 1) throw new Error('focusVisibleOutline: ' + component + ' rules sit in more than one layer (' + [...layers].join(', ') + ')')
  const mine = winning(own, matches, 'outline', holds)
  if (mine !== undefined) return mine
  const style = document.createElement('style')
  style.textContent = baseCss.replace(/@import[^;]+;/g, '')
  document.head.append(style)
  try {
    const rules: CSSStyleRule[] = []
    const walk = (list: CSSRuleList) => {
      for (const r of Array.from(list)) {
        if ('selectorText' in r) rules.push(r as CSSStyleRule)
        else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
      }
    }
    if (style.sheet) walk(style.sheet.cssRules)
    return winning(rules.filter((r) => layerOf(r) === 'reset'), matches, 'outline', holds)
  } finally {
    style.remove()
  }
}

/**
 * The value of `prop` among the rules of one layer: the matching rule of highest specificity wins, a later one wins a
 * tie, and a rule inside @media, @container or @supports counts only where `holds` says its condition is true.
 */
function winning(rules: readonly CSSStyleRule[], matches: (selector: string) => boolean, prop: string, holds: ConditionCheck): string | undefined {
  let winner: { readonly value: string; readonly weight: number } | undefined
  for (const rule of rules) {
    if (!conditionsHold(rule, holds)) continue
    const weights = splitTopLevel(rule.selectorText, ',').filter(matches).map(specificity)
    if (weights.length === 0) continue
    const value = declaredValue(rule, prop)
    if (value === undefined) continue
    const weight = Math.max(...weights)
    // Rules come in source order, so a later rule of equal weight replaces the earlier one, as in the cascade.
    if (winner === undefined || weight >= winner.weight) winner = { value, weight }
  }
  return winner?.value
}

function layerOf(rule: CSSRule): string {
  for (let p = rule.parentRule; p; p = p.parentRule) {
    if (p.constructor.name === 'CSSLayerBlockRule') return (p as CSSRule & { name: string }).name
  }
  return '(unlayered)'
}

function conditionsHold(rule: CSSRule, holds: ConditionCheck): boolean {
  for (let p = rule.parentRule; p; p = p.parentRule) {
    const condition = (p as CSSRule & { conditionText?: string }).conditionText ?? ''
    const kind = p.constructor.name
    if (kind === 'CSSMediaRule' && !holds('media', condition)) return false
    if (kind === 'CSSContainerRule' && !holds('container', condition)) return false
    if (kind === 'CSSSupportsRule' && !holds('supports', condition)) return false
  }
  return true
}

function declaredValue(rule: CSSStyleRule, prop: string): string | undefined {
  const read = (name: string): string | undefined => {
    const v = rule.style.getPropertyValue(name)
    if (v === '') return undefined
    if (rule.style.getPropertyPriority(name) !== '') throw new Error('cascaded: !important on ' + name + ' in "' + rule.selectorText + '" is not modelled')
    return v
  }
  const pick = (longhand: string | undefined, shorthand: string | undefined): string | undefined => {
    if (longhand !== undefined && shorthand !== undefined && longhand !== shorthand) {
      throw new Error('cascaded: "' + rule.selectorText + '" sets ' + prop + ' twice (' + longhand + ' and ' + shorthand + '); declaration order is not modelled')
    }
    return longhand ?? shorthand
  }
  if (prop === 'background-color') return pick(read('background-color'), read('background'))
  if (prop === 'border-color') {
    const border = read('border')
    // A border shorthand jsdom could not expand (it holds var()): its colour is the last top-level part.
    return pick(read('border-color'), border === undefined ? undefined : splitTopLevel(border, ' ').at(-1))
  }
  return read(prop)
}

/** Splits on a separator outside parentheses and quotes; empty parts dropped. */
function splitTopLevel(text: string, separator: ',' | ' '): string[] {
  const parts: string[] = []
  let depth = 0
  let quote = ''
  let current = ''
  for (const ch of text) {
    if (quote !== '') {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") quote = ch
    else if (ch === '(' || ch === '[') depth += 1
    else if (ch === ')' || ch === ']') depth -= 1
    else if (depth === 0 && (ch === separator || (separator === ' ' && /\s/.test(ch)))) {
      if (current.trim() !== '') parts.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  if (current.trim() !== '') parts.push(current.trim())
  return parts
}

/** A selector's specificity as one number (ids x 10000 + classes, attributes and pseudo-classes x 100 + types). */
export function specificity(selector: string): number {
  const s = selector.trim()
  const argumentEnd = (open: number): number => {
    let depth = 1
    let i = open + 1
    for (; depth > 0; i += 1) {
      if (i >= s.length) throw new Error('specificity: unbalanced parentheses in "' + selector + '"')
      if (s[i] === '(') depth += 1
      else if (s[i] === ')') depth -= 1
    }
    return i
  }
  // Simple selectors and combinators, each with its weight; a functional pseudo-class is handled below.
  const tokens: readonly (readonly [RegExp, number])[] = [
    [/^[\s>+~]+/, 0],
    [/^#[\w-]+/, 10000],
    [/^\.[\w-]+/, 100],
    [/^\[[^\]]+\]/, 100],
    [/^::[\w-]+/, 1],
    [/^:[\w-]+(?!\()/, 100],
    [/^[a-zA-Z][\w-]*/, 1],
    [/^\*/, 0],
  ]
  let score = 0
  let at = 0
  while (at < s.length) {
    const rest = s.slice(at)
    const fn = /^:([\w-]+)\(/.exec(rest)
    if (fn) {
      const name = (fn[1] ?? '').toLowerCase()
      const end = argumentEnd(at + fn[0].length - 1)
      const inner = s.slice(at + fn[0].length, end - 1)
      // :where() weighs nothing; :not(), :is() and :has() weigh their heaviest argument; any other counts as a class.
      if (name === 'not' || name === 'is' || name === 'has') score += Math.max(...splitTopLevel(inner, ',').map(specificity))
      else if (name !== 'where') score += 100
      at = end
      continue
    }
    const hit = tokens.map(([pattern, weight]) => [pattern.exec(rest), weight] as const).find(([m]) => m !== null)
    if (hit === undefined || hit[0] === null) throw new Error('specificity: selector not understood: "' + selector + '" at "' + rest + '"')
    score += hit[1]
    at += hit[0][0].length
  }
  return score
}

function safeMatches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector)
  } catch {
    return false
  }
}

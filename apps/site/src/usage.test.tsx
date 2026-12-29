/// <reference types="@testing-library/jest-dom/vitest" />
// The usage code on a component's page is the code of the example shown above it. Both are written by hand (the code in
// meta.json, the example in the catalogue), so this reads the code and holds the example to it: the words are the same in
// both, and so are the component's props and how many of it there are. Data and handlers the code only names
// (`rows={jobs}`) are the reader's own, so nothing is asked of them.
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import { isValidElement } from 'react'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { ENTRIES } from './entries'
import { exampleTestId, startState } from './pages/ComponentExample'

const CATALOGUES = new Map(
  Object.entries(import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx', { eager: true })).map(([path, entry]) => [path.split('/').at(-2) ?? path, entry]),
)

/** Props whose words a reader sees or hears. */
const WORDS = new Set([
  ...['label', 'title', 'sub', 'meta', 'caption', 'beforeLabel', 'afterLabel', 'alt', 'summary', 'reason', 'valueText', 'placeholder', 'description'],
  ...['actionLabel', 'unit', 'header', 'initials', 'detail', 'badge', 'stateText'],
])

interface Usage {
  /** The words the code writes. */
  readonly words: readonly string[]
  /** Each use of the component itself: its literal props, and the names of the rest. */
  readonly uses: readonly { readonly props: Readonly<Record<string, unknown>>; readonly named: ReadonlySet<string> }[]
  /** The props, as Component.prop, that the code fills from the reader's own data (`rows={jobs}`). */
  readonly own: ReadonlySet<string>
}

const literal = (node: ts.Expression | undefined): unknown => {
  if (node === undefined) return true
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand)) return -Number(node.operand.text)
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false
  return undefined
}

function read(code: string, name: string): Usage {
  const source = ts.createSourceFile('usage.tsx', code.trimStart().startsWith('<') ? `const usage = <>${code}</>` : code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const words: string[] = []
  const uses: { props: Record<string, unknown>; named: Set<string> }[] = []
  const own = new Set<string>()
  const declared = new Set<string>()
  const word = (prop: string, value: unknown) => {
    if (WORDS.has(prop) && (typeof value === 'string' || typeof value === 'number')) words.push(String(value))
  }
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node)) declared.add(node.name.getText())
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim()
      if (text) words.push(text)
    }
    if (ts.isJsxAttribute(node)) {
      const value = node.initializer && ts.isJsxExpression(node.initializer) ? literal(node.initializer.expression) : literal(node.initializer as ts.StringLiteral | undefined)
      word(node.name.getText(), value)
    }
    if (ts.isPropertyAssignment(node)) word(node.name.getText(), literal(node.initializer))
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText() === name) {
      const props: Record<string, unknown> = {}
      const named = new Set<string>()
      for (const a of node.attributes.properties) {
        if (!ts.isJsxAttribute(a)) continue
        const value = a.initializer && ts.isJsxExpression(a.initializer) ? literal(a.initializer.expression) : literal(a.initializer as ts.StringLiteral | undefined)
        if (value !== undefined) props[a.name.getText()] = value
        else named.add(a.name.getText())
      }
      uses.push({ props, named })
    }
    // Data the code only names: a prop given an identifier, or children made by mapping one.
    if (ts.isJsxExpression(node) && node.expression) {
      const value = node.expression
      const tag = (n: ts.Node): string => (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n) ? n.tagName.getText() : '')
      if (ts.isJsxAttribute(node.parent) && ((ts.isIdentifier(value) && !declared.has(value.text)) || ts.isPropertyAccessExpression(value))) own.add(`${tag(node.parent.parent.parent)}.${node.parent.name.getText()}`)
      if (ts.isJsxElement(node.parent) && ts.isCallExpression(value)) own.add(`${tag(node.parent.openingElement)}.children`)
      if (ts.isJsxElement(node.parent) && ts.isStringLiteral(value) && value.text.trim()) words.push(value.text)
      if (ts.isArrayLiteralExpression(value)) for (const e of value.elements) if (ts.isStringLiteral(e)) words.push(e.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { words, uses, own }
}

/** Every use of a component in a tree of elements, whether as a child or in a prop, with its props. */
function usesIn(node: unknown, name: string, found: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) for (const n of node) usesIn(n, name, found)
  else if (isValidElement(node)) {
    const type = node.type as { displayName?: string; name?: string } | string
    const props = node.props as Record<string, unknown>
    if (typeof type !== 'string' && (type.displayName ?? type.name) === name) found.push(props)
    for (const value of Object.values(props)) usesIn(value, name, found)
  }
  return found
}

/**
 * The words an example writes: the text and the props a reader sees, in its elements, a closed overlay's included. A
 * prop the code fills from the reader's own data is left out.
 */
function wordsIn(node: unknown, name: string, own: ReadonlySet<string>, found: string[] = []): string[] {
  if (typeof node === 'string' || typeof node === 'number') found.push(String(node).replace(/\s+/g, ' ').trim())
  else if (typeof node === 'function') wordsIn((node as (x: unknown) => unknown)({ close: () => undefined }), name, own, found)
  else if (Array.isArray(node)) for (const n of node) wordsIn(n, name, own, found)
  else if (isValidElement(node)) {
    const tag = typeof node.type === 'string' ? node.type : ((node.type as { displayName?: string; name?: string }).displayName ?? (node.type as { name?: string }).name ?? '')
    for (const [prop, value] of Object.entries(node.props as Record<string, unknown>)) {
      if (own.has(`${tag}.${prop}`)) continue
      if (prop === 'children' || typeof value === 'object') wordsIn(value, name, own, found)
      else if (WORDS.has(prop) && value !== '' && typeof value !== 'function') found.push(String(value))
    }
  } else if (typeof node === 'object' && node !== null) {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'object') wordsIn(value, name, own, found)
      else if (WORDS.has(key) && typeof value !== 'function') found.push(String(value))
    }
  }
  return found.filter(Boolean)
}

/** Pictures have an address in the code and inline data in the catalogue; state is held by the app or by the component. */
const HELD = new Set(['src', 'logo', 'testId', 'children', 'value', 'defaultValue', 'defaultSelected', 'isSelected', 'initialFocus'])
/** The words of two lists are compared joined, so that a line break in the code splits nothing. */
const joined = (words: readonly string[]) => words.join(' ').replace(/\s+/g, ' ')

/** What differs between a component's usage code and its example, one line each. */
function differences(name: string): string[] {
  const entry = ENTRIES.find((e) => e.name === name)
  const catalogue = CATALOGUES.get(name)
  if (!entry || !catalogue) throw new Error(name)
  const { words, uses, own } = read(entry.example, name)
  const testId = exampleTestId(entry)
  const node = catalogue.example?.render?.({ testId }) ?? catalogue.states[startState(entry, catalogue)]?.render({ testId })
  const shownWords = wordsIn(node, name, own)
  const [code, page] = [joined(words), joined(shownWords)]
  const out = [...words.filter((w) => !page.includes(w)).map((w) => `not in the example: ${w}`), ...shownWords.filter((w) => !code.includes(w)).map((w) => `not in the code: ${w}`)]
  const shown = usesIn(node, name)
  if (uses.length !== shown.length) out.push(`${uses.length} in the code, ${shown.length} in the example`)
  uses.forEach(({ props, named }, i) => {
    const drawn = shown[i] ?? {}
    for (const [prop, value] of Object.entries(props)) if (!HELD.has(prop) && !Object.is(drawn[prop], value)) out.push(`${prop}: ${String(value)} in the code, ${String(drawn[prop])} in the example`)
    for (const [prop, value] of Object.entries(drawn)) {
      if (typeof value !== 'object' && typeof value !== 'function' && value !== undefined && !HELD.has(prop) && !(prop in props) && !named.has(prop)) out.push(`${prop}: ${String(value)} in the example, not in the code`)
    }
  })
  return out
}

describe('the usage code is the code of the example', () => {
  it.each(ENTRIES.map((e) => e.name))('%s', (name) => {
    expect(differences(name)).toEqual([])
  })
})

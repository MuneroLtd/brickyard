/// <reference types="node" />
// interactive-needs-handle: an element of a component whose root is interactive needs a handle a test can find it by
// (docs/OVERVIEW.md -> AI-native testability: roles and names first, a test ID as the fallback): an accessible-name prop (label,
// aria-label, aria-labelledby), text among its children, or a testId. Whether a root is interactive is measured, not
// written: the component's index entry (measured.rootRoles) holds a WAI-ARIA widget role. Brickyard's own components
// are read from its index.json; an app registers its own component folder with that folder's index (the same kit,
// @munero/brickyard/component-index, measures it), so one rule holds both. A spread of props may carry a handle, so an
// element with a spread is left alone.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { cwd as processCwd } from 'node:process'
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { componentsByName } from '../utils/componentIndex'
import { listen, reported, T } from './ast'

/** Brickyard's own package name: its components are imported from it and its index is resolved through it. */
const PACKAGE = '@munero/brickyard'

/**
 * The roles of a control a user operates: WAI-ARIA 1.2 §5.3.2 (Widget Roles, read 2026-11-30), its standalone and
 * composite widgets, less progressbar, tabpanel and separator, which that list holds but which show rather than take
 * input. A root with one of these needs a handle.
 */
export const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  'button',
  'checkbox',
  'combobox',
  'grid',
  'gridcell',
  'link',
  'listbox',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'radiogroup',
  'scrollbar',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'tablist',
  'textbox',
  'tree',
  'treegrid',
  'treeitem',
])

/** The props that give an element its accessible name, and the test ID that stands in for one. */
const HANDLE_PROPS = new Set(['label', 'aria-label', 'aria-labelledby', 'testId'])

export interface ComponentFolder {
  /** The module the folder's components are imported from: '<from>' (a barrel) or '<from>/<Name>'. */
  readonly from: string
  /** The folder's index.json, from ESLint's working directory: components as a list of named entries or keyed by name. */
  readonly index: string
}

export interface InteractiveNeedsHandleOptions {
  /** An app's own component folders, each with its index; Brickyard's own components are always read. */
  readonly folders?: readonly ComponentFolder[]
}

const indexes = new Map<string, Record<string, readonly string[]>>()

/** Brickyard's own index.json, through the package's own name (Node resolves a package's self-reference). */
export function brickyardIndexPath(): string {
  return createRequire(import.meta.url).resolve(`${PACKAGE}/index.json`)
}

/** An index entry's root roles: `measured.rootRoles` (Brickyard's index), or `rootRoles` (an index of measurements). */
function rootRolesOf(entry: unknown): readonly string[] {
  if (typeof entry !== 'object' || entry === null) return []
  const measured = (entry as { measured?: { rootRoles?: unknown } }).measured
  const roles = measured?.rootRoles ?? (entry as { rootRoles?: unknown }).rootRoles
  return Array.isArray(roles) ? roles.filter((role): role is string => typeof role === 'string') : []
}

/**
 * Each component's root roles, by name, from an index file: Brickyard's own index.json when no path is given, else the
 * file at the path (from `cwd`). Read once per file; a file that cannot be read or parsed throws, naming it.
 */
export function readIndex(file: string | undefined, cwd: string = processCwd()): Record<string, readonly string[]> {
  const where = file === undefined ? brickyardIndexPath() : path.resolve(cwd, file)
  const cached = indexes.get(where)
  if (cached !== undefined) return cached
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(where, 'utf8'))
  } catch (error) {
    throw new Error(`interactive-needs-handle: cannot read ${where} as an index (${(error as Error).message})`, { cause: error })
  }
  const roles = Object.fromEntries(Object.entries(componentsByName(parsed)).map(([name, entry]) => [name, rootRolesOf(entry)]))
  indexes.set(where, roles)
  return roles
}

/** A source's components, each with its interactive root role, for the modules a file imports them from. */
interface Source {
  readonly from: string
  readonly roles: () => Record<string, readonly string[]>
}

/** The component a module path names, when it is the source's barrel or one of its entry points. */
function entryName(source: Source, module: string): string | null | undefined {
  if (module === source.from) return null
  if (!module.startsWith(`${source.from}/`)) return undefined
  const name = module.slice(source.from.length + 1)
  return /^[A-Z][A-Za-z0-9]*$/.test(name) ? name : undefined
}

/** Whether an element's children include text: a non-blank string, or an expression that is not an element. */
function hasTextChild(element: TSESTree.JSXElement): boolean {
  return element.children.some((child) => {
    if (child.type === T.JSXText) return child.value.trim() !== ''
    if (child.type === T.JSXExpressionContainer) return child.expression.type !== T.JSXEmptyExpression && child.expression.type !== T.JSXElement && child.expression.type !== T.JSXFragment
    return false
  })
}

export const interactiveNeedsHandle: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'An interactive component (its measured root role is a widget role) needs an accessible name or a testId, so a test can find it.' },
    schema: [
      {
        type: 'object',
        properties: {
          folders: {
            type: 'array',
            items: {
              type: 'object',
              properties: { from: { type: 'string', minLength: 1 }, index: { type: 'string', minLength: 1 } },
              required: ['from', 'index'],
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{}],
    messages: {
      noHandle:
        '<{{name}}> is interactive (its root is a {{role}}) but has no accessible name (label, aria-label, aria-labelledby or text) and no testId: give it words, or a testId on the test-ID scheme.',
    },
  },
  create(context) {
    const options = (context.options[0] ?? {}) as InteractiveNeedsHandleOptions
    const sources: Source[] = [
      { from: PACKAGE, roles: () => readIndex(undefined) },
      ...(options.folders ?? []).map((folder) => ({ from: folder.from, roles: () => readIndex(folder.index, context.cwd) })),
    ]
    /** The interactive component each local name stands for, with its first widget role. */
    const interactive = new Map<string, { readonly name: string; readonly role: string }>()
    return listen({
      ImportDeclaration(declaration: TSESTree.ImportDeclaration) {
        for (const source of sources) {
          const entry = entryName(source, declaration.source.value)
          if (entry === undefined) continue
          const roles = source.roles()
          for (const specifier of declaration.specifiers) {
            if (specifier.type !== T.ImportSpecifier) continue
            const imported = specifier.imported.type === T.Identifier ? specifier.imported.name : specifier.imported.value
            if (entry !== null && imported !== entry) continue
            const role = roles[imported]?.find((r) => INTERACTIVE_ROLES.has(r))
            if (role !== undefined) interactive.set(specifier.local.name, { name: imported, role })
          }
          return
        }
      },
      JSXElement(element: TSESTree.JSXElement) {
        const opening = element.openingElement
        if (opening.name.type !== T.JSXIdentifier) return
        const component = interactive.get(opening.name.name)
        if (component === undefined) return
        if (opening.attributes.some((attribute) => attribute.type === T.JSXSpreadAttribute)) return
        const handled = opening.attributes.some((attribute) => attribute.type !== T.JSXSpreadAttribute && attribute.name.type === T.JSXIdentifier && HANDLE_PROPS.has(attribute.name.name))
        if (handled || hasTextChild(element)) return
        context.report({ node: reported(opening), messageId: 'noHandle', data: component })
      },
    })
  },
}

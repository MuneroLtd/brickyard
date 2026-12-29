// no-internal-class: code that names one of Brickyard's own classes, `by-<Component>-<class>`: a selector in a test or a
// script, a CSS-in-JS rule, a class put on an element. Those names follow the component's stylesheet and change in any
// release. A test ID, a role and data-state do not. No fix: which one is right depends on what the code looks for.
// The component is one Brickyard has (index.json), so an app's own `by-` names are left alone.
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { listen, type Node, reported, T } from './ast'
import { readIndex } from './interactiveNeedsHandle'

/** The stylesheets components share (src/internal), whose classes sit beside each component's own. */
export const SHARED: ReadonlySet<string> = new Set(['DateParts', 'OversightParts', 'edgeFade', 'field', 'gap', 'loading', 'optionList', 'pressInput', 'treeRow', 'wholeWords'])

/** `.by-Card-title`, `by-Card-` before an expression. */
const CLASS = /(?<![\w-])by-([A-Za-z][A-Za-z0-9]*)-[\w-]*/g
/** `[class^="by-Card"]`, `[class*='by-']`. */
const SELECTOR = /\[\s*class\s*[*^$|~]?=\s*["']?\s*by-([A-Za-z][A-Za-z0-9]*)?/g

/** The first of Brickyard's own classes in a text, and the component it belongs to. */
function internalIn(text: string): { readonly found: string; readonly component: string } | undefined {
  if (!text.includes('by-')) return undefined
  for (const [found, name] of [...text.matchAll(CLASS), ...text.matchAll(SELECTOR)]) {
    if (name === undefined || SHARED.has(name)) return { found, component: 'the component' }
    if (Object.hasOwn(readIndex(undefined), name)) return { found, component: name }
  }
  return undefined
}

export const noInternalClass: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'No selector or class name uses the by- classes inside Brickyard, which can change in any release.' },
    schema: [],
    messages: {
      internal:
        "{{found}} is a class inside Brickyard and can change in any release. To find the element, use its role, its testId or data-state. To change its look, use {{component}}'s props or a token of the theme.",
    },
  },
  create(context) {
    const check = (node: Node, text: string) => {
      const internal = internalIn(text)
      if (internal !== undefined) context.report({ node: reported(node), messageId: 'internal', data: internal })
    }
    return listen({
      Literal(node: TSESTree.Literal) {
        // A module's path is no selector.
        if (typeof node.value === 'string' && node.parent.type !== T.ImportDeclaration) check(node, node.value)
      },
      TemplateElement(node: TSESTree.TemplateElement) {
        check(node, node.value.cooked ?? '')
      },
    })
  },
}

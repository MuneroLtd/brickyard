// no-hard-coded-style: a colour, a spacing or a text size written as a value in a `style` prop. A theme cannot change it,
// so it stays wrong in the dark, in compact density and in every other theme. The message names the token. No fix: the
// token's value differs from the one written in at least one theme or density, so putting it in changes the page.
//
// It reads the objects written in the prop: in either branch of a choice, after `&&`, and spread into it. A value held in
// a variable, a style object made elsewhere and a stylesheet are out of its sight (docs/OVERVIEW.md, the lint rules).
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { attributeValue, listen, type Node, reported, T, textOf, unwrap } from './ast'
import { colourIn, colourToken, lengthIn, lengthToken } from './literals'

const COLOURED = /^(?:color|background(?:Color|Image)?|border(?:Block|Inline|Top|Right|Bottom|Left)?(?:Start|End)?(?:Color)?|outline(?:Color)?|fill|stroke|boxShadow|textShadow|caretColor|accentColor|textDecoration(?:Color)?|columnRule(?:Color)?)$/
const SPACED = /^(?:(?:margin|padding)(?:Block|Inline|Top|Right|Bottom|Left)?(?:Start|End)?|gap|rowGap|columnGap)$/

/** A property's name in camel case: `'font-size'` is fontSize; a custom property (`--x`) stays as it is. */
function propertyName(property: TSESTree.Property): string | undefined {
  if (property.computed) return undefined
  const name = property.key.type === T.Identifier ? property.key.name : textOf(property.key)
  return name === undefined || name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

/** The values an expression may be: each branch of a choice. */
function branches(node: Node): readonly Node[] {
  const inner = unwrap(node)
  if (inner.type === T.ConditionalExpression) return [...branches(inner.consequent), ...branches(inner.alternate)]
  if (inner.type === T.LogicalExpression) return inner.operator === '&&' ? branches(inner.right) : [...branches(inner.left), ...branches(inner.right)]
  return [inner]
}

/** A value as CSS text: a number is px, as React writes it; a template's expressions are left out. */
function cssText(node: Node): string | undefined {
  if (node.type === T.Literal && typeof node.value === 'number') return `${node.value}px`
  if (node.type === T.UnaryExpression && node.operator === '-') {
    const text = cssText(node.argument)
    return text === undefined ? undefined : `-${text}`
  }
  if (node.type === T.TemplateLiteral) return node.quasis.map((q) => q.value.cooked ?? '').join(' var(--x) ')
  return textOf(node)
}

export const noHardCodedStyle: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'A colour, a spacing or a text size in a style prop is a token of the theme, never a value written in the code.' },
    schema: [],
    messages: {
      colour: '{{value}} is a hard-coded colour, which no theme can change. Use {{use}}.',
      space: '{{value}} is a hard-coded spacing, which no theme can change. Use {{use}}, or the gap of Stack, Cluster or Grid.',
      font: '{{value}} is a hard-coded text size, which no theme can change. Use {{use}}.',
    },
  },
  create(context) {
    const report = (node: Node, messageId: 'colour' | 'space' | 'font', value: string, use: string) => context.report({ node: reported(node), messageId, data: { value, use } })

    const checkProperty = (property: TSESTree.Property) => {
      const name = propertyName(property)
      if (name === undefined) return
      for (const node of branches(property.value)) {
        const css = cssText(node)
        if (css === undefined) continue
        const colour = COLOURED.test(name) || name.startsWith('--') ? colourIn(css) : undefined
        if (colour !== undefined) report(node, 'colour', colour, colourToken(name))
        const length = lengthIn(css)
        if (length === undefined) continue
        const shown = node.type === T.Literal && typeof node.value === 'number' ? String(node.value) : length
        if (SPACED.test(name)) report(node, 'space', shown, lengthToken('space', length))
        else if (name === 'fontSize' || name === 'font') report(node, 'font', shown, lengthToken('font', length))
      }
    }

    const checkObject = (node: Node) => {
      for (const value of branches(node)) {
        if (value.type !== T.ObjectExpression) continue
        for (const member of value.properties) {
          if (member.type === T.SpreadElement) checkObject(member.argument)
          else checkProperty(member)
        }
      }
    }

    return listen({
      JSXAttribute(attribute: TSESTree.JSXAttribute) {
        if (attribute.name.name !== 'style') return
        const value = attributeValue(attribute)
        if (value !== null) checkObject(value)
      },
    })
  },
}

// no-hard-coded-class: a class name that writes a value in place of a token, for an app that uses Tailwind. Two kinds: an
// arbitrary value with a colour or a length in it (`p-[13px]`, `bg-[#fff]`), and a colour of Tailwind's own palette
// (`text-gray-500`, `bg-white`). An arbitrary value that holds a token (`p-[var(--space-4)]`) is right, and so is one
// with neither a colour nor a fixed length (`grid-cols-[1fr_auto]`). No fix: the token's value is not the one written.
//
// It reads class names in `className` and `class`, and in calls of the usual helpers (clsx, cn, cva and the like)
// anywhere, so a list of variants kept beside the component is read too.
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { attributeValue, listen, type Node, reported, T, unwrap } from './ast'
import { colourIn, colourToken, lengthIn, lengthToken } from './literals'

const HELPERS = new Set(['clsx', 'classNames', 'classnames', 'cn', 'cx', 'cva', 'tv', 'twMerge', 'twJoin'])

const COLOUR_UTILITY = 'bg|text|border(?:-[xytrblse])?|divide|outline|ring(?:-offset)?|inset-ring|decoration|from|via|to|fill|stroke|accent|caret|placeholder|(?:inset-|text-|drop-)?shadow'
const HUE = 'slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
/** `hover:dark:bg-red-500/50`, `!text-white`, `border-t-slate-200!`: the utility, then the colour. */
const PALETTE = new RegExp(`^(?:[^\\s\\[\\]]+:|[^\\s]*\\]:)?!?(${COLOUR_UTILITY})-((?:${HUE})-(?:50|[1-9]00|950)|white|black)(?:/[^\\s]+)?!?$`)
/** `p-[13px]`, `md:-mt-[2px]`, `text-[length:14px]`: the utility and the value. */
const ARBITRARY = /^(?:.*:)?!?-?([a-z][a-z-]*)-\[([^\]]+)\](?:\/[^\s]+)?!?$/
/** `[color:red]`: a whole declaration as a class. */
const DECLARATION = /^(?:.*:)?!?\[([a-z-]+):([^\]]+)\]!?$/

const SPACING = /^(?:[mp][xytrblse]?|gap(?:-[xy])?|space-[xy]|scroll-[mp][xytrblse]?|margin.*|padding.*|row-gap|column-gap)$/

/** The strings an expression can put in a class name: not the ones it only compares. */
function* classStrings(node: Node): Generator<{ readonly node: Node; readonly text: string }> {
  const inner = unwrap(node)
  if (inner.type === T.Literal) {
    if (typeof inner.value === 'string') yield { node: inner, text: inner.value }
  } else if (inner.type === T.TemplateLiteral) {
    // A name cut by an expression (`p-${size}`) is not one to judge: only whole names are.
    const text = inner.quasis.map((q) => q.value.cooked ?? '').join('\u0000')
    yield { node: inner, text: text.split(/\s+/).filter((name) => !name.includes('\u0000')).join(' ') }
    for (const expression of inner.expressions) yield* classStrings(expression)
  } else if (inner.type === T.ConditionalExpression) {
    yield* classStrings(inner.consequent)
    yield* classStrings(inner.alternate)
  } else if (inner.type === T.LogicalExpression) {
    if (inner.operator !== '&&') yield* classStrings(inner.left)
    yield* classStrings(inner.right)
  } else if (inner.type === T.BinaryExpression && inner.operator === '+') {
    yield* classStrings(inner.left)
    yield* classStrings(inner.right)
  } else if (inner.type === T.ArrayExpression) {
    for (const element of inner.elements) if (element !== null && element.type !== T.SpreadElement) yield* classStrings(element)
  } else if (inner.type === T.ObjectExpression) {
    // clsx({ 'p-[13px]': wide }) names the class in the key, cva's variants in the value.
    for (const member of inner.properties) {
      if (member.type === T.SpreadElement) continue
      if (!member.computed && member.key.type === T.Literal) yield* classStrings(member.key)
      yield* classStrings(member.value)
    }
  }
}

const isHelper = (call: TSESTree.CallExpression): boolean => call.callee.type === T.Identifier && HELPERS.has(call.callee.name)

export const noHardCodedClass: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'A Tailwind class names a token of the theme: no arbitrary colour or length, and no colour of the default palette.' },
    schema: [],
    messages: {
      arbitrary: '{{name}} writes {{value}} in a class name, which no theme can change. Use {{use}}.',
      palette: "{{name}} is a colour of Tailwind's palette, which no theme can change. Use {{use}}: {{example}}.",
    },
  },
  create(context) {
    const check = (node: Node, name: string) => {
      const palette = PALETTE.exec(name)
      if (palette?.[1] !== undefined) {
        const token = /^(?:bg|from|via|to)/.test(palette[1]) ? '--surface' : /^(?:border|divide)/.test(palette[1]) ? '--border' : /^text$/.test(palette[1]) ? '--ink' : '--accent'
        context.report({ node: reported(node), messageId: 'palette', data: { name, use: colourToken(palette[1] === 'text' ? 'color' : palette[1]), example: `${palette[1]}-[var(${token})]` } })
        return
      }
      const [, utility, raw] = ARBITRARY.exec(name) ?? DECLARATION.exec(name) ?? []
      if (utility === undefined || raw === undefined) return
      // Tailwind writes a space as _ and may name the kind of value first: text-[length:14px].
      const value = raw.replace(/^[a-z-]+:/, '').replaceAll('_', ' ')
      const colour = colourIn(value)
      const length = lengthIn(value)
      const found = colour ?? length
      if (found === undefined) return
      const use =
        colour !== undefined
          ? colourToken(utility === 'text' ? 'color' : utility)
          : SPACING.test(utility)
            ? lengthToken('space', found)
            : /^(?:text|font-size)$/.test(utility)
              ? lengthToken('font', found)
              : /^rounded|radius/.test(utility)
                ? 'var(--radius-control), var(--radius-card) or var(--radius-sheet)'
                : 'a size token such as var(--size-popover), or let the layout set it (Grid, Split, Container)'
      context.report({ node: reported(node), messageId: 'arbitrary', data: { name, value: found, use } })
    }
    const checkAll = (value: Node) => {
      for (const { node, text } of classStrings(value)) for (const name of text.split(/\s+/)) if (name !== '') check(node, name)
    }
    return listen({
      JSXAttribute(attribute: TSESTree.JSXAttribute) {
        if (attribute.name.name !== 'className' && attribute.name.name !== 'class') return
        const value = attributeValue(attribute)
        if (value !== null) checkAll(value)
      },
      CallExpression(call: TSESTree.CallExpression) {
        if (!isHelper(call)) return
        for (const argument of call.arguments) if (argument.type !== T.SpreadElement) checkAll(argument)
      },
    })
  },
}

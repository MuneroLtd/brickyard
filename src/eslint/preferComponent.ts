// prefer-component: a raw HTML control where Brickyard has the component. The component brings the label, the error, the
// keyboard, the focus ring and the target size that the element leaves to the app. No fix: the props differ (onClick is
// onPress, disabled is isDisabled), so a rewrite would change what the code does.
//
// Left alone: `<input type="hidden">`, which nobody sees or uses; `color` and `image`, which no component replaces; and a
// `<table>` inside Prose, which styles running text's own elements.
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { attributeValue, listen, type Node, reported, T, textOf } from './ast'

const ELEMENTS: Readonly<Record<string, string>> = {
  button: 'Button, or IconButton for an icon alone',
  select: 'Select, or Combobox for a long list',
  textarea: 'TextField with multiline',
  dialog: 'Dialog, or Drawer for detail beside a list',
  table: 'Table, or DataTable to sort or select its rows',
}

const TEXT = 'TextField'
const DATE = 'DateTimeField'
/** The component for each type of input; undefined where there is none. */
const INPUTS: Readonly<Record<string, string | undefined>> = {
  text: TEXT,
  email: `${TEXT} with type="email"`,
  tel: `${TEXT} with type="tel"`,
  url: `${TEXT} with type="url"`,
  password: 'SecretField',
  search: 'SearchField',
  number: 'NumberField',
  range: 'Slider',
  checkbox: 'Checkbox, or Switch for a setting that acts at once',
  radio: 'RadioGroup',
  file: 'FileField',
  date: `${DATE} with granularity="day"`,
  'datetime-local': DATE,
  submit: 'Button with type="submit"',
  reset: 'Button with type="reset"',
  button: 'Button',
  hidden: undefined,
  color: undefined,
  image: undefined,
  time: undefined,
  month: undefined,
  week: undefined,
}

/** What to use in place of an input, from its type as written. */
function forInput(element: TSESTree.JSXOpeningElement): string | undefined {
  const type = element.attributes.find((a): a is TSESTree.JSXAttribute => a.type === T.JSXAttribute && a.name.name === 'type')
  if (type === undefined) return element.attributes.some((a) => a.type === T.JSXSpreadAttribute) ? 'the field for its type (TextField, Checkbox, RadioGroup, NumberField, FileField)' : TEXT
  const value = attributeValue(type)
  const text = value === null ? undefined : textOf(value)
  if (text === undefined) return 'the field for its type (TextField, Checkbox, RadioGroup, NumberField, FileField)'
  // A type HTML does not know is a text box.
  return Object.hasOwn(INPUTS, text) ? INPUTS[text] : TEXT
}

function insideProse(node: Node): boolean {
  for (let p: Node | undefined = node.parent; p; p = p.parent) {
    if (p.type === T.JSXElement && p.openingElement.name.type === T.JSXIdentifier && p.openingElement.name.name === 'Prose') return true
  }
  return false
}

export const preferComponent: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'A raw button, input, select, textarea, dialog or table has a Brickyard component: use that.' },
    schema: [],
    messages: { use: 'Use {{use}} in place of <{{raw}}>. Import it from @munero/brickyard.' },
  },
  create(context) {
    return listen({
      JSXOpeningElement(element: TSESTree.JSXOpeningElement) {
        if (element.name.type !== T.JSXIdentifier) return
        const raw = element.name.name
        const use = raw === 'input' ? forInput(element) : Object.hasOwn(ELEMENTS, raw) ? ELEMENTS[raw] : undefined
        if (use === undefined || (raw === 'table' && insideProse(element.parent))) return
        context.report({ node: reported(element), messageId: 'use', data: { raw, use } })
      },
    })
  },
}

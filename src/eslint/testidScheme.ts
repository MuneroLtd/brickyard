// testid-scheme: a test ID written in a JSX `testId` or `data-testid` is on the scheme (docs/OVERVIEW.md -> AI-native testability):
// a whole ID written as a string has the configured number of kebab-case segments (TEST_ID_PATTERN, two or more by
// default; `segments: 3` for an app on <area>.<component>.<element>), and an ID built at the call site is built from a
// test-ID value with fixed parts. A test-ID value is the identifier `testId` or one ending in `TestId`, a member of
// that name (`frame.testId`), `tid(...)` or `keyedTid(...)`. A data value, an index, translated text, a part held in a
// variable or a key written into a template string is refused, because a test ID must be the same on every render and
// for every item; a stable code key goes through keyedTid, so every key in an ID is visible. What the rule cannot read
// (an ID computed elsewhere) tid checks at run time outside production.
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'
import { KEY_PATTERN, SEGMENT, TEST_ID_PART_PATTERN, TEST_ID_PATTERN } from '../utils/testid'
import { attributeValue, listen, type Node, reported, T, textOf, unwrap } from './ast'

/** The attributes that carry a test ID. */
const TEST_ID_ATTRIBUTES = new Set(['testId', 'data-testid'])
/** A name that holds a test-ID value. */
const TEST_ID_NAME = /^(?:testId|[A-Za-z0-9_$]*TestId)$/
/** A template's fixed text after a test-ID value: one segment or more, each after its dot. */
const PARTS_SUFFIX = new RegExp(`^(?:\\.${SEGMENT})+$`)

/** How many segments an ID written whole has. */
export interface SegmentCount {
  readonly min: number
  readonly max: number
}

export interface TestIdSchemeOptions {
  /** Segments in an ID written whole: exactly this many, or a range. Default: two or more (TEST_ID_PATTERN). */
  readonly segments?: number | { readonly min?: number; readonly max?: number }
}

/** The option as a range; checked beyond the schema (min above max). */
export function segmentCount(option: TestIdSchemeOptions['segments']): SegmentCount {
  const range = typeof option === 'number' ? { min: option, max: option } : { min: option?.min ?? 2, max: option?.max ?? Number.POSITIVE_INFINITY }
  if (range.min > range.max) throw new Error(`testid-scheme: segments.min (${range.min}) is above segments.max (${range.max})`)
  return range
}

function describeCount({ min, max }: SegmentCount): string {
  if (min === max) return `exactly ${min} segments`
  if (max === Number.POSITIVE_INFINITY) return `${min} segments or more`
  return `${min} to ${max} segments`
}

type Verdict = { readonly ok: true } | { readonly ok: false; readonly messageId: 'offScheme' | 'notFromTestId'; readonly value?: string }

const OK: Verdict = { ok: true }
const NOT_FROM_TEST_ID: Verdict = { ok: false, messageId: 'notFromTestId' }

const both = (a: Verdict, b: Verdict): Verdict => (a.ok ? b : a)

const calleeName = (call: TSESTree.CallExpression): string | undefined => (call.callee.type === T.Identifier ? call.callee.name : undefined)

/** A string written whole; undefined for any other node. */
const stringOf = (node: Node | undefined): string | undefined => (node === undefined ? undefined : textOf(node))

/** Judges an ID's parts and keys against the scheme, with the segment count for an ID written whole. */
class Judge {
  constructor(private readonly count: SegmentCount) {}

  /** A string written as a whole test ID. */
  whole(value: string): Verdict {
    const segments = value.split('.').length
    return TEST_ID_PATTERN.test(value) && segments >= this.count.min && segments <= this.count.max ? OK : { ok: false, messageId: 'offScheme', value }
  }

  /** An attribute's value: a whole ID, a test-ID value, or a test-ID value with fixed parts after it. */
  attribute(wrapped: Node): Verdict {
    const node = unwrap(wrapped)
    const text = stringOf(node)
    if (text !== undefined) return this.whole(text)
    if (node.type === T.Literal) return { ok: false, messageId: 'offScheme', value: String(node.value) }
    if (node.type === T.TemplateLiteral) return this.template(node)
    if (node.type === T.ConditionalExpression) return both(this.attribute(node.consequent), this.attribute(node.alternate))
    if (node.type === T.LogicalExpression) return both(this.attribute(node.left), this.attribute(node.right))
    return this.value(node)
  }

  /** `${<test-ID value>}.<part>`: one expression, first, then fixed kebab parts. */
  template(node: TSESTree.TemplateLiteral): Verdict {
    const [head, tail, ...rest] = node.quasis
    const [owner] = node.expressions
    if (node.expressions.length !== 1 || rest.length > 0 || head?.value.cooked !== '' || owner === undefined) return NOT_FROM_TEST_ID
    if (!PARTS_SUFFIX.test(tail?.value.cooked ?? '')) return NOT_FROM_TEST_ID
    return this.value(owner)
  }

  /** A test-ID value: a testId name, a member of that name, tid(...), keyedTid(...), undefined, or a choice of them. */
  value(wrapped: Node): Verdict {
    const node = unwrap(wrapped)
    if (node.type === T.Identifier) return node.name === 'undefined' || TEST_ID_NAME.test(node.name) ? OK : NOT_FROM_TEST_ID
    if (node.type === T.ChainExpression) return this.value(node.expression)
    if (node.type === T.MemberExpression) return !node.computed && node.property.type === T.Identifier && TEST_ID_NAME.test(node.property.name) ? OK : NOT_FROM_TEST_ID
    if (node.type === T.ConditionalExpression) return both(this.value(node.consequent), this.value(node.alternate))
    if (node.type === T.LogicalExpression) return both(this.value(node.left), this.value(node.right))
    if (node.type === T.CallExpression && calleeName(node) === 'tid') return this.tid(node)
    if (node.type === T.CallExpression && calleeName(node) === 'keyedTid') return this.keyedTid(node)
    return NOT_FROM_TEST_ID
  }

  /**
   * tid(<root>) or tid(<root>, '<part>'): the root a test-ID value, the part fixed. A literal root makes the finished ID
   * one written whole, so the scheme and the segment count hold for it, root and part together (each part a choice
   * gives).
   */
  tid(call: TSESTree.CallExpression): Verdict {
    const [root, part, ...rest] = call.arguments
    if (root === undefined || rest.length > 0) return NOT_FROM_TEST_ID
    const rootText = stringOf(root)
    if (rootText === undefined) return part === undefined ? this.value(root) : both(this.value(root), this.part(part))
    if (part === undefined) return this.whole(rootText)
    if (!TEST_ID_PATTERN.test(rootText)) return { ok: false, messageId: 'offScheme', value: rootText }
    const parts = this.partTexts(part)
    if (parts === undefined) return NOT_FROM_TEST_ID
    return parts.map((text) => this.whole(`${rootText}.${text}`)).reduce(both, OK)
  }

  /** keyedTid(<base>, <key>): the base a test-ID value or fixed segments, the key any expression (a literal one keyedTid takes). */
  keyedTid(call: TSESTree.CallExpression): Verdict {
    const [base, key, ...rest] = call.arguments
    if (base === undefined || key === undefined || rest.length > 0) return NOT_FROM_TEST_ID
    const baseText = stringOf(base)
    const baseVerdict = baseText === undefined ? this.value(base) : TEST_ID_PART_PATTERN.test(baseText) ? OK : ({ ok: false, messageId: 'offScheme', value: baseText } as const)
    const keyText = stringOf(key)
    const keyLiteral = unwrap(key).type === T.Literal
    const keyVerdict = keyText === undefined ? (keyLiteral ? NOT_FROM_TEST_ID : OK) : KEY_PATTERN.test(keyText) ? OK : NOT_FROM_TEST_ID
    return both(baseVerdict, keyVerdict)
  }

  /** A part: a literal on the part pattern, or a choice between such literals. */
  part(node: Node): Verdict {
    return this.partTexts(node) === undefined ? NOT_FROM_TEST_ID : OK
  }

  /** Every text a part can be (one literal, or each branch of a choice), or undefined when one is not a fixed part. */
  partTexts(wrapped: Node): readonly string[] | undefined {
    const node = unwrap(wrapped)
    if (node.type === T.ConditionalExpression) {
      const [yes, no] = [this.partTexts(node.consequent), this.partTexts(node.alternate)]
      return yes === undefined || no === undefined ? undefined : [...yes, ...no]
    }
    const text = stringOf(node)
    return text !== undefined && TEST_ID_PART_PATTERN.test(text) ? [text] : undefined
  }
}

export const testidScheme: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'A test ID is on the scheme, <area>.<component>.<element> in kebab-case, and the same on every render: never a data value, an index or translated text.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          segments: {
            oneOf: [
              { type: 'integer', minimum: 2 },
              {
                type: 'object',
                properties: { min: { type: 'integer', minimum: 2 }, max: { type: 'integer', minimum: 2 } },
                additionalProperties: false,
              },
            ],
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{}],
    messages: {
      offScheme:
        '"{{value}}" is not a test ID on the scheme: {{count}} in kebab-case joined by dots, each starting with a letter (<area>.<component>.<element>, e.g. review.note-box.save).',
      notFromTestId:
        "A test ID is a string on the scheme or built from a test-ID value (testId, a name ending in TestId, tid(...), keyedTid(...)) with fixed parts: `${testId}.<part>`, tid(testId, '<part>'), or keyedTid(<base>, <stable key>) for a code key. A data value, an index or translated text changes between renders and items.",
    },
  },
  create(context) {
    const options = (context.options[0] ?? {}) as TestIdSchemeOptions
    const count = segmentCount(options.segments)
    const judge = new Judge(count)
    return listen({
      JSXAttribute(attribute: TSESTree.JSXAttribute) {
        if (attribute.name.type !== T.JSXIdentifier || !TEST_ID_ATTRIBUTES.has(attribute.name.name)) return
        const value = attributeValue(attribute)
        const verdict = attribute.value === null ? judge.whole('true') : value === null ? OK : judge.attribute(value)
        if (verdict.ok) return
        context.report({ node: reported(attribute), messageId: verdict.messageId, data: { value: verdict.value ?? '', count: describeCount(count) } })
      },
    })
  },
}

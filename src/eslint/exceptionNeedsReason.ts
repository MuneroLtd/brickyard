// exception-needs-reason: a comment that turns off one of these rules says why, after two hyphens, as ESLint writes it
// (`// eslint-disable-next-line brickyard/prefer-component -- the map library needs its own button`). A comment that
// names no rule turns off every rule, these too, so it needs a reason as well. Comments about other rules are left alone.
import type { TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'

/** As short as a reason that says something can be: "not ours", "a demo". */
const SHORTEST = 6

const DIRECTIVE = /^\s*(eslint-disable(?:-next-line|-line)?)(?=\s|$)([\s\S]*)$/
/** `eslint brickyard/prefer-component: "off"`, a rule's setting for the whole file. */
const CONFIG = /^\s*(eslint)\s([\s\S]*)$/

/** What a comment turns off without a reason: the rules it names, or every rule; null when it is in order. */
export function unexplained(comment: string): { readonly directive: string; readonly rules: string } | null {
  const disable = DIRECTIVE.exec(comment)
  const [, directive, rest] = disable ?? CONFIG.exec(comment) ?? []
  if (directive === undefined || rest === undefined) return null
  // The reason comes after two hyphens or more with a space on each side.
  const [settings = '', ...reason] = rest.split(/(?:^|\s)-{2,}(?:\s|$)/)
  if (reason.join(' ').trim().length >= SHORTEST) return null
  if (disable !== null && settings.trim() === '') return { directive, rules: 'every rule' }
  if (disable === null && !/\b(?:off|0)\b/.test(settings)) return null
  const named = settings.match(/brickyard\/[\w-]+/g)
  return named === null ? null : { directive, rules: [...new Set(named)].join(', ') }
}

export const exceptionNeedsReason: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'A comment that turns off a Brickyard rule gives the reason after two hyphens.' },
    schema: [],
    messages: { reason: 'This turns off {{rules}} and does not say why. Add the reason: {{directive}} {{example}} -- <why this place is an exception>.' },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments() as unknown as readonly TSESTree.Comment[]) {
          const found = unexplained(comment.value)
          if (found === null) continue
          // One column before the comment's line starts: a comment that turns off every rule would silence this one.
          context.report({
            loc: { start: { line: comment.loc.start.line, column: -1 }, end: comment.loc.end },
            messageId: 'reason',
            data: { ...found, example: found.rules === 'every rule' ? '<rule>' : found.rules },
          })
        }
      },
    }
  },
}

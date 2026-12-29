// @vitest-environment node
// exception-needs-reason, through ESLint's Linter and the strict config: RuleTester reads no disable comments as an app
// does. A comment with a reason turns a rule off; one without is reported, also where it turns off every rule.
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import brickyard from './index'

const lint = (code: string) =>
  new Linter()
    .verify(code, [{ files: ['**/*.tsx'], linterOptions: { reportUnusedDisableDirectives: 'off' }, languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } } }, { files: ['**/*.tsx'], ...brickyard.configs.strict }], 'view.tsx')
    .map((m) => `${m.line} ${m.ruleId ?? m.message}`)

const RAW = 'export const view = <button>Save</button>'
const REASON = 'brickyard/exception-needs-reason'

describe('an exception', () => {
  it.each([
    ['the next line', `// eslint-disable-next-line brickyard/prefer-component -- the map library asks for its own button\n${RAW}`],
    ['its own line', `${RAW} // eslint-disable-line brickyard/prefer-component -- the map library asks for its own button`],
    ['a block', `/* eslint-disable brickyard/prefer-component -- a page that shows raw elements */\n${RAW}`],
    ['every rule', `/* eslint-disable -- generated file */\n${RAW}`],
    ['a setting', `/* eslint brickyard/prefer-component: "off" -- a page that shows raw elements */\n${RAW}`],
  ])('with a reason holds for %s', (_, code) => {
    expect(lint(code)).toEqual([])
  })

  it.each([
    ['the next line', `// eslint-disable-next-line brickyard/prefer-component\n${RAW}`],
    ['its own line', `${RAW} // eslint-disable-line brickyard/prefer-component`],
    ['a block', `/* eslint-disable brickyard/prefer-component */\n${RAW}`],
    ['every rule', `/* eslint-disable */\n${RAW}`],
    ['every rule on its line', `${RAW} // eslint-disable-line`],
    ['a setting', `/* eslint brickyard/prefer-component: "off" */\n${RAW}`],
    ['a word that says nothing', `// eslint-disable-next-line brickyard/prefer-component -- ok\n${RAW}`],
  ])('with no reason is reported: %s', (_, code) => {
    expect(lint(code)).toEqual([`1 ${REASON}`])
  })

  it('with two hyphens and nothing after them is reported, though ESLint reads no directive in it', () => {
    expect(lint(`// eslint-disable-next-line brickyard/prefer-component --\n${RAW}`)).toContain(`1 ${REASON}`)
  })

  it('to another plugin’s rule is not ours to judge', () => {
    expect(lint('// eslint-disable-next-line no-console\nconsole.log(1)')).toEqual([])
    expect(lint('/* eslint no-console: "off" */\n// eslint is what checks this')).toEqual([])
  })
})

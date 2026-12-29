// ESLint's RuleTester for the lint plugin's tests (src/eslint): every case runs as a Vitest test (ESLint docs, Node.js
// API -> RuleTester -> Customizing describe and it), parsed by typescript-eslint's parser with JSX on, as an app's
// TypeScript sources are.
import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, it } from 'vitest'

RuleTester.describe = (text: string, method: () => void) => {
  describe(text, method)
}
RuleTester.it = (text: string, method: () => void) => {
  it(text, method)
}
RuleTester.itOnly = (text: string, method: () => void) => {
  it.only(text, method)
}

export const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

/** A screen's code: its imports, then one JSX expression. */
export const screen = (jsx: string, imports = "import { Button } from '@munero/brickyard/Button'"): string => `${imports}\nexport const view = ${jsx}\n`

/** A component's code: its testId prop, then one JSX expression that builds IDs from it. */
export const component = (jsx: string, props = 'testId'): string => `export const Part = ({ ${props} }: Record<string, any>) => ${jsx}\n`

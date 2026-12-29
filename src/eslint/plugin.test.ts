// @vitest-environment node
// The plugin as an app's flat config takes it (@munero/brickyard/eslint): its rules under their names, meta for
// ESLint's cache, and its two configs, proved by linting code through them with ESLint's Linter.
import { readFileSync } from 'node:fs'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import brickyard from './index'
import { interactiveNeedsHandle } from './interactiveNeedsHandle'
import { testidScheme } from './testidScheme'

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }

/** The rules `recommended` has always had, and the ones added since: a new rule there is a warning, so no app's lint turns red. */
const ERRORS = ['interactive-needs-handle', 'testid-scheme']
const WARNINGS = ['exception-needs-reason', 'no-hard-coded-class', 'no-hard-coded-style', 'no-internal-class', 'prefer-component']
const at = (severity: 'error' | 'warn', names: readonly string[]) => Object.fromEntries(names.map((name) => [`brickyard/${name}`, severity]))

/** One fault for each rule, a line each. */
const FAULTS = `import { Button } from '@munero/brickyard/Button'
export const a = <Button testId="Save">Save</Button>
export const b = <Button><svg /></Button>
export const c = <button>Save</button>
export const d = <p style={{ color: '#333' }} />
export const e = <p className="text-gray-500" />
export const f = document.querySelector('.by-Button-root')
// eslint-disable-next-line brickyard/prefer-component
export const g = <table />
`
const lint = (config: Linter.Config) =>
  new Linter()
    .verify(FAULTS, [{ files: ['**/*.tsx'], languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } } }, { files: ['**/*.tsx'], ...config }], 'view.tsx')
    .map((m) => [m.line, m.ruleId, m.severity])

describe('the lint plugin', () => {
  it('holds its rules under their names', () => {
    expect(Object.keys(brickyard.rules).sort()).toEqual([...ERRORS, ...WARNINGS].sort())
    expect(brickyard.rules['testid-scheme']).toBe(testidScheme)
    expect(brickyard.rules['interactive-needs-handle']).toBe(interactiveNeedsHandle)
  })

  it("names itself for ESLint's cache: name, namespace and the package's version", () => {
    expect(brickyard.meta).toEqual({ name: '@munero/brickyard/eslint', namespace: 'brickyard', version: pkg.version })
  })

  it('recommended has its first two rules as errors and the rest as warnings, under the brickyard namespace', () => {
    const recommended = brickyard.configs.recommended
    expect(recommended.plugins).toEqual({ brickyard })
    expect(recommended.rules).toEqual({ ...at('error', ERRORS), ...at('warn', WARNINGS) })
  })

  it('strict has every rule as an error', () => {
    const strict = brickyard.configs.strict
    expect(strict.plugins).toEqual({ brickyard })
    expect(strict.rules).toEqual(at('error', [...ERRORS, ...WARNINGS]))
  })

  it.each([
    ['recommended', 1],
    ['strict', 2],
  ] as const)('%s reports a fault of each rule in code linted through it', (config, added) => {
    expect(lint(brickyard.configs[config])).toEqual([
      [2, 'brickyard/testid-scheme', 2],
      [3, 'brickyard/interactive-needs-handle', 2],
      [4, 'brickyard/prefer-component', added],
      [5, 'brickyard/no-hard-coded-style', added],
      [6, 'brickyard/no-hard-coded-class', added],
      [7, 'brickyard/no-internal-class', added],
      [8, 'brickyard/exception-needs-reason', added],
    ])
  })
})

/// <reference types="node" />
// The lint plugin (@munero/brickyard/eslint): the test-ID scheme, handles for interactive components, and the rules that
// keep an app on the components and the theme, enforced at the call site (docs/OVERVIEW.md -> AI-native testability).
// `recommended` has the first two as errors and the rest as warnings; `strict` has all as errors. An app's flat config:
//
//   import brickyard from '@munero/brickyard/eslint'
//   export default defineConfig([{ files: ['src/**/*.{ts,tsx}'], ignores: ['**/*.test.*'], extends: [brickyard.configs.recommended] }])
//
// then options as on any rule: `'brickyard/testid-scheme': ['error', { segments: 3 }]`, and
// `'brickyard/interactive-needs-handle': ['error', { folders: [{ from: '@/ui', index: 'src/ui/index.json' }] }]` for the
// app's own component folder. Runs in Node, inside ESLint; nothing here is for the browser.
//
// Needs ESLint 9.10.0 or later, a devDependency of the app (not a peer dependency of Brickyard: docs/OVERVIEW.md -> What the
// Node-side subpaths run inside); it checks that when it loads: it throws on an older ESLint, and warns once if it finds
// none to read.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { ESLint, Linter, Rule } from 'eslint'
import { checkPeerFloors } from '../internal/peerFloors'
import { exceptionNeedsReason } from './exceptionNeedsReason'
import { brickyardIndexPath, interactiveNeedsHandle } from './interactiveNeedsHandle'
import { noHardCodedClass } from './noHardCodedClass'
import { noHardCodedStyle } from './noHardCodedStyle'
import { noInternalClass } from './noInternalClass'
import { preferComponent } from './preferComponent'
import { testidScheme } from './testidScheme'

export type { ComponentFolder, InteractiveNeedsHandleOptions } from './interactiveNeedsHandle'
export type { TestIdSchemeOptions } from './testidScheme'

/**
 * The ESLint the plugin runs inside: 9.10.0 or later, the first to ship its own types (Rule.RuleModule, ESLint.Plugin,
 * Linter.Config as the flat config), which the plugin is written against. Not a peer dependency (an optional peer made
 * every app's ESLint count as production: src/internal/peerFloors.ts), so the plugin checks it when it loads. ESLint
 * gives a plugin no handle on the instance running it (a rule's context holds cwd, filename, physicalFilename,
 * sourceCode, languageOptions and settings: lib/linter/file-context.js, ESLint 10.16.0), so the plugin reads the app's
 * ESLint first (process.cwd(), where the ESLint that loads it is installed), then the one beside Brickyard.
 */
const ESLINT_FLOOR = { name: 'eslint', range: '>=9.10.0', appFirst: true } as const

checkPeerFloors('@munero/brickyard/eslint', [ESLINT_FLOOR], import.meta.url)

/** The plugin's rules, by the names a config turns them on under (`brickyard/<name>`). */
export type BrickyardRules = {
  readonly 'testid-scheme': Rule.RuleModule
  readonly 'interactive-needs-handle': Rule.RuleModule
  readonly 'prefer-component': Rule.RuleModule
  readonly 'no-hard-coded-style': Rule.RuleModule
  readonly 'no-hard-coded-class': Rule.RuleModule
  readonly 'no-internal-class': Rule.RuleModule
  readonly 'exception-needs-reason': Rule.RuleModule
}

/** The plugin: ESLint's plugin object with its rules and its two configs. */
export interface BrickyardPlugin extends ESLint.Plugin {
  readonly meta: { readonly name: string; readonly namespace: string; readonly version: string }
  readonly rules: BrickyardRules
  readonly configs: { readonly recommended: Linter.Config; readonly strict: Linter.Config }
}

/** The package's version, for ESLint's cache: its package.json, beside index.json at the package's root. */
const version = (JSON.parse(readFileSync(path.join(path.dirname(brickyardIndexPath()), 'package.json'), 'utf8')) as { version: string }).version

const rules: BrickyardRules = {
  'testid-scheme': testidScheme,
  'interactive-needs-handle': interactiveNeedsHandle,
  'prefer-component': preferComponent,
  'no-hard-coded-style': noHardCodedStyle,
  'no-hard-coded-class': noHardCodedClass,
  'no-internal-class': noInternalClass,
  'exception-needs-reason': exceptionNeedsReason,
}
const configs: { recommended: Linter.Config; strict: Linter.Config } = { recommended: {}, strict: {} }
const plugin: BrickyardPlugin = { meta: { name: '@munero/brickyard/eslint', namespace: 'brickyard', version }, rules, configs }

// Assigned after the plugin exists, so each config can name it (ESLint docs, Create Plugins -> Configs in Plugins).
configs.recommended = {
  name: 'brickyard/recommended',
  plugins: { brickyard: plugin },
  rules: {
    'brickyard/testid-scheme': 'error',
    'brickyard/interactive-needs-handle': 'error',
    'brickyard/prefer-component': 'warn',
    'brickyard/no-hard-coded-style': 'warn',
    'brickyard/no-hard-coded-class': 'warn',
    'brickyard/no-internal-class': 'warn',
    'brickyard/exception-needs-reason': 'warn',
  },
}
configs.strict = {
  name: 'brickyard/strict',
  plugins: { brickyard: plugin },
  rules: Object.fromEntries(Object.keys(rules).map((name) => [`brickyard/${name}`, 'error'])),
}

export default plugin

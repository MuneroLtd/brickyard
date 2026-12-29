// ESLint (flat config) for Brickyard: the components (src/) and the apps built on them (apps/*). The recommended
// JavaScript and TypeScript rules, and React's rules of hooks; no stylistic rules (formatting is not linted).
// rules-of-hooks is an error: a hook after an early return once went unnoticed in the catalogue (47a2af3).
// exhaustive-deps warns: a missing effect dependency is often deliberate, and the warning asks for a look.
// TypeScript, so it imports Brickyard's own lint plugin from source (src/eslint); on Node.js ESLint loads a .ts config
// through the dev dependency jiti (ESLint docs, Configuration Files -> TypeScript Configuration Files).
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import brickyard from './src/eslint'

const CLOCK = "A component reads no clock: take the time from BrickyardProvider's now (useBrickyard), which test mode fixes."
const RANDOM = "A component reads no randomness: take it from BrickyardProvider's random (useBrickyard), which test mode seeds."

export default defineConfig([
  globalIgnores(['**/dist/**', '**/node_modules/**', 'test-results/**', 'playwright-report/**']),
  {
    files: ['src/**/*.{ts,tsx}', 'apps/**/*.{ts,tsx,js,mjs}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Destructuring a prop out to leave the rest (`{ label: _label, ...rest }`) is how this code omits a key.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    // The test-ID scheme and handles for interactive components (@munero/brickyard/eslint, docs/OVERVIEW.md -> AI-native
    // testability) on the components and the apps. Tests and catalogue states are left out: they render odd DOM on
    // purpose (an off-scheme ID to watch it throw, a control with no name to watch axe fail).
    files: ['src/**/*.tsx', 'apps/**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.catalogue.tsx'],
    extends: [brickyard.configs.recommended],
  },
  {
    // A component is what these rules send an app to: it renders the raw element and its own classes.
    files: ['src/**/*.tsx'],
    rules: { 'brickyard/prefer-component': 'off', 'brickyard/no-internal-class': 'off' },
  },
  {
    // A component reads no clock and no randomness: a time or a seed comes from BrickyardProvider (its now and random),
    // which test mode fixes (docs/OVERVIEW.md -> AI-native testability, deterministic rendering), so a test can fix them. The
    // provider is that source, so its file is the one left out; tests and test helpers may read the clock.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/BrickyardProvider/BrickyardProvider.tsx'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: CLOCK },
        { object: 'Math', property: 'random', message: RANDOM },
      ],
      'no-restricted-syntax': ['error', { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: CLOCK }],
    },
  },
  {
    // A test takes its user from setupUser (@munero/brickyard/test-kit), which stops it when the test ends or times
    // out, so a timed-out test cannot type into the next one; the kit is the one file that imports user-event.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/test-kit/index.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@testing-library/user-event',
              message: "A user from user-event keeps typing after its test times out: use setupUser() from '../test-kit', which stops it.",
            },
          ],
        },
      ],
    },
  },
  {
    // Build configs run in Node.
    files: ['apps/*/vite.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
])

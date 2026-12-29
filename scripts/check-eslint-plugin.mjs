// check-eslint-plugin.mjs [module]: proves the published lint plugin (dist/eslint.js, the package export
// "@munero/brickyard/eslint") works the way an app's ESLint loads it: imported by plain Node from the built file (not
// Brickyard's source through a bundler), with every rule, its meta for ESLint's cache, and two configs that each
// report one fault of every rule in a file linted through them, recommended as an error or a warning and strict as an
// error (which also proves the rules found Brickyard's own index.json and theme from where the built file sits). Runs in npm run build. checkEslintPlugin is the check itself, so its test
// runs it in one process (loading ESLint and the parser once) instead of a Node process per case.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { isMain } from './is-main.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const RULES = ['exception-needs-reason', 'interactive-needs-handle', 'no-hard-coded-class', 'no-hard-coded-style', 'no-internal-class', 'prefer-component', 'testid-scheme']
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
const code = "import { Button } from '@munero/brickyard/Button'\nexport const a = <Button testId=\"Save\">Save</Button>\nexport const b = <Button><svg /></Button>\nexport const c = <button>Save</button>\nexport const d = <p style={{ padding: 12 }} />\nexport const e = <p className=\"bg-white\" />\nexport const f = document.querySelector('.by-Button-root')\n// eslint-disable-next-line brickyard/prefer-component\nexport const g = <table />\n"
/** Each fault's rule, line and severity; the last five warn in recommended. */
const expected = (added) => [
  'brickyard/testid-scheme:2:2',
  'brickyard/interactive-needs-handle:3:2',
  ...['prefer-component:4', 'no-hard-coded-style:5', 'no-hard-coded-class:6', 'no-internal-class:7', 'exception-needs-reason:8'].map((r) => `brickyard/${r}:${added}`),
]

/** What is wrong with the plugin module at `file`, or null when it works as an app's ESLint loads it. */
export async function checkEslintPlugin(file) {
  let plugin
  try {
    plugin = (await import(pathToFileURL(file).href)).default
  } catch (e) {
    return 'does not load in Node: ' + (e instanceof Error ? e.message : String(e))
  }
  const rules = Object.keys(plugin?.rules ?? {}).sort()
  if (JSON.stringify(rules) !== JSON.stringify(RULES)) return 'has rules ' + JSON.stringify(rules) + ', not ' + JSON.stringify(RULES)
  if (plugin.meta?.namespace !== 'brickyard' || plugin.meta?.version !== version) return 'meta is ' + JSON.stringify(plugin.meta) + ': namespace brickyard and version ' + version + ' expected'
  for (const [config, added] of [['recommended', 1], ['strict', 2]]) {
    const problem = lintThrough(plugin, config, expected(added))
    if (problem !== null) return problem
  }
  return null
}

/** What is wrong with what a config of the plugin reports in `code`, or null when it is `wanted`. */
function lintThrough(plugin, config, wanted) {
  let reported
  try {
    const messages = new Linter().verify(
      code,
      [{ files: ['**/*.tsx'], languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } } }, { files: ['**/*.tsx'], ...plugin.configs?.[config] }],
      'check.tsx',
    )
    reported = messages.map((m) => (m.ruleId ?? 'fatal: ' + m.message) + ':' + m.line + ':' + m.severity)
  } catch (e) {
    return 'fails linting through configs.' + config + ': ' + (e instanceof Error ? e.message : String(e))
  }
  if (JSON.stringify(reported) !== JSON.stringify(wanted)) return 'reported ' + JSON.stringify(reported) + ' through configs.' + config + ', not ' + JSON.stringify(wanted)
  return null
}

if (isMain(import.meta.url)) {
  const file = path.resolve(process.argv[2] ?? path.join(root, 'dist/eslint.js'))
  const problem = await checkEslintPlugin(file)
  if (problem !== null) {
    console.error('eslint plugin: ' + path.relative(root, file) + ' ' + problem)
    process.exit(1)
  }
  console.log('eslint plugin: ' + RULES.join(', ') + ' load from ' + path.relative(root, file) + ' and report through configs.recommended and configs.strict')
}

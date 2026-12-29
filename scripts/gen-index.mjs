// gen-index.mjs: builds index.json, the machine-readable component index agents read (P38), and each component's
// README from the same data.
//
// For each src/<Name>/ with a meta.json: the meta (summary, when to use, when not, variants, states, test-ID parts,
// roles, example Playwright steps, README path), every exported `*Props` interface of the component (each prop's type,
// whether it is required, its `@default` and its JSDoc, read with the TypeScript compiler by the component index kit),
// and `measured`: what the component renders in each of its catalogue states (src/<Name>/<Name>.catalogue.tsx), which
// the kit measures by rendering them. Rendering needs a DOM, so this runs inside Vitest: src/index.test.tsx measures,
// calls indexOutputs, and fails on a stale file (`npm run index:check`, and `npm test`) or rewrites them
// (`npm run index`). It also writes index.schema.json, the JSON Schema that
// index.json names as its `$schema`; the catalogue build ships it beside components/index.json, so the URL resolves,
// and `npm run llms:check:built` fails when the built site lacks it.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { readProps } from '../src/component-index/index.ts'
import { contractOf, listThemes, loadTheme, themeMeta, toCss } from './theme-lib.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const src = path.join(root, 'src')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

const dirs = fs
  .readdirSync(src, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(src, d.name, 'meta.json')))
  .map((d) => d.name)
  .sort()

const files = dirs.flatMap((d) =>
  fs
    .readdirSync(path.join(src, d))
    .filter((f) => /\.tsx?$/.test(f) && !/\.(test|catalogue)\./.test(f))
    .map((f) => path.join(src, d, f)),
)

/** Where index.json's JSON Schema is served: beside components/index.json in the catalogue's build. */
export const INDEX_SCHEMA_URL = 'https://brickyard.munero.co.uk/components/index.schema.json'

// --- index.schema.json: the shape of index.json, JSON Schema 2020-12 -------------------------------------------------
const strings = (description, extra = {}) => ({ type: 'array', items: { type: 'string' }, description, ...extra })
/** The values data-state takes on a rendered root (dataStateFrom in src/testing), as the catalogue measures them. */
const DATA_STATES = ['pending', 'disabled', 'loading', 'error', 'success', 'empty', 'idle']
/**
 * A key in meta.json's keyboard: modifiers first ("Shift + Tab"), then a W3C key value (w3.org/TR/uievents-key) as
 * Playwright's press() and user-event take it, the space bar as Space, a single character, or "Printable characters"
 * for type-ahead. scripts/keyboard-presses.mjs reads the same names from the tests.
 */
const KEY_PATTERN = '^(?:(?:Control|Alt|Shift|Meta) \\+ )*(?:Enter|Space|Escape|Tab|Backspace|Delete|Home|End|PageUp|PageDown|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|F[1-9]|F1[0-2]|Printable characters|[^ +])$'
/** Where every WAI-ARIA Authoring Practices pattern page lives: an apgPattern is one of them, never another page. */
const APG_PATTERN = '^https://www\\.w3\\.org/WAI/ARIA/apg/patterns/[a-z-]+/$'

/** The JSON Schema for index.json. Strict: a field index.json gains is described here first, or the schema test fails. */
function indexSchema() {
  const object = (required, properties, description) => ({ type: 'object', description, required, additionalProperties: false, properties })
  const partDataStates = {
    type: 'object',
    description: 'The data-state values each test-ID part carries, by part name; only parts that carry one (the root is in dataStates).',
    additionalProperties: { type: 'array', items: { enum: DATA_STATES } },
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: INDEX_SCHEMA_URL,
    title: 'Brickyard component index',
    ...object(['$schema', 'name', 'version', 'description', 'conventions', 'themes', 'tokens', 'schemas', 'components'], {
      $schema: { const: INDEX_SCHEMA_URL, description: 'This schema.' },
      name: { const: pkg.name },
      version: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$', description: 'The package release the index describes.' },
      description: { type: 'string' },
      conventions: {
        type: 'object',
        description: 'The testing rules an agent needs, by topic, in prose.',
        required: ['testIds', 'state', 'locate', 'testMode', 'measured'],
        properties: Object.fromEntries(['testIds', 'testKit', 'state', 'locate', 'testMode', 'measured', 'styles', 'themes', 'layout', 'widgets'].map((k) => [k, { type: 'string' }])),
        additionalProperties: { type: 'string' },
      },
      themes: {
        type: 'array',
        minItems: 1,
        description: 'The themes BrickyardProvider can set (theme prop).',
        items: object(['id', 'label', 'description'], { id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' }, label: { type: 'string' }, description: { type: 'string' } }),
      },
      tokens: object(
        ['shared', 'light', 'dark', 'compact'],
        {
          shared: strings('Tokens every colour scheme shares.'),
          light: strings('Tokens the light scheme sets.'),
          dark: strings('Tokens the dark scheme sets.'),
          compact: strings('Tokens the compact density sets.'),
        },
        'The semantic token contract: the custom property names (without --by-) a theme must set.',
      ),
      schemas: object(['pageLayout'], { pageLayout: { type: 'object', description: 'The JSON Schema of a PageLayout (WidgetGrid).' } }, 'JSON Schemas Brickyard publishes for app data.'),
      components: { type: 'array', minItems: 1, items: { $ref: '#/$defs/component' } },
    }, 'index.json (@munero/brickyard/index.json, served at components/index.json): per component its props, states, test-ID parts, roles, keyboard interactions, WAI-ARIA pattern, status, first release, example Playwright steps and what its catalogue states render (measured, with each part\'s data-state values). Generated by scripts/gen-index.mjs.'),
    $defs: {
      component: {
        ...object(
          ['name', 'family', 'summary', 'aliases', 'status', 'addedIn', 'whenToUse', 'whenNot', 'dataState', 'parts', 'roles', 'a11y', 'keyboard', 'playwright', 'example', 'principles', 'import', 'readme', 'props', 'measured'],
          {
            name: { type: 'string', pattern: '^[A-Z][A-Za-z0-9]*$' },
            family: { type: 'string', description: 'The catalogue group it is listed under.' },
            summary: { type: 'string' },
            aliases: strings('Other common names people look for it by. The same name may lead to more than one component.', { minItems: 1, maxItems: 5, uniqueItems: true, items: { type: 'string', pattern: '^[a-z][a-z /-]*[a-z]$' } }),
            status: { enum: ['stable', 'experimental', 'deprecated'], description: 'stable: its props, parts, states and roles change only as the versioning policy says; experimental: new, and may change in any release; deprecated: still works, will be removed (see deprecation).' },
            deprecation: object(['reason', 'useInstead'], { reason: { type: 'string' }, useInstead: { type: 'string', description: 'The component or pattern to use instead.' } }, 'Why a deprecated component is going and what replaces it; only with status deprecated.'),
            addedIn: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$', description: 'The first release that shipped it.' },
            exports: strings('What its entry point exports, when that is more than the component.', { minItems: 1 }),
            exception: { type: 'string', description: 'A WCAG 2.2 AAA exception and why.' },
            looks: { type: 'string', description: 'The design references it follows.' },
            whenToUse: strings('When to use it.', { minItems: 1 }),
            whenNot: {
              type: 'array',
              description: 'When to use another component instead.',
              items: object(['when', 'use'], { when: { type: 'string' }, use: { type: 'string' } }),
            },
            variants: { type: 'object', description: 'Variant props and their values.', additionalProperties: strings() },
            dataState: strings('The data-state values its root takes, each with where and when.', { minItems: 1 }),
            states: { type: 'object', description: 'What each state looks like and how to reach it.', additionalProperties: { type: 'string' } },
            parts: {
              type: 'array',
              description: 'Its test-ID parts: null is the root (data-testid=testId), any other part is data-testid=<testId>.<part>.',
              items: object(['part', 'element'], { part: { anyOf: [{ type: 'string' }, { type: 'null' }] }, element: { type: 'string' } }),
            },
            roles: strings('The ARIA roles it renders.'),
            a11y: strings('Accessibility notes.'),
            keyboard: {
              type: 'array',
              description: "The keys it answers to, each with what it does (a key may repeat, one row per context); [] when it handles no key beyond Tab. Each key is pressed in the component's tests.",
              items: object(['key', 'action'], { key: { type: 'string', pattern: KEY_PATTERN, description: 'Modifiers first ("Shift + Tab"), then a W3C key value as Playwright press() takes it; Space for the space bar; "Printable characters" for type-ahead.' }, action: { type: 'string' } }),
            },
            apgPattern: { type: 'string', pattern: APG_PATTERN, description: 'The WAI-ARIA Authoring Practices pattern it follows; absent when no pattern fits.' },
            playwright: strings('Example Playwright steps.'),
            example: { type: 'string', description: 'Example usage (TSX).' },
            principles: strings('The design rules it follows (docs/PRINCIPLES.md).', { items: { type: 'string', pattern: '^P\\d+[a-z]?$' } }),
            notes: strings('Further notes.'),
            import: { type: 'string', pattern: '^@munero/brickyard/[A-Z][A-Za-z0-9]*$' },
            readme: { type: 'string', pattern: '^src/[A-Z][A-Za-z0-9]*/README\\.md$' },
            props: { type: 'object', description: 'Each exported *Props interface by name.', additionalProperties: { $ref: '#/$defs/propsInterface' } },
            measured: object(
              ['rootRoles', 'roles', 'testIdParts', 'dataStates', 'stateAttributes', 'states'],
              {
                rootRoles: strings('The roles of the element carrying the root test ID.'),
                roles: strings('Every role rendered.'),
                testIdParts: strings('Every test-ID part rendered.'),
                dataStates: { type: 'array', items: { enum: DATA_STATES } },
                partDataStates,
                stateAttributes: strings('The React Aria and ARIA state attributes rendered.'),
                states: {
                  type: 'array',
                  items: object(['name', 'dataState', 'rootRole', 'roles', 'testIdParts', 'partDataStates', 'attributes'], {
                    name: { type: 'string' },
                    dataState: { enum: [...DATA_STATES, null] },
                    rootRole: { anyOf: [{ type: 'string' }, { type: 'null' }] },
                    roles: strings(),
                    testIdParts: strings(),
                    partDataStates,
                    attributes: strings(),
                  }),
                },
              },
              'What its catalogue states render, per state and in total.',
            ),
          },
        ),
        if: { properties: { status: { const: 'deprecated' } } },
        then: { properties: { deprecation: true }, required: ['deprecation'] },
        else: { not: { properties: { deprecation: true }, required: ['deprecation'] } },
      },
      propsInterface: object(['props'], {
        props: {
          type: 'array',
          items: object(['name', 'type', 'required', 'description'], {
            name: { type: 'string' },
            type: { type: 'string', description: 'The TypeScript type as written.' },
            required: { type: 'boolean' },
            default: { type: 'string', description: 'Its @default.' },
            description: { type: 'string' },
          }),
        },
        inheritsFromReactAria: strings("The React Aria props it also accepts."),
      }),
    },
  }
}

// --- README.md per component, generated from the same data, so prose and props cannot drift (P38) ----------------
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
/** An APG pattern URL's page name: .../patterns/dialog-modal/ → "Dialog modal pattern". */
const apgTitle = (url) => {
  const slug = url.split('/').filter(Boolean).pop() ?? ''
  return `${slug.charAt(0).toUpperCase()}${slug.slice(1).replace(/-/g, ' ')} pattern`
}
function readme(c) {
  const L = []
  L.push(`# ${c.name}`, '', `${c.summary}`, '')
  L.push('<!-- Generated by scripts/gen-index.mjs from meta.json, the TypeScript props and the measured catalogue states. In the repository, edit meta.json, the JSDoc or the catalogue states, then `npm run index`. -->', '')
  L.push(`Status: ${c.status} · added in ${c.addedIn}.`, '')
  if (c.deprecation) L.push(`> Deprecated: ${c.deprecation.reason} Use ${c.deprecation.useInstead} instead.`, '')
  if (c.exception) L.push(`> ⚠️ WCAG 2.2 AAA exception: ${c.exception}`, '')
  L.push(`\`\`\`tsx\nimport { ${c.exports?.join(', ') ?? c.name} } from '${c.import}'\n\`\`\``, '')
  L.push('## When to use', ...c.whenToUse.map((w) => `- ${w}`), '')
  if (c.whenNot?.length) L.push('## When not to', ...c.whenNot.map((w) => `- ${w.when} → **${w.use}**`), '')
  if (c.variants && Object.keys(c.variants).length) {
    L.push('## Variants and sizes', '| Prop | Values |', '|---|---|')
    for (const [k, v] of Object.entries(c.variants)) L.push(`| \`${k}\` | ${v.map((x) => `\`${x}\``).join(' · ')} |`)
    L.push('')
  }
  L.push('## States', `\`data-state\` on the root: ${c.dataState.map((s) => `\`${s}\``).join(' · ')}.`)
  if (c.states) for (const [s, d] of Object.entries(c.states)) L.push(`- **${s}:** ${d}`)
  L.push('')
  for (const [iface, def] of Object.entries(c.props)) {
    L.push(`## Props: \`${iface}\``, '| Prop | Type | Required | Default | Description |', '|---|---|---|---|---|')
    for (const p of def.props) L.push(`| \`${p.name}\` | \`${esc(p.type)}\` | ${p.required ? 'yes' : ''} | ${p.default ? `\`${esc(p.default)}\`` : ''} | ${esc(p.description)} |`)
    if (def.inheritsFromReactAria) L.push('', `Also accepts React Aria's props: ${def.inheritsFromReactAria.filter((n) => !n.startsWith('UNSAFE_')).map((n) => `\`${n}\``).join(', ')}.`)
    L.push('')
  }
  L.push('## Accessibility', `Roles: ${c.roles.map((r) => `\`${r}\``).join(', ')}.`, ...(c.a11y ?? []).map((a) => `- ${a}`), '')
  if (c.apgPattern) L.push(`Pattern: [WAI-ARIA Authoring Practices, ${apgTitle(c.apgPattern)}](${c.apgPattern}).`, '')
  L.push('### Keyboard')
  if (c.keyboard.length === 0) L.push('No keys of its own beyond Tab.', '')
  else L.push('| Key | Action |', '|---|---|', ...c.keyboard.map((k) => `| ${k.key.split(' + ').map((p) => `<kbd>${p}</kbd>`).join(' + ')} | ${esc(k.action)} |`), '')
  L.push('## Test IDs', 'Pass `testId="<area>.<component>"`; parts derive from it.', '', '| Part | `data-testid` | Element |', '|---|---|---|')
  for (const p of c.parts) L.push(`| ${p.part ?? 'root'} | \`${p.part ? `\${testId}.${p.part}` : 'testId'}\` | ${esc(p.element)} |`)
  const m = c.measured
  const list = (xs) => (xs.length ? xs.map((x) => `\`${x}\``).join(' · ') : 'none')
  L.push('', '## Measured', `What it renders in its ${m.states.length} catalogue state${m.states.length === 1 ? '' : 's'}, under \`testId="catalogue.<name>"\`:`, '')
  L.push(`- Root role: ${list(m.rootRoles)}`, `- Roles: ${list(m.roles)}`, `- Test-ID parts: ${list(m.testIdParts)}`, `- \`data-state\`: ${list(m.dataStates)}`)
  const partStates = Object.entries(m.partDataStates)
  if (partStates.length) L.push(`- \`data-state\` on parts: ${partStates.map(([part, values]) => `${part} ${values.map((v) => `\`${v}\``).join(' · ')}`).join('; ')}`)
  L.push(`- React Aria and ARIA state attributes: ${list(m.stateAttributes)}`)
  L.push('', '## Example', '```tsx', c.example, '```', '', '```ts', ...c.playwright, '```', '')
  if (c.notes?.length) L.push('## Notes', ...c.notes.map((n) => `- ${n}`), '')
  L.push('## Sources', `- Design rules: [PRINCIPLES](../../docs/PRINCIPLES.md) ${(c.principles ?? []).join(', ')}.`, '')
  return L.join('\n')
}


/**
 * The files the index writes, from `measured` (component name → what its catalogue states render): index.json, its
 * JSON Schema (index.schema.json) and each component's README. Every component with a meta.json must have been measured.
 */
export function indexOutputs({ measured }) {
  const missing = dirs.filter((d) => measured[d] === undefined)
  if (missing.length) throw new Error(`no catalogue states measured for: ${missing.join(', ')} (add src/<Name>/<Name>.catalogue.tsx)`)
  const extra = Object.keys(measured).filter((name) => !dirs.includes(name))
  if (extra.length) throw new Error(`catalogue states for components with no meta.json: ${extra.join(', ')}`)
  const props = readProps({
    files,
    ownDir: src,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      strict: true,
      skipLibCheck: true,
      types: ['vite/client'],
    },
  })
  const components = dirs.map((dir) => {
    const meta = JSON.parse(fs.readFileSync(path.join(src, dir, 'meta.json'), 'utf8'))
    const own = Object.assign({}, ...files.filter((f) => path.dirname(f) === path.join(src, dir)).map((f) => props[f]))
    return { ...meta, import: `@munero/brickyard/${dir}`, readme: `src/${dir}/README.md`, props: own, measured: measured[dir] }
  })
  const index = {
    $schema: INDEX_SCHEMA_URL,
    name: pkg.name,
    version: pkg.version,
    description: 'Machine-readable component index, for tools; an agent reads agent-docs/<Name>.md in the package instead. Per component its props, states, test-ID parts (with the data-state values each part carries), roles, keyboard interactions (keyboard), WAI-ARIA pattern (apgPattern), status (stable, experimental, or deprecated with a deprecation), the release it was added in (addedIn) and example Playwright steps.',
    conventions: {
      testIds: 'Pass testId="<area>.<component>" (kebab-case segments joined by dots, each starting with a letter: TEST_ID_PATTERN in @munero/brickyard/testing); the root gets data-testid=testId, each part data-testid=`${testId}.<part>` (measured.testIdParts). Lists put one part ID on every item and add data-key=<stable id>. IDs never hold data values, indexes or translated text; outside production an off-scheme ID throws. No data-testid renders without a testId, except React Aria\'s own (underlay, hidden-select-container, hidden-dateinput-container, loadMoreSentinel, cursor-overlay: REACT_ARIA_TEST_IDS), which are left as React Aria renders them. An ID ending in a stable code key (a widget type, a layout instance id) is built with keyedTid(base, key), from @munero/brickyard/testing: keyedTid(tid(testId, \'widget\'), item.id) gives <testId>.widget.<id> (WidgetGrid\'s cells), keyedTid(tid(testId, \'add\'), type.id) gives <testId>.add.<type-id> (a registry type id may be dotted). A key off the scheme (a digit first, a..b) is escaped as k0 and the key with q as qq, . as qd and - as qh (2fa.status gives k02faqdstatus, 24h gives k024h); a key on the scheme is used as it is unless it starts with k0, which is escaped too, so no two keys give the same part (testIdKey and fromTestIdKey in @munero/brickyard/testing map a key and read one back). Outside production a key no registry or layout allows throws. The lint plugin @munero/brickyard/eslint (configs.recommended) checks every testId and data-testid against the scheme at the call site (testid-scheme, segments option for an app on exactly three) and refuses an interactive component with no accessible name or testId (interactive-needs-handle, from measured.rootRoles).',
      testKit: 'In Vitest, make each user-event instance with setupUser() from @munero/brickyard/test-kit (installTestKit() once in a setup file): a test that ends or times out stops its user, so it never types into the next test.',
      state: 'Every component root has data-state, one of pending, disabled, loading, error, success, empty, idle (that is the precedence when several hold; dataStateFrom in @munero/brickyard/testing); wait for it. After an action, wait for the StatusLine, Progress, StepList, SaveBar, FileField, CopyButton, ChangeSet or RunView that reports it to be success; no other component ever is, and a Button or a Form goes from pending back to idle. A loaded list is idle too, so wait until it is no longer loading. Never wait for a timeout. What React Aria already renders is not repeated there: read aria-checked, aria-expanded, aria-current, aria-invalid, data-selected, data-open (measured.stateAttributes). A loading root is aria-busy.',
      locate: 'Locate by role and accessible name first (getByRole; measured.rootRoles is the role of the element carrying the root test ID), test IDs second. Press a control by role, label or words: a field\'s root can be wider than the control, and a click on the root\'s empty middle changes nothing.',
      testMode: 'Render inside <BrickyardProvider testMode> in tests, or put data-test-mode on <html> before the app loads (a Playwright init script, at the first readystatechange: there is no <html> before it; the provider keeps it): no animation, transition or smooth scrolling, and useBrickyard()\'s now and random fixed (2026-01-01T12:00:00Z by default). An app\'s own new Date() stays real.',
      measured: 'measured is what each component renders in its catalogue states, under the root test ID catalogue.<component-kebab>: the root roles, every role, the test-ID parts, the data-state values and React Aria\'s state attributes, per state and in total. The same kit (@munero/brickyard/component-index) measures an app\'s own components.',
      styles: "Import '@munero/brickyard/styles.css' once at the app root; each component brings its own CSS.",
      themes: 'BrickyardProvider theme/colorScheme/density set the app theme on <html> (data-by-theme, data-theme, data-density); <Theme> nests one on a subtree. An app\'s own theme is a token file that `npx @munero/brickyard theme` checks and turns into CSS, listed in BrickyardProvider\'s themes. Components read semantic tokens (and optional component tokens) only; see docs/THEMING.md and `tokens` below.',
      layout: 'Page layout comes from Stack, Cluster, Grid/GridItem, Container, Split and AppShell; apps write no layout CSS for those jobs. Size classes (compact/medium/expanded/large/xlarge) are measured on the component\'s own width against the theme breakpoints and shown as data-bp.',
      widgets: 'A user-designable page is a PageLayout JSON (schemas.pageLayout) rendered by WidgetGrid from the app\'s widget registry (the app publishes its registry and default layouts). To redesign a page, write a layout, check it with validateLayout(layout, registry), and save it through the app. Each widget cell is data-testid=<page>.widget.<instance-id> with data-key, data-type and data-state; in edit mode its parts are .handle, .arrange, .remove and .resize.',
    },
    themes: listThemes().map((file) => themeMeta(loadTheme(file), file)),
    tokens: contractOf(toCss(loadTheme(listThemes().find((f) => f.endsWith('munero.tokens.json'))))),
    schemas: { pageLayout: JSON.parse(fs.readFileSync(path.join(src, 'WidgetGrid', 'page-layout.schema.json'), 'utf8')) },
    components,
  }
  const text = `${JSON.stringify(index, null, 2)}\n`
  const schema = `${JSON.stringify(indexSchema(), null, 2)}\n`
  return [[path.join(root, 'index.json'), text], [path.join(root, 'index.schema.json'), schema], ...components.map((c) => [path.join(root, c.readme), readme(c)])]
}

/** A file's text as it is on disk now, or undefined when there is none. */
export function currentText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined
}

/**
 * Writes the outputs (`update`), or reports each stale one. Returns the stale files, relative to the package root; empty
 * when written or current.
 */
export function applyOutputs(outputs, { update }) {
  const stale = []
  for (const [file, body] of outputs) {
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
    if (current === body) continue
    if (update) fs.writeFileSync(file, body)
    else stale.push(path.relative(root, file))
  }
  return stale
}

// The component index kit: measures what a component renders in each of its catalogue states, so index.json says
// what a test can rely on (the root's role, every role, test-ID part, data-state value and React Aria state attribute)
// from the components themselves rather than from prose (docs/OVERVIEW.md → AI-native testability; PRINCIPLES P38). Brickyard
// generates its own index.json with it (src/index.test.tsx), and an app runs it on its own component folder, so the
// app's components get the same index and the same checks.
//
// It runs in a test runner with a DOM (Vitest with jsdom): it renders with Testing Library and reads TypeScript with the
// compiler, both of which an app's test setup already has. Not for production code. It needs @testing-library/react
// ^16.3.0 and TypeScript 5.0.0 or later, devDependencies of the app (not peer dependencies of Brickyard: docs/OVERVIEW.md -> What
// the Node-side subpaths run inside), and checks them when it loads: it throws on an older one, and warns once if it
// finds none to read.
//
// An app's index test, beside its components (each <Name>/<Name>.catalogue.tsx exports `states`):
//
//   const catalogues = import.meta.glob<CatalogueEntry>('./*/*.catalogue.tsx', { eager: true })
//   const measured = measureCatalogues(catalogues)   // throws on a stray, off-scheme or unnamed test ID
//
// then writes or compares its index.json (`indexText`, `staleComponents`).
import { cleanup, getRoles, render } from '@testing-library/react'
import { createElement, Fragment, type ReactNode } from 'react'
import ts from 'typescript'
import { checkPeerFloors } from '../internal/peerFloors'
import { componentsByName } from '../utils/componentIndex'
import { DATA_STATES } from '../utils/state'
import { isTestId } from '../utils/testid'
import { ownTestIds } from '../utils/reactAria'

/**
 * What the kit runs inside: @testing-library/react ^16.3.0, which renders each catalogue state (React 19), and TypeScript
 * 5.0.0 or later, whose compiler API reads the props. Not peer dependencies (an optional peer made every app's Testing
 * Library and TypeScript count as production: src/internal/peerFloors.ts), so the kit checks them when it loads.
 */
const FLOORS = [
  { name: '@testing-library/react', range: '^16.3.0' },
  { name: 'typescript', range: '>=5.0.0' },
] as const

checkPeerFloors('@munero/brickyard/component-index', FLOORS, import.meta.url)

/** One state a catalogue entry shows: its name, and how to render it with or without a root testId. */
export interface CatalogueState {
  readonly name: string
  readonly render: (props: { readonly testId?: string }) => ReactNode
  /** It is drawn over the page it is on, as messages in a corner are: a page of examples gives it a frame of its own. */
  readonly overPage?: boolean
}

/**
 * A small picture of a component, for a list of components: a few words at the size they are read at, never a state
 * scaled down. It is shown inert, so it needs no handlers. `fit`: at the size of its content (the default), as wide as
 * the space it is given (`width`), or over all of it (`frame`: an overlay, a bar, a page).
 */
export interface CataloguePreview {
  readonly render: () => ReactNode
  readonly fit?: 'content' | 'width' | 'frame'
}

/**
 * The component at work, as a page of its own opens on it: enough content to look like itself. Without a `render` it is
 * the first state that can be shown in a page. `fill`: it takes the width it is given, as a table or a card does.
 */
export interface CatalogueExample {
  readonly render?: CatalogueState['render']
  readonly fill?: boolean
  /** The data-state it shows, where that is not idle: the state its page's State control starts on. */
  readonly dataState?: string
  /** A sentence shown under the example: what it cannot show at the size it has on the page. */
  readonly note?: string
  /** An overlay's open look, drawn in place, given the props a reader has chosen for the example. */
  readonly picture?: (props: Readonly<Record<string, unknown>>) => ReactNode
}

/** What a component's <Name>.catalogue.tsx exports: its states (an app may add an example, a preview, a summary and testing steps). */
export interface CatalogueEntry {
  readonly states: readonly CatalogueState[]
  readonly example?: CatalogueExample
  readonly preview?: CataloguePreview
  readonly summary?: string
  readonly testing?: { readonly steps: readonly string[] }
}

/** What one state rendered. */
export interface MeasuredState {
  readonly name: string
  /** The root's data-state (null: the root carries none, or there is no root element). */
  readonly dataState: string | null
  /** The role of the element carrying the root test ID. */
  readonly rootRole: string | null
  /** Every role in the rendered tree, `generic` left out. */
  readonly roles: readonly string[]
  /** The part names under the root test ID. */
  readonly testIdParts: readonly string[]
  /** The data-state values each part carries, by part name: only parts that carry one (a list part can carry several). */
  readonly partDataStates: Readonly<Record<string, readonly string[]>>
  /** React Aria's state attributes and the ARIA states rendered anywhere in the tree. */
  readonly attributes: readonly string[]
}

/** What a component renders across its catalogue states. */
export interface Measured {
  readonly rootRoles: readonly string[]
  readonly roles: readonly string[]
  readonly testIdParts: readonly string[]
  readonly dataStates: readonly string[]
  /** The data-state values each part carries across the states, by part name (the root's are dataStates). */
  readonly partDataStates: Readonly<Record<string, readonly string[]>>
  readonly stateAttributes: readonly string[]
  readonly states: readonly MeasuredState[]
}

/** React Aria's state attributes, and the ARIA states, recorded where a state renders them. */
export const STATE_ATTRIBUTES: readonly string[] = [
  'data-current',
  'data-disabled',
  'data-focus-visible',
  'data-focused',
  'data-hovered',
  'data-indeterminate',
  'data-invalid',
  'data-open',
  'data-pending',
  'data-pressed',
  'data-readonly',
  'data-required',
  'data-selected',
  'aria-busy',
  'aria-checked',
  'aria-current',
  'aria-disabled',
  'aria-expanded',
  'aria-invalid',
  'aria-modal',
  'aria-pressed',
  'aria-selected',
]

const unique = (values: Iterable<string>): string[] => [...new Set(values)].sort()

/** Lists of values merged by key: keys in order, each list sorted and without repeats. */
function mergeByKey(records: ReadonlyArray<Readonly<Record<string, readonly string[]>>>): Record<string, string[]> {
  const merged: Record<string, string[]> = {}
  for (const record of records) for (const [key, values] of Object.entries(record)) merged[key] = [...(merged[key] ?? []), ...values]
  return Object.fromEntries(Object.keys(merged).sort().map((key) => [key, unique(merged[key] ?? [])]))
}

/** Button → button, TypedConfirm → typed-confirm. */
export function kebab(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

/** The root test ID a component's states are measured under: `catalogue.<component-kebab>`. */
export function catalogueRoot(name: string): string {
  return `catalogue.${kebab(name)}`
}

/** `./Button/Button.catalogue.tsx` → `Button`; anything else is refused, so a misplaced file is not skipped. */
export function catalogueName(path: string): string {
  const match = /(?:^|\/)([A-Za-z0-9]+)\/([A-Za-z0-9]+)\.catalogue\.tsx$/.exec(path)
  if (match?.[1] === undefined || match[1] !== match[2]) throw new Error(`${path} is not <Name>/<Name>.catalogue.tsx`)
  return match[1]
}

export interface MeasureOptions {
  /** Wraps every state (a provider the components need). */
  readonly wrap?: (node: ReactNode) => ReactNode
}

function mount(node: ReactNode, options: MeasureOptions): void {
  render(createElement(Fragment, null, options.wrap ? options.wrap(node) : node))
}

/**
 * getRoles, with each element's computed style read once. It asks for the style of every ancestor of every element, which
 * took ten of the thirteen seconds a table's states need; nothing changes in the page while it runs, so the answers are the same.
 */
function rolesOf(body: HTMLElement): Record<string, HTMLElement[]> {
  const view = window
  const read = view.getComputedStyle
  const known = new Map<Element, CSSStyleDeclaration>()
  view.getComputedStyle = (element, pseudo) => {
    if (pseudo) return read.call(view, element, pseudo)
    const style = known.get(element) ?? read.call(view, element)
    known.set(element, style)
    return style
  }
  try {
    return getRoles(body)
  } finally {
    view.getComputedStyle = read
  }
}

/** The role of an element: its role attribute's first token, or the one the accessibility tree gives it. */
function roleOf(element: Element, roles: Record<string, HTMLElement[]>): string | null {
  const explicit = element.getAttribute('role')?.trim().split(/\s+/)[0]
  if (explicit !== undefined && explicit !== '') return explicit
  for (const [role, elements] of Object.entries(roles)) if (elements.includes(element as HTMLElement)) return role
  return null
}

/**
 * Renders one state under `root` and records what it shows. Throws when a test ID sits outside the root or off the
 * scheme, when anything in the tree carries a data-state that is not one of DATA_STATES, or when the root element
 * carries none.
 */
export function measureState(state: CatalogueState, root: string, options: MeasureOptions = {}): MeasuredState {
  mount(state.render({ testId: root }), options)
  try {
    const body = document.body
    const ids = ownTestIds(body)
    const where = `${root} (${state.name})`
    const strays = ids.filter((id) => id !== root && !id.startsWith(`${root}.`))
    if (strays.length > 0) throw new Error(`${where} renders test IDs outside its root: ${strays.join(', ')}`)
    const offScheme = ids.filter((id) => !isTestId(id))
    if (offScheme.length > 0) throw new Error(`${where} renders test IDs off the scheme: ${offScheme.join(', ')}`)
    const states = [...body.querySelectorAll('[data-state]')].map((element) => element.getAttribute('data-state') ?? '')
    const unknown = states.filter((value) => !(DATA_STATES as readonly string[]).includes(value))
    if (unknown.length > 0) throw new Error(`${where} renders data-state values that are not ${DATA_STATES.join('|')}: ${unique(unknown).join(', ')}`)
    const roles = rolesOf(body)
    const parts = [...body.querySelectorAll('[data-testid][data-state]')].flatMap((element) => {
      const id = element.getAttribute('data-testid') ?? ''
      return id.startsWith(`${root}.`) ? [{ [id.slice(root.length + 1)]: [element.getAttribute('data-state') ?? ''] }] : []
    })
    const rootElement = body.querySelector(`[data-testid="${root}"]`)
    if (rootElement !== null && !rootElement.hasAttribute('data-state')) throw new Error(`${where}: the root carries no data-state`)
    return {
      name: state.name,
      dataState: rootElement?.getAttribute('data-state') ?? null,
      rootRole: rootElement === null ? null : roleOf(rootElement, roles),
      // React Aria's live announcer is the page's: once anything has spoken it stays, through every state after.
      roles: unique(Object.keys(roles).filter((role) => role !== 'generic' && roles[role]?.some((element) => element.closest('[data-live-announcer]') === null))),
      testIdParts: unique(ids.filter((id) => id !== root).map((id) => id.slice(root.length + 1))),
      partDataStates: mergeByKey(parts),
      attributes: unique(STATE_ATTRIBUTES.filter((name) => body.querySelector(`[${name}]`) !== null)),
    }
  } finally {
    cleanup()
  }
}

/** The test IDs a state renders with no testId given (React Aria's own left out): there must be none. */
export function testIdsWithoutTestId(state: CatalogueState, options: MeasureOptions = {}): string[] {
  mount(state.render({}), options)
  try {
    return ownTestIds(document.body)
  } finally {
    cleanup()
  }
}

/** Every state of one component measured under its catalogue root; throws on any test ID rendered without a testId. */
export function measureComponent(name: string, entry: CatalogueEntry, options: MeasureOptions = {}): Measured {
  if (entry.states.length === 0) throw new Error(`${name}: its catalogue has no states`)
  const root = catalogueRoot(name)
  const states = entry.states.map((state) => measureState(state, root, options))
  for (const state of entry.states) {
    const ids = testIdsWithoutTestId(state, options)
    if (ids.length > 0) throw new Error(`${name} (${state.name}) renders test IDs without a testId: ${ids.join(', ')}`)
  }
  return {
    rootRoles: unique(states.flatMap((s) => (s.rootRole === null ? [] : [s.rootRole]))),
    roles: unique(states.flatMap((s) => s.roles)),
    testIdParts: unique(states.flatMap((s) => s.testIdParts)),
    dataStates: unique(states.flatMap((s) => (s.dataState === null ? [] : [s.dataState]))),
    partDataStates: mergeByKey(states.map((s) => s.partDataStates)),
    stateAttributes: unique(states.flatMap((s) => s.attributes)),
    states,
  }
}

/** Every catalogue module (import.meta.glob('./*\/*.catalogue.tsx', { eager: true })) measured, by component name. */
export function measureCatalogues(modules: Record<string, CatalogueEntry>, options: MeasureOptions = {}): Record<string, Measured> {
  const out: Record<string, Measured> = {}
  for (const path of Object.keys(modules).sort()) {
    const entry = modules[path]
    if (entry === undefined) continue
    out[catalogueName(path)] = measureComponent(catalogueName(path), entry, options)
  }
  return out
}

// ---- Props, read with the TypeScript compiler ----------------------------------------------------------------------

export interface PropEntry {
  readonly name: string
  readonly type: string
  readonly required: boolean
  readonly default?: string
  readonly description: string
}

export interface PropsTable {
  readonly props: readonly PropEntry[]
  readonly inheritsFromReactAria?: readonly string[]
}

const MAX_TYPE = 240
/** React Aria's own props are listed by name only; these say nothing a test can use. */
const INHERITED_NOISE = /^on(?:Animation|Transition|Pointer|Mouse|Touch|Wheel|Scroll|GotPointer|LostPointer|AuxClick|ContextMenu|DoubleClick|Click)|Capture$|^UNSAFE_/
const INHERITED_DROPPED = new Set(['dir', 'translate', 'hidden', 'inert', 'lang', 'suppressHydrationWarning', 'render', 'slot', 'className', 'style'])

export interface ReadPropsOptions {
  /** The component sources to read (each component's .ts and .tsx files, tests left out). */
  readonly files: readonly string[]
  /** The folder the components live in: a prop declared under it is the component's own, any other inherited. */
  readonly ownDir: string
  /** Compiler options (an app passes its tsconfig's). */
  readonly compilerOptions: ts.CompilerOptions
}

/**
 * Every exported `*Props` interface in the files, by file: each prop the component declares (type, required, the
 * `@default` JSDoc tag and its description) in declaration order, and React Aria's inherited props by name.
 */
export function readProps({ files, ownDir, compilerOptions }: ReadPropsOptions): Record<string, Record<string, PropsTable>> {
  const program = ts.createProgram([...files], compilerOptions)
  const checker = program.getTypeChecker()
  const typeText = (type: ts.Type): string => {
    const text = checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope)
    return text.length > MAX_TYPE ? `${text.slice(0, MAX_TYPE)}…` : text
  }
  const out: Record<string, Record<string, PropsTable>> = {}
  for (const file of files) {
    const source = program.getSourceFile(file)
    if (source === undefined) throw new Error(`${file} was not read`)
    const interfaces: Record<string, PropsTable> = {}
    ts.forEachChild(source, (node) => {
      if (!ts.isInterfaceDeclaration(node) || !node.name.text.endsWith('Props')) return
      if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) !== true) return
      const own: PropEntry[] = []
      const inherited: string[] = []
      for (const symbol of checker.getTypeAtLocation(node).getProperties()) {
        const declaration = symbol.declarations?.[0]
        if (declaration === undefined) continue
        if (!declaration.getSourceFile().fileName.startsWith(ownDir)) {
          if (!INHERITED_NOISE.test(symbol.getName()) && !INHERITED_DROPPED.has(symbol.getName())) inherited.push(symbol.getName())
          continue
        }
        const tags = Object.fromEntries(symbol.getJsDocTags(checker).map((tag) => [tag.name, ts.displayPartsToString(tag.text)]))
        own.push({
          name: symbol.getName(),
          type: typeText(checker.getTypeOfSymbolAtLocation(symbol, node)).replace(/ \| undefined$/, ''),
          required: (symbol.flags & ts.SymbolFlags.Optional) === 0,
          ...(tags.default !== undefined ? { default: tags.default } : {}),
          description: ts.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim(),
        })
      }
      interfaces[node.name.text] = inherited.length > 0 ? { props: own, inheritsFromReactAria: inherited.sort() } : { props: own }
    })
    out[file] = interfaces
  }
  return out
}

// ---- The index file -------------------------------------------------------------------------------------------------

/** The text of an index file: two-space JSON and a final newline, so a regenerated file diffs cleanly. */
export function indexText(index: unknown): string {
  return `${JSON.stringify(index, null, 2)}\n`
}

/** An index file's components by name (a list of named entries or an object keyed by name). */
function byName(text: string | undefined): Record<string, unknown> {
  return componentsByName(JSON.parse(text ?? '{}'))
}

/** The components whose entries differ between a committed index file and a generated one, by name. */
export function staleComponents(committed: string | undefined, generated: string): string[] {
  const before = byName(committed)
  const after = byName(generated)
  return unique([...Object.keys(before), ...Object.keys(after)]).filter((name) => JSON.stringify(before[name]) !== JSON.stringify(after[name]))
}

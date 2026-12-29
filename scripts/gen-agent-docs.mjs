#!/usr/bin/env node
// gen-agent-docs.mjs [--check] [--sizes]: writes agent-docs/<Name>.md, one small file per component for an AI agent
// that writes an app: what it is for, when to use another, an example with its imports, its props, test IDs and states,
// and the mistakes to avoid. Also agent-docs/components.md, every component in one line. Both ship in the package and are in
// its exports (@munero/brickyard/agent-docs/Button.md). `npm run llms` runs it, after `npm run index`.
//
// Everything comes from what is there already: index.json (meta.json, the props' types and JSDoc, what the catalogue
// states render) and the component's source, whose errors for a wrong use are quoted as mistakes.
//
// An example is type-checked against src/ before it is written, as an app would write it: with the imports the file
// shows. A name the example leaves to the reader (`rows={orders}`) gets the type its use asks for, and the file says
// that type. EXAMPLE_DATA below holds the few types a use does not give.
//
// Fails on an example that does not type-check, on a file over LIMIT bytes and, with --check (npm run llms:check), on a
// file that is stale, missing or left over from a component that is gone.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { BASE_URL, componentList, componentRoute } from './gen-llms-txt.mjs'
import { isMain } from './is-main.mjs'

const root = path.resolve(import.meta.dirname, '..')
export const DOCS_DIR = 'agent-docs'
export const LIST_FILE = `${DOCS_DIR}/components.md`
/** The most a component's file may hold, in bytes. */
export const LIMIT = 8192

/** Types for the names an example leaves to the reader, where the place they are used does not give the type. */
const EXAMPLE_DATA = {
  AppShell: {
    projects: 'readonly { id: string; name: string; href: string; client: string }[]',
    ProjectTag: '(props: { of: { id: string } }) => ReactNode',
  },
  ChapterList: { player: '{ seekTo: (seconds: number) => void }', startOf: '(id: string) => number' },
  Dialog: { remove: '() => Promise<void>' },
  FilterBar: { params: 'URLSearchParams', orders: 'readonly { id: string }[]' },
  RadioGroup: { theme: "'light' | 'dark' | 'system'", setTheme: "(value: 'light' | 'dark' | 'system') => void" },
  RunView: { runId: 'string' },
  Table: { jobs: 'readonly { id: string; name: string; owner: string; started: string; took: number }[]' },
  ToggleGroup: { view: "'list' | 'map' | 'timeline'", setView: "(value: 'list' | 'map' | 'timeline') => void" },
}

/** Names of the language and the browser an example may use as they are. Any other lib name (`close`) is the reader's own. */
const BUILT_IN = new Set(['undefined', 'JSON', 'Math', 'Date', 'Promise', 'Object', 'Array', 'Number', 'String', 'Set', 'Map', 'Intl', 'URL', 'FormData', 'console', 'window', 'document'])
/** Type names every TypeScript file has. */
const GLOBAL_TYPES = new Set(['Set', 'ReadonlySet', 'Map', 'Record', 'Promise', 'Date', 'File', 'FormData', 'Iterable', 'Array', 'ReadonlyArray', 'Partial', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement'])
const REACT_TYPES = new Set(['ReactNode', 'ReactElement', 'RefObject', 'Ref'])

const OPTIONS = {
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  types: ['vite/client'],
  paths: { '@munero/brickyard': [path.join(root, 'src/index.ts')], '@munero/brickyard/*': [path.join(root, 'src/*')] },
}

/** The files on disk, parsed once for every program. */
const parsed = new Map()

/** A program over src/'s entry points and the given files, which exist only in memory. */
function program(entries, virtual, old) {
  const host = ts.createCompilerHost(OPTIONS)
  const { getSourceFile, fileExists, readFile } = host
  const fromDisk = (file, rest) => {
    if (!parsed.has(file)) parsed.set(file, getSourceFile(file, ...rest))
    return parsed.get(file)
  }
  host.getSourceFile = (file, ...rest) => (virtual.has(file) ? ts.createSourceFile(file, virtual.get(file), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX) : fromDisk(file, rest))
  host.fileExists = (file) => virtual.has(file) || fileExists(file)
  host.readFile = (file) => virtual.get(file) ?? readFile(file)
  return ts.createProgram([...entries, ...virtual.keys()], OPTIONS, host, old)
}

const walk = (node, visit) => {
  visit(node)
  ts.forEachChild(node, (child) => walk(child, visit))
}

/** Which entry point has each name: the values and the types, by name. */
function exportsOf(checker, prog, components) {
  const values = new Map()
  const types = new Map()
  /** Each type by name, to print what it holds. */
  const symbols = new Map()
  for (const c of [...components, { import: '@munero/brickyard' }]) {
    const module = checker.getSymbolAtLocation(prog.getSourceFile(path.join(root, 'src', c.name ?? '', 'index.ts')))
    for (const symbol of checker.getExportsOfModule(module)) {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      const into = target.flags & ts.SymbolFlags.Value ? values : types
      if (!into.has(symbol.name) || symbol.name === c.name) into.set(symbol.name, c.import)
      if (into === types && !symbols.has(symbol.name)) symbols.set(symbol.name, target)
    }
  }
  return { values, types, symbols }
}

/** Whether an identifier names a value: not a key, a prop's name, a type or a declaration. */
const isName = (node) => {
  const p = node.parent
  if (ts.isPropertyAccessExpression(p)) return p.expression === node
  if (ts.isMetaProperty(p)) return false
  if (ts.isPropertyAssignment(p)) return p.initializer === node
  if (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p)) return p.initializer === node
  if (ts.isQualifiedName(p) || ts.isTypeNode(p) || ts.isTypeQueryNode(p) || ts.isJsxAttribute(p)) return false
  if (ts.isInterfaceDeclaration(p) || ts.isFunctionDeclaration(p) || ts.isPropertySignature(p) || ts.isModuleDeclaration(p) || ts.isImportSpecifier(p)) return false
  // <close>, a lower-case tag, is an HTML element.
  if (ts.isJsxOpeningLikeElement(p) || ts.isJsxClosingElement(p)) return p.tagName === node && !/^[a-z]/.test(node.text)
  return true
}

/** The names a file uses and does not declare, each with the places it is used. */
function freeNames(checker, file) {
  const free = new Map()
  walk(file, (node) => {
    if (!ts.isIdentifier(node) || !isName(node) || BUILT_IN.has(node.text)) return
    const symbol = ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
    if (symbol?.declarations?.some((d) => d.getSourceFile() === file)) return
    free.set(node.text, [...(free.get(node.text) ?? []), node])
  })
  return free
}

/** The type names a file uses and does not declare. */
function freeTypes(checker, file) {
  const free = new Set()
  walk(file, (node) => {
    if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && node.typeName.text !== 'const' && !checker.getSymbolAtLocation(node.typeName)?.declarations?.length) free.add(node.typeName.text)
  })
  return free
}

/** The type names a printed type uses. */
function namesIn(text) {
  const file = ts.createSourceFile('type.ts', `type T = ${text}`, ts.ScriptTarget.ES2022, true)
  const names = new Set()
  walk(file, (node) => {
    if (ts.isTypeReferenceNode(node)) names.add(node.typeName.getText())
  })
  return names
}

/**
 * A printed type with each run of literals in order: the compiler prints a union in the order it met its members, which
 * changes when another component does.
 */
const ordered = (text) =>
  text.replace(/("[^"]*"|\b\d+)( \| ("[^"]*"|\d+\b))+/g, (run) => {
    const parts = run.split(' | ')
    return parts.sort((a, b) => (/^\d/.test(a) && /^\d/.test(b) ? a - b : a < b ? -1 : 1)).join(' | ')
  })

/** Types an example's reader can write, and print. */
function printer(checker, types) {
  const flags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope
  const known = (text) => [...namesIn(text)].every((n) => types.has(n) || GLOBAL_TYPES.has(n) || REACT_TYPES.has(n))
  /** @returns {string | undefined} undefined when the type cannot be written with the names an app can import. */
  const print = (type) => {
    if (!type) return undefined
    const own = checker.getNonNullableType(type)
    if (own.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)) return undefined
    const signature = own.getCallSignatures()[0]
    if (signature) {
      // Up to the first parameter an app cannot name (a press event of React Aria's); a shorter function still fits.
      const params = []
      for (const p of signature.getParameters()) {
        const text = print(checker.getTypeOfSymbol(p))
        if (text === undefined) break
        params.push(`${p.name}: ${text}`)
      }
      const back = ordered(checker.typeToString(signature.getReturnType(), undefined, flags))
      return `(${params.join(', ')}) => ${known(back) && back !== 'any' ? back : 'void'}`
    }
    const text = ordered(checker.typeToString(own, undefined, flags))
    // {}: a type parameter that nothing in the example settles.
    return known(text) && text !== '{}' ? text : undefined
  }
  return print
}

/** The type a name needs where it is used, as text; undefined when its uses do not say. */
function typeFromUse(checker, print, uses) {
  const members = new Map()
  for (const node of uses) {
    const p = node.parent
    if (ts.isCallExpression(p) && p.expression === node) return callType(checker, print, p)
    if (ts.isPropertyAccessExpression(p)) {
      const call = ts.isCallExpression(p.parent) && p.parent.expression === p ? p.parent : undefined
      const type = call ? callType(checker, print, call) : print(checker.getContextualType(p))
      if (type === undefined) return undefined
      members.set(p.name.text, type)
      continue
    }
    if (ts.isConditionalExpression(p) && p.condition === node) return 'boolean'
    if (ts.isTemplateSpan(p)) return 'number'
    if (ts.isBinaryExpression(p)) {
      const other = p.left === node ? p.right : p.left
      if (other.kind === ts.SyntaxKind.NullKeyword) return 'string | null'
      return print(checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(other)))
    }
    if (ts.isExpression(node)) {
      const type = print(checker.getContextualType(node))
      if (type !== undefined) return type
    }
  }
  return members.size ? `{ ${[...members].map(([k, v]) => `${k}: ${v}`).join('; ')} }` : undefined
}

function callType(checker, print, call) {
  const params = call.arguments.map((a) => {
    const text = print(checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(a)))
    return `${ts.isIdentifier(a) ? a.text : 'value'}: ${text ?? 'unknown'}`
  })
  return `(${params.join(', ')}) => ${print(checker.getContextualType(call)) ?? 'void'}`
}

/** `import` lines for the names, one per entry point, sorted; the example's own import lines come first. */
const importLines = (names) => {
  const by = new Map()
  for (const [name, from] of names) by.set(from, [...(by.get(from) ?? []), name].sort())
  return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([from, list]) => `import { ${list.join(', ')} } from '${from}'`)
}

/** Splits an example into the import lines it writes itself and the rest. */
const ownImports = (example) => {
  const lines = example.split('\n')
  const at = lines.findIndex((l) => !/^import /.test(l) && l.trim() !== '')
  return [lines.slice(0, at).filter((l) => l.trim()), lines.slice(at).join('\n')]
}

/**
 * Every component's example as an app writes it: the code with its imports, and the names left to the reader with the
 * type of each. Throws, naming the component, when one does not type-check.
 */
export function examples(components) {
  const entries = [...components.map((c) => path.join(root, 'src', c.name, 'index.ts')), path.join(root, 'src/index.ts')]
  const file = (name) => path.join(root, 'src', `__example-${name}.tsx`)
  // An example that adds to a module's types (Keymap's bindings) is checked by itself: the types would reach the others.
  const alone = components.filter((c) => c.example.includes('declare module'))
  const groups = [components.filter((c) => !alone.includes(c)), ...alone.map((c) => [c])].filter((g) => g.length)
  const out = new Map()
  const problems = []
  let old
  for (const group of groups) {
    // Once as written, for the names it leaves out; then with its imports, for the types those names need.
    const first = program(entries, new Map(group.map((c) => [file(c.name), `export {}\n${ownImports(c.example)[1]}`])), old)
    const { values, types } = exportsOf(first.getTypeChecker(), first, components)
    const parts = new Map()
    for (const c of group) {
      const [own, code] = ownImports(c.example)
      const source = first.getSourceFile(file(c.name))
      const names = [...freeNames(first.getTypeChecker(), source).keys()]
      const typeNames = [...freeTypes(first.getTypeChecker(), source)].filter((n) => types.has(n))
      const imports = [...own, ...importLines(names.filter((n) => values.has(n)).map((n) => [n, values.get(n)]).concat(typeNames.map((n) => [`type ${n}`, types.get(n)])))]
      parts.set(c.name, { imports, code, yours: names.filter((n) => !values.has(n)) })
    }
    const second = program(entries, new Map(group.map((c) => [file(c.name), `export {}\n${parts.get(c.name).imports.join('\n')}\n${parts.get(c.name).code}`])), first)
    const checker = second.getTypeChecker()
    const { symbols } = exportsOf(checker, second, components)
    const print = printer(checker, types)
    const checked = new Map()
    for (const c of group) {
      const part = parts.get(c.name)
      const uses = freeNames(checker, second.getSourceFile(file(c.name)))
      const own = part.yours.map((name) => {
        const type = EXAMPLE_DATA[c.name]?.[name] ?? typeFromUse(checker, print, uses.get(name) ?? [])
        if (type === undefined) problems.push(`${c.name}: its example uses ${name}, and its use does not say what type it is: add it to EXAMPLE_DATA in scripts/gen-agent-docs.mjs`)
        return [name, type ?? 'unknown']
      })
      const typeNames = new Set(own.flatMap(([, type]) => [...namesIn(type)]))
      const typeImports = [...typeNames].flatMap((n) => (types.has(n) ? [`import type { ${n} } from '${types.get(n)}'`] : REACT_TYPES.has(n) ? [`import type { ${n} } from 'react'`] : []))
      checked.set(file(c.name), ['export {}', ...part.imports, ...typeImports, ...own.map(([name, type]) => `declare const ${name}: ${type}`), part.code].join('\n'))
      out.set(c.name, { code: [...part.imports, '', part.code].join('\n'), yours: own, ...shapesOf(checker, symbols, c) })
    }
    const third = program(entries, checked, second)
    for (const c of group) {
      const source = third.getSourceFile(file(c.name))
      for (const d of [...third.getSyntacticDiagnostics(source), ...third.getSemanticDiagnostics(source)]) {
        const { line } = source.getLineAndCharacterOfPosition(d.start ?? 0)
        problems.push(`${c.name}: its example does not type-check: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} (${source.text.split('\n')[line]?.trim()})`)
      }
    }
    old = third
  }
  if (problems.length) throw new Error(problems.join('\n'))
  return out
}

/**
 * The types a component's props name, as declared: a row, a column, an option. Each is one line of TypeScript without
 * its comments. A type of React Aria's is left out: its own docs describe it.
 */
function shapesOf(checker, symbols, c) {
  const src = path.join(root, 'src') + path.sep
  const bare = (node) => node.getText().replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/^\| /, '').replaceAll('readonly ', '').trim()
  /** An interface's members, those of the interfaces it extends first. */
  const membersOf = (node) => {
    const bases = (node.heritageClauses ?? []).flatMap((h) => h.types).map((t) => checker.getSymbolAtLocation(t.expression)?.declarations?.find(ts.isInterfaceDeclaration))
    const members = new Map([...bases.filter(Boolean).flatMap(membersOf), ...node.members].map((m) => [m.name?.getText() ?? m.getText(), m]))
    return [...members.values()]
  }
  /** `(typeof WEEKDAYS)[number]`: the list's own order. */
  const listed = (node) => {
    const query = ts.isIndexedAccessTypeNode(node) && ts.isParenthesizedTypeNode(node.objectType) ? node.objectType.type : undefined
    if (!query || !ts.isTypeQueryNode(query)) return undefined
    const list = checker.getTypeAtLocation(query.exprName)
    return checker.isTupleType(list) ? checker.getTypeArguments(list).map((t) => checker.typeToString(t)).join(' | ') : undefined
  }
  const shapes = new Map()
  const literals = new Map()
  const add = (text) => {
    for (const name of namesIn(text)) {
      const node = symbols.get(name)?.declarations?.find((d) => ts.isInterfaceDeclaration(d) || ts.isTypeAliasDeclaration(d))
      if (!node || shapes.has(name) || literals.has(name) || name in c.props || !node.getSourceFile().fileName.startsWith(src)) continue
      const generic = node.typeParameters ? `<${node.typeParameters.map((t) => t.name.text).join(', ')}>` : ''
      if (ts.isInterfaceDeclaration(node)) {
        const members = membersOf(node)
        const written = `{ ${members.map((m) => bare(m).replace(/;$/, '')).join('; ')} }`
        // Dozens of labels to translate are not worth a page of an agent's reading: the source has each with its comment.
        const labels = written.length > 600 && members.every((m) => m.type?.getText() === 'string')
        shapes.set(name, `${name}${generic} = ${labels ? `{ ${members.slice(0, 3).map((m) => m.name.getText()).join(', ')} and ${members.length - 3} more, each a string }` : written}`)
        add(`[${members.map((m) => m.type?.getText() ?? 'unknown').join(', ')}]`)
        continue
      }
      // A type worked out from a value or a condition says little as written: print what it comes to.
      const written = !/\[number\]|\bextends\b|keyof/.test(node.type.getText())
      const body = written ? bare(node.type) : (listed(node.type) ?? ordered(checker.typeToString(checker.getTypeAtLocation(node), undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias)))
      if (!generic && /^('[^']*'|"[^"]*"|\d+)( \| ('[^']*'|"[^"]*"|\d+))*$/.test(body)) literals.set(name, body)
      else shapes.set(name, `${name}${generic} = ${body}`)
      if (written) add(node.type.getText())
    }
  }
  for (const def of Object.values(c.props)) for (const p of def.props) add(p.type)
  // A prop whose type only names a few words shows the words; elsewhere such a type is listed with the others.
  const own = Object.values(c.props).flatMap((d) => d.props.map((p) => p.type))
  const used = [...literals].filter(([name]) => [...shapes.values(), ...own.filter((t) => t !== name)].some((t) => new RegExp(`\\b${name}\\b`).test(t.replace(/^\w+/, (n) => (own.includes(t) ? n : '')))))
  return { literals, types: [...shapes.values(), ...used.map(([name, body]) => `${name} = ${body}`)] }
}

/** The words of a message in the source, with … for a value; undefined when a choice in it changes the words. */
function messageText(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isTemplateExpression(node)) {
    if (node.templateSpans.some((s) => ts.isConditionalExpression(s.expression))) return undefined
    return node.head.text + node.templateSpans.map((s) => `…${s.literal.text}`).join('')
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const [a, b] = [messageText(node.left), messageText(node.right)]
    return a === undefined || b === undefined ? undefined : a + b
  }
  return ts.isIdentifier(node) ? '…' : undefined
}

/** The errors a component throws, and the warnings it logs, for a wrong use, as its source writes them. */
export function misuses(name) {
  const dir = path.join(root, 'src', name)
  const found = { errors: [], warnings: [] }
  for (const f of fs.readdirSync(dir).filter((n) => /\.tsx?$/.test(n) && !/\.(test|catalogue)\./.test(n)).sort()) {
    walk(ts.createSourceFile(f, fs.readFileSync(path.join(dir, f), 'utf8'), ts.ScriptTarget.ES2022, true), (node) => {
      const error = ts.isThrowStatement(node) && node.expression && ts.isNewExpression(node.expression) ? node.expression : undefined
      const warning = ts.isCallExpression(node) && node.expression.getText() === 'console.warn' ? node : undefined
      const [message] = (error ?? warning)?.arguments ?? []
      const text = message && messageText(message)
      // "Card: href needs a title" is in Card's own file, so the name goes; "CardSection: …" keeps its own.
      if (text) (error ? found.errors : found.warnings).push(text.replace(new RegExp(`^(${name}|…): `), '').replace(/([^.!?])$/, '$1.'))
    })
  }
  return found
}

/** `a`, `b` */
const code = (list) => list.map((x) => `\`${x}\``).join(', ')

/** The mistakes that follow from what a component has and lacks. */
function mistakes(c) {
  const out = []
  if (!c.props || Object.keys(c.props).length === 0) return out
  const props = Object.values(c.props).flatMap((d) => [...d.props.map((p) => p.name), ...(d.inheritsFromReactAria ?? [])])
  if (!props.includes('className') && !props.includes('style')) out.push('Passing `className` or `style`. It takes neither: use its props, and the theme for its look.')
  if (c.dataState.some((s) => s.startsWith('pending')) && !c.dataState.some((s) => s.startsWith('success'))) {
    out.push('Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.')
  }
  if (c.parts.some((p) => p.element.includes('data-key')) && !c.parts.some((p) => p.part?.includes('<'))) out.push('Putting an item\'s id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.')
  return out
}

/** One component's file. */
export function agentDoc(c, example, misuse) {
  const L = [`# ${c.name}`, '', c.summary, '']
  L.push(`Status: ${c.status}, added in ${c.addedIn}.${c.status === 'experimental' ? ' It may change in any release.' : ''}`, '')
  if (c.deprecation) L.push(`Deprecated: ${c.deprecation.reason} Use ${c.deprecation.useInstead} instead.`, '')
  if (c.exception) L.push(`WCAG 2.2 AAA exception: ${c.exception}`, '')
  L.push('## When to use', ...c.whenToUse.map((w) => `- ${w}`), '')
  if (c.whenNot.length) L.push('## When not to', ...c.whenNot.map((w) => `- ${w.when}: use ${w.use}.`), '')
  L.push('## Example', '```tsx', example.code, '```', '')
  if (example.yours.length) L.push('Yours to write:', ...example.yours.map(([name, type]) => `- \`${name}\`: \`${type}\``), '')
  for (const [name, def] of Object.entries(c.props)) {
    L.push(`## Props: ${name}`)
    for (const p of def.props) {
      if (p.name === 'testId') continue
      L.push(`- \`${p.name}\`: \`${example.literals.get(p.type) ?? p.type}\`${p.required ? ', required' : ''}${p.default ? `, default \`${p.default}\`` : ''}. ${p.description.replace(/\n/g, ' ')}`)
    }
    const inherited = (def.inheritsFromReactAria ?? []).filter((n) => !n.startsWith('UNSAFE_'))
    if (inherited.length) L.push(`- From React Aria: ${code(inherited)}.`)
    L.push('')
  }
  if (example.types.length) L.push('## Types', ...example.types.map((s) => (s.includes('`') ? `- \`\` ${s} \`\`` : `- \`${s}\``)), '')
  L.push('## Test IDs', 'Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.')
  for (const p of c.parts) L.push(`- ${p.part === null ? 'root' : `\`.${p.part}\``}: ${p.element}`)
  L.push('', '```ts', ...c.playwright, '```', '')
  L.push('## States', `\`data-state\` on the root: ${c.dataState.map((s) => s.replace(/^[a-z-]+/, '`$&`')).join(', ')}.`)
  for (const [s, d] of Object.entries(c.states ?? {})) L.push(`- ${s}: ${d}`)
  L.push('')
  const wrong = mistakes(c)
  if (wrong.length || misuse.errors.length || misuse.warnings.length) {
    L.push('## Common mistakes', ...wrong.map((m) => `- ${m}`))
    if (misuse.errors.length) L.push('', 'Each of these throws an error in development:', ...misuse.errors.map((m) => `- ${m}`))
    if (misuse.warnings.length) L.push('', 'Each of these logs a warning in development:', ...misuse.warnings.map((m) => `- ${m}`))
    L.push('')
  }
  if (c.notes?.length) L.push('## Notes', ...c.notes.map((n) => `- ${n}`), '')
  L.push(`Keyboard, roles and accessibility: [the full page](../${c.readme}), also at ${BASE_URL}${componentRoute(c.name).slice(1)}.`, '')
  return L.join('\n')
}

/** Every file, by path under the root. */
export function agentDocs() {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))
  const shown = examples(index.components)
  const files = { [LIST_FILE]: componentList(index, '<Name>.md') }
  for (const c of index.components) files[`${DOCS_DIR}/${c.name}.md`] = agentDoc(c, shown.get(c.name), misuses(c.name))
  return files
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check')
  let files
  try {
    files = agentDocs()
  } catch (error) {
    console.error(`agent docs: ${error.message}`)
    process.exit(1)
  }
  const dir = path.join(root, DOCS_DIR)
  const size = (text) => Buffer.byteLength(text)
  const over = Object.entries(files).filter(([f, text]) => f !== LIST_FILE && size(text) > LIMIT)
  for (const [f, text] of over) console.error(`${f}: ${size(text)} bytes, over the limit of ${LIMIT}: shorten its meta.json or its props' JSDoc`)
  if (process.argv.includes('--sizes')) for (const [f, text] of Object.entries(files).sort((a, b) => size(b[1]) - size(a[1]))) console.log(size(text), f)
  const gone = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => `${DOCS_DIR}/${f}`).filter((f) => !(f in files)) : []
  if (check) {
    const stale = Object.entries(files).filter(([f, text]) => !fs.existsSync(path.join(root, f)) || fs.readFileSync(path.join(root, f), 'utf8') !== text).map(([f]) => f)
    for (const f of [...stale, ...gone]) console.error(`stale: ${f}`)
    if (stale.length || gone.length) console.error('run npm run index and npm run llms')
    if (stale.length || gone.length || over.length) process.exit(1)
  } else {
    fs.mkdirSync(dir, { recursive: true })
    for (const f of gone) fs.rmSync(path.join(root, f))
    for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(root, f), text)
    if (over.length) process.exit(1)
  }
  console.log(`agent docs: ${Object.keys(files).length - 1} components, every example type-checks, all under ${LIMIT} bytes`)
}

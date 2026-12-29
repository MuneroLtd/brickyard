#!/usr/bin/env node
// check-use-client.mjs [--write | --built] [--root <dir>]: which modules carry the "use client" directive, and that
// they keep it.
//
// A module needs it when it uses a React API that React's server build lacks (the list is read from the installed
// React), calls a custom hook, handles an event on an element, imports React Aria, React Stately or react-dom, or uses a context, hook or plain value
// that such a module exports. A server component that reads a plain value from a client module gets a reference in its
// place, with no error, so a client module that an entry point publishes may export components, hooks and contexts only.
//
//   (none)    the source: the directive is the first statement of every module that needs it and of no other
//   --write   puts it there
//   --built   dist: the same, module by module, after bundling
//
// Test files, catalogue states and src/test are not modules of the library.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import ts from 'typescript'

const args = process.argv.slice(2)
const at = args.indexOf('--root')
const root = at === -1 ? path.resolve(import.meta.dirname, '..') : path.resolve(args[at + 1])
const src = path.join(root, 'src')
const DIRECTIVE = "'use client'"
/** Entry points that run in Node, in a test runner or in any environment: never a client module. */
const NEVER = ['testing', 'component-index', 'test-kit', 'eslint', 'visual-audit']

const require = createRequire(path.join(import.meta.dirname, '../package.json'))
const reactNames = (conditions) => new Set(JSON.parse(execFileSync(process.execPath, [...conditions, '-p', `JSON.stringify(Object.keys(require(${JSON.stringify(require.resolve('react'))})))`], { encoding: 'utf8' })))
const full = reactNames([])
const onServer = new Set(JSON.parse(execFileSync(process.execPath, ['--conditions=react-server', '-p', 'JSON.stringify(Object.keys(require("react")))'], { cwd: path.join(import.meta.dirname, '..'), encoding: 'utf8' })))
const clientOnly = new Set([...full].filter((name) => !onServer.has(name)))

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const file = path.join(dir, e.name)
    if (e.isDirectory()) return path.relative(src, file) === 'test' ? [] : walk(file)
    return /\.tsx?$/.test(e.name) && !/\.(test|catalogue|d)\.tsx?$/.test(e.name) ? [file] : []
  })

/** The directive as the first statement, whatever comments stand before it. */
function hasDirective(text, file) {
  const first = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false).statements[0]
  return first !== undefined && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === 'use client'
}

const isHook = (name) => /^use[A-Z]/.test(name)
const isComponent = (name) => /^[A-Z]\w*[a-z]/.test(name)

function read(file) {
  const text = fs.readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const why = new Set()
  const imports = []
  const reexports = []
  const plain = []
  /** What this file calls React itself: `import React`, `import * as React`. */
  const reactAs = new Set()
  const resolve = (spec) => ['.ts', '.tsx', '/index.ts'].map((end) => path.resolve(path.dirname(file), spec + end)).find((f) => fs.existsSync(f))
  for (const n of source.statements) {
    if (ts.isImportDeclaration(n) && !n.importClause?.isTypeOnly) {
      const spec = n.moduleSpecifier.text
      const bindings = n.importClause?.namedBindings
      const named = bindings && ts.isNamedImports(bindings) ? bindings.elements.filter((e) => !e.isTypeOnly).map((e) => (e.propertyName ?? e.name).text) : []
      const onlyTypes = bindings && ts.isNamedImports(bindings) && !n.importClause.name && named.length === 0
      if (onlyTypes) continue
      if (spec === 'react') for (const own of [n.importClause?.name, bindings && ts.isNamespaceImport(bindings) ? bindings.name : undefined]) if (own) reactAs.add(own.text)
      if (/^(react-aria|react-stately|react-dom|@react-aria\/|@react-stately\/)/.test(spec)) why.add(`imports ${spec}`)
      if (spec === 'react') for (const name of named) if (clientOnly.has(name)) why.add(name)
      if (spec.startsWith('.') && resolve(spec)) imports.push({ from: resolve(spec), names: named })
    } else if (ts.isExportDeclaration(n) && !n.isTypeOnly && n.moduleSpecifier?.text.startsWith('.')) {
      const names = n.exportClause && ts.isNamedExports(n.exportClause) ? n.exportClause.elements.filter((e) => !e.isTypeOnly).map((e) => (e.propertyName ?? e.name).text) : ['*']
      if (names.length && resolve(n.moduleSpecifier.text)) reexports.push({ from: resolve(n.moduleSpecifier.text), names })
    } else if (n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      const names = ts.isVariableStatement(n) ? n.declarationList.declarations.map((d) => d.name.getText()) : ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) ? [n.name.text] : []
      plain.push(...names.filter((name) => !isHook(name) && !isComponent(name)))
    }
  }
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && isHook(n.expression.text) && !onServer.has(n.expression.text)) why.add(`calls ${n.expression.text}`)
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && reactAs.has(n.expression.text) && clientOnly.has(n.name.text)) why.add(`React.${n.name.text}`)
    if (ts.isJsxAttribute(n) && /^on[A-Z]/.test(n.name.getText()) && /^[a-z]/.test(n.parent.parent.tagName.getText())) why.add(`handles ${n.name.getText()}`)
    ts.forEachChild(n, visit)
  }
  visit(source)
  return { text, why, imports, reexports, plain }
}

const modules = new Map(walk(src).map((file) => [file, read(file)]))
const rel = (file) => path.relative(src, file)
/** Where the build puts a module: an entry point at the top of dist, every other module in dist/modules. */
function builtFile(file) {
  const name = rel(file).replace(/\.tsx?$/, '')
  const entry = name === 'index' ? 'index.js' : /^[^/]+\/index$/.test(name) ? `${path.dirname(name)}.js` : undefined
  const top = entry && path.join(root, 'dist', entry)
  return top && fs.existsSync(top) ? top : path.join(root, 'dist', 'modules', `${name}.js`)
}
const isClient = (file) => (modules.get(file)?.why.size ?? 0) > 0
/** The names a module takes from client modules, through any file that only passes them on. */
function fromClient(file, names, seen = new Set()) {
  if (seen.has(file)) return []
  seen.add(file)
  if (isClient(file)) return names
  return (modules.get(file)?.reexports ?? []).flatMap((r) => {
    const passed = r.names.includes('*') ? names : names.filter((name) => r.names.includes(name))
    return passed.length ? fromClient(r.from, passed, seen) : []
  })
}

// A module that uses a context or a plain value of a client module runs with it, in the browser.
for (let changed = true; changed; ) {
  changed = false
  for (const m of modules.values()) {
    if (m.why.size) continue
    for (const { from, names } of m.imports) {
      const used = fromClient(from, names).filter((name) => !isComponent(name) || /(Context|Place)$/.test(name))
      if (used.length) {
        m.why.add(`uses ${used.join(', ')} of ${rel(from)}`)
        changed = true
      }
    }
  }
}

const problems = []
for (const [file, m] of modules) {
  const name = rel(file)
  if (m.why.size && NEVER.includes(name.split(path.sep)[0])) problems.push(`src/${name}: must run without a browser (${[...m.why].join(', ')})`)
  for (const { from, names } of m.reexports) {
    if (!isClient(from)) continue
    const values = modules.get(from).plain.filter((v) => names.includes(v) || names.includes('*'))
    if (values.length) problems.push(`src/${name}: publishes ${values.join(', ')} from a client module; a server component would read a reference. Move ${values.length > 1 ? 'them' : 'it'} out of src/${rel(from)}`)
  }
}

if (args.includes('--write')) {
  for (const [file, m] of modules) if (m.why.size && !hasDirective(m.text, file)) fs.writeFileSync(file, `${DIRECTIVE}\n${m.text}`)
} else if (args.includes('--built')) {
  let seen = 0
  for (const [file, m] of modules) {
    const built = builtFile(file)
    if (!fs.existsSync(built)) continue // types only, or re-exports the bundler resolved away
    seen++
    const has = hasDirective(fs.readFileSync(built, 'utf8'), built)
    if (has !== m.why.size > 0) problems.push(`${path.relative(root, built)}: ${has ? 'has the directive and needs none' : `lost "use client" (${[...m.why].join(', ')})`}`)
  }
  for (const [file, m] of modules) if (m.why.size && !fs.existsSync(builtFile(file))) problems.push(`src/${rel(file)}: a client module with no file of its own in dist, so its directive cannot be checked`)
  if (seen === 0) problems.push('dist holds none of the modules: run npm run build')
} else {
  for (const [file, m] of modules) {
    const has = hasDirective(m.text, file)
    if (has && !m.why.size) problems.push(`src/${rel(file)}: has "use client" and needs none; a server component could not read its values`)
    if (!has && m.why.size) problems.push(`src/${rel(file)}: needs "use client" as its first statement (${[...m.why].join(', ')})`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`use client: ${[...modules.values()].filter((m) => m.why.size).length} of ${modules.size} modules${args.includes('--built') ? ', each kept in dist' : ''}`)

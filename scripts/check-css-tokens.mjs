#!/usr/bin/env node
// check-css-tokens.mjs: component and layout CSS reads tokens only (docs/PRINCIPLES.md P20, P44; docs/THEMING.md).
// Fails on a literal length (px, rem; em and ch follow the component's own type, so they are allowed), duration (ms, s), colour (#hex, rgb(), hsl()) or font weight in any
// src/**/*.module.css, so a theme can restyle every component. Allowed: 0, percentages, unitless numbers other than
// font weights, `var(--token, <fallback>)` fallbacks, system colours in forced-colors blocks, and the conditions of
// @media / @container rules (CSS cannot read custom properties there; P58). A line may opt out with a trailing
// `/* token-exempt: <reason> */` comment; the reason is required.
// It also fails on a rule, here or in the apps, that sets the mono face and leaves its signs joined (css-mono.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { joinedSigns, monoTokens } from './css-mono.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const files = []
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p)
    else if (e.name.endsWith('.module.css')) files.push(p)
  }
}
walk(path.join(root, 'src'))

const LITERAL = /(?<![\w-])(-?\d*\.?\d+)(px|rem|ms|s)\b|#[0-9a-fA-F]{3,8}\b|\b(rgb|rgba|hsl|hsla)\(/g
let failures = 0
for (const file of files.sort()) {
  const text = fs.readFileSync(file, 'utf8')
  const lines = text.split('\n')
  // Blank out comments (keeping line breaks so line numbers hold), except the exemption marker.
  const code = text
    .replace(/\/\*\s*token-exempt:[^*]*\*\//g, 'TOKEN_EXEMPT')
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .split('\n')
  lines.forEach((raw, i) => {
    let line = code[i]
    if (line.includes('TOKEN_EXEMPT')) return
    if (/^\s*@(media|container|supports)\b/.test(line)) return
    // Strip var() fallbacks, whose literal is only used when a token is missing.
    line = line.replace(/var\(--[\w-]+,[^()]*(\([^()]*\))?[^()]*\)/g, 'var()')
    const hits = [...line.matchAll(LITERAL)].filter((m) => !(m[1] !== undefined && Number(m[1]) === 0))
    const weight = /font-weight:\s*\d/.test(line)
    if (hits.length || weight) {
      failures += 1
      console.error(`${path.relative(root, file)}:${i + 1}: ${raw.trim()}`)
    }
  })
}
if (failures) {
  console.error(`${failures} literal value(s) in component CSS: use a token (docs/THEMING.md → Token reference)`)
  process.exit(1)
}

const styles = path.join(root, 'src/styles')
const themes = fs.readdirSync(styles).filter((f) => /^theme-.*\.css$/.test(f))
const tokens = monoTokens(themes.map((f) => fs.readFileSync(path.join(styles, f), 'utf8')))
const sheets = []
const walkSheets = (dir) => {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory() && e.name !== 'dist' && e.name !== 'node_modules') walkSheets(p)
    else if (e.name.endsWith('.css')) sheets.push(p)
  }
}
walkSheets(path.join(root, 'src'))
walkSheets(path.join(root, 'apps'))
let joined = 0
for (const file of sheets.sort()) {
  for (const { selector, line } of joinedSigns(fs.readFileSync(file, 'utf8'), tokens)) {
    joined += 1
    console.error(`${path.relative(root, file)}:${line}: ${selector}`)
  }
}
if (joined) {
  console.error(`${joined} rule(s) set the mono face and leave signs such as != joined: add font-variant-ligatures: no-contextual after the font`)
  process.exit(1)
}
console.log(`token-only CSS: ${files.length} stylesheets pass`)

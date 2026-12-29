#!/usr/bin/env node
// import-theme.mjs <source tokens.json> <out theme file>
//
// Converts a two-tier source tokens.json (primitives, plus semantic aliases per light/dark) into a Brickyard theme
// in the W3C Design Tokens Format Module 2025.10 (https://www.designtokens.org/tr/2025.10/): `$type`, `$value`,
// aliases as `{group.token}`. The SEMANTIC table maps each Brickyard semantic name to the source semantic name it
// takes its values from, so the theme carries Brickyard's brand-neutral names (docs/PRINCIPLES.md P21); warning
// may alias the same primitives as accent. Source colours with no Brickyard role are not carried over.
//
// Run it again when the source palette changes, then `npm run tokens` and `npm run contrast`.
import fs from 'node:fs'

const [src, out] = process.argv.slice(2)
if (!src || !out) {
  console.error('usage: import-theme.mjs <source tokens.json> <out.tokens.json>')
  process.exit(2)
}
const source = JSON.parse(fs.readFileSync(src, 'utf8'))

const hexToColor = (hex) => {
  const n = hex.replace('#', '')
  const c = [0, 2, 4].map((i) => Math.round((parseInt(n.slice(i, i + 2), 16) / 255) * 10000) / 10000)
  return { colorSpace: 'srgb', components: c, hex: hex.toLowerCase() }
}
const dim = (css) => {
  const m = /^(-?[\d.]+)(px|rem)$/.exec(css)
  if (m) return { $value: { value: Number(m[1]), unit: m[2] } }
  // DTCG dimensions allow px and rem only; anything else keeps its CSS in an extension.
  return { $value: { value: 0, unit: 'px' }, $extensions: { brickyard: { css } } }
}
const dur = (css) => ({ value: Number(css.replace('ms', '')), unit: 'ms' })
const bezier = (css) => {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css)
  if (m) return m[1].split(',').map((v) => Number(v.trim()))
  return { 'ease-in-out': [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1] }[css]
}

// Semantic renames: Brickyard name -> source semantic name it takes its values from, its description, and the one mode to
// read where light and dark share a value.
const SEMANTIC = [
  ['bg', 'bg', 'App background behind cards and panels.'],
  ['surface', 'surface', 'Cards, panels, top bar, navigation.'],
  ['surface-raised', 'surface-raised', 'Inset areas, skeletons, hover on secondary controls.'],
  ['ink', 'ink', 'Primary text and icons.'],
  ['ink-muted', 'ink-muted', 'Secondary text: timestamps, units, captions, inactive navigation.'],
  ['border', 'border', 'Decorative dividers and card outlines; never a control boundary.'],
  ['border-control', 'border-control', 'Boundaries of inputs, selects and secondary buttons (>= 3:1, WCAG 1.4.11).'],
  ['accent', 'accent', 'Interactive: links and the current place in navigation.'],
  ['on-accent', 'on-accent', 'Text and icons on an accent fill.'],
  // The main action is the same amber in light and dark: the source's dark accent pair.
  ['action', 'accent', "The main action's fill: the primary button.", 'dark'],
  ['on-action', 'on-accent', 'Text and icons on the main action.', 'dark'],
  ['action-edge', 'accent', "The main action's edge: it carries the shape where the fill is pale."],
  ['selected', 'ink-muted', 'What is chosen or filled: a checked box, a switch that is on, the bar of a selected row, progress.'],
  ['on-selected', 'on-accent', 'Marks and text on a selected fill.'],
  ['selected-soft', 'surface-raised', 'Tint behind what is selected or current.'],
  ['focus', 'focus', 'Keyboard focus ring.'],
  ['info', 'ink-muted', 'Information: info notices and tags, level bars.'],
  ['info-soft', 'surface-raised', 'Tint behind info notices and tags.'],
  ['success', 'live', 'Healthy, online, done.'],
  ['success-soft', 'live-soft', 'Tint behind success tags.'],
  ['warning', 'accent', 'A temporary or declared condition the user should know about.'],
  ['warning-soft', 'accent-soft', 'Tint behind warning notices and tags.'],
  ['danger', 'danger', 'Faults, errors, destructive actions.'],
  ['danger-soft', 'danger-soft', 'Tint behind fault notices, tags and danger buttons.'],
  ['special', 'restricted', 'A category set apart (restricted, private, beta).'],
  ['special-soft', 'restricted-soft', 'Tint behind special tags.'],
  ['scrim', 'wf-bg', 'The veil behind modal overlays: dark in both modes, used translucent.'],
]

const byName = new Map(source.color.tokens.map((t) => [t.name, t]))
const primitives = {}
for (const t of source.color.tokens) {
  if (typeof t.value === 'string') primitives[t.name] = { $type: 'color', $value: hexToColor(t.value) }
}
const alias = (ref) => `{primitive.color.${ref.replace(/[{}]/g, '')}}`
const color = { light: {}, dark: {} }
for (const [name, from, description, only] of SEMANTIC) {
  const t = byName.get(from)
  if (!t) throw new Error(`the source has no semantic token ${from}`)
  for (const mode of ['light', 'dark']) {
    color[mode][name] = { $type: 'color', $value: alias(t.value[only ?? mode]), $description: description }
  }
}

const fam = (s) => s.split(',').map((f) => f.trim().replace(/^'|'$/g, ''))
const families = Object.fromEntries(Object.entries(source.type.families).map(([k, v]) => [k, { $type: 'fontFamily', $value: fam(v) }]))
const TYPE_RENAME = { 'type-freq-xl': 'data-xl', 'type-wordmark': 'wordmark' }
const typography = {}
for (const t of source.type.tokens) {
  const name = TYPE_RENAME[t.name] ?? t.name.replace(/^type-/, '')
  const size = dim(t.size)
  typography[name] = {
    $type: 'typography',
    $value: { fontFamily: `{font.family.${t.family}}`, fontSize: size.$value, fontWeight: t.weight, lineHeight: t.lineHeight, letterSpacing: { value: 0, unit: 'px' } },
    $description: t.usage,
    ...(t.stretch ? { $extensions: { brickyard: { stretch: t.stretch } } } : {}),
  }
}
const group = (tokens, prefix) =>
  Object.fromEntries(tokens.map((t) => [t.name.replace(prefix, ''), { $type: 'dimension', ...dim(t.value), $description: t.usage }]))

const m = source.motion
const duration = {}
const easing = {}
for (const p of m.primitives) {
  if (p.name.startsWith('duration-')) duration[p.name.replace('duration-', '')] = { $type: 'duration', $value: dur(p.value) }
  else easing[p.name.replace('ease-', '')] = { $type: 'cubicBezier', $value: bezier(p.value) }
}
const ref = (s, g) => `{primitive.${g}.${s.replace(/[{}]/g, '').replace(/^duration-|^ease-/, '')}}`
const motion = {}
for (const t of m.tokens) {
  motion[t.name.replace('motion-', '')] = {
    $type: 'transition',
    $value: { duration: ref(t.value.duration, 'duration'), delay: { value: 0, unit: 'ms' }, timingFunction: ref(t.value.easing, 'easing') },
    $description: t.usage,
    ...(t.value.iterations ? { $extensions: { brickyard: { iterations: t.value.iterations } } } : {}),
  }
}
for (const t of m.travel) motion[t.name.replace('motion-', '')] = { $type: 'dimension', ...dim(t.value), $description: t.usage }

const theme = {
  $description: 'Munero, Brickyard\'s default theme and the reference for every other: calm and dense, slate surfaces with an amber accent, every text pair AAA (>= 7:1) in light and dark.',
  $extensions: { brickyard: { id: 'munero', label: 'Munero', modes: ['light', 'dark'], reducedMotion: m.reducedMotion } },
  primitive: { color: primitives, duration, easing },
  color,
  font: { family: families },
  typography,
  space: group(source.space.tokens, 'space-'),
  radius: group(source.radius.tokens, 'radius-'),
  // The app nav's fixed 1000 px (bp-desktop) is not a theme's to set: @media cannot read a custom property.
  breakpoint: group(source.breakpoint.tokens.filter((t) => t.name !== 'bp-desktop'), 'bp-'),
  motion,
}
fs.writeFileSync(out, `${JSON.stringify(theme, null, 2)}\n`)
console.log(`wrote ${out}: ${Object.keys(primitives).length} primitives, ${SEMANTIC.length} semantic colours x 2 modes`)

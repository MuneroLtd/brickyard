// theme-lib.mjs: reads a Brickyard theme (W3C Design Tokens Format 2025.10), resolves it to CSS values, checks it and
// writes its stylesheet. The themes in themes/ (gen-tokens.mjs, check-contrast.mjs) and an app's own theme
// (brickyard.mjs, the package's command) go through the same checks and the same writer. It runs from an
// installed package, so it reads only files the package ships and imports nothing but Node.
//
// A theme sets every tier (docs/THEMING.md): colour per mode, font families, weights, sizes and line heights, the
// type roles, the space scale, density (compact overrides), radius, border widths, strokes (focus ring, underline),
// sizes, shadows (elevation), breakpoints, motion, and optionally component tokens. Each group becomes custom
// properties with a fixed prefix, so component CSS names a token the same way in every theme.
//
// A problem is { where, what, fix }: the token's path in the theme file, what is wrong with it, what to do about it.
import fs from 'node:fs'
import path from 'node:path'

export const THEMES_DIR = path.resolve(import.meta.dirname, '..', 'themes')
/** The reference theme: every other theme must define exactly its token names (the contract). */
export const REFERENCE_THEME = 'munero'
const REFERENCE_FILE = path.join(THEMES_DIR, `${REFERENCE_THEME}.tokens.json`)
/** The reference theme's file as someone typing the command can open it: from the folder they are in. */
const fromHere = path.relative(process.cwd(), REFERENCE_FILE)
const REFERENCE_NAME = `the reference theme (${(fromHere.length < REFERENCE_FILE.length ? fromHere : REFERENCE_FILE).split(path.sep).join('/')})`
/** How the command is typed. The package's full name, so npx can never fetch another package called brickyard. */
export const COMMAND = 'npx @munero/brickyard theme'

export function listThemes() {
  return fs
    .readdirSync(THEMES_DIR)
    .filter((f) => f.endsWith('.tokens.json'))
    .sort()
    .map((f) => path.join(THEMES_DIR, f))
}

export function loadTheme(file) {
  // Some editors start a file with a byte order mark, which is not JSON.
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

// ---- Values ---------------------------------------------------------------------------------------------------------

/** A value a theme file cannot have. toCss turns it into a problem at the token that holds the value. */
class ValueError extends Error {
  constructor(what, fix) {
    super(`${what} ${fix}`)
    this.what = what
    this.fix = fix
  }
}
const show = (v) => (v === undefined ? 'no value' : JSON.stringify(v))
const isAlias = (v) => typeof v === 'string' && /^\{[^{}]+\}$/.test(v)
const isGroup = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const cycle = (ref) => new ValueError(`points back at itself through {${ref}}.`, 'Give one token in the chain a value of its own.')

function lookup(theme, refPath) {
  let node = theme
  for (const part of refPath.split('.')) {
    node = node?.[part]
    if (node === undefined) throw new ValueError(`points at {${refPath}}, which the file does not have.`, 'Add that token, or point at one that exists.')
  }
  if (node?.$value === undefined) throw new ValueError(`points at {${refPath}}, which is not a token.`, 'Point it at a token: one with a $value.')
  return node
}

/** Resolves a token's $value, following `{a.b.c}` aliases (to any depth). */
export function resolveValue(theme, value, seen = new Set()) {
  if (isAlias(value)) {
    const ref = value.slice(1, -1)
    if (seen.has(ref)) throw cycle(ref)
    seen.add(ref)
    return resolveValue(theme, lookup(theme, ref).$value, seen)
  }
  if (Array.isArray(value)) return value.map((v) => resolveValue(theme, v, seen))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveValue(theme, v, new Set(seen))]))
  }
  return value
}

/** The token an alias finally points at (for its $extensions), or the token itself. */
function resolveToken(theme, token, seen = new Set()) {
  if (isAlias(token.$value)) {
    const ref = token.$value.slice(1, -1)
    if (seen.has(ref)) throw cycle(ref)
    seen.add(ref)
    return resolveToken(theme, lookup(theme, ref), seen)
  }
  return token
}

/** The Brickyard extensions that say what a token's CSS is. `faces` is not one: it brings files, not a value. */
const VALUE_EXTENSIONS = ['css', 'fontSize', 'stretch', 'iterations']

/** The token to read: this one, or the one its alias points at. An alias has no value of its own to extend. */
function readable(theme, token) {
  const found = resolveToken(theme, token)
  const own = found === token ? undefined : VALUE_EXTENSIONS.find((k) => ext(token)[k] !== undefined)
  if (own) throw new ValueError(`points at ${token.$value} and also sets $extensions.brickyard.${own}, which is not read.`, `Remove ${own}, or give the token a $value of its own.`)
  return found
}

/** A token's type, as the format finds it: its own, else that of the token it points at, else its nearest group's. */
function typeOf(theme, where, seen = new Set()) {
  const parts = where.split('.')
  const at = (n) => parts.slice(0, n).reduce((node, part) => node?.[part], theme)
  const token = at(parts.length)
  if (token?.$type !== undefined) return token.$type
  if (isAlias(token?.$value)) {
    const ref = token.$value.slice(1, -1)
    if (seen.has(ref)) throw cycle(ref)
    lookup(theme, ref)
    return typeOf(theme, ref, seen.add(ref))
  }
  for (let n = parts.length - 1; n >= 0; n -= 1) if (at(n)?.$type !== undefined) return at(n).$type
  return undefined
}

const COLOR_FIX = 'Write a colour as "#rrggbb", or "#rrggbbaa" for one with transparency.'
const byte = (c) => Math.round(c * 255).toString(16).padStart(2, '0')

export const colorHex = (v) => {
  const unreadable = () => new ValueError(`is ${show(v)}, which is not a colour Brickyard reads.`, COLOR_FIX)
  if (typeof v === 'string') {
    if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(v)) throw unreadable()
    return v.toLowerCase().replace(/^(#.{6})ff$/, '$1')
  }
  if (v?.alpha !== undefined && !(typeof v.alpha === 'number' && v.alpha >= 0 && v.alpha <= 1)) {
    throw new ValueError(`has the alpha ${show(v.alpha)}.`, 'Write alpha as a number from 0 (clear) to 1 (solid).')
  }
  const alpha = v?.alpha !== undefined && byte(v.alpha) !== 'ff' ? byte(v.alpha) : ''
  const srgb = v?.colorSpace === 'srgb' && Array.isArray(v.components) && v.components.length === 3 && v.components.every((n) => typeof n === 'number' && n >= 0 && n <= 1)
  if (v?.hex === undefined) {
    if (!srgb) throw unreadable()
    return `#${v.components.map(byte).join('')}${alpha}`
  }
  if (typeof v.hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(v.hex)) throw unreadable()
  const hex = v.hex.toLowerCase()
  // Components are written to four places, so the two may differ by a rounding step, never by a colour.
  if (srgb && v.components.some((n, i) => Math.abs(n * 255 - Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) > 1)) {
    throw new ValueError(`names two colours: its components are #${v.components.map(byte).join('')} and its hex is ${hex}.`, 'Make them the same, or write the whole value as one "#rrggbb" string.')
  }
  return `${hex}${alpha}`
}
const ext = (token) => token?.$extensions?.brickyard ?? {}

// The CSS a theme file writes itself (`$extensions.brickyard.css`, fluid type) is read before it is passed on: a
// browser drops a declaration it cannot parse without a word, and the component loses the value.

const UNIT = 'px|rem|em|ex|cap|ch|ic|lh|rlh|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|cm|mm|q|in|pt|pc|%'
const LENGTH = new RegExp(`^[+-]?(?:\\d*\\.)?\\d+(?:${UNIT})$`, 'i')
const NUMBER = new RegExp(`^[+-]?(?:\\d*\\.)?\\d+(?:${UNIT})?(?![\\w.%])`, 'i')

/** Whether text is one CSS length: a number with a unit, 0, var(), or calc(), min(), max() and clamp() of those. */
export function isLength(text) {
  let rest = text
  const eat = (re) => {
    const m = re.exec(rest)
    if (m) rest = rest.slice(m[0].length)
    return m
  }
  const term = () => {
    if (eat(NUMBER) || eat(/^var\(\s*--[\w-]+\s*\)/)) return true
    const call = eat(/^(calc|min|max|clamp)?\(\s*/i)
    if (!call) return false
    let args = 0
    do {
      if (!sum()) return false
      args += 1
    } while (eat(/^\s*,\s*/))
    const name = call[1]?.toLowerCase()
    return eat(/^\s*\)/) !== null && (name === 'clamp' ? args === 3 : name === 'min' || name === 'max' || args === 1)
  }
  const product = () => {
    if (!term()) return false
    while (eat(/^\s*[*/]\s*/)) if (!term()) return false
    return true
  }
  // CSS reads a + or - as an operator only with a space on each side.
  const sum = () => {
    if (!product()) return false
    while (eat(/^\s+[+-]\s+/)) if (!product()) return false
    return true
  }
  if (/^[+-]?[\d.]/.test(text)) return text === '0' || LENGTH.test(text)
  return !text.startsWith('(') && term() && rest === ''
}

/** Text cut at a separator outside brackets; null when the brackets do not pair up. */
function splitCss(text, separator) {
  const parts = ['']
  let depth = 0
  for (const ch of text) {
    if (ch === '(') depth += 1
    if (ch === ')') depth -= 1
    if (depth < 0) return null
    if (depth === 0 && separator.test(ch)) parts.push('')
    else parts[parts.length - 1] += ch
  }
  return depth === 0 ? parts.map((part) => part.trim()) : null
}

const isColor = (text) => /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) || /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\([^'"\\]+\)$/i.test(text)

/** Whether text is a CSS shadow: none, or layers of two to four lengths with at most one colour and one inset. */
export function isShadow(text) {
  if (text === 'none') return true
  const layers = splitCss(text, /,/)
  return layers !== null && layers.every((layer) => {
    const words = (splitCss(layer, /\s/) ?? []).filter((word) => word !== '')
    const values = words.filter((word) => word !== 'inset')
    const colours = values.filter(isColor).length
    const vars = values.filter((word) => /^var\(\s*--[\w-]+\s*\)$/.test(word)).length
    const lengths = values.filter((word) => isLength(word)).length - vars
    // A var() can stand for a length or for the layer's one colour.
    const fits = (asColour) => lengths + vars - asColour >= 2 && lengths + vars - asColour <= 4
    return words.length - values.length <= 1 && colours + vars + lengths === values.length && colours <= 1 && (fits(0) || (colours === 0 && vars > 0 && fits(1)))
  })
}

/** One CSS length from the file, which is not below zero. */
function lengthText(text) {
  if (typeof text !== 'string' || !isLength(text)) {
    throw new ValueError(`comes out as ${show(text)}, which is not one CSS length.`, 'Write one length, such as "80ch" or "calc(1rem + 2px)": brackets in pairs, a space on each side of + and -, no comment.')
  }
  if (/^-/.test(text)) throw notBelowZero(text)
  return text
}
const notBelowZero = (text) => new ValueError(`is ${text}, below zero.`, 'Set it to 0 or more.')

/** Two values for one token, of which only the extension is used: an edit to the other would do nothing. */
const twoValues = (value, name, css, keep) => new ValueError(`has two values: ${show(value)}, and ${show(css)} in $extensions.brickyard.${name}, which is the one used.`, `Change ${name} and put ${keep} back, or remove ${name} to use the first.`)

/** A number with one of the units, as CSS. */
function measure(v, units, example) {
  if (typeof v?.value !== 'number' || !Number.isFinite(v.value) || !units.includes(v.unit)) {
    throw new ValueError(`is ${show(v)}, not a number with a unit (${units.join(' or ')}).`, `Write it as ${example}.`)
  }
  return `${v.value}${v.unit}`
}
const positive = (v, css) => {
  if (v.value < 0) throw notBelowZero(css)
  return css
}
const lengthCss = (v) => positive(v, measure(v, ['px', 'rem'], '{ "value": 16, "unit": "px" }'))
const durCss = (v) => positive(v, measure(v, ['ms', 's'], '{ "value": 200, "unit": "ms" }'))
function numberCss(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new ValueError(`is ${show(v)}, not a number.`, 'Write a plain number, without quotes or a unit.')
  return String(v)
}
function weightCss(v) {
  const css = numberCss(v)
  if (v < 1 || v > 1000) throw new ValueError(`is ${css}; a font weight is from 1 to 1000.`, 'Write a weight the font has, such as 400 or 700.')
  return css
}
/** A line height below 1 lays a line over the one above; the shipped themes go down to 1, for one-line type. */
function leadingCss(v) {
  const css = numberCss(v)
  if (v < 1) throw new ValueError(`is ${css}; below 1, lines of text overlap.`, 'Set the line height to 1 or more; text in blocks needs 1.5 (WCAG 2.2 AAA, 1.4.8).')
  return css
}
function bezierCss(v) {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === 'number')) throw new ValueError(`is ${show(v)}, not a timing curve.`, 'Write four numbers, such as [0.2, 0, 0, 1].')
  if ([v[0], v[2]].some((x) => x < 0 || x > 1)) throw new ValueError(`is ${show(v)}, not a timing curve CSS can draw.`, 'Keep the first and third numbers from 0 to 1.')
  return `cubic-bezier(${v.join(', ')})`
}
const KEYWORDS = ['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'default']
/** A font family's name as CSS: a plain word bare (a generic family must be), any other in quotes with its own escaped. */
const familyName = (name) => (/^-?[a-z_][\w-]*$/i.test(name) && !KEYWORDS.includes(name.toLowerCase()) ? name : quoted(name))
const quoted = (text) => `"${text.replace(/["\\]/g, '\\$&')}"`
/** Control characters and line breaks, which end a CSS string and break a label. */
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/u

function familyList(theme, token) {
  const v = resolveValue(theme, token.$value)
  const names = Array.isArray(v) ? v.flat() : null
  if (!names?.length || !names.every((f) => typeof f === 'string' && f.trim() !== '' && !CONTROL.test(f))) {
    throw new ValueError(`is ${show(v)}, not a list of font families.`, 'Write a list, your face first and a system fallback last: ["Example Sans", "system-ui", "sans-serif"].')
  }
  return names
}

/**
 * A dimension token as CSS: its value and unit, or its `css` extension for what the format cannot say (80ch). With a
 * `css`, $value stays at 0 px: the format needs one, and any other would read as the token's value and do nothing.
 */
function dimCss(theme, token) {
  const target = readable(theme, token)
  const { css } = ext(target)
  const value = resolveValue(theme, target.$value)
  if (css === undefined) return lengthCss(value)
  if (value?.value !== 0 && `${value?.value}${value?.unit}` !== css) throw twoValues(target.$value, 'css', css, '{ "value": 0, "unit": "px" }')
  return lengthText(css)
}

function shadowCss(theme, token) {
  const target = readable(theme, token)
  const { css } = ext(target)
  const layers = [].concat(resolveValue(theme, target.$value))
  if (css !== undefined) {
    if (layers.length > 0) throw twoValues(target.$value, 'css', css, 'the empty list []')
    if (typeof css !== 'string' || !isShadow(css)) throw new ValueError(`comes out as ${show(css)}, which is not a CSS shadow.`, 'Write "none", or layers such as "0 2px 6px var(--shadow-key)" with commas between them: brackets in pairs, no comment.')
    return css
  }
  if (!layers.length) return 'none'
  return layers
    .map((s) => {
      const offset = (v) => measure(v, ['px', 'rem'], '{ "value": 2, "unit": "px" }')
      return `${s.inset ? 'inset ' : ''}${offset(s.offsetX)} ${offset(s.offsetY)} ${lengthCss(s.blur)} ${offset(s.spread)} ${colorHex(s.color)}`
    })
    .join(', ')
}

/** A type role as [family name, weight, size, line height, width]. */
function typeRole(theme, token) {
  const target = readable(theme, token)
  const v = target.$value
  const { fontSize, stretch = '100%' } = ext(target)
  const family = /^\{font\.family\.([\w-]+)\}$/.exec(v?.fontFamily)
  if (!family) throw new ValueError(`has the font family ${show(v?.fontFamily)}.`, 'Point it at one of the theme\'s families: "{font.family.body}".')
  lookup(theme, `font.family.${family[1]}`)
  const spacing = resolveValue(theme, v.letterSpacing)
  if (spacing !== undefined && spacing?.value !== 0) throw new ValueError(`sets letterSpacing to ${show(spacing)}, which Brickyard does not use.`, 'Set letterSpacing back to { "value": 0, "unit": "px" }.')
  if (typeof stretch !== 'string' || !/^(?:\d*\.)?\d+%$/.test(stretch)) throw new ValueError(`has the stretch ${show(stretch)}.`, 'Write the font\'s width as a percentage: "80%".')
  const own = isAlias(v.fontSize) ? dimCss(theme, lookup(theme, v.fontSize.slice(1, -1))) : lengthCss(v.fontSize)
  if (fontSize !== undefined) {
    lengthText(fontSize)
    const largest = /^clamp\(.*,\s*([^,]+?)\s*\)$/i.exec(fontSize)?.[1] ?? fontSize
    // Type sized by the window alone is refused for that (fluidTypeProblems), which matters more.
    if (largest !== own && !(largest === fontSize && WINDOW_UNIT.test(fontSize))) {
      throw new ValueError(`has two sizes: fontSize is ${own}, and the fluid size used, ${fontSize}, grows to ${largest}.`, `Make them agree: write the largest size in both, or remove $extensions.brickyard.fontSize for one fixed size.`)
    }
  }
  return [family[1], weightCss(resolveValue(theme, v.fontWeight)), fontSize ?? own, leadingCss(resolveValue(theme, v.lineHeight)), stretch]
}

/** A motion token as [value, value with reduced motion]. */
function motionCss(theme, where, token) {
  const type = typeOf(theme, where)
  if (type === undefined) throw new ValueError('has no $type, of its own or from its group.', 'Give it "$type": "transition", or "dimension" for a distance.')
  if (type !== 'transition') return [dimCss(theme, token), '0px']
  const target = readable(theme, token)
  const v = resolveValue(theme, target.$value)
  const loop = ext(target).iterations
  if (loop !== undefined && loop !== 'infinite' && !(typeof loop === 'number' && loop >= 0)) throw new ValueError(`has the iterations ${show(loop)}.`, 'Write "infinite", or a number.')
  if (v?.delay !== undefined && v.delay?.value !== 0) throw new ValueError(`sets a delay of ${show(v.delay)}, which Brickyard does not use.`, 'Set delay back to { "value": 0, "unit": "ms" }.')
  const curve = bezierCss(v?.timingFunction)
  return [`${durCss(v.duration)} ${curve}${loop ? ` ${loop}` : ''}`, loop ? `0s ${curve} 0` : `1ms ${curve}`]
}

/** What a component token can hold, by type: components read lengths and colours, shadows, weights and times. */
const COMPONENT_VALUES = {
  dimension: dimCss,
  shadow: shadowCss,
  color: (theme, token) => colorHex(resolveValue(theme, token.$value)),
  number: (theme, token) => numberCss(resolveValue(theme, token.$value)),
  fontWeight: (theme, token) => weightCss(resolveValue(theme, token.$value)),
  duration: (theme, token) => durCss(resolveValue(theme, token.$value)),
}

// ---- The theme as CSS custom properties -----------------------------------------------------------------------------

/** Group → custom-property prefix. `stroke` tokens keep their own names (--focus-width). */
const PREFIX = { space: 'space', radius: 'radius', borderWidth: 'border-width', size: 'size', breakpoint: 'bp' }

export function tokenEntries(group) {
  return isGroup(group) ? Object.entries(group).filter(([k]) => !k.startsWith('$')) : []
}

/** One `group.name` token path (as used in density overrides) as its custom property name and CSS value. */
function pathToCss(theme, tokenPath, token) {
  const [group, ...rest] = tokenPath.split('.')
  const name = rest.join('.')
  if (group === 'stroke') return [name, dimCss(theme, token)]
  if (!PREFIX[group]) throw new ValueError('is not something density can change.', 'Compact density overrides space, radius, borderWidth, size and stroke tokens only.')
  return [`${PREFIX[group]}-${name}`, dimCss(theme, token)]
}

/**
 * The theme as CSS custom properties:
 * { modes: {light, dark}, shared, compact, reduced, component } — each a {name: value} map — plus `tokens`, the path in
 * the file of every token read (component tokens left out: they are optional), `names`, the path each custom property
 * came from, `refs`, the custom properties a value reads through var(), and `problems`, one for each token whose value
 * cannot be read.
 */
export function toCss(theme) {
  const problems = []
  const tokens = new Set()
  const names = {}
  const refs = []
  /** Reads the token at `where` into `into`: `read` returns its [custom property, value] pairs. */
  const each = (where, token, into, read) => {
    if (!where.startsWith('component.')) tokens.add(where)
    try {
      if (token?.$value === undefined) throw new ValueError(`is ${show(token)}, not a token.`, 'Write it as { "$type": …, "$value": … }.')
      for (const [name, value] of read()) {
        if (typeof value !== 'string' || /[;{}]/.test(value)) throw new ValueError(`comes out as ${show(value)}, which is not one CSS value.`, 'Write a single value, with no semicolon or brace.')
        if (!/^[\w-]+$/.test(name)) throw new ValueError(`has a name CSS cannot hold: --${name}.`, 'Use letters, digits and hyphens only.')
        // A type role's var() is its own family, which typeRole has looked up.
        if (!where.startsWith('typography.')) refs.push(...[...value.matchAll(/var\(\s*--([\w-]+)/g)].map((m) => ({ where, name: m[1] })))
        into[name] = value
        names[name] ??= where
      }
    } catch (error) {
      const known = error instanceof ValueError
      problems.push({
        where,
        what: known ? error.what : `is ${show(token?.$value)}, which cannot be read.`,
        via: isAlias(token?.$value) ? token.$value.slice(1, -1) : undefined,
        fix: known ? error.fix : `Copy the shape of this token from ${REFERENCE_NAME}.`,
      })
    }
  }

  const modes = {}
  for (const [mode, colors] of tokenEntries(theme.color)) {
    modes[mode] = {}
    for (const [name, token] of tokenEntries(colors)) each(`color.${mode}.${name}`, token, modes[mode], () => [[name, colorHex(resolveValue(theme, token.$value))]])
  }
  const shared = {}
  for (const [name, token] of tokenEntries(theme.font?.family)) each(`font.family.${name}`, token, shared, () => [[`font-${name}`, familyList(theme, token).map(familyName).join(', ')]])
  for (const [name, token] of tokenEntries(theme.font?.weight)) each(`font.weight.${name}`, token, shared, () => [[`font-weight-${name}`, weightCss(resolveValue(theme, token.$value))]])
  for (const [name, token] of tokenEntries(theme.font?.size)) each(`font.size.${name}`, token, shared, () => [[`font-size-${name}`, dimCss(theme, token)]])
  for (const [name, token] of tokenEntries(theme.font?.leading)) each(`font.leading.${name}`, token, shared, () => [[`leading-${name}`, leadingCss(resolveValue(theme, token.$value))]])
  for (const [name, token] of tokenEntries(theme.typography)) {
    each(`typography.${name}`, token, shared, () => {
      const [family, weight, size, leading, stretch] = typeRole(theme, token)
      return [
        [`type-${name}`, `${weight} ${size}/${leading} var(--font-${family})`],
        [`type-${name}-stretch`, stretch],
      ]
    })
  }
  for (const group of Object.keys(PREFIX)) {
    for (const [name, token] of tokenEntries(theme[group])) each(`${group}.${name}`, token, shared, () => [[`${PREFIX[group]}-${name}`, dimCss(theme, token)]])
  }
  for (const [name, token] of tokenEntries(theme.stroke)) each(`stroke.${name}`, token, shared, () => [[name, dimCss(theme, token)]])
  for (const [name, token] of tokenEntries(theme.shadow)) each(`shadow.${name}`, token, shared, () => [[`shadow-${name}`, shadowCss(theme, token)]])
  const reduced = {}
  for (const [name, token] of tokenEntries(theme.motion)) {
    each(`motion.${name}`, token, shared, () => {
      const [value, still] = motionCss(theme, `motion.${name}`, token)
      reduced[`motion-${name}`] = still
      return [[`motion-${name}`, value]]
    })
  }
  const compact = {}
  for (const [tokenPath, token] of tokenEntries(theme.density?.compact)) {
    each(`density.compact.${tokenPath}`, token, compact, () => [pathToCss(theme, tokenPath, token)])
  }
  // Component tokens (optional): component.<component>.<prop> → --<component>-<prop>. Components read them with a
  // fallback to a semantic token, so a theme sets only the ones it changes.
  const component = {}
  for (const [comp, props] of tokenEntries(theme.component)) {
    for (const [prop, token] of tokenEntries(props)) {
      each(`component.${comp}.${prop}`, token, component, () => {
        const type = typeOf(theme, `component.${comp}.${prop}`)
        if (!Object.hasOwn(COMPONENT_VALUES, type ?? '')) throw new ValueError(`has the $type ${show(type)}.`, `Give it one of ${Object.keys(COMPONENT_VALUES).join(', ')}.`)
        const value = COMPONENT_VALUES[type](theme, token)
        return [[`${comp}-${prop}`, value]]
      })
    }
  }
  // A token that only points at a broken one has nothing of its own to correct.
  const own = problems.filter(({ where, via, what }) => via === where || !problems.some((p) => p.where === via && p.what === what))
  return { modes, shared, compact, reduced, component, tokens, names, refs, problems: own.map(({ where, what, fix }) => ({ where, what, fix })) }
}

export function themeId(theme, file) {
  return ext(theme).id ?? path.basename(file, '.tokens.json')
}

export function themeMeta(theme, file) {
  const e = ext(theme)
  return { id: themeId(theme, file), label: e.label ?? themeId(theme, file), description: e.description ?? '' }
}

/** The custom-property names a theme defines (its contract), excluding optional component tokens. */
export function contractOf(css) {
  return {
    shared: Object.keys(css.shared).sort(),
    light: Object.keys(css.modes.light ?? {}).sort(),
    dark: Object.keys(css.modes.dark ?? {}).sort(),
    compact: Object.keys(css.compact).sort(),
  }
}

const SIZE_CLASSES = ['medium', 'expanded', 'large', 'xlarge']

/** The widths (px) where the size classes start, as an app gives them to BrickyardProvider and THEMES lists them. */
export function breakpointsOf(css) {
  return Object.fromEntries(SIZE_CLASSES.map((k) => [k, Number.parseFloat(css.shared[`bp-${k}`])]))
}

// ---- The checks -----------------------------------------------------------------------------------------------------

/** The groups a theme file has. Anything else is a slip (`colours`, `font.sizes`) that nothing would read. */
const GROUPS = {
  '': ['primitive', 'color', 'font', 'typography', 'space', 'density', 'radius', 'borderWidth', 'stroke', 'size', 'shadow', 'breakpoint', 'motion', 'component'],
  color: ['light', 'dark'],
  font: ['family', 'weight', 'size', 'leading'],
  density: ['compact'],
}

/** The group a token path sits in. Compact overrides are named by path (`density.compact.space.4`), so theirs is fixed. */
const groupOf = (where) => (where.startsWith('density.compact.') ? 'density.compact' : where.slice(0, where.lastIndexOf('.')))

/** Every group in the file: the fixed ones, and one for each component. */
const groupPaths = (theme) => [...GROUPS[''], ...Object.entries(GROUPS).flatMap(([parent, names]) => (parent ? names.map((name) => `${parent}.${name}`) : [])), ...tokenEntries(theme.component).map(([name]) => `component.${name}`)]

/** The contract: a theme defines exactly the reference theme's tokens, in groups Brickyard reads. */
function tokenProblems(theme, css, reference) {
  const problems = []
  for (const [parent, known] of Object.entries(GROUPS)) {
    for (const [name] of tokenEntries(parent ? theme[parent] : theme)) {
      if (known.includes(name)) continue
      problems.push({ where: parent ? `${parent}.${name}` : name, what: 'is not a group Brickyard reads.', fix: `Rename or remove it. The groups here are ${known.join(', ')}.` })
    }
  }
  const unread = new Set(problems.map((p) => p.where))
  const broken = groupPaths(theme).filter((where) => {
    const group = where.split('.').reduce((node, part) => node?.[part], theme)
    return group !== undefined && !isGroup(group)
  })
  for (const where of broken) {
    const group = where.split('.').reduce((node, part) => node[part], theme)
    problems.push({ where, what: `is ${show(group)}, not a group of tokens.`, fix: where.startsWith('component.') ? 'Write it as { "<name>": { "$type": …, "$value": … } }.' : `Copy the group from ${REFERENCE_NAME} and set its values.` })
  }
  const present = new Set([...css.tokens].map(groupOf))
  const missing = new Map()
  for (const where of reference.tokens) {
    if (css.tokens.has(where) || broken.some((group) => where.startsWith(`${group}.`))) continue
    missing.set(groupOf(where), [...(missing.get(groupOf(where)) ?? []), where])
  }
  for (const [group, lost] of missing) {
    if (!present.has(group)) {
      problems.push({ where: group, what: `is missing, and with it ${lost.length} token${lost.length === 1 ? '' : 's'}.`, fix: `Copy the group from ${REFERENCE_NAME} and set its values.` })
      continue
    }
    const what = group === 'density.compact' ? 'is missing: compact density needs a value for it.' : 'is missing: a theme sets every token.'
    for (const where of lost) problems.push({ where, what, fix: `Copy it from ${REFERENCE_NAME} and set its value.` })
  }
  for (const where of css.tokens) {
    // A compact size.target is refused for what it does (targetProblems), not as a slip.
    if (reference.tokens.has(where) || unread.has(groupOf(where)) || where === 'density.compact.size.target') continue
    if (where.startsWith('density.compact.')) {
      const changes = [...reference.tokens].filter((t) => t.startsWith('density.compact.')).map((t) => t.slice('density.compact.'.length))
      problems.push({ where, what: 'is not something compact density changes, in any theme.', fix: `Remove it. Compact density sets ${changes.join(', ')}; every other token keeps its value.` })
      continue
    }
    problems.push({ where, what: 'is not a token Brickyard reads.', fix: 'Remove it, or correct its name.' })
  }
  return problems
}

/** The AAA target floor (WCAG 2.5.5, P27, P48): the target is at least 44 px, and density never touches it. */
function targetProblems(css) {
  const problems = []
  const target = css.shared['size-target']
  if (target !== undefined && !(/^[\d.]+px$/.test(target) && Number.parseFloat(target) >= 44)) {
    problems.push({ where: 'size.target', what: `is ${target}; a pointer target is at least 44px (WCAG 2.2 AAA, 2.5.5).`, fix: 'Set it to 44px or more, in px.' })
  }
  if ('size-target' in css.compact) {
    problems.push({ where: 'density.compact.size.target', what: 'makes pointer targets change with density.', fix: 'Remove it: targets keep their size in compact density.' })
  }
  return problems
}

/** A plain px or rem value in px, with rem at the browser's own 16 px; null for anything else. */
const inPx = (css) => {
  const m = /^([\d.]+)(px|rem)$/.exec(css)
  return m && Number(m[1]) * (m[2] === 'rem' ? 16 : 1)
}
/** The font size in a type role, or a font size itself; the smallest a clamp() gives. */
const fontSizeOf = (css) => {
  const size = /^\d+ (.+)\/[\d.]+ var\(/.exec(css)?.[1] ?? css
  return /^clamp\(\s*([^,]+?)\s*,/i.exec(size)?.[1] ?? size
}
const TARGET = { min: 44, px: true, why: 'the row is a pointer target, at least 44px high (WCAG 2.2 AAA, 2.5.5)' }
const EDGE = { min: 1, px: true, why: 'it draws the edge of fields and buttons, which must be seen (WCAG 2.2, 1.4.11)' }
const ICON = { min: 12, why: 'an icon is at least 12px, the size of the smallest text' }
/**
 * The smallest a token can be: { min } in px, `px` when only px will do, and why. The sources:
 *   focus-width        WCAG 2.2 SC 2.4.13 (AAA): an indicator as large as a 2 CSS px perimeter.
 *   border widths      SC 1.4.11: a control's edge is what shows where it is, and below 1 px it is not sure to be drawn.
 *                      A card's edge is decoration, so --card-border-width can be 0.
 *   rows               SC 2.5.5 (AAA): the whole row is the target in RowList's link rows, AppNav's items, its More sheet
 *                      and Disclosure's row, and these tokens are their only height.
 *   text               WCAG sets no smallest size. Body and field text: 15 px, the floor of P82. Any text: 12 px; the
 *                      shipped themes go down to 12.5 px.
 *   icons              No WCAG size either. They sit beside text, so the same 12 px; the shipped ones are 16 px and up (P86).
 *   breakpoint.medium  SC 1.4.10 (reflow): at 320 CSS px a page is one column, which is the compact layout.
 */
const FLOORS = {
  'focus-width': { min: 2, px: true, why: 'a focus ring is at least 2px thick (WCAG 2.2 AAA, 2.4.13)' },
  'border-width-1': EDGE,
  'border-width-2': EDGE,
  'border-width-3': EDGE,
  'button-border-width': EDGE,
  'size-row': TARGET,
  'size-nav-item': TARGET,
  'size-icon': ICON,
  'size-icon-sm': ICON,
  'size-icon-xs': ICON,
  'font-size-base': { min: 15, why: 'body and field text is at least 15px, 0.9375rem' },
  'type-body': { min: 15, why: 'body text is at least 15px, 0.9375rem' },
  'bp-medium': { min: 321, why: 'a window 320px wide needs the one-column layout (WCAG 2.2, 1.4.10)' },
}
const SMALLEST_TEXT = { min: 12, why: 'text is at least 12px, 0.75rem' }

function floorProblems(css) {
  const problems = []
  const groups = [['', css.shared], ['', css.component], ['density.compact.', css.compact]]
  for (const [prefix, values] of groups) {
    for (const [name, value] of Object.entries(values)) {
      const isText = /^(?:font-size-|type-)/.test(name) && !name.endsWith('-stretch')
      const floor = FLOORS[name] ?? (isText ? SMALLEST_TEXT : null)
      const where = `${prefix}${css.names[name]}`
      if (!floor) {
        // A size of nothing: a dot, a meter or a column that is not there.
        if (name.startsWith('size-') && inPx(value) === 0) problems.push({ where, what: `is ${value}, so what it sizes is not drawn.`, fix: 'Set it above 0.' })
        continue
      }
      const size = isText ? fontSizeOf(value) : value
      // The type rules name text sized by the window themselves (fluidTypeProblems).
      if (isText && WINDOW_UNIT.test(size)) continue
      const px = inPx(size)
      if (px !== null && px >= floor.min && !(floor.px && size.endsWith('rem'))) continue
      if (isText && px === null && value.includes('clamp(')) continue
      const unit = floor.px || name === 'bp-medium' ? 'px' : 'px or rem'
      problems.push({ where, what: `is ${size}; ${floor.why}.`, fix: `Set it to ${floor.min}px or more, in ${unit}.` })
    }
  }
  return problems
}

/** A value that reads a custom property no theme sets, which leaves the whole declaration out. */
function varProblems(css, reference) {
  const known = new Set([css, reference].flatMap((c) => [c.shared, c.component, c.modes.light ?? {}]).flatMap(Object.keys))
  return css.refs.filter(({ name }) => !known.has(name)).map(({ where, name }) => ({ where, what: `reads --${name}, which no token sets.`, fix: 'Correct the name, or write the value itself.' }))
}

const WINDOW_UNIT = /[\d.](?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))\b/

/**
 * Fluid type rule (P53): a clamp() font size has rem bounds and a rem term in its preferred value, so 200 % zoom
 * still enlarges it (WCAG 1.4.4; F94 fails text sized in viewport units alone).
 */
function fluidTypeProblems(css) {
  const problems = []
  const fix = 'Write it as clamp(<rem>, <rem> + <vi>, <rem>), such as clamp(1.9rem, 1.5rem + 1.6vi, 2.75rem).'
  const add = (name, what) => problems.push({ where: css.names[name], what, fix })
  for (const [name, value] of Object.entries(css.shared)) {
    if (!/^(type-|font-size-)/.test(name)) continue
    if (!value.includes('clamp(')) {
      if (WINDOW_UNIT.test(value)) add(name, `is sized by the window alone (${value}), so zoom does not enlarge it.`)
      continue
    }
    const m = value.match(/clamp\(([^,]+),([^,]+),([^)]+)\)/)
    if (!m) {
      add(name, `has a clamp() that cannot be read (${value}).`)
      continue
    }
    const [min, pref, max] = m.slice(1).map((s) => s.trim())
    if (!/^[\d.]+rem$/.test(min) || !/^[\d.]+rem$/.test(max)) add(name, `has the clamp() bounds ${min} and ${max}; both must be in rem.`)
    if (!/(?:^|[^\d.])(?!0*\.?0*rem)[\d.]+rem/.test(pref)) add(name, `has the preferred size ${pref}, with no rem in it, so zoom does not enlarge it.`)
  }
  return problems
}

/** Size classes are measured in px, and each starts above the one before it. */
function breakpointProblems(css) {
  const problems = []
  let last = null
  for (const name of SIZE_CLASSES) {
    const value = css.shared[`bp-${name}`]
    if (value === undefined) continue
    const width = Number.parseFloat(value)
    if (!/^[\d.]+px$/.test(value)) problems.push({ where: `breakpoint.${name}`, what: `is ${value}; breakpoints are measured in px.`, fix: 'Write it in px.' })
    else if (last && width <= last.width) problems.push({ where: `breakpoint.${name}`, what: `is ${value}, no wider than ${last.name} (${last.width}px).`, fix: `Start each size class above the one before it: ${SIZE_CLASSES.join(', ')}.` })
    else last = { name, width }
  }
  return problems
}

/** Everything the contract asks of a theme except its contrast: values, tokens, smallest sizes, fluid type, breakpoints. */
export function contractProblems(theme, css, reference = toCss(loadTheme(REFERENCE_FILE))) {
  return [...css.problems, ...tokenProblems(theme, css, reference), ...targetProblems(css), ...floorProblems(css), ...varProblems(css, reference), ...fluidTypeProblems(css), ...breakpointProblems(css)]
}

const TEXT = ['ink', 'ink-muted', 'accent', 'info', 'success', 'warning', 'danger', 'special']
const PLANES = ['bg', 'surface', 'surface-raised', 'surface-overlay', 'selected-soft', 'info-soft', 'success-soft', 'warning-soft', 'danger-soft', 'special-soft']
/** What an edge, a mark or a focus ring is drawn on: the grounds of a page, and the tints a control can sit in. */
const GROUNDS = ['bg', 'surface', 'surface-raised', 'surface-overlay', 'selected-soft', 'info-soft', 'success-soft', 'warning-soft', 'danger-soft']
/** TagGroup's remove button under a pointer: --selected at 18 % over the tag's --selected-soft. */
const HOVERED_REMOVE = 'selected-soft under a hovered remove button'
/**
 * Every pair components draw, as [foreground, background, lowest ratio] (P23): text at least 7:1 on every plane it can
 * sit on (SC 1.4.6); control edges, marks and focus rings at least 3:1 (SC 1.4.11, 2.4.13). Read from the component
 * stylesheets:
 *   focus           around or inside every control, and controls sit in all of GROUNDS: Notice's actions on its tint,
 *                   RowList's rows and Form's summary on danger-soft, Select's options and AppNav's item on selected-soft.
 *   selected        bare on the ground: Checkbox, Switch, RadioGroup, Slider; on surface-raised: Progress; on
 *                   selected-soft: Select's check mark and bar, RowList's bar, TagGroup, ToggleGroup and segments; on
 *                   danger-soft: a failed row that is selected.
 *   border-control  a secondary button in a Notice, and the line under a link row's title, on the tints too.
 *   action-edge     a main button in a Notice.
 *   status colours and the accent are text on every plane, so their marks, bars and edges are covered at 7:1.
 * Not here: --border (dividers, card outlines, read-only fields: never the only sign of a control), --scrim and the
 * shadows, a disabled control's faded colours (exempt from both criteria), and forced colours, which the reader sets.
 */
const PAIRS = [
  ...TEXT.flatMap((fg) => PLANES.map((bg) => [fg, bg, 7])),
  ['on-accent', 'accent', 7],
  ['on-action', 'action', 7],
  ['on-selected', 'selected', 7],
  ...['focus', 'selected', 'border-control', 'action-edge'].flatMap((fg) => GROUNDS.map((bg) => [fg, bg, 3])),
  ...['ink', 'focus'].map((fg) => [fg, HOVERED_REMOVE, 3]),
]
/** The colour tokens no pair needs, and so none checks. A stylesheet that draws a new token fails a test until it is in one. */
export const UNPAIRED = ['border', 'scrim', 'shadow-key', 'shadow-ambient']
export const pairedColors = () => new Set(PAIRS.flatMap(([fg, bg]) => [fg, bg]).filter((name) => name !== HOVERED_REMOVE))

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(Number.parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const mix = (top, under, share) => `#${[1, 3, 5].map((i) => Math.round(Number.parseInt(top.slice(i, i + 2), 16) * share + Number.parseInt(under.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`
/** A mode's colours, with the one ground a stylesheet mixes from two of them. */
const drawn = (colors) => (colors.selected && colors['selected-soft'] ? { ...colors, [HOVERED_REMOVE]: mix(colors.selected, colors['selected-soft'], 0.18) } : colors)

/** Each pair of one mode whose two colours the theme defines, measured: { fg, bg, min, ratio }. */
export function contrastPairs(theme) {
  const colors = drawn(theme)
  return PAIRS.filter(([fg, bg]) => colors[fg] && colors[bg]).map(([fg, bg, min]) => ({ fg, bg, min, ratio: ratio(colors[fg], colors[bg]) }))
}

/** AAA contrast in both schemes: one problem per foreground, naming every ground it is too close to. */
export function contrastProblems(css) {
  const problems = []
  // Rounded down, so a pair that fails by a hair never reads as the ratio it needs.
  const shown = (r) => `${(Math.floor(r * 100) / 100).toFixed(2)}:1`
  for (const [mode, own] of Object.entries(css.modes)) {
    const colors = drawn(own)
    for (const name of pairedColors()) {
      if (colors[name]?.length === 9) problems.push({ where: `color.${mode}.${name}`, what: `is see-through (${colors[name]}), so its contrast depends on what is behind it.`, fix: 'Write the solid colour it should look like.' })
    }
    const failed = new Map()
    for (const p of contrastPairs(colors)) {
      if (p.ratio >= p.min) continue
      const key = `${p.fg} ${p.min}`
      failed.set(key, [...(failed.get(key) ?? []), p])
    }
    for (const pairs of failed.values()) {
      const { fg, bg, min } = pairs[0]
      // Toward whichever end is further from the ground: a mark as pale as its pale ground has to go darker.
      const darker = ratio(colors[bg], '#000000') > ratio(colors[bg], '#ffffff')
      problems.push({
        where: `color.${mode}.${fg}`,
        what: `is too close to ${pairs.map((p) => `${p.bg} (${shown(p.ratio)})`).join(', ')}; ${min === 7 ? 'text needs 7:1 (WCAG 2.2 AAA, 1.4.6)' : fg === 'focus' ? 'a focus ring needs 3:1 (WCAG 2.2 AAA, 2.4.13)' : 'an edge or mark needs 3:1 (WCAG 2.2, 1.4.11)'}.`,
        fix: `Make ${fg} ${darker ? 'darker' : 'lighter'}, or ${pairs.length === 1 ? bg : 'those grounds'} ${darker ? 'lighter' : 'darker'}.`,
      })
    }
  }
  return problems
}

// ---- The stylesheet -------------------------------------------------------------------------------------------------

/** One rule: a selector and its custom properties, then any plain declarations. */
export const cssBlock = (sel, vars, extra = [], indent = '  ') =>
  `${indent}${sel} {\n${[...Object.entries(vars).map(([k, v]) => `--${k}: ${v};`), ...extra].map((l) => `${indent}  ${l}`).join('\n')}\n${indent}}`

/**
 * A theme's rules, in the cascade layer every theme sits in. They apply to any element with data-by-theme="<id>"
 * (BrickyardProvider puts it on <html>; <Theme> on a subtree), and the default theme's also to a root with no
 * data-by-theme. Every themed element declares the full set, so nesting a theme, a colour scheme or a density on a
 * subtree resolves correctly:
 *   light is the default; dark under prefers-color-scheme: dark unless the element says data-theme="light", and always
 *   with data-theme="dark"; data-density="compact" swaps the compact overrides.
 */
export function themeRules(id, css, { isDefault = false } = {}) {
  const { modes, shared, compact, component } = css
  const bases = [`[data-by-theme="${id}"]`, ...(isDefault ? [':root:not([data-by-theme])'] : [])]
  const sel = (suffix = '') => bases.map((b) => `${b}${suffix}`).join(',\n  ')
  // Only the themes that change a component token set it, so a theme nested in this one would inherit it. It is cleared
  // on every other theme's element, with no specificity: that theme's own value, when it has one, still wins.
  const cleared = Object.fromEntries(Object.keys(component).map((name) => [name, 'initial']))
  const reset = Object.keys(component).length > 0 ? `\n${cssBlock(`:where([data-by-theme]:not([data-by-theme="${id}"]))`, cleared)}` : ''
  return `@layer tokens.themes {
${cssBlock(sel(), { ...shared, ...component, ...modes.light }, ['color-scheme: light;'])}
  @media (prefers-color-scheme: dark) {
${cssBlock(bases.map((b) => `${b}:not([data-theme="light"])`).join(',\n    '), modes.dark, ['color-scheme: dark;'], '    ')}
  }
${cssBlock(sel('[data-theme="dark"]'), modes.dark, ['color-scheme: dark;'])}
${cssBlock(sel('[data-density="compact"]'), compact)}${reset}
}
`
}

/**
 * The @font-face rules for the `faces` a theme's families name (`$extensions.brickyard.faces`): each is a woff2 file,
 * its path written from the theme file and turned into a URL from the stylesheet.
 */
/** The families styles.css loads: the first name of each family in the shipped themes. */
const shippedFamilies = () => listThemes().flatMap((file) => tokenEntries(loadTheme(file).font.family).map(([, token]) => token.$value[0].toLowerCase()))

function fontFaces(theme, themeFile, cssFile) {
  const problems = []
  const rules = new Set()
  for (const [name, token] of tokenEntries(theme.font?.family)) {
    const where = `font.family.${name}`
    const faces = ext(token).faces ?? []
    if (!Array.isArray(faces)) {
      problems.push({ where, what: `has faces that are ${show(faces)}, not a list.`, fix: 'Write [{ "src": "./fonts/example-latin.woff2", "weight": "400 700" }].' })
      continue
    }
    if (faces.length === 0) continue
    let family
    try {
      family = familyList(theme, token)[0]
    } catch {
      continue // already a problem: the family's own value cannot be read
    }
    if (shippedFamilies().includes(family.toLowerCase())) {
      problems.push({ where, what: `has font files for "${family}", which styles.css already loads: they would change it for every theme on the page.`, fix: 'Remove faces to use the font as it ships, or give your files a family name of their own.' })
      continue
    }
    for (const face of faces) {
      const file = typeof face?.src === 'string' && face.src.endsWith('.woff2') ? path.resolve(path.dirname(themeFile), face.src) : null
      if (file === null || !fs.existsSync(file)) {
        problems.push({ where, what: `names the font file ${show(face?.src)}, ${file === null ? 'which is not a woff2 file' : 'which does not exist'}.`, fix: 'Give src the path of a woff2 file, written from the theme file.' })
        continue
      }
      const { weight, stretch, style = 'normal' } = face
      const weights = String(weight).split(' ').map(Number)
      if (!/^\d{1,4}(?: \d{1,4})?$/.test(weight) || weights.some((w) => w < 1 || w > 1000) || weights[0] > weights.at(-1) || !['normal', 'italic'].includes(style) || (stretch !== undefined && !/^[\d.]+%(?: [\d.]+%)?$/.test(stretch))) {
        problems.push({ where, what: `has a face that cannot be read: ${show(face)}.`, fix: 'Give weight as "400" or a range, "400 700", from 1 to 1000; style as "normal" or "italic"; stretch, for a face with widths, as "62% 125%".' })
        continue
      }
      const parts = path.relative(path.dirname(cssFile), file).split(path.sep)
      const url = `${parts[0] === '..' ? '' : './'}${parts.map(encodeURIComponent).join('/')}`
      rules.add(`@font-face {
  font-family: ${quoted(family)};
  font-style: ${style};
  font-weight: ${weight};
${stretch === undefined ? '' : `  font-stretch: ${stretch};\n`}  font-display: swap;
  src: url("${url}") format("woff2");
}
`)
    }
  }
  return { css: [...rules].join(''), problems }
}

/** How a stylesheet this command wrote begins, which is how the next run knows it may replace the file. */
const HEADER = '/* Written by the brickyard theme command'

/** Writes the stylesheet, and returns what stopped it, if anything did: only a file the command wrote is replaced. */
export function writeStylesheet(cssFile, css, themeFile) {
  const elsewhere = `Give another path for the stylesheet: ${COMMAND} ${/\s/.test(themeFile) ? `"${themeFile}"` : themeFile} <name>.css`
  try {
    if (fs.existsSync(cssFile)) {
      if (fs.statSync(cssFile).isDirectory()) return { where: cssFile, what: 'is a folder.', fix: elsewhere }
      if (!fs.readFileSync(cssFile, 'utf8').startsWith(HEADER)) return { where: cssFile, what: 'was not written by this command, so it has been left as it is.', fix: elsewhere }
    }
    fs.mkdirSync(path.dirname(path.resolve(cssFile)), { recursive: true })
    fs.writeFileSync(cssFile, css)
  } catch (error) {
    if (!error.code) throw error
    return { where: cssFile, what: `cannot be written (${error.code}).`, fix: elsewhere }
  }
  return null
}

/** The library's cascade layers, in its order (src/styles/base.css), so a theme's sheet loaded first cannot change it. */
const LAYERS = '@layer reset, tokens, components, app;\n@layer tokens.themes, tokens.overrides;\n'

/**
 * An app's own theme: its file read and checked, and the stylesheet for cssFile. Returns { problems } when anything is
 * wrong, else { css, info }: the stylesheet's text, and the theme's entry for BrickyardProvider's `themes`.
 */
export function buildTheme(themeFile, cssFile) {
  const start = `Start from a copy of ${REFERENCE_NAME}.`
  let theme
  try {
    theme = loadTheme(themeFile)
  } catch (error) {
    if (error.code) return { problems: [{ where: themeFile, what: `cannot be read (${error.code}).`, fix: 'Give the path of a theme file.' }] }
    return { problems: [{ where: themeFile, what: `is not valid JSON: ${error.message}.`, fix: 'Correct it there; a missing or extra comma is the usual cause.' }] }
  }
  if (theme === null || typeof theme !== 'object' || Array.isArray(theme)) return { problems: [{ where: themeFile, what: 'is not a theme.', fix: start }] }
  const css = toCss(theme)
  const { id, label } = ext(theme)
  const problems = []
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id)) {
    problems.push({ where: '$extensions.brickyard.id', what: `is ${show(id)}.`, fix: 'Name the theme in small letters, digits and hyphens, starting with a letter: "harbour".' })
  } else if (id === 'inherit') {
    problems.push({ where: '$extensions.brickyard.id', what: 'is "inherit", which <Theme theme="inherit"> already uses for the theme around it.', fix: 'Give your theme another id.' })
  } else if (listThemes().some((f) => themeId(loadTheme(f), f) === id)) {
    problems.push({ where: '$extensions.brickyard.id', what: `is "${id}", a theme the package ships.`, fix: 'Give your theme an id of its own.' })
  }
  if (typeof label !== 'string' || label.trim() === '' || CONTROL.test(label)) {
    problems.push({ where: '$extensions.brickyard.label', what: `is ${show(label)}.`, fix: 'Give the name people see in a theme switcher, on one line: "Harbour".' })
  }
  const faces = fontFaces(theme, themeFile, cssFile)
  problems.push(...contractProblems(theme, css), ...faces.problems, ...contrastProblems(css))
  if (problems.length > 0) return { problems }
  const header = `${HEADER} from ${path.basename(themeFile).replaceAll('*/', '')}. Do not edit: change that file, then run the command again. */\n`
  return { problems, css: `${header}${LAYERS}${faces.css}${themeRules(id, css)}`, info: { id, label, breakpoints: breakpointsOf(css) } }
}

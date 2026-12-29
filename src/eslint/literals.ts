/// <reference types="node" />
// What the style and class rules look for in a value, a hard-coded colour or length, and the token each has: a length
// that a token of the Munero theme has gets that token by name, anything else the family of tokens for its place.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { brickyardIndexPath } from './interactiveNeedsHandle'

const NAMED =
  'aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen'
const COLOUR = new RegExp(`#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\\w-])|(?<![\\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\([^)]*\\)?|(?<![\\w-])(?:${NAMED})(?![\\w-])`, 'i')
/** em, ch and lh follow the text's own size, and a percentage its box, so they are not hard-coded. */
const LENGTH = /(?<![\w.-])-?(?:\d+\.?\d*|\.\d+)(?:px|rem|pt|pc|cm|mm|in|q)(?![\w-])/gi

/** A value without its var(...) and url(...): a token's fallback is written on purpose, and an address is no colour. */
function bare(value: string): string {
  let out = ''
  for (let i = 0; i < value.length; ) {
    const open = /^(?:var|url)\(/i.exec(value.slice(i))
    if (open === null || /[\w-]/.test(value[i - 1] ?? '')) {
      out += value[i++]
      continue
    }
    let depth = 1
    i += open[0].length
    while (i < value.length && depth > 0) {
      if (value[i] === '(') depth++
      if (value[i] === ')') depth--
      i++
    }
    out += ' '
  }
  return out
}

/** The first hard-coded colour in a CSS value. */
export const colourIn = (value: string): string | undefined => COLOUR.exec(bare(value))?.[0]

/** The first hard-coded length in a CSS value, 0 aside. */
export const lengthIn = (value: string): string | undefined => bare(value).match(LENGTH)?.find((l) => Number.parseFloat(l) !== 0)

interface Dimension {
  readonly $value?: { readonly value?: number; readonly unit?: string }
}
let themed: { readonly space: ReadonlyMap<number, string>; readonly font: ReadonlyMap<number, string> } | undefined

/** The Munero theme's spacing steps and text sizes, each by its size in px. The first token of a size names it. */
function theme(): NonNullable<typeof themed> {
  if (themed !== undefined) return themed
  const file = path.join(path.dirname(brickyardIndexPath()), 'themes/munero.tokens.json')
  const tokens = JSON.parse(readFileSync(file, 'utf8')) as { space: Record<string, Dimension>; font: { size: Record<string, Dimension> } }
  const bySize = (group: Record<string, Dimension>, prefix: string) => {
    const sizes = new Map<number, string>()
    for (const [name, token] of Object.entries(group)) {
      const px = pixels(`${token.$value?.value ?? 0}${token.$value?.unit ?? ''}`)
      if (px !== undefined && px !== 0 && !sizes.has(px)) sizes.set(px, `var(--${prefix}-${name})`)
    }
    return sizes
  }
  themed = { space: bySize(tokens.space, 'space'), font: bySize(tokens.font.size, 'font-size') }
  return themed
}

function pixels(length: string): number | undefined {
  const [, size, unit] = /^(-?[\d.]+)(px|rem)$/i.exec(length) ?? []
  return size === undefined ? undefined : Number(size) * (unit?.toLowerCase() === 'rem' ? 16 : 1)
}

/** What to write in place of a hard-coded length. */
export function lengthToken(kind: 'space' | 'font', length: string): string {
  const px = pixels(length)
  const token = px === undefined ? undefined : theme()[kind].get(Math.abs(px))
  if (token !== undefined) return px !== undefined && px < 0 ? `calc(-1 * ${token})` : token
  return kind === 'space' ? 'a spacing token, var(--space-1) to var(--space-8)' : 'a text size, var(--font-size-xs) to var(--font-size-xl), or var(--type-body) for the whole font'
}

/** What to write in place of a hard-coded colour, by where it is. */
export function colourToken(place: string): string {
  if (/shadow/i.test(place)) return 'var(--shadow-overlay), var(--shadow-modal) or var(--shadow-drag) for the whole shadow'
  if (/^(?:background|bg|from|via|to)/i.test(place)) return 'var(--surface), var(--bg), var(--surface-raised) or a soft tint such as var(--danger-soft)'
  if (/^(?:border|divide|columnRule)/i.test(place)) return 'var(--border), or var(--border-control) round a control'
  if (/^(?:outline|ring|caret|accent)/i.test(place)) return 'var(--focus) or var(--accent)'
  if (/^(?:fill|stroke)/i.test(place)) return 'currentColor, or a token such as var(--accent)'
  return 'var(--ink), var(--ink-muted) or a tone such as var(--danger)'
}

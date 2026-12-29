// token-reference.mjs: the token tables in docs/THEMING.md, written from the reference theme so its values cannot drift
// from the ones it ships. gen-tokens.mjs writes them between the two markers and, with --check, fails when they are old.
import { tokenEntries } from './theme-lib.mjs'

const START = '<!-- Token tables: written by npm run tokens from themes/munero.tokens.json. Do not edit. -->'
const END = '<!-- End of the token tables. -->'

/** Each group of a theme file, in the guide's order, with the line that introduces it. */
const GROUPS = [
  ['color', 'Colour', 'In the file: `color.light.<name>` and `color.dark.<name>`. Components read these names only, so each one is a job, not a hue.'],
  ['font.family', 'Font families', 'In the file: `font.family.<name>`. A family can carry its font files ([step 3](#3-fonts)).'],
  ['font.weight', 'Font weights', 'In the file: `font.weight.<name>`.'],
  ['font.size', 'Text sizes', 'In the file: `font.size.<name>`. The steps for small text inside components.'],
  ['font.leading', 'Line heights', 'In the file: `font.leading.<name>`.'],
  ['typography', 'Type roles', 'In the file: `typography.<name>`. Each is a CSS `font` value; a second property with `-stretch` on the end holds its width (`font-stretch`).'],
  ['space', 'Space', 'In the file: `space.<name>`, and `density.compact` for the compact value. Padding and gaps.'],
  ['radius', 'Corners', 'In the file: `radius.<name>`.'],
  ['borderWidth', 'Border widths', 'In the file: `borderWidth.<name>`.'],
  ['stroke', 'Focus ring and underline', 'In the file: `stroke.<name>`.'],
  ['size', 'Sizes', 'In the file: `size.<name>`, and `density.compact` for the compact value. `size.target` is at least 44 px and density never changes it.'],
  ['shadow', 'Shadows', "In the file: `shadow.<name>`. Only what floats casts one. Each is built from the scheme's `shadow-key` and `shadow-ambient` colours."],
  ['breakpoint', 'Breakpoints', "In the file: `breakpoint.<name>`. The widths where the size classes start, measured on a component's own container. Layout reads them from the theme's entry in `themes`, so the entry holds the same numbers."],
  ['motion', 'Motion', 'In the file: `motion.<name>`. Reduced motion and test mode override every theme.'],
]

const cell = (text) => String(text).replaceAll('|', '\\|').replace(/\s+/g, ' ')
const code = (text) => (text === undefined ? '' : `\`${cell(text)}\``)
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')

/** Where a step of a scale sits: `px`, then the numbers (`1-5` is 1.5), then the named roles in the file's order. */
const step = ([name]) => (name === 'px' ? 0 : /^\d+(?:-\d+)?$/.test(name) ? Number(name.replace('-', '.')) + 1 : Infinity)
const byStep = (a, b) => (step(a) === step(b) ? 0 : step(a) - step(b))

/** One group's table. `css` is the reference theme's toCss. */
function groupTable(theme, css, group) {
  if (group === 'color') {
    const rows = tokenEntries(theme.color.light).map(([name, token]) => [code(`--${name}`), code(css.modes.light[name]), code(css.modes.dark[name]), cell(token.$description ?? '')])
    return table(['Token', 'Light', 'Dark', 'Used for'], rows)
  }
  const tokens = tokenEntries(group.split('.').reduce((node, key) => node[key], theme)).sort(byStep)
  const property = Object.fromEntries(Object.entries(css.names).filter(([name]) => !name.endsWith('-stretch')).map(([name, where]) => [where, name]))
  const compact = tokens.some(([name]) => css.compact[property[`${group}.${name}`]] !== undefined)
  const rows = tokens.map(([name, token]) => {
    const prop = property[`${group}.${name}`]
    return [code(`--${prop}`), code(css.shared[prop]), ...(compact ? [code(css.compact[prop]) || 'the same'] : []), cell(token.$description ?? '')]
  })
  return table(['Token', 'Munero', ...(compact ? ['Compact'] : []), 'Used for'], rows)
}

/** The guide's text with its token tables written afresh. */
export function withTokenTables(guide, theme, css) {
  const [before, rest] = guide.split(START)
  const after = rest?.split(END)[1]
  if (after === undefined) throw new Error('docs/THEMING.md has lost the markers around its token tables')
  const sections = GROUPS.map(([group, title, intro]) => `### ${title}\n\n${intro}\n\n${groupTable(theme, css, group)}`)
  return `${before}${START}\n\n${sections.join('\n\n')}\n\n${END}${after}`
}

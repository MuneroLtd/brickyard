// @vitest-environment node
// npx @munero/brickyard theme: the package's command, run as an app runs it. The example theme (examples/harbour) is the good file;
// each bad file is that one with a single fault, and the command must name the token, say what is wrong and what to do,
// exit 1 and write nothing. The example is also the one docs/THEMING.md teaches, so the guide's JSON is read from the
// guide and looked for in it, and the command is run once from a packed copy of the package, on shipped files alone.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { harbour } from '../examples/harbour/harbour.ts'
import { buildTheme, isLength, isShadow, listThemes, loadTheme, pairedColors, toCss, UNPAIRED } from './theme-lib.mjs'

const root = path.resolve(import.meta.dirname, '..')
const example = path.join(root, 'examples', 'harbour')
const exampleFile = path.join(example, 'harbour.tokens.json')
const munero = loadTheme(path.join(root, 'themes', 'munero.tokens.json'))
const FONT = 'fonts/AtkinsonHyperlegibleNext-latin.woff2'

const temps = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})
function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by theme '))
  temps.push(dir)
  return dir
}
const run = (args, cwd, command = path.join(root, 'scripts', 'brickyard.mjs')) => spawnSync(process.execPath, [command, ...args], { cwd, encoding: 'utf8' })

/** A folder holding a copy of the example, its theme changed by `edit`. */
function themeDir(edit = () => undefined) {
  const dir = tempDir()
  fs.cpSync(example, dir, { recursive: true })
  const theme = loadTheme(exampleFile)
  const text = edit(theme)
  fs.writeFileSync(path.join(dir, 'harbour.tokens.json'), typeof text === 'string' ? text : JSON.stringify(theme))
  return dir
}

describe('npx @munero/brickyard theme, a good file', () => {
  it('writes the stylesheet beside the theme and prints the import and the entry for the provider', () => {
    const dir = themeDir()
    const r = run(['theme', 'harbour.tokens.json'], dir)
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    expect(r.stdout).toContain("import './harbour.css'")
    expect(r.stdout).toContain("{ id: 'harbour', label: 'Harbour', breakpoints: { medium: 560, expanded: 900, large: 1280, xlarge: 1720 } }")
    const css = fs.readFileSync(path.join(dir, 'harbour.css'), 'utf8')
    expect(css).toContain('[data-by-theme="harbour"] {')
    expect(css).toContain('[data-by-theme="harbour"][data-theme="dark"] {')
    expect(css).toContain('[data-by-theme="harbour"][data-density="compact"] {')
    expect(css).toContain('--button-radius: 999px;')
    expect(css).toContain(`src: url("./${FONT}") format("woff2");`)
    // Only the default theme dresses a page that names none.
    expect(css).not.toContain(':root')
  })

  it('writes to a second path, with the font named from there', () => {
    const dir = themeDir()
    const r = run(['theme', 'harbour.tokens.json', 'public/css/look.css'], dir)
    expect(r.status, r.stderr).toBe(0)
    expect(fs.readFileSync(path.join(dir, 'public/css/look.css'), 'utf8')).toContain(`url("../../${FONT}")`)
    expect(fs.existsSync(path.join(dir, 'harbour.css'))).toBe(false)
  })

  it("keeps the library's cascade layers in order, with every rule but the fonts inside them", () => {
    const { css } = buildTheme(exampleFile, path.join(example, 'harbour.css'))
    const base = fs.readFileSync(path.join(root, 'src/styles/base.css'), 'utf8')
    const orders = css.match(/^@layer [^{\n]+;$/gm)
    expect(orders).toHaveLength(2)
    for (const order of orders) expect(base).toContain(order)
    const topLevel = css.split('\n').filter((l) => /^[^\s}/@]/.test(l))
    expect(topLevel).toEqual([])
    expect(new Set([...css.matchAll(/^@[\w-]+/gm)].map((m) => m[0]))).toEqual(new Set(['@layer', '@font-face']))
  })

  it('clears its component tokens on a theme nested in it, which would inherit them', () => {
    const { css } = buildTheme(exampleFile, path.join(example, 'harbour.css'))
    expect(css).toMatch(/:where\(\[data-by-theme\]:not\(\[data-by-theme="harbour"\]\)\) \{\s*--button-radius: initial;\s*\}/)
  })

  it('writes the same properties for the example as for the shipped themes, so no component meets a missing one', () => {
    const names = (css) => [...new Set([...css.matchAll(/^\s+--([\w-]+):/gm)].map((m) => m[1]))].filter((n) => !/^(button|card)-/.test(n)).sort()
    const { css } = buildTheme(exampleFile, path.join(example, 'harbour.css'))
    expect(names(css)).toEqual(names(fs.readFileSync(path.join(root, 'src/styles/theme-munero.css'), 'utf8')))
  })
})

/** Each fault: what is done to the example, the token the command names, and words from its message. */
const px = (value) => ({ value, unit: 'px' })
const FAULTS = [
  // Contrast: the pairs the stylesheets draw.
  ['a chosen mark as pale as its ground', (t) => { t.color.light.selected.$value = '#fff7c2'; t.color.light['on-selected'].$value = '#0f211f' }, 'color.light.selected', 'selected-soft (1.13:1)', 'Make selected darker'],
  ['a focus ring lost on a tint', (t) => {
    for (const k of ['ink', 'ink-muted', 'accent', 'info', 'success', 'warning', 'danger', 'special']) t.color.light[k].$value = '#0b0b0b'
    t.color.light['on-accent'].$value = '#ffffff'; t.color.light['selected-soft'].$value = '#a9b4be'; t.color.light['danger-soft'].$value = '#c3a9a9'; t.color.light.focus.$value = '#787878'
  }, 'color.light.focus', 'is too close to selected-soft (2.09:1), danger-soft', 'Make focus darker'],
  ["a secondary button's edge lost on a tint", (t) => void (t.color.light['border-control'].$value = '#8a8a8a'), 'color.light.border-control', 'info-soft', 'Make border-control darker'],
  // Smallest sizes.
  ['no focus ring', (t) => void (t.stroke['focus-width'].$value = px(0)), 'stroke.focus-width', 'at least 2px thick', '2px or more'],
  ['a focus ring of 1 px', (t) => void (t.stroke['focus-width'].$value = px(1)), 'stroke.focus-width', '2.4.13', '2px or more'],
  ['no control edge', (t) => void (t.borderWidth[1].$value = px(0)), 'borderWidth.1', 'edge of fields and buttons', '1px or more'],
  ['no button edge', (t) => void (t.component.button['border-width'] = { $type: 'dimension', $value: px(0) }), 'component.button.border-width', 'edge of fields and buttons', '1px or more'],
  ['base text nobody can read', (t) => void (t.font.size.base.$value = { value: 0.1, unit: 'rem' }), 'font.size.base', 'at least 15px', '15px or more'],
  ['body text nobody can read', (t) => void (t.typography.body.$value.fontSize = px(9)), 'typography.body', 'at least 15px', '15px or more'],
  ['small print nobody can read', (t) => void (t.font.size['2xs'].$value = { value: 0.5, unit: 'rem' }), 'font.size.2xs', 'at least 12px', '12px or more'],
  ['fluid type that starts too small', (t) => void (t.typography['display-xl'].$extensions.brickyard.fontSize = 'clamp(0.2rem, 0.1rem + 1vi, 2.5rem)'), 'typography.display-xl', 'at least 12px', '12px or more'],
  ['an icon of no size', (t) => void (t.size['icon-sm'].$value = px(0)), 'size.icon-sm', 'at least 12px', '12px or more'],
  ['a dot of no size', (t) => void (t.size.dot.$value = px(0)), 'size.dot', 'is not drawn', 'above 0'],
  ['a short row', (t) => void (t.size.row.$value = px(40)), 'size.row', 'at least 44px high', '44px or more'],
  ['a short row in compact density', (t) => void (t.density.compact['size.row'].$value = px(10)), 'density.compact.size.row', 'at least 44px high', '44px or more'],
  ['a short navigation item in compact density', (t) => void (t.density.compact['size.nav-item'].$value = px(8)), 'density.compact.size.nav-item', 'at least 44px high', '44px or more'],
  ['negative spacing', (t) => void (t.space[4].$value = px(-40)), 'space.4', 'below zero', '0 or more'],
  ['a breakpoint at zero', (t) => void (t.breakpoint.medium.$value = px(0)), 'breakpoint.medium', '1.4.10', '321px or more'],
  ['a negative time', (t) => void (t.motion.state.$value.duration = { value: -100, unit: 'ms' }), 'motion.state', 'below zero', '0 or more'],
  ['lines that overlap', (t) => void (t.font.leading.body.$value = 0.4), 'font.leading.body', 'lines of text overlap', '1 or more'],
  ['a weight CSS drops', (t) => void (t.font.weight.bold.$value = 1200), 'font.weight.bold', 'from 1 to 1000', 'such as 400'],
  ['a timing curve CSS drops', (t) => void (t.motion.state.$value.timingFunction = [1.4, 0, 0, 1]), 'motion.state', 'not a timing curve', 'from 0 to 1'],
  // CSS a browser would drop.
  ['a negative alpha', (t) => void (t.color.light.border.$value = { hex: '#808080', alpha: -1 }), 'color.light.border', 'has the alpha -1', 'from 0'],
  ['an open comment', (t) => void (t.size.measure.$extensions.brickyard.css = '70ch /' + '* wide'), 'size.measure', 'not one CSS length', 'no comment'],
  ['an open bracket', (t) => void (t.size.measure.$extensions.brickyard.css = 'min(70ch, 40rem'), 'size.measure', 'not one CSS length', 'brackets in pairs'],
  ['an open quote', (t) => void (t.size.measure.$extensions.brickyard.css = '70ch"'), 'size.measure', 'not one CSS length', 'brackets in pairs'],
  ['a sum with no spaces', (t) => void (t.size.measure.$extensions.brickyard.css = 'calc(60ch+2rem)'), 'size.measure', 'not one CSS length', 'a space on each side'],
  ['a shadow with an open bracket', (t) => void (t.shadow.modal.$extensions.brickyard.css = '0 2px 4px var(--shadow-key'), 'shadow.modal', 'not a CSS shadow', 'brackets in pairs'],
  ['a property no token sets', (t) => void (t.shadow.modal.$extensions.brickyard.css = '0 2px 4px var(--shadow-kee)'), 'shadow.modal', 'reads --shadow-kee', 'Correct the name'],
  ['a component token CSS cannot name', (t) => void (t.component.button['bogus name'] = { $type: 'dimension', $value: px(1) }), 'component.button.bogus name', 'a name CSS cannot hold', 'letters, digits and hyphens'],
  ['a component token of no known type', (t) => void (t.component.button.radius = { $value: px(1) }), 'component.button.radius', 'has the $type no value', 'dimension, shadow, color'],
  ['a component that is no group', (t) => void (t.component.button = 5), 'component.button', 'not a group of tokens', '$value'],
  ['a group that is a list', (t) => void (t.space = [1, 2]), 'space', 'not a group of tokens', 'Copy the group'],
  // An edit the command would not use.
  ['a new measure beside the old css', (t) => void (t.size.measure.$value = px(600)), 'size.measure', 'has two values', 'or remove css'],
  ['a new paragraph gap beside the old css', (t) => void (t.space.paragraph.$value = px(20)), 'space.paragraph', 'has two values', 'or remove css'],
  ['a new sheet distance beside the old css', (t) => void (t.motion['travel-full'].$value = px(80)), 'motion.travel-full', 'has two values', 'or remove css'],
  ...['0', 'overlay', 'modal', 'drag'].map((name) => [`a new shadow.${name} beside the old css`, (t) => void (t.shadow[name].$value = [{ offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0), color: '#00000033' }]), `shadow.${name}`, 'has two values', 'the empty list []']),
  ['a new size for the fluid heading', (t) => void (t.typography['display-hero'].$value.fontSize = { value: 5, unit: 'rem' }), 'typography.display-hero', 'has two sizes: fontSize is 5rem', 'write the largest size in both'],
  ['letter spacing, which nothing uses', (t) => void (t.typography.label.$value.letterSpacing = px(1)), 'typography.label', 'letterSpacing', 'back to'],
  ['a delay, which nothing uses', (t) => void (t.motion.enter.$value.delay = { value: 50, unit: 'ms' }), 'motion.enter', 'sets a delay', 'back to'],
  ['an alias with a css of its own', (t) => void (t.radius.card = { $type: 'dimension', $value: '{radius.2}', $extensions: { brickyard: { css: '2em' } } }), 'radius.card', 'also sets $extensions.brickyard.css', 'Remove css'],
  // Names.
  ['the id <Theme> uses for the theme around it', (t) => void (t.$extensions.brickyard.id = 'inherit'), '$extensions.brickyard.id', 'theme="inherit"', 'another id'],
  ['a label on two lines', (t) => void (t.$extensions.brickyard.label = 'A\nB'), '$extensions.brickyard.label', 'is "A\\nB"', 'on one line'],
  ['font files for a family styles.css loads', (t) => void (t.font.family.body.$value[0] = 'archivo'), 'font.family.body', 'styles.css already loads', 'a family name of their own'],
  ['a compact value for a token density leaves alone', (t) => void (t.density.compact['space.2'] = t.space[2]), 'density.compact.space.2', 'not something compact density changes', 'Compact density sets space.2-5'],
  ['a token removed', (t) => void delete t.space[4], 'space.4', 'is missing', 'reference theme'],
  ['a group removed', (t) => void delete t.font.size, 'font.size', 'is missing, and with it 7 tokens', 'Copy the group'],
  ['a compact override removed', (t) => void delete t.density.compact['space.4'], 'density.compact.space.4', 'compact density needs a value', 'Copy it'],
  ['a dark colour removed', (t) => void delete t.color.dark.focus, 'color.dark.focus', 'is missing', 'Copy it'],
  ['a token nothing reads', (t) => void (t.space.huge = t.space[8]), 'space.huge', 'is not a token Brickyard reads', 'correct its name'],
  ['the fixed 1000 px width, which left the contract', (t) => void (t.breakpoint.desktop = t.breakpoint.medium), 'breakpoint.desktop', 'is not a token', 'Remove it'],
  ['a group nothing reads', (t) => void (t.elevation = {}), 'elevation', 'is not a group Brickyard reads', 'shadow'],
  ['a colour scheme nothing reads', (t) => void (t.color.sepia = { ink: t.color.light.ink }), 'color.sepia', 'is not a group', 'light, dark'],
  ['an alias to nothing', (t) => void (t.color.light.ink.$value = '{primitive.color.inky}'), 'color.light.ink', 'points at {primitive.color.inky}', 'Add that token'],
  ['an alias to itself', (t) => void (t.radius.card.$value = '{radius.card}'), 'radius.card', 'points back at itself', 'a value of its own'],
  ['an alias to a group', (t) => void (t.radius.card.$value = '{primitive.color}'), 'radius.card', 'points at {primitive.color}, which is not a token', 'with a $value'],
  ['a length as a string', (t) => void (t.space[3].$value = '14px'), 'space.3', 'is "14px"', '"unit": "px"'],
  ['a colour by name', (t) => void (t.color.light.border.$value = 'silver'), 'color.light.border', 'is "silver"', '#rrggbb'],
  ['a colour whose hex and components disagree', (t) => void (t.color.light.border.$value = { colorSpace: 'srgb', components: [1, 0, 0], hex: '#00ff00' }), 'color.light.border', 'names two colours', 'Make them the same'],
  ['a bare value where a token belongs', (t) => void (t.space[1] = '10px'), 'space.1', 'not a token', '$value'],
  ['a font family as a string', (t) => void (t.font.family.mono.$value = 'Menlo'), 'font.family.mono', 'not a list', 'system fallback'],
  ['CSS that would end the rule', (t) => void (t.size.measure.$extensions.brickyard.css = '70ch; color: red'), 'size.measure', 'not one CSS length', 'Write one length'],
  ['a small target', (t) => void (t.size.target.$value.value = 40), 'size.target', 'is 40px', '44px or more'],
  ['a target in rem', (t) => void (t.size.target.$value = { value: 3, unit: 'rem' }), 'size.target', 'is 3rem', 'in px'],
  ['a target that density changes', (t) => void (t.density.compact['size.target'] = t.size.target), 'density.compact.size.target', 'change with density', 'Remove it'],
  ['fluid type with no rem', (t) => void (t.typography['display-xl'].$extensions.brickyard.fontSize = 'clamp(1.8rem, 5vi, 2.5rem)'), 'typography.display-xl', 'no rem in it', 'clamp(<rem>'],
  ['fluid type with px bounds', (t) => void (t.typography['display-xl'].$extensions.brickyard.fontSize = 'clamp(28px, 1rem + 2vi, 2.5rem)'), 'typography.display-xl', 'both must be in rem', 'clamp(<rem>'],
  ['type sized by the window alone', (t) => void (t.typography['display-l'].$extensions = { brickyard: { fontSize: '4vw' } }), 'typography.display-l', 'zoom does not enlarge it', 'clamp(<rem>'],
  ['breakpoints out of order', (t) => void (t.breakpoint.large.$value.value = 800), 'breakpoint.large', 'no wider than expanded (900px)', 'above the one before'],
  ['a token pointing at a broken one, blamed once', (t) => void (t.radius[1].$value = '14px'), 'radius.1', 'is "14px"', '"unit": "px"'],
  ['a breakpoint in rem', (t) => void (t.breakpoint.medium.$value = { value: 35, unit: 'rem' }), 'breakpoint.medium', 'measured in px', 'Write it in px'],
  ['pale text in light', (t) => void (t.color.light['ink-muted'].$value = '#5c7570'), 'color.light.ink-muted', 'text needs 7:1', 'Make ink-muted darker'],
  ['dim text in dark', (t) => void (t.color.dark['ink-muted'].$value = '#7d948f'), 'color.dark.ink-muted', 'text needs 7:1', 'Make ink-muted lighter'],
  ['a faint focus ring', (t) => void (t.color.light.focus.$value = '#a9c9ff'), 'color.light.focus', 'a focus ring needs 3:1', 'Make focus darker'],
  ['see-through text', (t) => void (t.color.light.ink.$value = '#0f211fcc'), 'color.light.ink', 'see-through', 'solid colour'],
  ['a font file that is not there', (t) => void (t.font.family.body.$extensions.brickyard.faces[0].src = './fonts/lost.woff2'), 'font.family.body', 'which does not exist', 'from the theme file'],
  ['a font file of another kind', (t) => void (t.font.family.body.$extensions.brickyard.faces[0].src = './fonts/OFL-atkinsonhyperlegiblenext.txt'), 'font.family.body', 'not a woff2 file', 'woff2'],
  ['a font face with no weight', (t) => void delete t.font.family.body.$extensions.brickyard.faces[0].weight, 'font.family.body', 'cannot be read', 'Give weight'],
  ['no id', (t) => void delete t.$extensions.brickyard.id, '$extensions.brickyard.id', 'is no value', 'small letters'],
  ['an id CSS cannot hold', (t) => void (t.$extensions.brickyard.id = 'My Theme'), '$extensions.brickyard.id', 'is "My Theme"', 'small letters'],
  ["a shipped theme's id, kept from the copy", (t) => void (t.$extensions.brickyard.id = 'munero'), '$extensions.brickyard.id', 'a theme the package ships', 'an id of its own'],
  ['no label', (t) => void delete t.$extensions.brickyard.label, '$extensions.brickyard.label', 'is no value', 'theme switcher'],
  ['broken JSON', (t) => JSON.stringify(t).replace('},', '},,'), 'harbour.tokens.json', 'is not valid JSON', 'comma'],
  ['a file that is no theme', () => '[]', 'harbour.tokens.json', 'is not a theme', 'Start from a copy'],
]

describe('npx @munero/brickyard theme, what the format allows', () => {
  const built = (edit) => {
    const dir = themeDir(edit)
    const r = run(['theme', 'harbour.tokens.json'], dir)
    expect(r.stderr).toBe('')
    return fs.readFileSync(path.join(dir, 'harbour.css'), 'utf8')
  }

  it('an alias for a font family, and one for a whole type role with its fluid size', () => {
    expect(built((t) => void (t.font.family.display.$value = '{font.family.mono}'))).toContain('--font-display: ui-monospace,')
    const css = built((t) => void (t.typography['display-l'] = { $type: 'typography', $value: '{typography.display-xl}' }))
    expect(/--type-display-l: (.*);/.exec(css)[1]).toBe(/--type-display-xl: (.*);/.exec(css)[1])
    expect(css).toMatch(/--type-display-l: .*clamp/)
  })

  it('a $type on the group, or on the token an alias points at', () => {
    const plain = built()
    expect(built((t) => { t.motion.$type = 'transition'; delete t.motion.state.$type })).toBe(plain)
    expect(built((t) => { t.component.$type = 'dimension'; delete t.component.button.radius.$type })).toBe(plain)
    expect(built((t) => void delete t.component.button.radius.$type)).toBe(plain)
  })

  it('a byte order mark at the start of the file', () => {
    expect(built((t) => `\uFEFF${JSON.stringify(t)}`)).toBe(built())
  })

  it('a font name with a quote or a backslash, escaped in the family and in its font face', () => {
    const css = built((t) => void (t.font.family.body.$value[0] = 'O"Brien \\ Sans'))
    expect(css).toContain('--font-body: "O\\"Brien \\\\ Sans", Verdana')
    expect(css).toContain('font-family: "O\\"Brien \\\\ Sans";')
    expect(built((t) => void (t.font.family.mono.$value = ['Inherit', '3270 Mono', 'monospace']))).toContain('--font-mono: "Inherit", "3270 Mono", monospace;')
  })

  it('CSS of its own, told from CSS a browser drops', () => {
    for (const css of ['80ch', '0', '.5em', '100%', 'calc(1rem + 2px)', 'min(80ch, 100% - 2rem)', 'clamp(1rem, 0.5rem + 2vi, 3rem)', 'calc((1rem + 2px) * 2)', 'var(--space-2)']) expect(isLength(css), css).toBe(true)
    for (const css of ['', '80', '80 ch', '4px 5px', 'wide', 'calc(1rem+2px)', 'calc(1rem + 2px', 'clamp(1rem, 2rem)', 'calc(1rem, 2rem)', '(1rem)', '1rem/**/', '"1rem"', '1rem\\', 'var(space-2)']) expect(isLength(css), css).toBe(false)
    for (const css of ['none', '0 1px 2px var(--shadow-key), 0 4px 12px var(--shadow-ambient)', 'inset 0 0 0 1px #00000033', '0 4px 0 0 rgb(0 0 0 / 0.2)']) expect(isShadow(css), css).toBe(true)
    for (const css of ['', '1px', '0 1px 2px black"', '0 1px 2px var(--a', '0 1px 2px #12', '0 1px,', '0 1px 2px 3px 4px #000000']) expect(isShadow(css), css).toBe(false)
  })
})

describe('the contrast check', () => {
  it('knows every colour token a component stylesheet draws', () => {
    const colours = Object.keys(toCss(munero).modes.light)
    const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.css') && !/theme-[\w-]+\.css$/.test(f))
    expect(files.length).toBeGreaterThan(50)
    const css = files.map((f) => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n')
    const used = colours.filter((name) => new RegExp(`var\\(--${name}\\)`).test(css))
    const known = new Set([...pairedColors(), ...UNPAIRED])
    expect(used.filter((name) => !known.has(name))).toEqual([])
    expect(UNPAIRED.filter((name) => pairedColors().has(name))).toEqual([])
  })
})

describe('where the stylesheet goes', () => {
  const refused = (dir, args, words) => {
    const r = run(['theme', 'harbour.tokens.json', ...args], dir)
    expect(r.status, r.stdout).toBe(1)
    expect(r.stderr).toContain(words)
    expect(r.stderr).toContain('Give another path for the stylesheet: npx @munero/brickyard theme harbour.tokens.json <name>.css')
    expect(r.stderr).toContain('No stylesheet written.')
    expect(r.stderr).not.toMatch(/\n\s+at /)
  }

  it('replaces its own file, and leaves any other alone', () => {
    const dir = themeDir()
    expect(run(['theme', 'harbour.tokens.json'], dir).status).toBe(0)
    expect(run(['theme', 'harbour.tokens.json'], dir).status).toBe(0)
    fs.writeFileSync(path.join(dir, 'app.css'), 'body { margin: 0 }')
    refused(dir, ['app.css'], 'app.css\n  It was not written by this command')
    expect(fs.readFileSync(path.join(dir, 'app.css'), 'utf8')).toBe('body { margin: 0 }')
  })

  it('a folder, a file where a folder should be, and a folder it may not write in', () => {
    const dir = themeDir()
    fs.mkdirSync(path.join(dir, 'styles.css'))
    refused(dir, ['styles.css'], 'It is a folder.')
    refused(dir, ['harbour.tokens.json/look.css'], 'It cannot be written (')
    fs.mkdirSync(path.join(dir, 'locked'), { mode: 0o500 })
    // Root writes anywhere.
    if (process.getuid?.() !== 0) refused(dir, ['locked/look.css'], 'It cannot be written (EACCES).')
  })
})

describe('npx @munero/brickyard theme, a bad file', () => {
  it.each(FAULTS)('%s: names the token, the fault and the fix, and writes nothing', (_, edit, where, what, fix) => {
    const dir = themeDir(edit)
    const r = run(['theme', 'harbour.tokens.json'], dir)
    expect(r.status, r.stdout).toBe(1)
    const blocks = r.stderr.split('\n\n').map((b) => b.split('\n'))
    const found = blocks.filter(([name]) => name === where)
    // One fault, one problem: nothing else is blamed for it.
    expect(found, r.stderr).toHaveLength(1)
    expect(r.stderr).toContain('harbour.tokens.json: 1 problem. No stylesheet written.')
    expect(found[0][1]).toContain(what)
    expect(found[0][2]).toContain(fix)
    expect(fs.existsSync(path.join(dir, 'harbour.css'))).toBe(false)
  })

  it('leaves the last good stylesheet alone', () => {
    const dir = themeDir((t) => void delete t.space[4])
    const good = '/* Written by the brickyard theme command: the last good one */'
    fs.writeFileSync(path.join(dir, 'harbour.css'), good)
    expect(run(['theme', 'harbour.tokens.json'], dir).status).toBe(1)
    expect(fs.readFileSync(path.join(dir, 'harbour.css'), 'utf8')).toBe(good)
  })

  it('a missing file, a wrong command and a stylesheet that is not .css say what to type', () => {
    const dir = themeDir()
    const missing = run(['theme', 'lost.tokens.json'], dir)
    expect(missing.status).toBe(1)
    expect(missing.stderr).toContain('cannot be read (ENOENT)')
    for (const args of [[], ['theme'], ['paint', 'harbour.tokens.json'], ['theme', 'harbour.tokens.json', 'harbour.txt'], ['theme', 'harbour.tokens.json', '--wrong']]) {
      const r = run(args, dir)
      expect(r.status, args.join(' ')).toBe(2)
      expect(r.stderr).toContain('Usage: npx @munero/brickyard theme')
    }
    // The theme file itself is never taken for the place to write.
    expect(loadTheme(path.join(dir, 'harbour.tokens.json'))).toEqual(loadTheme(exampleFile))
    expect(run(['--help'], dir)).toMatchObject({ status: 0, stderr: '' })
  })
})

describe('the example theme', () => {
  const theme = loadTheme(exampleFile)
  const css = toCss(theme)
  const ref = toCss(munero)

  it('differs from Munero in every group, breakpoints included, so a test that passes with it proves something', () => {
    const groups = new Map()
    for (const [name, where] of Object.entries(ref.names)) {
      if (where.startsWith('color.')) continue
      const group = where.slice(0, where.lastIndexOf('.'))
      groups.set(group, (groups.get(group) ?? false) || css.shared[name] !== ref.shared[name])
    }
    expect([...groups].filter(([, differs]) => !differs)).toEqual([])
    for (const name of ['bp-medium', 'bp-expanded', 'bp-large', 'bp-xlarge']) expect(css.shared[name], name).not.toBe(ref.shared[name])
    for (const mode of ['light', 'dark']) expect(css.modes[mode].bg).not.toBe(ref.modes[mode].bg)
    expect(css.compact['space-4']).not.toBe(ref.compact['space-4'])
    expect(Object.keys(css.component)).toEqual(['button-radius'])
  })

  it('carries its font with the licence beside it', () => {
    expect(fs.existsSync(path.join(example, FONT))).toBe(true)
    expect(fs.readFileSync(path.join(example, 'fonts/OFL-atkinsonhyperlegiblenext.txt'), 'utf8')).toContain('SIL OPEN FONT LICENSE Version 1.1')
  })

  it('is no shipped theme: not in themes/, and not in the stylesheets or the theme list', () => {
    expect(listThemes().map((f) => path.basename(f))).toEqual(['munero.tokens.json'])
    for (const file of ['src/styles/themes.css', 'src/styles/fonts/fonts.css', 'src/Theme/themes.gen.ts']) {
      expect(fs.readFileSync(path.join(root, file), 'utf8'), file).not.toMatch(/harbour|Atkinson/i)
    }
  })

  it("is the theme docs/THEMING.md teaches: each JSON excerpt is in the file, and the entry has its breakpoints", () => {
    const guide = fs.readFileSync(path.join(root, 'docs/THEMING.md'), 'utf8')
    const excerpts = [...guide.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]))
    expect(excerpts.length).toBeGreaterThanOrEqual(4)
    for (const excerpt of excerpts) expect(theme).toMatchObject(excerpt)
    const { info } = buildTheme(exampleFile, path.join(example, 'harbour.css'))
    expect(harbour).toEqual(info)
    const { medium, expanded, large, xlarge } = info.breakpoints
    expect(guide).toContain(`{ id: 'harbour', label: 'Harbour', breakpoints: { medium: ${medium}, expanded: ${expanded}, large: ${large}, xlarge: ${xlarge} } }`)
  })

  it("shows the command's own words for a fault in the guide", () => {
    const guide = fs.readFileSync(path.join(root, 'docs/THEMING.md'), 'utf8')
    const shown = /```text\n([\s\S]*?)```/.exec(guide)[1]
    const dir = themeDir((t) => void (t.color.light['on-action'].$value = '#b9d2fb'))
    fs.mkdirSync(path.join(dir, 'src/theme'), { recursive: true })
    for (const f of ['harbour.tokens.json', 'fonts']) fs.renameSync(path.join(dir, f), path.join(dir, 'src/theme', f))
    expect(run(['theme', 'src/theme/harbour.tokens.json'], dir).stderr).toBe(shown)
  })
})

describe('the packed package', () => {
  it('ships the command and what it reads, not the example, and the command works from there', () => {
    const dir = tempDir()
    const r = spawnSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', dir], { cwd: root, encoding: 'utf8' })
    expect(r.status, r.stderr).toBe(0)
    const [pack] = JSON.parse(r.stdout)
    const files = pack.files.map((f) => f.path)
    expect(files.filter((f) => f.startsWith('scripts/')).sort()).toEqual(['scripts/brickyard.mjs', 'scripts/theme-lib.mjs'])
    expect(files.filter((f) => /examples\/|harbour|Atkinson/i.test(f))).toEqual([])
    expect(spawnSync('tar', ['-xzf', path.join(dir, pack.filename), '-C', dir]).status).toBe(0)
    const { bin } = JSON.parse(fs.readFileSync(path.join(dir, 'package/package.json'), 'utf8'))
    const app = themeDir()
    const built = run(['theme', 'harbour.tokens.json'], app, path.join(dir, 'package', bin.brickyard))
    expect(built.status, built.stderr).toBe(0)
    // As an app types it. The package is in the app's node_modules, so npx runs that copy; offline, it can fetch no other.
    const installed = path.join(app, 'node_modules/@munero/brickyard')
    fs.mkdirSync(path.dirname(installed), { recursive: true })
    fs.renameSync(path.join(dir, 'package'), installed)
    fs.mkdirSync(path.join(app, 'node_modules/.bin'))
    fs.symlinkSync('../@munero/brickyard/scripts/brickyard.mjs', path.join(app, 'node_modules/.bin/brickyard'))
    fs.chmodSync(path.join(installed, bin.brickyard), 0o755)
    fs.writeFileSync(path.join(app, 'package.json'), '{ "private": true, "dependencies": { "@munero/brickyard": "*" } }')
    const typed = spawnSync('npx', ['--offline', '--no', '@munero/brickyard', 'theme', 'harbour.tokens.json', 'typed.css'], { cwd: app, encoding: 'utf8' })
    expect(typed.status, typed.stderr).toBe(0)
    expect(fs.readFileSync(path.join(app, 'typed.css'), 'utf8')).toBe(fs.readFileSync(path.join(app, 'harbour.css'), 'utf8'))
    // A message names the reference theme where the app can open it.
    fs.writeFileSync(path.join(app, 'short.tokens.json'), JSON.stringify({ ...loadTheme(exampleFile), space: undefined }))
    const short = spawnSync('npx', ['--offline', '--no', '@munero/brickyard', 'theme', 'short.tokens.json'], { cwd: app, encoding: 'utf8' })
    expect(short.stderr).toContain('(node_modules/@munero/brickyard/themes/munero.tokens.json)')
    expect(fs.readFileSync(path.join(app, 'harbour.css'), 'utf8')).toBe(buildTheme(path.join(app, 'harbour.tokens.json'), path.join(app, 'harbour.css')).css)
  }, 60_000) // npm pack alone takes 10 to 16 s on a busy machine, as in package-contents.test.mjs
})

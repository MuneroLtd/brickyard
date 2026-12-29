// @vitest-environment node
// index.schema.json: the JSON Schema that index.json names as its $schema
// (https://brickyard.munero.co.uk/components/index.schema.json). scripts/gen-index.mjs writes it beside index.json
// (npm run index), the catalogue build ships it beside components/index.json, and npm run llms:check:built fails when
// the file the $schema names is missing from the built site. Here: the schema is a valid JSON Schema 2020-12 document,
// it is the one index.json names, it accepts the committed index.json, and it refuses an index that breaks it. Then
// what each component declares about its keyboard, pattern, status and first release (meta.json): every declared key is
// pressed in that component's tests, each part's data-state values are recorded, and the README shows the keyboard.
import fs from 'node:fs'
import path from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import { chordsOfKeyString, keysNeverPressed, keysPressed } from './keyboard-presses.mjs'

const root = path.resolve(import.meta.dirname, '..')
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'))

/** A validator for the committed schema, compiled in strict mode so an unknown keyword or a loose type is an error. */
function validator() {
  const schema = readJson('index.schema.json')
  return new Ajv2020({ strict: true, allErrors: true }).compile(schema)
}

describe('index.schema.json', () => {
  it('is the schema index.json names, at the URL the site serves it from', () => {
    const index = readJson('index.json')
    const schema = readJson('index.schema.json')
    expect(index.$schema).toBe('https://brickyard.munero.co.uk/components/index.schema.json')
    expect(schema.$id).toBe(index.$schema)
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
  })

  it('accepts the committed index.json', () => {
    const validate = validator()
    const ok = validate(readJson('index.json'))
    expect(validate.errors ?? [], 'index.json does not match index.schema.json').toEqual([])
    expect(ok).toBe(true)
  })

  it('refuses an index that breaks it: a missing field, a value off the scheme, a key it does not describe', () => {
    const validate = validator()
    const index = readJson('index.json')
    expect(index.components.length).toBeGreaterThan(40)
    const broken = (edit) => {
      const copy = structuredClone(index)
      edit(copy)
      return validate(copy)
    }
    expect(broken((i) => delete i.components[0].parts)).toBe(false)
    expect(broken((i) => delete i.version)).toBe(false)
    expect(broken((i) => (i.components[0].measured.dataStates = ['busy']))).toBe(false)
    expect(broken((i) => (i.components[0].props[Object.keys(i.components[0].props)[0]].props[0].required = 'yes'))).toBe(false)
    expect(broken((i) => (i.components[0].readme = 'README.md'))).toBe(false)
    expect(broken((i) => (i.extra = true))).toBe(false)
    expect(broken((i) => (i.components[0].colour = 'red'))).toBe(false)
    expect(broken((i) => (i.$schema = 'https://example.com/index.schema.json'))).toBe(false)
  })

  it('refuses a keyboard, pattern, status or added-in version off the scheme', () => {
    const validate = validator()
    const index = readJson('index.json')
    const broken = (edit) => {
      const copy = structuredClone(index)
      edit(copy.components[0])
      return validate(copy)
    }
    expect(broken(() => {})).toBe(true)
    for (const field of ['keyboard', 'status', 'addedIn']) expect(broken((c) => delete c[field]), `${field} is required`).toBe(false)
    expect(broken((c) => (c.status = 'beta'))).toBe(false)
    expect(broken((c) => delete c.aliases)).toBe(false)
    expect(broken((c) => (c.aliases = []))).toBe(false)
    expect(broken((c) => (c.aliases = ['Modal']))).toBe(false)
    expect(broken((c) => (c.aliases = ['modal', 'modal']))).toBe(false)
    expect(broken((c) => (c.aliases = ['modal', 'side panel']))).toBe(true)
    expect(broken((c) => (c.apgPattern = 'https://www.w3.org/WAI/ARIA/apg/patterns/button/'))).toBe(true)
    expect(broken((c) => (c.apgPattern = 'https://example.com/WAI/ARIA/apg/patterns/button/'))).toBe(false)
    expect(broken((c) => (c.apgPattern = 'https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/'))).toBe(false)
    expect(broken((c) => (c.apgPattern = 'https://www.w3.org/WAI/ARIA/apg/patterns/button'))).toBe(false)
    expect(broken((c) => (c.status = 'deprecated'))).toBe(false)
    expect(broken((c) => Object.assign(c, { status: 'deprecated', deprecation: { reason: 'Replaced.', useInstead: 'Button' } }))).toBe(true)
    expect(broken((c) => Object.assign(c, { status: 'deprecated', deprecation: { reason: 'Replaced.' } }))).toBe(false)
    expect(broken((c) => Object.assign(c, { status: 'stable', deprecation: { reason: 'Replaced.', useInstead: 'Button' } }))).toBe(false)
    expect(broken((c) => (c.addedIn = '0.4'))).toBe(false)
    expect(broken((c) => (c.keyboard = [{ key: 'Enter' }]))).toBe(false)
    expect(broken((c) => (c.keyboard = [{ key: 'Esc', action: 'Closes it.' }]))).toBe(false)
    expect(broken((c) => (c.keyboard = [{ key: 'Shift + Tab', action: 'Moves back.' }, { key: 'Printable characters', action: 'Finds by name.' }]))).toBe(true)
    expect(broken((c) => (c.a11y = [{ note: 'not a string' }]))).toBe(false)
  })
})

describe('keyboard, pattern, status and added-in version per component', () => {
  const index = readJson('index.json')
  const components = index.components
  const testSources = (name) => {
    const dir = path.join(root, 'src', name)
    return fs.readdirSync(dir).filter((f) => /\.test\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
  }

  it('every component has keyboard, status and addedIn, and a pattern only under the APG patterns', () => {
    expect(components.length).toBeGreaterThan(40)
    for (const c of components) {
      expect(Array.isArray(c.keyboard), `${c.name}: keyboard`).toBe(true)
      expect(['stable', 'experimental', 'deprecated'], `${c.name}: status`).toContain(c.status)
      expect(c.addedIn, `${c.name}: addedIn`).toMatch(/^\d+\.\d+\.\d+$/)
      if (c.apgPattern !== undefined) expect(c.apgPattern).toMatch(/^https:\/\/www\.w3\.org\/WAI\/ARIA\/apg\/patterns\/[a-z-]+\/$/)
    }
    expect(components.filter((c) => c.keyboard.length > 0).length, 'some components declare keys').toBeGreaterThan(15)
    expect(components.filter((c) => c.apgPattern !== undefined).length, 'some components name a pattern').toBeGreaterThan(10)
  })

  it('a component is not stable in the minor version that first ships it', () => {
    const minor = (version) => version.split('.').slice(0, 2).join('.')
    expect(components.filter((c) => c.status === 'stable' && minor(c.addedIn) === minor(index.version)).map((c) => c.name)).toEqual([])
  })

  it('reads the keys a test presses: user-event key strings, type, tab and fireEvent, literals only, comments left out', () => {
    expect(chordsOfKeyString('{Shift>}{ArrowRight}{/Shift}')).toEqual(['Shift + ArrowRight'])
    expect(chordsOfKeyString('ab{Enter}[Space] {{')).toEqual(['a', 'b', 'Enter', 'Space', 'Space', '{'])
    expect(chordsOfKeyString('{Control>}{Shift>}k{/Shift}{/Control}{Escape}')).toEqual(['Control + Shift + k', 'Escape'])
    const pressed = keysPressed(`
      await user.keyboard('{Home}')
      await user.type(screen.getByRole('textbox', { name: 'Title, note' }), 'x{Enter}')
      await user.tab()
      await user.tab({ shift: true })
      fireEvent.keyDown(document.body, { key: 'ArrowLeft', shiftKey: true, repeat: true })
      await user.keyboard(keys)
      await user.keyboard(open ? '{End}' : '{PageUp}')
      await user.keyboard(\`{\${key}}\`)
      // await user.keyboard('{Delete}')
      /* await user.keyboard('{Backspace}') */
      const text = "user.keyboard('{PageDown}') is how a test presses Page Down"
      render(<EmptyState title="Couldn't load this" />)
      expect(() => make()).toThrow(/a pill's dot/)
      await user.keyboard('{Escape}')
    `)
    expect([...pressed].sort()).toEqual(['Enter', 'Escape', 'Home', 'Shift + ArrowLeft', 'Shift + Tab', 'Tab', 'x'])
    expect(keysNeverPressed(['Home', 'End', 'Delete', 'Backspace', 'PageUp', 'Shift + Tab', 'Printable characters'], pressed)).toEqual(['End', 'Delete', 'Backspace', 'PageUp'])
    expect(keysNeverPressed(['Printable characters'], new Set(['Enter', 'Space']))).toEqual(['Printable characters'])
  })

  it("every declared key is pressed in that component's test files", () => {
    const missing = components.flatMap((c) => {
      const pressed = new Set(testSources(c.name).flatMap((source) => [...keysPressed(source)]))
      return keysNeverPressed(c.keyboard.map((k) => k.key), pressed).map((key) => `${c.name}: ${key}`)
    })
    expect(missing, 'declared in meta.json keyboard, never pressed in src/<Name>/*.test.tsx').toEqual([])
  })

  it("records each test-ID part's data-state values, in every state and in total", () => {
    let parts = 0
    for (const c of components) {
      const total = c.measured.partDataStates
      expect(total, `${c.name}: measured.partDataStates`).toBeTypeOf('object')
      for (const [part, values] of Object.entries(total)) {
        parts += 1
        expect(c.measured.testIdParts, `${c.name}: ${part} is one of its parts`).toContain(part)
        const seen = new Set(c.measured.states.flatMap((s) => s.partDataStates[part] ?? []))
        expect([...seen].sort(), `${c.name}: ${part} in total is every state's values`).toEqual(values)
      }
    }
    expect(parts, 'some parts carry data-state').toBeGreaterThan(0)
  })

  it("each component's README shows its keyboard table and its pattern link", () => {
    for (const c of components) {
      const text = fs.readFileSync(path.join(root, c.readme), 'utf8')
      const start = text.indexOf('## Accessibility')
      const a11y = text.slice(start, text.indexOf('\n## ', start + 1))
      expect(a11y, `${c.name}: README Accessibility section`).toContain('### Keyboard')
      if (c.keyboard.length === 0) expect(a11y).toContain('No keys of its own beyond Tab')
      else expect(a11y).toContain('| Key | Action |')
      for (const k of c.keyboard) expect(a11y, `${c.name}: ${k.key}`).toContain(`| ${k.key.split(' + ').map((p) => `<kbd>${p}</kbd>`).join(' + ')} | ${k.action} |`)
      if (c.apgPattern !== undefined) expect(a11y, `${c.name}: pattern link`).toContain(`](${c.apgPattern})`)
      else expect(a11y).not.toContain('w3.org/WAI/ARIA/apg/patterns/')
      expect(text, `${c.name}: status and first release`).toContain(`Status: ${c.status} · added in ${c.addedIn}`)
    }
  })
})

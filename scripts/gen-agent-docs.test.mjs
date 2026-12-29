// @vitest-environment node
// The files agents read (scripts/gen-agent-docs.mjs): what one holds, that an example is type-checked as an app would
// write it, and that the committed files, the package and llms.txt have every component. That none is stale is
// `npm run llms:check`, which regenerates all of them.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOCS_DIR, LIMIT, LIST_FILE, agentDoc, examples, misuses } from './gen-agent-docs.mjs'

const root = path.resolve(import.meta.dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const { components } = JSON.parse(read('index.json'))
const pkg = JSON.parse(read('package.json'))
const find = (name) => components.find((c) => c.name === name)

describe('the committed files', () => {
  it('has one for every component, each with every section and under the limit', () => {
    expect(fs.readdirSync(path.join(root, DOCS_DIR)).sort()).toEqual([...components.map((c) => `${c.name}.md`), path.basename(LIST_FILE)].sort())
    for (const c of components) {
      const text = read(`${DOCS_DIR}/${c.name}.md`)
      expect(Buffer.byteLength(text), c.name).toBeLessThanOrEqual(LIMIT)
      for (const heading of ['## When to use', '## Example', '## Props: ', '## Test IDs', '## States', '## Common mistakes']) expect(text, `${c.name}: ${heading}`).toContain(heading)
      if (c.whenNot.length) expect(text, c.name).toContain('## When not to')
    }
  })

  it('lists every component in one line, and llms.txt says where the files are', () => {
    const list = read(LIST_FILE)
    for (const c of components) expect(list.split('\n').filter((l) => l.startsWith(`- ${c.name}: `))).toHaveLength(1)
    const llms = read('llms.txt')
    expect(llms).toContain('](components.md)')
    expect(llms).toContain(`${pkg.name}/agent-docs/<Name>.md`)
    expect(llms).toContain('Do not load index.json whole')
  })

  it('ships them, and exports them by path', () => {
    expect(pkg.files).toContain(DOCS_DIR)
    expect(pkg.exports['./agent-docs/*']).toBe(`./${DOCS_DIR}/*`)
  })
})

describe('an example', () => {
  const button = (example) => components.map((c) => (c.name === 'Button' ? { ...c, example } : { ...c, example: '<></>' }))

  it('gets its imports, and the type of each name it leaves to the reader', () => {
    const shown = examples(button('<Button onPress={save}>Save</Button>')).get('Button')
    expect(shown.code).toBe("import { Button } from '@munero/brickyard/Button'\n\n<Button onPress={save}>Save</Button>")
    expect(shown.yours).toEqual([['save', '() => void']])
  }, 60_000)

  it.each([
    ['a prop the component does not have', '<Button colour="red">Save</Button>', /Button: its example does not type-check: .*colour/],
    ['a value a prop does not take', '<Button variant="big">Save</Button>', /Button: its example does not type-check: .*"big"/],
    ['a name whose use gives no type', '<Button>{words[0].text}</Button>', /Button: its example uses words, .*EXAMPLE_DATA/],
  ])('fails on %s', (_, example, message) => {
    expect(() => examples(button(example))).toThrow(message)
  }, 60_000)
})

describe('the file of one component', () => {
  const shown = { code: '<X />', yours: [], types: [], literals: new Map() }

  it('quotes the errors its source throws', () => {
    expect(agentDoc(find('Card'), shown, misuses('Card'))).toContain('- href needs a title; the title is the link and its name.')
  })

  it('says what a test cannot wait for, only where that is so', () => {
    const text = (name) => agentDoc(find(name), shown, { errors: [], warnings: [] })
    expect(text('Form')).toContain('Waiting for `data-state="success"`')
    expect(text('StatusLine')).not.toContain('Waiting for `data-state="success"`')
  })
})

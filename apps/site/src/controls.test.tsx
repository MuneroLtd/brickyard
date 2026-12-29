// The controls on a component page's live example: the states its catalogue renders, and each prop index.json lists
// under `variants` with the values it lists, passed to the element that carries the root testId.
import { isValidElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { states as buttonStates } from '../../../src/Button/Button.catalogue'
import { states as kbdStates } from '../../../src/Kbd/Kbd.catalogue'
import { states as tagStates } from '../../../src/Tag/Tag.catalogue'
import { deriveControls, propValue, rootOf, stateChoices, withProps } from './controls'
import { ENTRIES } from './entries'

const ID = 'example.id'
/** A component that takes a testId, as every one of Brickyard's does. */
const Any = ({ testId }: { readonly testId: string }) => <i data-testid={testId} />
const entry = (name: string) => {
  const e = ENTRIES.find((c) => c.name === name)
  if (!e) throw new Error(name)
  return e
}

describe('deriveControls', () => {
  it('offers every value index.json lists for a variant, not only those a state shows', () => {
    const controls = deriveControls(entry('Button'), buttonStates[0]?.render({ testId: ID }), ID)
    const variant = controls.find((c) => c.prop === 'variant')
    expect(variant?.options).toEqual(['primary', 'secondary', 'danger', 'quiet'])
    expect(controls.map((c) => c.prop)).toContain('size')
  })

  it("starts each control at the shown element's own value, or the prop's default", () => {
    const controls = deriveControls(entry('Tag'), tagStates[0]?.render({ testId: ID }), ID)
    const value = Object.fromEntries(controls.map((c) => [c.prop, c.value]))
    // the first state is a chip with tone success; shape, pulse and announce are unset
    expect(value).toMatchObject({ tone: 'success', shape: 'chip', pulse: 'false', announce: 'false' })
    expect(controls.find((c) => c.prop === 'pulse')?.kind).toBe('boolean')
  })

  it('has none where index.json lists no variant, or where no element carries the test ID', () => {
    expect(deriveControls(entry('Kbd'), kbdStates[0]?.render({ testId: ID }), ID)).toEqual([])
    expect(deriveControls(entry('Tag'), <p>No test ID</p>, ID)).toEqual([])
  })

  it('never offers a prop that changes only the element or the outline', () => {
    for (const e of ENTRIES) {
      const controls = deriveControls(e, <Any testId={ID} />, ID)
      expect(controls.map((c) => c.prop).filter((p) => ['as', 'sideAs', 'headingLevel', 'region'].includes(p)), e.name).toEqual([])
    }
  })
})

describe('withProps', () => {
  const tree = (
    <section>
      <p>Before</p>
      <Any testId={ID} />
    </section>
  )
  const props = (node: ReactNode) => (isValidElement<Record<string, unknown>>(node) ? node.props : {})

  it('sets the props on the element that carries the root test ID, however deep, and on no other', () => {
    const next = withProps(tree, ID, { 'data-tone': 'danger' })
    expect(rootOf(next, ID)?.props['data-tone']).toBe('danger')
    expect(props(next)['data-tone']).toBeUndefined()
  })

  it('leaves a tree without that test ID as it is', () => {
    expect(withProps(tree, 'another.id', { tone: 'danger' })).toBe(tree)
  })
})

describe('propValue', () => {
  it('gives a boolean and a number their own types', () => {
    expect(propValue(entry('Tag'), { prop: 'pulse', kind: 'boolean' }, 'true')).toBe(true)
    expect(propValue(entry('KeyValue'), { prop: 'columns', kind: 'enum' }, '4')).toBe(4)
    expect(propValue(entry('Tag'), { prop: 'tone', kind: 'enum' }, 'danger')).toBe('danger')
  })
})

describe('stateChoices', () => {
  it('gives each data-state once, with the first usable state that shows it', () => {
    const all = stateChoices(entry('Button'), () => true)
    expect([...all.keys()]).toEqual(expect.arrayContaining(['idle', 'pending', 'disabled']))
    expect(all.get('idle')).toBe(0)
    expect(stateChoices(entry('Button'), (i) => i !== 0).get('idle')).toBeGreaterThan(0)
  })
})

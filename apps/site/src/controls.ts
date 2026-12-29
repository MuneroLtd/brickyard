// The controls on a component page's live example (React Aria's docs and Storybook Controls put them on the first
// example). Nothing is written per component:
//
//   State   the data-state values its catalogue states render (index.json, measured), each shown by the first catalogue
//           state that has it, so a state is always the component's own and never an attribute set by hand.
//   a prop  each prop index.json lists under `variants`, with the values it lists. The choice is passed to the element
//           in the shown state that carries the root testId, so any value can be seen, not only one a state shows.
//
// A prop with no visible effect, or whose listed values are words about it and not values, gets no control.
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import type { Entry } from './entries'

export interface Control {
  readonly prop: string
  readonly kind: 'boolean' | 'enum'
  /** The values offered, in index.json's order. */
  readonly options: readonly string[]
  /** The value the shown element has now: its own, or the prop's default. */
  readonly value: string
}

type AnyProps = Record<string, unknown>
type AnyElement = ReactElement<AnyProps>

/** Props that change the element or the outline, not what is seen: a page that offered them would seem broken. */
const UNSEEN = new Set(['as', 'sideAs', 'headingLevel', 'region'])
const BOOLEAN = new Set(['true', 'false'])

const isElement = (node: ReactNode): node is AnyElement => isValidElement(node) && typeof node.props === 'object' && node.props !== null

/** The element in a rendered state that carries the root testId: the component itself, whatever is drawn round it. */
export function rootOf(node: ReactNode, testId: string): AnyElement | null {
  if (Array.isArray(node)) {
    for (const child of node as readonly ReactNode[]) {
      const found = rootOf(child, testId)
      if (found) return found
    }
    return null
  }
  if (!isElement(node)) return null
  if (node.props.testId === testId) return node
  return rootOf(node.props.children as ReactNode, testId)
}

/** The same tree with the props set on the element that carries the root testId. */
export function withProps(node: ReactNode, testId: string, props: Readonly<AnyProps>): ReactNode {
  if (Array.isArray(node)) return (node as readonly ReactNode[]).map((child) => withProps(child, testId, props))
  if (!isElement(node)) return node
  if (node.props.testId === testId) return cloneElement(node, props)
  const { children } = node.props
  if (children === undefined || typeof children === 'function' || !rootOf(children as ReactNode, testId)) return node
  const next = withProps(children as ReactNode, testId, props)
  return Array.isArray(next) ? cloneElement(node, undefined, ...(next as ReactNode[])) : cloneElement(node, undefined, next)
}

/** A listed value as the prop takes it, or null for words about the value ("true (default)" is a value, "1–12" is not). */
function valueIn(listed: string): string | null {
  const bare = listed.replace(/ \([^)]*default[^)]*\)$/, '')
  return /^[A-Za-z0-9][\w./-]*$/.test(bare) ? bare : null
}

/** The control's value as the prop's type: a boolean, a number unless the type lists it as a string, else the word. */
export function propValue(entry: Entry, control: Pick<Control, 'prop' | 'kind'>, value: string): unknown {
  if (control.kind === 'boolean') return value === 'true'
  const type = ownProps(entry).find((p) => p.name === control.prop)?.type ?? ''
  return /^\d+$/.test(value) && !type.includes(`"${value}"`) ? Number(value) : value
}

const ownProps = (entry: Entry) => entry.props[`${entry.name}Props`]?.props ?? []

/** The prop controls for a shown state; none where no element in it carries the root testId. */
export function deriveControls(entry: Entry, shown: ReactNode, testId: string): readonly Control[] {
  const root = rootOf(shown, testId)
  if (!root) return []
  const controls: Control[] = []
  for (const [prop, listed] of Object.entries(entry.variants ?? {})) {
    const declared = ownProps(entry).find((p) => p.name === prop)
    if (!declared || UNSEEN.has(prop)) continue
    const options = listed.map(valueIn).filter((v) => v !== null)
    if (options.length < 2) continue
    const isBoolean = options.every((v) => BOOLEAN.has(v))
    const now = root.props[prop] ?? declared.default ?? (isBoolean ? 'false' : undefined)
    const value = typeof now === 'string' || typeof now === 'number' || typeof now === 'boolean' ? String(now) : undefined
    if (value === undefined || !options.includes(value)) continue
    controls.push({ prop, kind: isBoolean ? 'boolean' : 'enum', options, value })
  }
  return controls
}

/**
 * Each data-state the catalogue states render, with the first state that shows it; `usable` leaves some states out and
 * `first` is the one the example opens on.
 */
export function stateChoices(entry: Entry, usable: (index: number) => boolean, first?: number): ReadonlyMap<string, number> {
  const found = new Map<string, number>()
  const opens = first === undefined ? undefined : entry.measured.states[first]?.dataState
  if (first !== undefined && opens) found.set(opens, first)
  entry.measured.states.forEach((m, i) => {
    if (m.dataState !== null && usable(i) && !found.has(m.dataState)) found.set(m.dataState, i)
  })
  return found
}

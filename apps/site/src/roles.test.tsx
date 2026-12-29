/// <reference types="@testing-library/jest-dom/vitest" />
// The roles a component page says a test finds: read from the elements the same way Testing Library finds them, over
// every component's catalogue states; and no page says "none" for a component whose own test steps look for a role.
import { getRoles, render, screen, waitFor } from '@testing-library/react'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import { describe, expect, it } from 'vitest'
import { ENTRIES } from './entries'
import { ComponentExample } from './pages/ComponentExample'
import { roleOf, rolesInside, worthFinding } from './roles'

const CATALOGUES = new Map(
  Object.entries(import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx', { eager: true })).map(([path, entry]) => [path.split('/').at(-2) ?? path, entry]),
)

/** Components with no role a test can find by, and why. Every other page names one. */
const NONE: Readonly<Record<string, string>> = {
  Avatar: 'decorative: hidden from assistive technology, the name beside it is read',
  Container: 'a plain box: a test finds what is in it',
  Grid: 'a plain box: a test finds what is in it',
  Icon: 'decorative unless it is given a label, and then an img',
  Kbd: 'the names of keys, as text',
  KeyValue: 'a list of terms and values (dl), which HTML gives no role: a test finds an item by its test ID and data-key',
  Skeleton: 'decorative: the shape of what is loading',
  Stack: 'a plain box: a test finds what is in it',
}

const strip = (name: string) => {
  const entry = ENTRIES.find((e) => e.name === name)
  const catalogue = CATALOGUES.get(name)
  if (!entry || !catalogue) throw new Error(name)
  render(
    <BrickyardProvider>
      <ComponentExample entry={entry} catalogue={catalogue} />
    </BrickyardProvider>,
  )
}

/** The strip's role on the element with the test ID, and the roles inside it. */
const shown = () => [screen.queryByTestId('component.example.role')?.textContent ?? null, screen.queryByTestId('component.example.roles-inside')?.textContent ?? null]

describe.each(ENTRIES.map((e) => [e.name, e] as const))('%s', (name, entry) => {
  const catalogue = CATALOGUES.get(name)
  if (!catalogue) throw new Error(name)

  // A test for each state: finding every role takes seconds in a state with many elements.
  it.each(catalogue.states.map((state) => [state.name, state] as const))('has the roles Testing Library finds: %s', (_, state) => {
    render(<BrickyardProvider>{state.render({ testId: 'x.root' })}</BrickyardProvider>)
    const theirs = Object.entries(getRoles(document.body)).filter(([, elements]) => elements.length > 0)
    const mine = worthFinding(rolesInside(document.body), entry.playwright)
    expect(mine).toEqual(worthFinding(theirs.map(([role]) => role), entry.playwright))
    const root = document.querySelector('[data-testid="x.root"]')
    if (root) expect(roleOf(root) ?? 'generic').toBe(theirs.find(([, elements]) => elements.includes(root as HTMLElement))?.[0] ?? 'generic')
  })

  it('says none only for a reason, and never when its own test steps look for a role', () => {
    strip(name)
    const [role] = shown()
    if (role === 'none') {
      expect(entry.playwright.filter((step) => step.includes('getByRole('))).toEqual([])
      expect(NONE).toHaveProperty(name)
    } else expect(NONE).not.toHaveProperty(name)
  })
})

describe('which element has the role', () => {
  it.each([
    ['Button', 'button', null],
    ['Checkbox', null, 'checkbox'],
    ['Tabs', null, 'tablist, tab, tabpanel'],
    ['Table', 'region', 'table'],
    ['Tag', 'none here; link or status in other states', null],
  ])('%s: on the element with the test ID, %s; inside it, %s', async (name, role, inside) => {
    strip(name)
    // Tabs draws its tabs a moment after its list; the strip follows the page.
    await waitFor(() => expect(shown()).toEqual([role, inside]))
  })
})

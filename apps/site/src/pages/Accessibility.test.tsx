// The accessibility page: with no result it says so and shows none; a run on older source and a manual result from
// before a change say so beside the numbers. The results in these tests are made up.
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import built from 'virtual:brickyard/accessibility'
import type { AccessibilityPageData } from '../../accessibility-module'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { COMPONENTS } from '../components'
import { Accessibility } from './Accessibility'

const EMPTY: AccessibilityPageData = { ...built, version: '2.0.0', components: null, browsers: [], manual: {} }
const RUN = { commit: 'abcdef1234567890', version: '1.9.0', date: '2027-01-02', axe: '4.1' }
const show = (data: Partial<AccessibilityPageData>) => render(<Accessibility data={{ ...EMPTY, ...data }} />)
const row = (name: string) => {
  const found = screen.getAllByTestId('accessibility.each.row').find((r) => r.dataset.key === name)
  if (!found) throw new Error(`no row for ${name}`)
  return found
}

describe('the accessibility page', () => {
  it('with no result says so once for the automated tests, and for each screen reader, and leaves out the table of components', async () => {
    const { container } = show({})
    expect(screen.getAllByTestId('accessibility.none').map((p) => p.textContent)).toEqual([expect.stringMatching(/No results are published for 2\.0\.0\.$/)])
    const readers = within(screen.getByTestId('accessibility.readers')).getAllByRole('listitem')
    expect(readers).toHaveLength(built.sets.length)
    for (const reader of readers) expect(reader).toHaveTextContent(/: not done yet$/)
    expect(screen.queryAllByTestId('accessibility.each.row')).toHaveLength(0)
    expect(screen.queryByRole('link', { name: 'Each component' })).toBeNull()
    expect(container).not.toHaveTextContent(/passed/)
    await expectNoAxeViolations()
  }, 60_000)

  it('makes no claim to conform, and lists JAWS as a gap', () => {
    const { container } = show({})
    expect(container).toHaveTextContent('built to WCAG 2.2 AAA')
    expect(container).not.toHaveTextContent(/conform|complian|certif|meets WCAG/i)
    expect(screen.getByTestId('accessibility.gaps')).toHaveTextContent('JAWS')
  })

  it('shows the lowest contrast of each theme and scheme, none under what it needs', () => {
    show({})
    const rows = screen.getAllByTestId('accessibility.contrast.row')
    expect(rows).toHaveLength(built.contrast.length)
    for (const c of built.contrast) {
      expect(Number(c.text.ratio)).toBeGreaterThanOrEqual(7)
      expect(Number(c.marks.ratio)).toBeGreaterThanOrEqual(3)
    }
  })

  it('says beside a run on older source that the components have changed since', () => {
    const counts = { passed: 3, failed: 1, skipped: 0 }
    const components = { ...RUN, tags: ['wcag2a'], off: [], tests: { Button: counts } }
    const { unmount } = show({ components: { ...components, isCurrent: false } })
    expect(screen.getByTestId('accessibility.components')).toHaveTextContent('3 passed, 1 failed. Ran on 1.9.0, commit abcdef1, 2 January 2027. The components have changed since.')
    expect(row('Button')).toHaveTextContent('3 passed, 1 failed, on 1.9.0 before later changes')
    expect(row('Tag')).toHaveTextContent('No result')
    unmount()
    show({ components: { ...components, isCurrent: true } })
    expect(screen.getByTestId('accessibility.components')).not.toHaveTextContent('changed since')
  })

  it('names the parts of the browser suite that have no result', () => {
    const all = { passed: 9, failed: 0, skipped: 0 }
    show({ browsers: [{ ...RUN, isCurrent: true, engine: 'firefox', shard: '2/3', files: 4, specs: 9, all, axeChecks: { ...all, schemes: ['light', 'dark'], widths: [390, 1440] } }] })
    expect(screen.getByText('Firefox has no result for part 1, 3 of 3.')).toBeInTheDocument()
    expect(screen.getByTestId('accessibility.browsers')).toHaveTextContent('Firefox, part 2 of 3')
    expect(screen.getByTestId('accessibility.browsers')).toHaveTextContent('light and dark, 390, 1440 px wide; axe-core 4.1')
  })

  it('never shows an old manual result as a pass for a changed component', () => {
    show({
      manual: {
        Button: [{ set: 'A', version: '1.9.0', date: '2027-01-02', changedIn: ['2.0.0'] }],
        Tag: [{ set: 'A', version: '2.0.0', date: '2027-01-02', steps: 4, passed: 2, failed: 1, couldNot: 0 }],
      },
    })
    expect(row('Button')).toHaveTextContent('NVDA, Firefox: tested in 1.9.0, changed since')
    expect(row('Button')).not.toHaveTextContent('passed')
    expect(row('Tag')).toHaveTextContent('NVDA, Firefox: 2 of 4 steps passed, 1 failed, 1 not tested (2.0.0, 2 January 2027)')
    expect(within(screen.getByTestId('accessibility.readers')).getAllByRole('listitem')[0]).toHaveTextContent(`2 of ${COMPONENTS.length} components tested`)
  })
})

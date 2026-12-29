import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { declared, styleRules } from '../test/css'
import { Split } from './Split'

describe('Split', () => {
  it('main then side (end) by default; the side width is a token step', async () => {
    render(
      <Split side={<p>Notes</p>} sideAs="aside" sideLabel="Notes" testId="review.split">
        <p>Player</p>
      </Split>,
    )
    const root = screen.getByTestId('review.split')
    expect(root).toHaveAttribute('data-side-width', 'md')
    expect(root.firstElementChild).toBe(screen.getByTestId('review.split.main'))
    expect(screen.getByRole('complementary', { name: 'Notes' })).toBe(screen.getByTestId('review.split.side'))
    await expectNoAxeViolations()
  })

  it('side at the start comes first in the DOM (and reading order)', () => {
    render(
      <Split side={<p>Filters</p>} sidePosition="start" sideWidth="sm" testId="test.s">
        <p>Results</p>
      </Split>,
    )
    expect(screen.getByTestId('test.s').firstElementChild).toBe(screen.getByTestId('test.s.side'))
  })
})

// ---- sideSticky and sideAction ----
// jsdom does no layout: each box gets its own rectangle, the side and main part side by side (no horizontal overlap)
// or stacked (both the full width), and the side's scrolling part a scroll height over or within its own height.
type Box = { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }
const box = ({ left, right, top, bottom }: Box) => ({ x: left, y: top, left, right, top, bottom, width: right - left, height: bottom - top, toJSON: () => ({}) }) as DOMRect

function withSplit(layout: 'beside' | 'stacked', overflow = false) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const id = this.getAttribute('data-testid') ?? ''
    const beside = layout === 'beside'
    if (id.endsWith('.main')) return box({ left: 0, right: beside ? 860 : 1200, top: 0, bottom: 600 })
    if (id.endsWith('.side')) return box({ left: beside ? 880 : 0, right: 1200, top: beside ? 0 : 600, bottom: 900 })
    return box({ left: 0, right: 1200, top: 0, bottom: 400 })
  })
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return overflow && (this.getAttribute('data-testid') ?? '').endsWith('.side-body') ? 1200 : 300
  })
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 300)
}

afterEach(() => {
  vi.restoreAllMocks()
})

function Sticky({ position = 'end', label }: { readonly position?: 'start' | 'end'; readonly label?: string }) {
  return (
    <Split side={<p>Before you publish</p>} sideAction={<Button variant="primary">Publish</Button>} sideSticky sidePosition={position} sideAs="aside" sideLabel="Publishing" sideBodyLabel={label} testId="report.split">
      <p>The report</p>
    </Split>
  )
}

describe('Split sideSticky', () => {
  it('side by side: pinned (data-pinned), sideAction at the top of the side, outside the part that scrolls (side-body)', async () => {
    withSplit('beside')
    render(<Sticky />)
    const root = screen.getByTestId('report.split')
    expect(root).toHaveAttribute('data-side-sticky')
    expect(root).toHaveAttribute('data-pinned')
    const side = screen.getByTestId('report.split.side')
    const action = screen.getByTestId('report.split.side-action')
    const body = screen.getByTestId('report.split.side-body')
    expect(side.firstElementChild).toBe(action)
    expect(action.nextElementSibling).toBe(body)
    expect(body).not.toContainElement(action)
    expect(body).toHaveTextContent('Before you publish')
    expect(action).toContainElement(screen.getByRole('button', { name: 'Publish' }))
    await expectNoAxeViolations()
  })

  it('the sticky rules apply only while pinned: top inset, align-self flex-start, held to the window; only side-body scrolls, with no overscroll-behavior', () => {
    withSplit('beside')
    const { unmount } = render(<Sticky />)
    const side = screen.getByTestId('report.split.side')
    const body = screen.getByTestId('report.split.side-body')
    expect(declared(side, 'Split', 'position').at(-1)).toBe('sticky')
    expect(declared(side, 'Split', 'top').at(-1)).toBe('var(--space-section)')
    expect(declared(side, 'Split', 'align-self').at(-1)).toBe('flex-start')
    expect(declared(side, 'Split', 'max-height').at(-1)).toBe('calc(100dvh - 2 * var(--space-section))')
    expect(declared(body, 'Split', 'overflow-y').at(-1)).toBe('auto')
    expect(declared(screen.getByTestId('report.split.side-action'), 'Split', 'overflow-y')).toEqual([])
    // No overscroll containment anywhere in Split: at the end of the side's scroll the wheel moves the page (UX review U1).
    expect(styleRules().filter((r) => r.selectorText.includes('by-Split-') && r.cssText.includes('overscroll'))).toEqual([])
    unmount()
    vi.restoreAllMocks()
    for (const position of ['start', 'end'] as const) {
      withSplit('stacked')
      const view = render(<Sticky position={position} />)
      const stacked = screen.getByTestId('report.split.side')
      expect(screen.getByTestId('report.split')).not.toHaveAttribute('data-pinned')
      expect(declared(stacked, 'Split', 'position')).toEqual([])
      expect(declared(screen.getByTestId('report.split.side-body'), 'Split', 'overflow-y')).toEqual([])
      view.unmount()
      vi.restoreAllMocks()
    }
  })

  it('the scrolling part is a named tab stop only while it overflows; axe scrollable-region-focusable clean', async () => {
    withSplit('beside', true)
    const { unmount } = render(<Sticky label="Checks before publishing" />)
    const body = screen.getByTestId('report.split.side-body')
    expect(body).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('group', { name: 'Checks before publishing' })).toBe(body)
    await expectNoAxeViolations()
    unmount()
    vi.restoreAllMocks()
    withSplit('beside', false)
    const fits = render(<Sticky />)
    expect(screen.getByTestId('report.split.side-body')).not.toHaveAttribute('tabindex')
    expect(screen.queryByRole('group')).toBeNull()
    fits.unmount()
    vi.restoreAllMocks()
    // its name defaults to the side's own label
    withSplit('beside', true)
    render(<Sticky />)
    expect(screen.getByRole('group', { name: 'Publishing' })).toBe(screen.getByTestId('report.split.side-body'))
  })

  it('outside an AppShell there is no action bar, so sideAction shows stacked as well as side by side', () => {
    withSplit('stacked')
    render(<Sticky />)
    expect(screen.getByTestId('report.split.side-action')).toBeInTheDocument()
  })

  it('without sideSticky or sideAction the side is as before: no side-body wrapper, nothing measured', () => {
    withSplit('beside')
    render(
      <Split side={<p>Notes</p>} testId="plain.split">
        <p>Main</p>
      </Split>,
    )
    expect(screen.getByTestId('plain.split')).not.toHaveAttribute('data-side-sticky')
    expect(screen.getByTestId('plain.split')).not.toHaveAttribute('data-pinned')
    expect(screen.queryByTestId('plain.split.side-body')).toBeNull()
    expect(screen.getByTestId('plain.split.side')).toHaveTextContent('Notes')
  })
})

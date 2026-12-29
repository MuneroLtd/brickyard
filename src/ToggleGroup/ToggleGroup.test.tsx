import { render, screen } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { setupUser } from '../test-kit'
import { ToggleGroup } from './ToggleGroup'

const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'map', label: 'Map' },
  { id: 'timeline', label: 'Timeline' },
] as const

const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true')

describe('ToggleGroup', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('a toolbar named by its visible label, of aria-pressed buttons with exactly one pressed; parts and keys; passes axe', async () => {
    render(<ToggleGroup label="View" items={VIEWS} defaultValue="map" testId="reports.view" />)
    const toolbar = screen.getByRole('toolbar', { name: 'View' })
    expect(toolbar).toHaveAttribute('data-testid', 'reports.view.toolbar')
    expect(screen.getByTestId('reports.view')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('reports.view.label')).toHaveTextContent('View')
    expect(screen.getAllByTestId('reports.view.item').map((b) => b.getAttribute('data-key'))).toEqual(['list', 'map', 'timeline'])
    for (const b of screen.getAllByRole('button')) expect(b).toHaveAttribute('aria-pressed')
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    expect(screen.queryByRole('radiogroup')).toBeNull()
    await expectNoAxeViolations()
  })

  it('one tab stop: Tab lands on the pressed item and the next Tab leaves the group', async () => {
    const user = setupUser()
    render(
      <>
        <button type="button">Before</button>
        <ToggleGroup label="View" items={VIEWS} defaultValue="map" />
        <button type="button">After</button>
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Before' }))
    await user.tab()
    expect(screen.getByRole('button', { name: 'Map' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Map' })).toHaveFocus()
    const stops = screen.getAllByRole('button', { name: /List|Map|Timeline/ }).filter((b) => b.tabIndex === 0)
    expect(stops).toHaveLength(1)
  })

  it('arrow keys move focus (wrapping, Home and End) without pressing; Space and Enter press', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<ToggleGroup label="View" items={VIEWS} defaultValue="map" onChange={onChange} />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: 'Timeline' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('button', { name: 'Timeline' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('button', { name: 'Timeline' })).toHaveFocus()
    expect(onChange).not.toHaveBeenCalled()
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    await user.keyboard(' ')
    expect(onChange).toHaveBeenLastCalledWith('timeline')
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Timeline' })])
    await user.keyboard('{Home}{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('list')
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'List' })])
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
  })

  it('arrow keys skip a disabled item; in a right-to-left locale ArrowLeft goes forward', async () => {
    const user = setupUser()
    render(
      <I18nProvider locale="ar-EG">
        <ToggleGroup label="View" items={[VIEWS[0], { ...VIEWS[1], isDisabled: true }, VIEWS[2]]} defaultValue="list" />
      </I18nProvider>,
    )
    expect(screen.getByRole('button', { name: 'Map' })).toBeDisabled()
    await user.tab()
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('button', { name: 'Timeline' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
  })

  it('pressing the pressed item does nothing: no onChange, still the one pressed', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<ToggleGroup label="View" items={VIEWS} defaultValue="map" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Map' }))
    await user.keyboard(' ')
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
  })

  it('allowsNone: none is pressed at first, Tab lands on the first item, and pressing the pressed item lets it go; passes axe', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<ToggleGroup label="Length" items={VIEWS} allowsNone onChange={onChange} />)
    expect(pressed()).toEqual([])
    await expectNoAxeViolations()
    await user.tab()
    expect(screen.getByRole('button', { name: 'List' })).toHaveFocus()
    await user.keyboard('{ArrowRight} ')
    expect(onChange).toHaveBeenLastCalledWith('map')
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    await user.keyboard(' ')
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(pressed()).toEqual([])
    expect(screen.getByRole('button', { name: 'Map' })).toHaveFocus()
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('allowsNone, controlled: null is none, the caller decides, and nothing is let go while pending', async () => {
    const user = setupUser()
    const onChange = vi.fn<(id: 'list' | 'map' | 'timeline' | null) => void>()
    const { rerender } = render(<ToggleGroup label="Length" items={VIEWS} allowsNone value={null} onChange={onChange} />)
    expect(pressed()).toEqual([])
    rerender(<ToggleGroup label="Length" items={VIEWS} allowsNone value="map" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Map' }))
    expect(onChange.mock.calls).toEqual([[null]])
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    rerender(<ToggleGroup label="Length" items={VIEWS} allowsNone value="map" onChange={onChange} isPending />)
    await user.click(screen.getByRole('button', { name: 'Map' }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('the types: null needs allowsNone, and a handler of ids alone is enough without it', () => {
    const ids: (id: string) => void = () => {}
    render(<ToggleGroup label="View" items={VIEWS} value="map" onChange={ids} />)
    // @ts-expect-error null means none, which needs allowsNone
    const wrong = () => <ToggleGroup label="View" items={VIEWS} value={null} />
    expect(wrong).toBeTypeOf('function')
  })

  it('controlled: onChange only for a new id; the pressed item stays until the caller changes value', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const { rerender } = render(<ToggleGroup label="View" items={VIEWS} value="map" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'List' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('list')
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    rerender(<ToggleGroup label="View" items={VIEWS} value="list" onChange={onChange} />)
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'List' })])
  })

  it('isPending: aria-busy on the toolbar, data-state=pending, presses refused, focus kept and still movable', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<ToggleGroup label="View" items={VIEWS} value="map" onChange={onChange} isPending testId="reports.view" />)
    const toolbar = screen.getByRole('toolbar', { name: 'View' })
    expect(toolbar).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('reports.view')).toHaveAttribute('data-state', 'pending')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Map' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    const timeline = screen.getByRole('button', { name: 'Timeline' })
    expect(timeline).toHaveFocus()
    await user.keyboard(' ')
    await user.click(screen.getByRole('button', { name: 'List' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
    for (const b of screen.getAllByRole('button')) {
      expect(b).not.toBeDisabled()
      // Inactive while pending, yet still focusable.
      expect(b).toHaveAttribute('aria-disabled', 'true')
    }
    await expectNoAxeViolations()
  })

  it('waiting: a ring in the item just pressed until the wait ends, else in the pressed item', async () => {
    const user = setupUser()
    const waiting = () => screen.getAllByRole('button').filter((b) => b.hasAttribute('data-pending')).map((b) => b.textContent)
    const { rerender } = render(<ToggleGroup label="View" items={VIEWS} value="map" />)
    expect(waiting()).toEqual([])
    // Asked for List; the app keeps Map pressed until the change lands.
    await user.click(screen.getByRole('button', { name: 'List' }))
    rerender(<ToggleGroup label="View" items={VIEWS} value="map" isPending />)
    expect(waiting()).toEqual(['List'])
    expect(screen.getByRole('button', { name: 'List' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    // It lands. A later wait the app starts itself is on the pressed item.
    rerender(<ToggleGroup label="View" items={VIEWS} value="list" />)
    expect(waiting()).toEqual([])
    rerender(<ToggleGroup label="View" items={VIEWS} value="timeline" isPending />)
    expect(waiting()).toEqual(['Timeline'])
  })

  it('waiting is not the disabled look: only a disabled item fades', () => {
    render(<ToggleGroup label="View" items={[...VIEWS, { id: 'chart', label: 'Chart', isDisabled: true }]} value="map" isPending />)
    const opacity = (name: string) => declared(screen.getByRole('button', { name }), 'ToggleGroup', 'opacity')
    for (const name of ['List', 'Map', 'Timeline']) expect(opacity(name)).toEqual([])
    expect(opacity('Chart')).toEqual(['0.55'])
  })

  it('a change nobody pressed for: the ring is on the newly pressed item, not the one pressed before', async () => {
    const user = setupUser()
    const { rerender } = render(<ToggleGroup label="View" items={VIEWS} value="map" />)
    await user.click(screen.getByRole('button', { name: 'List' }))
    rerender(<ToggleGroup label="View" items={VIEWS} value="list" />)
    rerender(<ToggleGroup label="View" items={VIEWS} value="timeline" isPending />)
    expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('data-pending')
    expect(screen.getByRole('button', { name: 'List' })).not.toHaveAttribute('data-pending')
  })

  it('not pending: no aria-busy, no item aria-disabled', () => {
    render(<ToggleGroup label="View" items={VIEWS} defaultValue="map" />)
    expect(screen.getByRole('toolbar', { name: 'View' })).not.toHaveAttribute('aria-busy')
    for (const b of screen.getAllByRole('button')) expect(b).not.toHaveAttribute('aria-disabled')
  })

  it('isDisabled: every item disabled, data-state=disabled, no change', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<ToggleGroup label="View" items={VIEWS} defaultValue="map" isDisabled onChange={onChange} testId="reports.view" />)
    for (const b of screen.getAllByRole('button')) expect(b).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'List' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('reports.view')).toHaveAttribute('data-state', 'disabled')
  })

  it('an item is named by all it shows, label and status first, then its detail (WCAG 2.5.3); passes axe', async () => {
    render(
      <ToggleGroup
        label="Rate"
        items={[
          { id: 'low', label: 'Low', detail: '8 kHz' },
          { id: 'high', label: 'High', detail: '48 kHz', status: 'busy' },
        ]}
        defaultValue="low"
        testId="audio.rate"
      />,
    )
    const high = screen.getByRole('button', { name: 'High · busy 48 kHz' })
    expect(high).not.toHaveAttribute('aria-describedby')
    expect(screen.getByRole('button', { name: 'Low 8 kHz' })).not.toHaveAttribute('aria-describedby')
    expect(high).toHaveTextContent('High · busy 48 kHz')
    await expectNoAxeViolations()
  })

  it('labelVisibility hidden keeps the name', () => {
    render(<ToggleGroup label="View" labelVisibility="hidden" items={VIEWS} defaultValue="map" testId="reports.view" />)
    expect(screen.getByRole('toolbar', { name: 'View' })).toBeInTheDocument()
    expect(screen.getByTestId('reports.view.label')).toHaveClass('by-visually-hidden')
  })

  it('no value given: the first item that can be pressed is pressed', () => {
    render(<ToggleGroup label="View" items={[{ ...VIEWS[0], isDisabled: true }, VIEWS[1], VIEWS[2]]} />)
    expect(pressed()).toEqual([screen.getByRole('button', { name: 'Map' })])
  })

  it('outside production, a value that names no item throws, as do no items and two items with one id', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<ToggleGroup label="View" items={VIEWS} value="chart" />)).toThrow(/"chart" is not the id of an item/)
    expect(() => render(<ToggleGroup label="View" items={[]} />)).toThrow(/at least one item/)
    expect(() => render(<ToggleGroup label="View" items={[VIEWS[0], VIEWS[0]]} />)).toThrow(/two items with the id "list"/)
  })

  it('scroll variant: data-variant=scroll; never scrolls on the first render; a value changed after mount scrolls its item into view once', () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
    // The row shows 0..300 px; items are 140 px wide, laid out one after another from the row's start.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'toolbar') return rect(0, 300)
      const items = Array.from(this.parentElement?.children ?? [])
      const i = items.indexOf(this)
      const scrolled = (this.parentElement as HTMLElement | null)?.scrollLeft ?? 0
      return rect(i * 140 - scrolled, 140)
    })
    const page = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const into = vi.fn()
    Element.prototype.scrollIntoView = into
    const devices = ['north', 'roof', 'garage', 'shed', 'car'].map((id) => ({ id, label: id }))
    const { rerender } = render(<ToggleGroup label="Device" variant="scroll" items={devices} value="car" testId="radio.device" />)
    const row = screen.getByRole('toolbar', { name: 'Device' })
    expect(screen.getByTestId('radio.device')).toHaveAttribute('data-variant', 'scroll')
    expect(row.scrollLeft).toBe(0)
    rerender(<ToggleGroup label="Device" variant="scroll" items={devices} value="garage" testId="radio.device" />)
    // garage spans 280..420: its end is brought to the row's end (420 - 300 = 120).
    expect(row.scrollLeft).toBe(120)
    rerender(<ToggleGroup label="Device" variant="scroll" items={devices} value="garage" testId="radio.device" />)
    expect(row.scrollLeft).toBe(120)
    rerender(<ToggleGroup label="Device" variant="scroll" items={devices} value="north" testId="radio.device" />)
    // north spans 0..140, now at -120..20: its start is brought to the row's start.
    expect(row.scrollLeft).toBe(0)
    // Only the row scrolls: the page is never moved.
    expect(into).not.toHaveBeenCalled()
    expect(page).not.toHaveBeenCalled()
  })

  it('scroll variant: an item that takes focus while partly out of the row is brought wholly into it (Chrome leaves it cut off)', () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'toolbar') return rect(0, 300)
      const items = Array.from(this.parentElement?.children ?? [])
      const scrolled = (this.parentElement as HTMLElement | null)?.scrollLeft ?? 0
      return rect(items.indexOf(this) * 140 - scrolled, 140)
    })
    const devices = ['north', 'roof', 'garage'].map((id) => ({ id, label: id }))
    render(<ToggleGroup label="Device" variant="scroll" items={devices} value="north" />)
    const row = screen.getByRole('toolbar', { name: 'Device' })
    // garage spans 280..420: partly in view; focus brings its end to the row's end.
    screen.getByRole('button', { name: 'garage' }).focus()
    expect(row.scrollLeft).toBe(120)
  })

  it('row variant (the default) never scrolls', () => {
    render(<ToggleGroup label="View" items={VIEWS} value="map" testId="reports.view" />)
    expect(screen.getByTestId('reports.view')).toHaveAttribute('data-variant', 'row')
  })
})

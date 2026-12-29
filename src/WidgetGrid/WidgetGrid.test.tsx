import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { withWidth } from '../test/width'
import { Widget } from '../Widget'
import type { PageLayout } from './layout'
import { createWidgetRegistry, defineWidget } from './registry'
import { type LayoutChange, WidgetGrid } from './WidgetGrid'

const registry = createWidgetRegistry([
  defineWidget({
    id: 'demo.orders',
    title: 'Orders',
    description: 'Every open order and where it is.',
    defaultSize: { w: 6, h: 3 },
    minSize: { w: 3, h: 2 },
    maxSize: { w: 12, h: 6 },
    render: () => <Widget title="Orders"><p>12 orders</p></Widget>,
  }),
  defineWidget<{ label: string }>({
    id: 'demo.numbers',
    title: 'Numbers',
    description: 'Headline numbers.',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 2, h: 1 },
    maxSize: { w: 12, h: 4 },
    defaultConfig: { label: 'Revenue' },
    label: (config) => `Numbers: ${config.label}`,
    render: ({ config }) => <Widget title="Numbers"><p>{config.label}: 300</p></Widget>,
  }),
])

const DEFAULT: PageLayout = {
  version: 1,
  page: 'demo.dashboard',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'orders', type: 'demo.orders', x: 0, y: 0, w: 6, h: 3 },
    { id: 'numbers', type: 'demo.numbers', x: 6, y: 0, w: 6, h: 2 },
    { id: 'more', type: 'demo.numbers', x: 0, y: 3, w: 12, h: 2, config: { label: 'Visits' } },
  ],
}

function Harness({ initial = DEFAULT, onChange }: { readonly initial?: PageLayout; readonly onChange?: (l: PageLayout, c: LayoutChange) => void }) {
  const [layout, setLayout] = useState(initial)
  return (
    <WidgetGrid
      layout={layout}
      defaultLayout={DEFAULT}
      registry={registry}
      label="Dashboard widgets"
      testId="test.dash"
      onLayoutChange={(l, c) => {
        setLayout(l)
        onChange?.(l, c)
      }}
    />
  )
}

const cellIds = () => screen.getAllByTestId(/^test\.dash\.widget\.[a-z0-9-]+$/).map((el) => el.getAttribute('data-key'))
const status = () => screen.getByTestId('test.dash.status')

describe('WidgetGrid', () => {
  it('not editing: a named region, widgets in reading order with test ids, no edit controls; passes axe', async () => {
    withWidth(1366)
    render(<Harness />)
    const region = screen.getByRole('region', { name: 'Dashboard widgets' })
    expect(region).toHaveAttribute('data-state', 'idle')
    expect(cellIds()).toEqual(['orders', 'numbers', 'more'])
    expect(screen.getByTestId('test.dash.widget.more')).toHaveTextContent('Visits: 300')
    expect(screen.getByTestId('test.dash.widget.orders.card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit layout' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('edit mode: handles with names and instructions, a toolbar, announced; passes axe', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    expect(screen.getByTestId('test.dash')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('test.dash')).toHaveAttribute('data-editing', 'true')
    expect(screen.getByTestId('test.dash.widget.orders')).toHaveAttribute('data-editing', 'true')
    const handle = screen.getByRole('button', { name: 'Move Orders' })
    expect(handle).toHaveAccessibleDescription(/Drag a widget by its handle, or focus the handle and use the arrow keys/)
    expect(screen.getByRole('button', { name: 'Arrange Orders' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove Orders' })).toBeInTheDocument()
    for (const name of ['Add widget', 'Undo', 'Reset to default', 'Done']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
    expect(status()).toHaveTextContent('Editing the layout')
    await expectNoAxeViolations()
  })

  it('Done says what happened, not that a save worked (the app owns saving and its errors); focus returns to Edit layout', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(status()).toHaveTextContent('Finished editing the layout.')
    expect(status()).not.toHaveTextContent(/saved/i)
    expect(screen.getByRole('button', { name: 'Edit layout' })).toHaveFocus()
  })

  it('arrow keys on a handle move the widget, announce it, keep focus on the handle; Shift resizes', async () => {
    withWidth(1366)
    const user = setupUser()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    const more = screen.getByRole('button', { name: 'Move Numbers: Visits' })
    more.focus()
    await user.keyboard('{ArrowUp}')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ page: 'demo.dashboard' }), expect.objectContaining({ kind: 'move', id: 'more' }))
    expect(cellIds()[0]).toBe('more')
    expect(status()).toHaveTextContent('Moved Numbers: Visits up: now first of 3, full width, 2 rows tall.')
    expect(screen.getByRole('button', { name: 'Move Numbers: Visits' })).toHaveFocus()
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(onChange).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ kind: 'resize', id: 'more' }))
    expect(status()).toHaveTextContent('Made Numbers: Visits narrower: now first of 3, 11 of 12 columns wide, 2 rows tall.')
    await user.keyboard('{ArrowUp}')
    expect(status()).toHaveTextContent("Numbers: Visits can't move up any further.")
  })

  it('every arrow on a handle: Right and Left move a column, Down moves down; with Shift, Right, Down and Up resize', async () => {
    withWidth(1366)
    const user = setupUser()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    screen.getByRole('button', { name: 'Move Numbers: Visits' }).focus()
    const more = () => {
      const layout = onChange.mock.lastCall?.[0] as PageLayout | undefined
      const item = layout?.items.find((i) => i.id === 'more')
      return item === undefined ? undefined : { x: item.x, y: item.y, w: item.w, h: item.h, kind: (onChange.mock.lastCall?.[1] as { kind: string }).kind }
    }
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    const start = more()
    expect(start).toMatchObject({ x: 0, w: 11, kind: 'resize' })
    await user.keyboard('{ArrowRight}')
    expect(more()).toMatchObject({ x: 1, w: 11, kind: 'move' })
    await user.keyboard('{ArrowLeft}')
    expect(more()).toMatchObject({ x: 0, w: 11, kind: 'move' })
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(more()).toMatchObject({ x: 0, w: 12, kind: 'resize' })
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(more()).toMatchObject({ h: (start?.h ?? 0) + 1, kind: 'resize' })
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(more()).toMatchObject({ h: start?.h, kind: 'resize' })
    await user.keyboard('{ArrowUp}')
    const before = more()?.y ?? 0
    await user.keyboard('{ArrowDown}')
    expect(more()?.kind).toBe('move')
    expect(more()?.y).toBeGreaterThan(before)
    expect(status()).toHaveTextContent('Moved Numbers: Visits down')
    expect(screen.getByRole('button', { name: 'Move Numbers: Visits' })).toHaveFocus()
  })

  it('the Arrange menu does the same with buttons (no dragging needed)', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    await user.click(screen.getByRole('button', { name: 'Arrange Orders' }))
    await user.click(screen.getByRole('button', { name: 'Move down' }))
    // down swaps with the nearest widget below that shares columns: the full-width one
    expect(status()).toHaveTextContent('Moved Orders down: now second of 3, half width, 3 rows tall.')
    expect(cellIds()).toEqual(['more', 'orders', 'numbers'])
    await user.click(screen.getByRole('button', { name: 'Arrange Orders' }))
    await user.click(screen.getByRole('button', { name: 'Taller' }))
    expect(status()).toHaveTextContent('Made Orders taller: now second of 3, half width, 4 rows tall.')
  })

  it('edit controls carry the test IDs meta.json lists: handle, arrange, each arrange action, remove, resize, add.<type-id>', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    for (const part of ['handle', 'arrange', 'remove', 'resize', 'arrange.icon', 'remove.icon']) expect(screen.getByTestId(`test.dash.widget.orders.${part}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Arrange Orders' }))
    expect(screen.getByTestId('test.dash.widget.orders.arrange-menu')).toBeInTheDocument()
    // The trigger's own icon part (arrange.icon) sits outside the menu: the actions are read from the menu.
    const actions = within(screen.getByTestId('test.dash.widget.orders.arrange-menu'))
      .getAllByTestId(/^test\.dash\.widget\.orders\.arrange\.[a-z-]+$/)
      .map((el) => el.getAttribute('data-testid'))
    expect(actions).toEqual(['move-up', 'move-down', 'move-left', 'move-right', 'wider', 'narrower', 'taller', 'shorter'].map((a) => `test.dash.widget.orders.arrange.${a}`))
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Add widget' }))
    expect(screen.getAllByTestId(/^test\.dash\.add\./).map((el) => el.getAttribute('data-testid'))).toEqual(['test.dash.add.demo.orders', 'test.dash.add.demo.numbers'])
  })

  it('remove moves focus to the next widget; Undo brings it back; Reset returns to the default', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    await user.click(screen.getByRole('button', { name: 'Remove Orders' }))
    expect(cellIds()).toEqual(['numbers', 'more'])
    expect(status()).toHaveTextContent('Removed Orders. Undo brings it back.')
    expect(screen.getByRole('button', { name: 'Move Numbers: Revenue' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Undo (1)' }))
    expect(cellIds()).toEqual(['orders', 'numbers', 'more'])
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(status()).toHaveTextContent('Nothing to undo.')
    await user.click(screen.getByRole('button', { name: 'Remove Numbers: Visits' }))
    expect(cellIds()).toEqual(['orders', 'numbers'])
    await user.click(screen.getByRole('button', { name: 'Reset to default' }))
    expect(cellIds()).toEqual(['orders', 'numbers', 'more'])
    expect(status()).toHaveTextContent('Back to the default layout')
  })

  it('Add widget lists the registry with descriptions; the new widget lands at the bottom with focus on its handle', async () => {
    withWidth(1366)
    const user = setupUser()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    await user.click(screen.getByRole('button', { name: 'Add widget' }))
    expect(screen.getByText('Every open order and where it is.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add Orders' }))
    expect(onChange).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ kind: 'add', id: 'orders-2' }))
    expect(cellIds().at(-1)).toBe('orders-2')
    expect(within(screen.getByTestId('test.dash.widget.orders-2')).getByRole('button', { name: 'Move Orders' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.getByTestId('test.dash')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('test.dash')).not.toHaveAttribute('data-editing')
    expect(screen.getByRole('button', { name: 'Edit layout' })).toHaveFocus()
  })

  it('pointer drag on a wide grid moves by whole cells; Escape cancels', async () => {
    withWidth(1200)
    const user = setupUser()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    const handle = screen.getByRole('button', { name: 'Move Numbers: Revenue' })
    // 12 columns over 1200 px, no gap in jsdom: a column is 100 px.
    const orderBefore = cellIds()
    act(() => {
      fireEvent.pointerDown(handle, { button: 0, clientX: 700, clientY: 50, pointerId: 1 })
      fireEvent.pointerMove(window, { clientX: 400, clientY: 50, pointerId: 1 })
    })
    expect(screen.getByTestId('test.dash')).toHaveAttribute('data-dragging', 'true')
    expect(screen.getByTestId('test.dash')).toHaveAttribute('data-state', 'idle')
    // mid-drag the DOM order stays as it was, so the dragged handle's node never moves (the browser would drop it)
    expect(cellIds()).toEqual(orderBefore)
    act(() => {
      fireEvent.pointerUp(window, { clientX: 400, clientY: 50, pointerId: 1 })
    })
    expect(onChange).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ kind: 'move', id: 'numbers' }))
    // three columns left: it now starts the first row, and what it landed on moved down
    expect(status()).toHaveTextContent('Moved Numbers: Revenue: now first of 3, half width, 2 rows tall.')
    expect(cellIds()).toEqual(['numbers', 'orders', 'more'])
    act(() => {
      fireEvent.pointerDown(handle, { button: 0, clientX: 400, clientY: 50, pointerId: 2 })
      fireEvent.pointerMove(window, { clientX: 100, clientY: 50, pointerId: 2 })
      fireEvent.keyDown(handle, { key: 'Escape' })
    })
    expect(status()).toHaveTextContent('Cancelled: Numbers: Revenue stays where it was.')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('compact width: one column, widgets stacked in reading order, no handles or resize grips', async () => {
    withWidth(390)
    const user = setupUser()
    render(<Harness />)
    expect(screen.getByTestId('test.dash.grid')).toHaveAttribute('data-columns', '4')
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    expect(screen.queryByTestId('test.dash.widget.orders.resize')).toBeNull()
    expect(screen.getByTestId('test.dash.instructions')).toHaveTextContent('On a narrow screen widgets stack.')
    // no drag handle on a phone (it did nothing on a tap); the Arrange menu moves up and down only
    expect(screen.queryByTestId('test.dash.widget.orders.handle')).toBeNull()
    expect(screen.getByTestId('test.dash.widget.orders')).toHaveStyle({ gridRow: 'auto' })
    await user.click(screen.getByRole('button', { name: 'Arrange Orders' }))
    expect(screen.getByRole('button', { name: 'Move down' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Move left' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Wider' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Taller' })).toBeNull()
  })

  // The compact Move tests reach each control inside its own widget or menu: a role-and-name query over the whole page
  // checks every element's visibility through jsdom's style cascade, and took a third of a second a query here.
  const arrangeIn = async (user: ReturnType<typeof setupUser>, id: string, name: string, action: 'Move up' | 'Move down') => {
    await user.click(within(screen.getByTestId(`test.dash.widget.${id}`)).getByRole('button', { name: `Arrange ${name}` }))
    await user.click(within(screen.getByTestId(`test.dash.widget.${id}.arrange-menu`)).getByRole('button', { name: action }))
  }

  it('compact width: Move up and Move down step one place through the stacked (reading) order; the last one stops', async () => {
    withWidth(390)
    const user = setupUser()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    expect(cellIds()).toEqual(['orders', 'numbers', 'more'])
    // Numbers sits beside Orders on a wide grid; on the phone it is second and goes up to first
    await arrangeIn(user, 'numbers', 'Numbers: Revenue', 'Move up')
    expect(status()).toHaveTextContent('Moved Numbers: Revenue up: now first of 3.')
    expect(cellIds()).toEqual(['numbers', 'orders', 'more'])
    expect(within(screen.getByTestId('test.dash.widget.numbers')).getByRole('button', { name: 'Arrange Numbers: Revenue' })).toHaveFocus()
    // Orders goes down one place: below the full-width widget, which keeps Numbers first
    await arrangeIn(user, 'orders', 'Orders', 'Move down')
    expect(status()).toHaveTextContent('Moved Orders down: now third of 3.')
    expect(cellIds()).toEqual(['numbers', 'more', 'orders'])
    await arrangeIn(user, 'orders', 'Orders', 'Move down')
    expect(status()).toHaveTextContent("Orders can't move down any further.")
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('compact width: a full-width widget moves up to first; the first one stops', async () => {
    withWidth(390)
    const user = setupUser()
    const onChange = vi.fn()
    // Where the test above leaves the stack: Numbers, the full-width Visits, then Orders
    const stacked: PageLayout = {
      ...DEFAULT,
      items: [
        { id: 'numbers', type: 'demo.numbers', x: 0, y: 0, w: 6, h: 2 },
        { id: 'more', type: 'demo.numbers', x: 0, y: 2, w: 12, h: 2, config: { label: 'Visits' } },
        { id: 'orders', type: 'demo.orders', x: 0, y: 4, w: 6, h: 3 },
      ],
    }
    render(<Harness initial={stacked} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    expect(cellIds()).toEqual(['numbers', 'more', 'orders'])
    await arrangeIn(user, 'more', 'Numbers: Visits', 'Move up')
    expect(status()).toHaveTextContent('Moved Numbers: Visits up: now first of 3.')
    expect(cellIds()).toEqual(['more', 'numbers', 'orders'])
    await arrangeIn(user, 'more', 'Numbers: Visits', 'Move up')
    expect(status()).toHaveTextContent("Numbers: Visits can't move up any further.")
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('medium width: no drag handle (the cells flow, a drag has nowhere exact to land); the Arrange menu announces width', async () => {
    withWidth(700)
    const user = setupUser()
    render(<Harness />)
    expect(screen.getByTestId('test.dash.grid')).toHaveAttribute('data-columns', '8')
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    expect(screen.queryByTestId('test.dash.widget.orders.handle')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Move Orders/ })).toBeNull()
    expect(screen.getByTestId('test.dash.instructions')).toHaveTextContent('Use a widget’s Arrange menu to move it or change its size.')
    await user.click(screen.getByRole('button', { name: 'Arrange Orders' }))
    for (const name of ['Move up', 'Move down', 'Move left', 'Move right', 'Wider', 'Narrower', 'Taller', 'Shorter']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Wider' }))
    // 7 of 12 columns on the wide grid shows as 5 of the 8 medium columns: the width the user sees
    expect(status()).toHaveTextContent('Made Orders wider: now first of 3, 5 of 8 columns wide, 3 rows tall.')
    expect(screen.getByRole('button', { name: 'Arrange Orders' })).toHaveFocus()
  })
})

describe('Widget', () => {
  it('loading, empty and error states in place of the content', async () => {
    const retry = vi.fn()
    const user = setupUser()
    render(
      <>
        <Widget title="Jobs" state="loading" testId="test.w1" />
        <Widget title="Notes" state="empty" emptyText="Notes on previews show here." testId="test.w2" />
        <Widget title="Numbers" state="error" error={{ reason: 'The stats file is missing.', onRetry: retry }} testId="test.w3" />
        <Widget title="Ready" sub="3" testId="test.w4"><p>Content</p></Widget>
      </>,
    )
    expect(screen.getByTestId('test.w1')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.w2')).toHaveTextContent('Nothing here yet')
    expect(screen.getByTestId('test.w3')).toHaveTextContent('The stats file is missing.')
    await user.click(screen.getByRole('button', { name: /Try again/ }))
    expect(retry).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Ready' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })
})

// Registry type ids and layout instance ids that the registry and the layout schema accept but the test-ID scheme does
// not (a digit first, a dotted digit segment): keyedTid escapes them, so the Add menu and the cells render instead of
// throwing outside production. addItem names an instance after the type's last segment: 'sales.24h' gives '24h'.
const keyedRegistry = createWidgetRegistry([
  defineWidget({
    id: 'sales.24h',
    title: 'Day totals',
    description: 'The last 24 hours.',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 3, h: 1 },
    maxSize: { w: 12, h: 4 },
    render: () => <Widget title="Day totals"><p>12 sales</p></Widget>,
  }),
  defineWidget({
    id: '2fa.status',
    title: 'Two-step sign-in',
    description: 'Who has it turned on.',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 3, h: 1 },
    maxSize: { w: 12, h: 4 },
    render: () => <Widget title="Two-step sign-in"><p>9 of 10</p></Widget>,
  }),
])

const EMPTY: PageLayout = { version: 1, page: 'demo.keys', columns: { compact: 4, medium: 8, expanded: 12 }, items: [] }

function KeyedHarness() {
  const [layout, setLayout] = useState(EMPTY)
  return <WidgetGrid layout={layout} defaultLayout={EMPTY} registry={keyedRegistry} label="Keyed widgets" testId="test.keys" onLayoutChange={(l) => setLayout(l)} />
}

describe('WidgetGrid with type and instance ids off the test-ID scheme', () => {
  it("adds and renders a widget of type 'sales.24h' and one of '2fa.status', each with an escaped key", async () => {
    withWidth(1366)
    const user = setupUser()
    render(<KeyedHarness />)
    await user.click(screen.getByRole('button', { name: 'Edit layout' }))
    await user.click(screen.getByRole('button', { name: 'Add widget' }))
    expect(screen.getAllByTestId(/^test\.keys\.add\./).map((el) => el.getAttribute('data-testid'))).toEqual(['test.keys.add.k0salesqd24h', 'test.keys.add.k02faqdstatus'])
    await user.click(screen.getByRole('button', { name: 'Add Day totals' }))
    await user.click(screen.getByRole('button', { name: 'Add widget' }))
    await user.click(screen.getByRole('button', { name: 'Add Two-step sign-in' }))
    expect(screen.getByTestId('test.keys.widget.k024h')).toHaveAttribute('data-key', '24h')
    expect(screen.getByTestId('test.keys.widget.status')).toHaveAttribute('data-key', 'status')
    expect(screen.getByTestId('test.keys.widget.k024h.card')).toHaveTextContent('12 sales')
    expect(screen.getByTestId('test.keys.widget.k024h.remove')).toBeInTheDocument()
  })
})

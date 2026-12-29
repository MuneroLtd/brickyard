import { act, render, screen, waitFor, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { RouterProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Dialog } from '../Dialog'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { onPageWithKeys } from '../test/keys'
import { createToasts, ToastRegion, type Toasts } from '.'

function App({ toasts }: { readonly toasts: Toasts }) {
  return (
    <main>
      <button type="button">Save</button>
      <button type="button">Next</button>
      <ToastRegion toasts={toasts} testId="app.messages" />
    </main>
  )
}

const show = (toasts: Toasts, ...messages: Parameters<Toasts['show']>[0][]) => {
  act(() => {
    for (const m of messages) toasts.show(m)
  })
}
const region = () => screen.queryByRole('region', { name: 'Messages' })
const button = (name: string) => screen.getByRole('button', { name })

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('shows what happened, with one thing to do about it; passes axe', async () => {
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    expect(region()).toBeNull()
    expect(screen.getByTestId('app.messages')).toHaveAttribute('data-state', 'empty')
    show(toasts, { title: 'The March export is ready.', text: '214 rows.', tone: 'success', action: { label: 'Open it', href: '/exports/march' } })
    expect(region()).toHaveAttribute('data-state', 'idle')
    expect(screen.getByRole('group', { name: 'The March export is ready.' })).toHaveTextContent('214 rows.')
    expect(screen.getByRole('link', { name: 'Open it' })).toHaveAttribute('href', '/exports/march')
    show(toasts, { title: 'The April export failed.', tone: 'danger' })
    await expectNoAxeViolations()
  })

  it('never leaves by itself', async () => {
    vi.useFakeTimers()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    show(toasts, { title: 'Import done.', tone: 'success' }, { title: 'Sync failed.', tone: 'danger' })
    await act(() => vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000))
    expect(screen.getAllByRole('group')).toHaveLength(2)
  })

  it('is announced politely, a failure assertively, by regions that are in the page before it', () => {
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    const [polite, assertive] = [screen.getByRole('status'), screen.getByRole('alert')]
    show(toasts, { title: 'Import done.', tone: 'success' }, { title: 'Sync failed.', tone: 'danger' }, { title: 'A colleague joined.' })
    expect(screen.getByRole('status')).toBe(polite)
    expect(screen.getByRole('alert')).toBe(assertive)
    expect(polite).toHaveTextContent('Import done.')
    expect(polite).toHaveTextContent('A colleague joined.')
    expect(polite).not.toHaveTextContent('Sync failed.')
    expect(assertive).toHaveTextContent('Sync failed.')
    // One more message is read alone, not the whole list again.
    for (const live of [polite, assertive]) expect(live).toHaveAttribute('aria-atomic', 'false')
  })

  it('does not move focus when it arrives', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Save'))
    show(toasts, { title: 'Sync failed.', tone: 'danger' })
    expect(button('Save')).toHaveFocus()
  })

  it('F6 goes to the messages, and F6 again goes back', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Next'))
    await user.keyboard('{F6}')
    expect(button('Next')).toHaveFocus()
    show(toasts, { title: 'Import done.' })
    await user.keyboard('{F6}')
    expect(region()).toHaveFocus()
    await user.tab()
    expect(button('Close: Import done.')).toHaveFocus()
    await user.keyboard('{F6}')
    expect(button('Next')).toHaveFocus()
  })

  it('leaves F6 to the browser while there is no message, and with Ctrl, Alt or Meta', () => {
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    const press = (init: KeyboardEventInit = {}) => {
      const e = new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true, ...init })
      act(() => {
        document.body.dispatchEvent(e)
      })
      return e.defaultPrevented
    }
    expect(press()).toBe(false)
    show(toasts, { title: 'Import done.' })
    expect(press({ ctrlKey: true })).toBe(false)
    expect(press({ altKey: true })).toBe(false)
    expect(press({ metaKey: true })).toBe(false)
    expect(press()).toBe(true)
  })

  it('closing one sends focus to the next, then to the one before, then back to where it was', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Next'))
    show(toasts, { title: 'One.' }, { title: 'Two.' }, { title: 'Three.' })
    await user.keyboard('{F6}')
    // Newest first: Three, Two, One.
    act(() => button('Close: Two.').focus())
    await user.keyboard('{Enter}')
    expect(button('Close: One.')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('Close: Three.')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(region()).toBeNull()
    expect(button('Next')).toHaveFocus()
  })

  it('a press with the mouse gives focus back too; one the app closes moves focus only if it was there', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Save'))
    show(toasts, { id: 'a', title: 'One.' })
    await user.click(button('Close: One.'))
    expect(button('Save')).toHaveFocus()
    show(toasts, { id: 'a', title: 'One.' }, { id: 'b', title: 'Two.' })
    act(() => toasts.close('b'))
    expect(button('Save')).toHaveFocus()
    act(() => button('Close: One.').focus())
    act(() => toasts.close('a'))
    expect(button('Save')).toHaveFocus()
  })

  it('Close all is there once there is more than one', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Save'))
    show(toasts, { title: 'One.' })
    expect(screen.queryByRole('button', { name: 'Close all' })).toBeNull()
    show(toasts, { title: 'Two.' })
    await user.click(button('Close all'))
    expect(region()).toBeNull()
    expect(button('Save')).toHaveFocus()
  })

  it('the next message of the same work takes the place of its last one, is announced again, and keeps focus', () => {
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    show(toasts, { id: 'export', title: 'Export failed.', tone: 'danger' })
    const first = screen.getByRole('group')
    act(() => button('Close: Export failed.').focus())
    show(toasts, { id: 'export', title: 'Export failed.', tone: 'danger' })
    expect(screen.getAllByRole('group')).toHaveLength(1)
    // A new element: a live region reads what is added to it.
    expect(screen.getByRole('group')).not.toBe(first)
    expect(button('Close: Export failed.')).toHaveFocus()
    show(toasts, { id: 'export', title: 'Export ready.', tone: 'success' })
    expect(within(screen.getByRole('status')).getByRole('group', { name: 'Export ready.' })).toBeInTheDocument()
    expect(button('Close: Export ready.')).toHaveFocus()
  })

  it('an action closes the message, gives focus back, then runs', async () => {
    const user = setupUser()
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    await user.click(button('Save'))
    const onPress = vi.fn(() => {
      expect(region()).toBeNull()
      expect(button('Save')).toHaveFocus()
    })
    show(toasts, { title: 'Note archived.', action: { label: 'Undo', onPress } })
    await user.click(button('Undo'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('a link the app’s router follows closes the message; one opened in a new tab leaves it', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    const toasts = createToasts()
    render(
      <RouterProvider navigate={navigate}>
        <App toasts={toasts} />
      </RouterProvider>,
    )
    show(toasts, { title: 'Export ready.', action: { label: 'Open it', href: '/exports' } })
    const link = screen.getByRole('link', { name: 'Open it' })
    await user.keyboard('{Control>}')
    await user.click(link)
    await user.keyboard('{/Control}')
    await act(() => new Promise((done) => setTimeout(done, 20)))
    expect(navigate).not.toHaveBeenCalled()
    expect(region()).not.toBeNull()
    await user.click(link)
    expect(navigate.mock.calls[0]?.[0]).toBe('/exports')
    await waitFor(() => expect(region()).toBeNull())
  })

  it('moves to the other edge when it would cover the focused element', () => {
    const toasts = createToasts()
    render(<App toasts={toasts} />)
    const root = screen.getByTestId('app.messages')
    vi.spyOn(root, 'getBoundingClientRect').mockImplementation(() => (root.dataset.edge === 'top' ? new DOMRect(600, 16, 320, 100) : new DOMRect(600, 700, 320, 100)))
    vi.spyOn(button('Save'), 'getBoundingClientRect').mockReturnValue(new DOMRect(610, 720, 100, 44))
    vi.spyOn(button('Next'), 'getBoundingClientRect').mockReturnValue(new DOMRect(610, 60, 100, 44))
    act(() => button('Save').focus())
    show(toasts, { title: 'Import done.' })
    expect(root.dataset.edge).toBe('top')
    act(() => button('Next').focus())
    expect(root.dataset.edge).toBe('bottom')
  })

  it('is within reach over an open dialog, and the page’s keys keep working beside it', async () => {
    const user = setupUser()
    const toasts = createToasts()
    const onMute = vi.fn()
    const { unmount } = render(onPageWithKeys(<App toasts={toasts} />, { onStop: vi.fn(), onMute }))
    show(toasts, { title: 'Import done.' })
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
    unmount()

    const onOpenChange = vi.fn()
    render(
      <>
        <App toasts={toasts} />
        <Dialog title="Rename" isOpen onOpenChange={onOpenChange}>
          <button type="button">Rename it</button>
        </Dialog>
      </>,
    )
    const inDialog = button('Rename it')
    act(() => inDialog.focus())
    expect(region()?.closest('[inert], [aria-hidden="true"]')).toBeNull()
    await user.keyboard('{F6}')
    expect(region()).toHaveFocus()
    await user.click(button('Close: Import done.'))
    expect(inDialog).toHaveFocus()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('every built-in word can be replaced', () => {
    const toasts = createToasts()
    render(<ToastRegion toasts={toasts} label="Meldungen" closeLabel="Schließen" closeAllLabel="Alle schließen" />)
    show(toasts, { title: 'Eins.' }, { title: 'Zwei.' })
    expect(screen.getByRole('region', { name: 'Meldungen' })).toBeInTheDocument()
    expect(button('Schließen: Eins.')).toBeInTheDocument()
    expect(button('Alle schließen')).toBeInTheDocument()
  })

  it('a server page has no messages', () => {
    expect(renderToString(<App toasts={createToasts()} />)).not.toContain('app.messages')
  })
})

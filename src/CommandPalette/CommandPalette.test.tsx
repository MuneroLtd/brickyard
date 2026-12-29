import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { Dialog } from '../Dialog/Dialog'
import { type KeyBindingTable, KeymapProvider, useKeyBinding } from '../Keymap'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { type CommandAction, CommandPalette, type CommandPaletteProps } from './CommandPalette'

const BINDINGS: KeyBindingTable = [
  { id: 'actions', key: 'k', shift: false, repeat: false, description: 'Search actions' },
  { id: 'new-invoice', key: 'n', shift: false, repeat: false, description: 'New invoice' },
  { id: 'export', key: 'e', shift: true, repeat: false, description: 'Export' },
  { id: 'help', key: '?', shift: true, repeat: false, description: 'Keyboard help' },
  { id: 'back', key: 'ArrowLeft', shift: true, repeat: false, description: 'The page before' },
]

const ACTIONS: readonly CommandAction[] = [
  { id: 'invoice', label: 'New invoice', binding: 'new-invoice', words: ['bill'] },
  { id: 'export', label: 'Export this month', description: 'A CSV file', binding: 'export' },
  { id: 'help', label: 'Keyboard help', binding: 'help' },
  { id: 'back', label: 'Page before', binding: 'back' },
  { id: 'theme', label: 'Change theme' },
  { id: 'close-month', label: 'Close the month', disabledReason: 'Two invoices are still open.' },
]

const dialog = () => screen.queryByRole('dialog')
const box = () => screen.getByTestId('app.actions.input')
const opener = () => screen.getByRole('button', { name: 'Actions' })
const option = (name: string) => screen.getByRole('option', { name })
const labels = () => screen.queryAllByRole('option').map((el) => el.getAttribute('data-key'))
const isGone = () => waitFor(() => expect(dialog()).toBeNull())
/** React Aria gives focus back a frame after the dialog has gone. */
const isBackOn = (el: HTMLElement) => waitFor(() => expect(el).toHaveFocus())

function NewInvoiceKey({ onKey }: { readonly onKey: () => void }) {
  useKeyBinding('new-invoice', onKey)
  return null
}

function App({ onAction = () => undefined, onKey = () => undefined, ...props }: Partial<CommandPaletteProps> & { readonly onKey?: () => void }) {
  return (
    <KeymapProvider bindings={BINDINGS}>
      <NewInvoiceKey onKey={onKey} />
      <input aria-label="Note" />
      <CommandPalette trigger={<Button>Actions</Button>} title="Search actions" shortcut="actions" actions={ACTIONS} onAction={onAction} testId="app.actions" {...props} />
    </KeymapProvider>
  )
}

describe('CommandPalette', () => {
  it('opens by its button, with focus in a box named by the title, and passes axe', async () => {
    const user = setupUser()
    render(<App />)
    expect(dialog()).toBeNull()
    await user.click(opener())
    expect(screen.getByRole('dialog', { name: 'Search actions' })).toBe(screen.getByTestId('app.actions'))
    expect(box()).toHaveFocus()
    expect(box()).toHaveAccessibleName('Search actions')
    expect(labels()).toEqual(ACTIONS.map(({ id }) => id))
    await expectNoAxeViolations()
  })

  it('Enter and Escape that end an input method composition in Safari run nothing and close nothing', async () => {
    const user = setupUser()
    const onAction = vi.fn()
    render(<App onAction={onAction} />)
    await user.click(opener())
    await user.keyboard('new{ArrowDown}')
    fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 })
    fireEvent.keyUp(box(), { key: 'Enter', keyCode: 229 })
    fireEvent.keyDown(box(), { key: 'Escape', keyCode: 229 })
    expect(onAction).not.toHaveBeenCalled()
    expect(box()).toHaveValue('new')
  })

  it('opens by its shortcut, which types nothing; not while a person types', async () => {
    const user = setupUser()
    render(<App />)
    await user.keyboard('k')
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('')
    await user.keyboard('{Escape}')
    await isGone()
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'k')
    expect(dialog()).toBeNull()
  })

  it("each action shows the keys of its binding, read from the app's table", async () => {
    const user = setupUser()
    render(<App />)
    await user.click(opener())
    expect(option('New invoice N')).toBeInTheDocument()
    expect(option('Export this month A CSV file Shift+E')).toBeInTheDocument()
    // A sign is typed with Shift on some keyboards and without on others: the sign alone says it.
    expect(option('Keyboard help ?')).toBeInTheDocument()
    expect(option('Page before Shift+Left arrow')).toBeInTheDocument()
    expect(within(option('Change theme')).queryByTestId('app.actions.keys')).toBeNull()
  })

  it('the names of the keys can be replaced', async () => {
    const user = setupUser()
    render(<App keyNames={{ Shift: 'Umschalt', ArrowLeft: 'Pfeil links' }} />)
    await user.click(opener())
    expect(option('Page before Umschalt+Pfeil links')).toBeInTheDocument()
  })

  it('without a KeymapProvider it opens by its button and shows no keys', async () => {
    const user = setupUser()
    render(
      <CommandPalette trigger={<Button>Actions</Button>} title="Search actions" shortcut="actions" actions={ACTIONS} onAction={() => undefined} testId="app.actions" />,
    )
    await user.click(opener())
    expect(option('New invoice')).toBeInTheDocument()
  })

  it("the page's shortcuts wait while it is open", async () => {
    const user = setupUser()
    const onKey = vi.fn()
    render(<App onKey={onKey} />)
    await user.click(opener())
    await user.keyboard('n')
    expect(onKey).not.toHaveBeenCalled()
    expect(box()).toHaveValue('n')
  })

  describe('Escape', () => {
    it('closes it at once, words in the box or not, and focus goes back to the button', async () => {
      const user = setupUser()
      render(<App />)
      await user.click(opener())
      await user.keyboard('inv{Escape}')
      await isGone()
      await isBackOn(opener())
      await user.click(opener())
      expect(box()).toHaveValue('')
    })

    it('opened by the shortcut: focus goes back to where it was', async () => {
      const user = setupUser()
      render(<App />)
      opener().focus()
      await user.keyboard('k')
      expect(box()).toHaveFocus()
      await user.keyboard('{Escape}')
      await isGone()
      await isBackOn(opener())
    })
  })

  describe('finding', () => {
    it('by any of its words, in any order, in its label, description or other names', async () => {
      const user = setupUser()
      render(<App />)
      await user.click(opener())
      await user.type(box(), 'MONTH exp')
      expect(labels()).toEqual(['export'])
      await user.clear(box())
      await user.type(box(), 'csv')
      expect(labels()).toEqual(['export'])
      await user.clear(box())
      await user.type(box(), 'bill')
      expect(labels()).toEqual(['invoice'])
    })

    it('the count is announced, and that nothing was found', async () => {
      const user = setupUser()
      render(<App />)
      await user.click(opener())
      const status = screen.getByTestId('app.actions.status')
      expect(status).toHaveAttribute('role', 'status')
      await waitFor(() => expect(status).toHaveTextContent('Actions found: 6'))
      await user.type(box(), 'month')
      await waitFor(() => expect(status).toHaveTextContent('Actions found: 2'))
      await user.type(box(), 'zz')
      await waitFor(() => expect(status).toHaveTextContent('No action found.'))
      expect(screen.getByTestId('app.actions.empty')).toHaveTextContent('No action found.')
      expect(screen.getByTestId('app.actions.list')).toHaveAttribute('data-state', 'empty')
      await expectNoAxeViolations()
    })
  })

  describe('running', () => {
    it('Enter runs the first match; the palette closes', async () => {
      const user = setupUser()
      const onAction = vi.fn()
      render(<App onAction={onAction} />)
      await user.click(opener())
      await user.keyboard('theme')
      expect(option('Change theme')).toHaveAttribute('data-focused')
      await user.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledExactlyOnceWith('theme')
      await isGone()
      await isBackOn(opener())
    })

    it('the arrows move while focus stays in the box', async () => {
      const user = setupUser()
      const onAction = vi.fn()
      render(<App onAction={onAction} />)
      await user.click(opener())
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(box()).toHaveFocus()
      expect(box()).toHaveAttribute('aria-activedescendant', option('Export this month A CSV file Shift+E').id)
      await user.keyboard('{ArrowUp}{Enter}')
      expect(onAction).toHaveBeenCalledExactlyOnceWith('invoice')
    })

    it('one that cannot run yet is reached by the arrows, says why, and refuses Enter and a click', async () => {
      const user = setupUser()
      const onAction = vi.fn()
      render(<App onAction={onAction} />)
      await user.click(opener())
      const off = option('Close the month Two invoices are still open.')
      expect(off).toHaveAttribute('aria-disabled', 'true')
      await user.keyboard('close{Enter}')
      expect(off).toHaveAttribute('data-focused')
      await user.click(off)
      expect(onAction).not.toHaveBeenCalled()
      expect(dialog()).not.toBeNull()
      await user.clear(box())
      await user.click(option('New invoice N'))
      expect(onAction).toHaveBeenCalledExactlyOnceWith('invoice')
      await isGone()
    })

    it('focus is back before the action runs, so a dialog that it opens gives focus back to the button', async () => {
      const user = setupUser()
      function Page() {
        const [asks, setAsks] = useState(false)
        return (
          <>
            <App onAction={() => setAsks(true)} />
            <Dialog title="Change the theme?" isOpen={asks} onOpenChange={setAsks}>
              <Button>Keep it</Button>
            </Dialog>
          </>
        )
      }
      render(<Page />)
      await user.click(opener())
      await user.keyboard('theme{Enter}')
      expect(screen.getByRole('dialog', { name: 'Change the theme?' })).toBeInTheDocument()
      await user.keyboard('{Escape}')
      await isGone()
      await isBackOn(opener())
    })

    it('Enter with nothing found, or nothing pointed at, does nothing', async () => {
      const user = setupUser()
      const onAction = vi.fn()
      render(<App onAction={onAction} />)
      await user.click(opener())
      await user.keyboard('{Enter}zzz{Enter}')
      expect(onAction).not.toHaveBeenCalled()
      expect(dialog()).not.toBeNull()
    })
  })

  it('a Close button, for a person with no Escape key', async () => {
    const user = setupUser()
    render(<App closeLabel="Schließen" />)
    await user.click(opener())
    await user.tab()
    expect(screen.getByRole('button', { name: 'Schließen' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await isGone()
  })

  it('controlled: the app opens it with no button in it, and hears it close', async () => {
    const user = setupUser()
    const onOpenChange = vi.fn()
    function Page() {
      const [isOpen, setOpen] = useState(false)
      return (
        <>
          <Button onPress={() => setOpen(true)}>Elsewhere</Button>
          <CommandPalette
            title="Search actions"
            actions={ACTIONS}
            onAction={() => undefined}
            isOpen={isOpen}
            onOpenChange={(next) => {
              onOpenChange(next)
              setOpen(next)
            }}
            testId="app.actions"
          />
        </>
      )
    }
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(box()).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    await isGone()
    await isBackOn(screen.getByRole('button', { name: 'Elsewhere' }))
  })

  it('a list too long for its place can be scrolled by keyboard on its own, and a short one adds no tab stop', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }) // jsdom has none, and measures nothing
    const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(0)
    try {
      const user = setupUser()
      const { unmount } = render(<App />)
      await user.click(opener())
      expect(screen.queryByRole('group', { name: 'Search actions' })).toBeNull()
      unmount()
      height.mockReturnValue(900)
      render(<App />)
      await user.click(opener())
      expect(screen.getByRole('group', { name: 'Search actions' })).toHaveAttribute('tabindex', '0')
      await expectNoAxeViolations(document.body)
    } finally {
      height.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('what is typed is in no id and no attribute but the box', async () => {
    const user = setupUser()
    render(<App />)
    await user.click(opener())
    await user.type(box(), 'qzjx')
    for (const el of document.querySelectorAll('*')) if (el !== box()) for (const { value } of el.attributes) expect(value).not.toContain('qzjx')
  })

  it('its words can be replaced, and the server draws its button', async () => {
    const user = setupUser()
    expect(renderToString(<App />)).toContain('Actions')
    render(<App emptyText="Nichts gefunden." foundLabel="Gefunden" placeholder="Rechnung" />)
    await user.click(opener())
    expect(box()).toHaveAttribute('placeholder', 'Rechnung')
    await waitFor(() => expect(screen.getByTestId('app.actions.status')).toHaveTextContent('Gefunden: 6'))
    await user.type(box(), 'zz')
    expect(screen.getByTestId('app.actions.empty')).toHaveTextContent('Nichts gefunden.')
  })
})

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../AppShell'
import { BrickyardProvider } from '../BrickyardProvider'
import { Form } from '../Form'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { TextField } from '../TextField'
import { SaveBar } from './SaveBar'

const noop = () => undefined

/** A page with two boxes and a server that answers when told to. */
function Settings({ onSaved = noop }: { readonly onSaved?: (data: FormData) => void }) {
  const [saved, setSaved] = useState({ name: 'Harbour', hours: '09:00' })
  const [draft, setDraft] = useState(saved)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const unsaved = [...(draft.name === saved.name ? [] : ['Shop name']), ...(draft.hours === saved.hours ? [] : ['Opening time'])]
  return (
    <>
      <Form
        id="settings"
        onSubmit={(data) => {
          onSaved(data)
          setError(undefined)
          setPending(true)
        }}
      >
        <TextField label="Shop name" name="name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
        <TextField label="Opening time" name="hours" value={draft.hours} onChange={(hours) => setDraft({ ...draft, hours })} />
      </Form>
      <SaveBar unsaved={unsaved} form="settings" isPending={pending} error={error} onDiscard={() => setDraft(saved)} testId="shop.save" />
      <button
        type="button"
        data-testid="saves"
        onClick={() => {
          setPending(false)
          setSaved(draft)
        }}
      >
        Server saves
      </button>
      <button
        type="button"
        data-testid="fails"
        onClick={() => {
          setPending(false)
          setError('The server did not answer.')
        }}
      >
        Server fails
      </button>
    </>
  )
}

/** The server's answer arrives by itself: the person's focus stays where it is. */
const server = (answer: 'saves' | 'fails') => act(() => screen.getByTestId(answer).dispatchEvent(new MouseEvent('click', { bubbles: true })))
const bar = () => screen.getByTestId('shop.save')
const status = () => screen.getByTestId('shop.save.status')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SaveBar', () => {
  it('with nothing to save it says so and offers nothing to press; passes axe', async () => {
    render(<SaveBar unsaved={[]} onSave={noop} onDiscard={noop} testId="shop.save" />)
    expect(screen.getByRole('group', { name: 'Changes' })).toBe(bar())
    expect(bar()).toHaveAttribute('data-state', 'empty')
    expect(bar()).toHaveTextContent('No unsaved changes')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(status()).toBeEmptyDOMElement()
    await expectNoAxeViolations()
  })

  it('names what is not saved, the first two and how many more', async () => {
    const { rerender } = render(<SaveBar unsaved={['Shop name']} onSave={noop} onDiscard={noop} testId="shop.save" />)
    expect(bar()).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('shop.save.unsaved')).toHaveTextContent(/^Not saved: Shop name$/)
    rerender(<SaveBar unsaved={['Shop name', 'Address', 'Phone', 'Logo']} onSave={noop} onDiscard={noop} testId="shop.save" />)
    expect(screen.getByTestId('shop.save.unsaved')).toHaveTextContent(/^Not saved: Shop name, Address and 2 more$/)
    await expectNoAxeViolations()
  })

  it('Discard asks first and names every change; Keep editing and Escape change nothing, and focus returns to Discard', async () => {
    const user = setupUser()
    const onDiscard = vi.fn()
    const all = ['Shop name', 'Address', 'Phone']
    render(<SaveBar unsaved={all} onSave={noop} onDiscard={onDiscard} testId="shop.save" />)
    const discard = screen.getByRole('button', { name: 'Discard' })
    await user.click(discard)
    const dialog = screen.getByRole('alertdialog', { name: 'Discard your changes?' })
    expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(all)
    expect(dialog).toHaveAccessibleDescription(/These go back to what was last saved:/)
    expect(within(dialog).getByRole('button', { name: 'Keep editing' })).toHaveFocus()
    await expectNoAxeViolations()
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    await waitFor(() => expect(discard).toHaveFocus())
    await user.click(discard)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(discard).toHaveFocus())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onDiscard).not.toHaveBeenCalled()
  })

  it('discarded: the boxes go back, the result is announced, and focus goes to the bar', async () => {
    const user = setupUser()
    render(<Settings />)
    const name = screen.getByRole('textbox', { name: 'Shop name' })
    await user.type(name, ' 2')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(name).toHaveValue('Harbour')
    expect(status()).toHaveAttribute('role', 'status')
    expect(status()).toHaveTextContent('Changes discarded')
    expect(bar()).toHaveAttribute('data-state', 'empty')
    await waitFor(() => expect(bar()).toHaveFocus())
    // The next change takes the result away again.
    await user.type(name, '!')
    expect(status()).toBeEmptyDOMElement()
  })

  it('Save submits the form it names; pending, neither button can be pressed; saved, it is announced and focus goes to the bar', async () => {
    const user = setupUser()
    const onSaved = vi.fn()
    render(<Settings onSaved={onSaved} />)
    await user.type(screen.getByRole('textbox', { name: 'Shop name' }), ' 2')
    const region = status()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect((onSaved.mock.calls[0]?.[0] as FormData).get('name')).toBe('Harbour 2')
    expect(bar()).toHaveAttribute('data-state', 'pending')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    await user.click(screen.getByRole('button', { name: /Saving…/ }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await expectNoAxeViolations()
    server('saves')
    expect(status()).toBe(region)
    expect(region).toHaveTextContent('Saved')
    expect(bar()).toHaveAttribute('data-state', 'success')
    expect(bar()).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('failed: the reason is announced, the changes and focus stay, and Save can be pressed again', async () => {
    const user = setupUser()
    const onSaved = vi.fn()
    render(<Settings onSaved={onSaved} />)
    const alert = screen.getByTestId('shop.save.error')
    expect(alert).toHaveAttribute('role', 'alert')
    await user.type(screen.getByRole('textbox', { name: 'Shop name' }), ' 2')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    server('fails')
    expect(alert).toHaveTextContent('The server did not answer.')
    expect(status()).toBeEmptyDOMElement()
    expect(bar()).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('shop.save.unsaved')).toHaveTextContent('Shop name')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
    await expectNoAxeViolations()
    await user.keyboard('{Enter}')
    expect(onSaved).toHaveBeenCalledTimes(2)
  })

  it('saved from the form itself, focus stays in the box', async () => {
    const user = setupUser()
    render(<Settings />)
    const name = screen.getByRole('textbox', { name: 'Shop name' })
    await user.type(name, ' 2')
    // What Enter does in a browser; user-event looks for a submit button only inside the form.
    act(() => (name as HTMLInputElement).form?.requestSubmit())
    expect(bar()).toHaveAttribute('data-state', 'pending')
    server('saves')
    expect(status()).toHaveTextContent('Saved')
    expect(name).toHaveFocus()
  })

  it('a save that ends at once is announced; a change taken back by hand is not', async () => {
    const user = setupUser()
    function Page() {
      const [saved, setSaved] = useState('a')
      const [draft, setDraft] = useState('a')
      return (
        <>
          <input aria-label="Box" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <SaveBar unsaved={draft === saved ? [] : ['Box']} onSave={() => setSaved(draft)} onDiscard={noop} testId="shop.save" />
        </>
      )
    }
    render(<Page />)
    await user.type(screen.getByRole('textbox', { name: 'Box' }), 'b')
    await user.keyboard('{Backspace}')
    expect(status()).toBeEmptyDOMElement()
    expect(bar()).toHaveTextContent('No unsaved changes')
    await user.type(screen.getByRole('textbox', { name: 'Box' }), 'b')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(status()).toHaveTextContent('Saved')
  })

  describe('says nothing when it cannot be sure', () => {
    /** One box, a Save that does what the test gives, and nothing kept by a server. */
    function One({ onSave = noop, onDiscard = noop, isPending = false, error }: { onSave?: () => void; onDiscard?: () => void; isPending?: boolean; error?: string }) {
      const [draft, setDraft] = useState('a')
      return (
        <>
          <input aria-label="Box" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <SaveBar unsaved={draft === 'a' ? [] : ['Box']} onSave={onSave} onDiscard={onDiscard} isPending={isPending} error={error} testId="shop.save" />
        </>
      )
    }
    const change = async (user: ReturnType<typeof setupUser>) => user.type(screen.getByRole('textbox', { name: 'Box' }), 'b')
    const takeBack = async (user: ReturnType<typeof setupUser>) => user.type(screen.getByRole('textbox', { name: 'Box' }), '{Backspace}')
    const saysNothing = () => {
      expect(status()).toBeEmptyDOMElement()
      expect(bar()).toHaveAttribute('data-state', 'empty')
    }

    it('the form refused the save, and the change was then taken back by hand', async () => {
      const user = setupUser()
      function Page() {
        const [name, setName] = useState('Harbour')
        return (
          <>
            <Form id="settings">
              <TextField label="Shop name" name="name" value={name} onChange={setName} isRequired />
            </Form>
            <SaveBar unsaved={name === 'Harbour' ? [] : ['Shop name']} form="settings" onDiscard={noop} testId="shop.save" />
          </>
        )
      }
      render(<Page />)
      const name = screen.getByRole('textbox', { name: 'Shop name' })
      await user.clear(name)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await user.type(name, 'Harbour')
      saysNothing()
    })

    it('the save or the discard did nothing, and the change was then taken back by hand', async () => {
      const user = setupUser()
      render(<One />)
      await change(user)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await takeBack(user)
      saysNothing()
      await change(user)
      await user.click(screen.getByRole('button', { name: 'Discard' }))
      await user.click(screen.getByRole('button', { name: 'Discard changes' }))
      await takeBack(user)
      saysNothing()
    })

    it('the save failed, the app took its error away, and the change was then taken back by hand', async () => {
      const user = setupUser()
      const { rerender } = render(<One />)
      await change(user)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      rerender(<One isPending />)
      rerender(<One error="No answer." />)
      rerender(<One />)
      expect(status()).toBeEmptyDOMElement()
      await takeBack(user)
      saysNothing()
    })

    it('the save ended with something still not saved', async () => {
      const user = setupUser()
      const { rerender } = render(<One />)
      await change(user)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      rerender(<One isPending />)
      rerender(<One />)
      expect(status()).toBeEmptyDOMElement()
      expect(bar()).toHaveAttribute('data-state', 'idle')
      await takeBack(user)
      saysNothing()
    })
  })

  it('a discard that is waited for is said as a discard; a save tried again after a failure is said as saved', () => {
    const own = { onSave: noop, onDiscard: noop, testId: 'shop.save' }
    const { rerender } = render(<SaveBar unsaved={['A']} error="No answer." {...own} />)
    rerender(<SaveBar unsaved={['A']} isPending {...own} />)
    rerender(<SaveBar unsaved={[]} {...own} />)
    expect(status()).toHaveTextContent('Saved')
    rerender(<SaveBar unsaved={['A']} {...own} />)
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    rerender(<SaveBar unsaved={['A']} isPending {...own} />)
    rerender(<SaveBar unsaved={[]} {...own} />)
    expect(status()).toHaveTextContent('Changes discarded')
  })

  it('writes the list and the count as the reader’s language does', () => {
    const names = Array.from({ length: 1236 }, (_, i) => `N${i}`)
    const { rerender } = render(
      <BrickyardProvider locale="ja">
        <SaveBar unsaved={names} onSave={noop} onDiscard={noop} testId="shop.save" />
      </BrickyardProvider>,
    )
    expect(screen.getByTestId('shop.save.unsaved')).toHaveTextContent('Not saved: N0、N1 and 1,234 more')
    rerender(
      <BrickyardProvider locale="de">
        <SaveBar unsaved={names} onSave={noop} onDiscard={noop} testId="shop.save" />
      </BrickyardProvider>,
    )
    expect(screen.getByTestId('shop.save.unsaved')).toHaveTextContent('Not saved: N0 und N1 and 1.234 more')
  })

  it("in AppShell's action bar it takes that place; elsewhere it brings its own", () => {
    const { container, unmount } = render(<SaveBar unsaved={['Name']} onSave={noop} onDiscard={noop} testId="shop.save" />)
    const own = bar().className
    expect(container.querySelector('section')).toBeNull()
    unmount()
    render(
      <AppShell actionBar={<SaveBar unsaved={['Name']} onSave={noop} onDiscard={noop} testId="shop.save" />} actionBarLabel="Save">
        Page
      </AppShell>,
    )
    expect(within(screen.getByRole('region', { name: 'Save' })).getByRole('group', { name: 'Changes' })).toBe(bar())
    expect(own.split(' ').length).toBe(bar().className.split(' ').length + 1)
  })

  it('a focused control that the bar covers is scrolled out from under it, by Tab and by script; one that is clear is left', async () => {
    const user = setupUser()
    render(
      <>
        <input aria-label="Clear" />
        <input aria-label="Covered" />
        <SaveBar unsaved={['Name']} onSave={noop} onDiscard={noop} testId="shop.save" />
      </>,
    )
    bar().style.position = 'sticky'
    const at = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top, x: 0, y: top, toJSON: noop })
    vi.spyOn(bar(), 'getBoundingClientRect').mockReturnValue(at(700, 800))
    const covered = screen.getByRole('textbox', { name: 'Covered' })
    const clear = screen.getByRole('textbox', { name: 'Clear' })
    vi.spyOn(covered, 'getBoundingClientRect').mockReturnValue(at(680, 724))
    vi.spyOn(clear, 'getBoundingClientRect').mockReturnValue(at(100, 144))
    const margins: string[] = []
    const scrolled = vi.fn(function (this: HTMLElement) {
      margins.push(this.style.scrollMarginBottom)
    })
    covered.scrollIntoView = scrolled
    clear.scrollIntoView = scrolled
    await user.tab()
    expect(clear).toHaveFocus()
    await user.tab()
    expect(covered).toHaveFocus()
    await waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1))
    expect(scrolled.mock.contexts).toEqual([covered])
    expect(parseFloat(margins[0]!)).toBeGreaterThanOrEqual(100)
    expect(covered.style.scrollMarginBottom).toBe('')
    act(() => clear.focus())
    act(() => covered.focus())
    await waitFor(() => expect(scrolled).toHaveBeenCalledTimes(2))
  })

  it('every word it says itself can be replaced', async () => {
    const user = setupUser()
    const words = {
      name: 'Änderungen',
      unsaved: 'Nicht gesichert:',
      more: (n: number) => `und ${n} weitere`,
      nothing: 'Nichts zu sichern',
      save: 'Sichern',
      saving: 'Wird gesichert…',
      discard: 'Verwerfen',
      saved: 'Gesichert',
      discarded: 'Verworfen',
      question: 'Änderungen verwerfen?',
      consequence: 'Das wird zurückgesetzt:',
      keep: 'Weiter bearbeiten',
      confirm: 'Alles verwerfen',
    }
    const own = { onSave: noop, onDiscard: noop, words, testId: 'shop.save' }
    const { rerender } = render(<SaveBar unsaved={['A', 'B', 'C']} {...own} />)
    expect(bar()).toHaveAccessibleName('Änderungen')
    expect(bar().textContent).toBe('Nicht gesichert: A, B und 1 weitereVerwerfenSichern')
    await user.click(screen.getByRole('button', { name: 'Verwerfen' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Änderungen verwerfen?' })
    expect(dialog.textContent).toBe('Änderungen verwerfen?Das wird zurückgesetzt:ABCWeiter bearbeitenAlles verwerfen')
    await user.click(screen.getByRole('button', { name: 'Alles verwerfen' }))
    rerender(<SaveBar unsaved={[]} {...own} />)
    expect(status()).toHaveTextContent('Verworfen')
    rerender(<SaveBar unsaved={['A']} isPending {...own} />)
    expect(await screen.findByRole('button', { name: /Wird gesichert…/ })).toBeInTheDocument()
    rerender(<SaveBar unsaved={[]} {...own} />)
    expect(status()).toHaveTextContent('Gesichert')
  })
})

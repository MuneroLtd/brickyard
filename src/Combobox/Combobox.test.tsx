import { fireEvent, act, render, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { LoadFailure } from '../EmptyState'
import { FieldGroup } from '../FieldGroup/FieldGroup'
import { Form } from '../Form/Form'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { Combobox, type ComboboxProps } from './Combobox'

const PEOPLE = [
  { id: 'ada', label: 'Ada Lovelace', description: 'Finance' },
  { id: 'alan', label: 'Alan Turing' },
  { id: 'grace', label: 'Grace Hopper' },
  { id: 'old', label: 'Old account', isDisabled: true },
]

const box = () => screen.getByRole('combobox', { name: 'Assignee' })
const shown = () => screen.queryAllByTestId('task.assignee.option').map((o) => o.getAttribute('data-key'))
const field = () => screen.getByTestId('task.assignee')
const list = () => screen.findByTestId('task.assignee.list')
const closed = () => waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())

function Assignee(props: Partial<ComboboxProps>) {
  return <Combobox label="Assignee" options={PEOPLE} testId="task.assignee" {...props} />
}

/** What React Aria's own live region has said since the last look. */
const spoken = () => [...document.querySelectorAll('[data-live-announcer]')].map((el) => el.textContent).join(' ')

describe('Combobox', () => {
  it('a text box named by its label, with a hint, a button for the list and parts; passes axe, closed and open', async () => {
    const user = setupUser()
    render(<Assignee description="Who packs it." />)
    expect(box()).toBe(screen.getByTestId('task.assignee.input'))
    expect(box()).toHaveAccessibleDescription('Who packs it.')
    expect(box()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByTestId('task.assignee.label')).toHaveTextContent('Assignee')
    expect(field()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
    await user.click(screen.getByRole('button', { name: /Assignee/ }))
    expect(await list()).toHaveAttribute('data-state', 'idle')
    expect(box()).toHaveFocus()
    expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
    await expectNoAxeViolations()
  })

  it('typing filters, and the count is announced', async () => {
    const user = setupUser()
    render(<Assignee />)
    await user.type(box(), 'al')
    await list()
    expect(shown()).toEqual(['alan'])
    await waitFor(() => expect(spoken()).toContain('1 option available'))
    await user.clear(box())
    await user.type(box(), 'a')
    expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
    await waitFor(() => expect(spoken()).toContain('4 options available'))
  })

  it('is brought into view as it takes focus from the keyboard, not on a press, wherever the press ends', async () => {
    const user = setupUser()
    const reveal = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
    const revealed = () => reveal.mock.contexts.filter((el) => el === box()).length
    try {
      render(<Assignee />)
      await user.tab()
      expect(box()).toHaveFocus()
      expect(revealed()).toBe(1)
      expect(reveal).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      act(() => box().blur())
      fireEvent.pointerDown(box())
      act(() => box().focus())
      expect(revealed()).toBe(1)
      fireEvent.pointerUp(document.body)
      act(() => box().blur())
      act(() => box().focus())
      expect(revealed()).toBe(2)
    } finally {
      reveal.mockRestore()
    }
  })

  it('keyboard: Down opens, arrows move while focus stays in the box, Enter chooses', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee onChange={onChange} />)
    await user.tab()
    expect(box()).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    await list()
    await user.keyboard('{ArrowDown}')
    const alan = screen.getByRole('option', { name: 'Alan Turing' })
    expect(box()).toHaveFocus()
    expect(box()).toHaveAttribute('aria-activedescendant', alan.id)
    await user.keyboard('{ArrowUp}{Enter}')
    await closed()
    expect(onChange).toHaveBeenCalledExactlyOnceWith('ada')
    expect(box()).toHaveValue('Ada Lovelace')
    expect(box()).toHaveFocus()
    // Opened again it shows every option, at the chosen one.
    await user.keyboard('{ArrowDown}')
    await list()
    expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
    expect(screen.getByRole('option', { name: 'Ada Lovelace Finance' })).toHaveAttribute('aria-selected', 'true')
    expect(box()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Ada Lovelace Finance' }).id)
  })

  it('keyboard: Up opens the list at its last option', async () => {
    const user = setupUser()
    render(<Assignee />)
    await user.click(box())
    await user.keyboard('{ArrowUp}')
    await list()
    expect(box()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Grace Hopper' }).id)
  })

  it('keyboard: Tab chooses the option the arrows are on and moves on', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee onChange={onChange} />)
    await user.type(box(), 'gr')
    await user.keyboard('{ArrowDown}{Tab}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('grace')
    await waitFor(() => expect(box()).toHaveValue('Grace Hopper'))
    expect(box()).not.toHaveFocus()
  })

  it('Escape closes the list and keeps the words, then clears them and the choice, then is the page’s', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const outer = vi.fn()
    render(
      <div onKeyDown={(e) => e.key === 'Escape' && outer()}>
        <Assignee defaultValue="ada" onChange={onChange} />
      </div>,
    )
    await user.clear(box())
    expect(onChange).toHaveBeenLastCalledWith(null)
    await user.type(box(), 'al')
    await list()
    await user.keyboard('{Escape}')
    await closed()
    expect(box()).toHaveValue('al')
    await user.keyboard('{Escape}')
    expect(box()).toHaveValue('')
    await act(async () => {})
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(outer).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(outer).toHaveBeenCalledTimes(1)
  })

  it('Escape with a choice made: closes, then clears the choice', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee defaultValue="ada" onChange={onChange} />)
    await user.click(box())
    await user.keyboard('{ArrowDown}')
    await list()
    await user.keyboard('{Escape}')
    await closed()
    expect(box()).toHaveValue('Ada Lovelace')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(box()).toHaveValue('')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('the clear button empties the box, keeps focus in it, opens nothing and is not a tab stop', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee defaultValue="ada" onChange={onChange} />)
    const clear = screen.getByTestId('task.assignee.clear')
    expect(clear).toHaveAccessibleName('Clear Assignee')
    await user.click(clear)
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
    expect(screen.queryByTestId('task.assignee.clear')).toBeNull()
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.type(box(), 'x')
    await user.keyboard('{Escape}')
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('words that are no choice go when the box is left; the choice made before stays', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee defaultValue="ada" onChange={onChange} />)
    await user.type(box(), 'zzz')
    await user.tab()
    expect(box()).toHaveValue('Ada Lovelace')
    expect(onChange).not.toHaveBeenCalled()
  })

  describe('loading, nothing found and failed read differently', () => {
    it('nothing found: says so in the list, and aloud', async () => {
      const user = setupUser()
      render(<Assignee emptyText="Nobody has that name." />)
      await user.type(box(), 'zz')
      expect(await list()).toHaveAttribute('data-state', 'empty')
      expect(screen.getByTestId('task.assignee.empty')).toHaveTextContent('Nobody has that name.')
      await waitFor(() => expect(screen.getByTestId('task.assignee.status')).toHaveTextContent('Nobody has that name.'))
      await expectNoAxeViolations()
    })

    it('loading: says so in the list, and aloud', async () => {
      const user = setupUser()
      render(<Assignee options={[]} filter="none" isBusy loadingText="Looking for people…" />)
      expect(field()).toHaveAttribute('data-state', 'loading')
      await user.type(box(), 'a')
      expect(await list()).toHaveAttribute('data-state', 'loading')
      expect(screen.getByTestId('task.assignee.loading')).toHaveTextContent('Looking for people…')
      expect(screen.queryByTestId('task.assignee.empty')).toBeNull()
      await waitFor(() => expect(screen.getByTestId('task.assignee.status')).toHaveTextContent('Looking for people…'))
      await expectNoAxeViolations()
    })

    it('failed: closes the list and says so under the box, where Tab reaches Try again', async () => {
      const user = setupUser()
      const onRetry = vi.fn()
      const failure = <LoadFailure title="The people could not be loaded." onRetry={onRetry} />
      const { rerender } = render(<Assignee filter="none" />)
      await user.type(box(), 'a')
      await list()
      rerender(<Assignee filter="none" error={failure} />)
      await closed()
      expect(field()).toHaveAttribute('data-state', 'error')
      expect(screen.getByTestId('task.assignee.failure')).toHaveTextContent('The people could not be loaded.')
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The people could not be loaded.'))
      await user.tab()
      const again = screen.getByRole('button', { name: 'Try again' })
      expect(again).toHaveFocus()
      // The words are what Try again looks for, so they stay.
      expect(box()).toHaveValue('a')
      await user.keyboard('{Enter}')
      expect(onRetry).toHaveBeenCalledTimes(1)
      await expectNoAxeViolations()
      // The load works: the button goes, focus is back in the box, and the list shows what was found.
      rerender(<Assignee filter="none" />)
      expect(box()).toHaveFocus()
      await list()
      expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
      // The box knows it has focus: the list goes on answering the keyboard.
      await user.keyboard('{ArrowDown}{Enter}')
      expect(box()).toHaveValue('Ada Lovelace')
    })

    it('failed: leaving Try again for the rest of the page settles the box', async () => {
      const user = setupUser()
      render(<Assignee filter="none" defaultValue="ada" error={<LoadFailure onRetry={() => undefined} />} />)
      await user.type(box(), 'x')
      await user.tab()
      expect(box()).toHaveValue('Ada Lovelacex')
      await user.tab()
      expect(box()).toHaveValue('Ada Lovelace')
    })

    it('an error that is false is no failure', () => {
      render(<Assignee error={false} />)
      expect(field()).toHaveAttribute('data-state', 'idle')
      expect(screen.queryByTestId('task.assignee.failure')).toBeNull()
    })
  })

  describe('filter="none": the app filters', () => {
    it('shows the options as they come, and keeps them on screen while new ones load', async () => {
      const user = setupUser()
      const onInputChange = vi.fn()
      const { rerender } = render(<Assignee filter="none" onInputChange={onInputChange} />)
      await user.type(box(), 'x')
      await list()
      expect(onInputChange).toHaveBeenLastCalledWith('x')
      expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
      rerender(<Assignee filter="none" isBusy />)
      expect(shown()).toEqual(['ada', 'alan', 'grace', 'old'])
      expect(await list()).toHaveAttribute('data-refreshing')
      rerender(<Assignee filter="none" options={[{ id: 'xia', label: 'Xia Li' }]} />)
      expect(shown()).toEqual(['xia'])
    })

    it('says nothing about nothing found before anything is typed', async () => {
      const user = setupUser()
      render(<Assignee filter="none" options={[]} />)
      await user.click(box())
      await user.keyboard('{ArrowDown}')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('a choice keeps its words when a later search no longer brings it', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      const { rerender } = render(<Assignee filter="none" defaultValue="ada" onChange={onChange} />)
      await user.type(box(), ' gr')
      rerender(<Assignee filter="none" defaultValue="ada" onChange={onChange} options={[{ id: 'grace', label: 'Grace Hopper' }]} />)
      await user.tab()
      expect(box()).toHaveValue('Ada Lovelace')
      expect(onChange).not.toHaveBeenCalled()
      await act(async () => {})
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('a choice whose option loads later shows its words then', () => {
      const { rerender } = render(<Assignee filter="none" options={[]} defaultValue="ada" />)
      expect(box()).toHaveValue('')
      rerender(<Assignee filter="none" options={PEOPLE} defaultValue="ada" />)
      expect(box()).toHaveValue('Ada Lovelace')
    })
  })

  describe('controlled', () => {
    it('value: the box follows it', async () => {
      const user = setupUser()
      function Page() {
        const [id, setId] = useState<string | null>('ada')
        return (
          <>
            <Assignee value={id} onChange={setId} />
            <button type="button" onClick={() => setId('grace')}>
              Give it to Grace
            </button>
            <output>{id ?? 'nobody'}</output>
          </>
        )
      }
      render(<Page />)
      expect(box()).toHaveValue('Ada Lovelace')
      await user.click(screen.getByRole('button', { name: 'Give it to Grace' }))
      expect(box()).toHaveValue('Grace Hopper')
      await user.clear(box())
      await user.type(box(), 'al')
      await user.click(await screen.findByRole('option', { name: 'Alan Turing' }))
      expect(box()).toHaveValue('Alan Turing')
      expect(screen.getByText('alan')).toBeInTheDocument()
    })

    it('value: a change the app refuses is not shown', async () => {
      const user = setupUser()
      render(<Assignee value="ada" onChange={() => undefined} />)
      await user.click(screen.getByTestId('task.assignee.open'))
      await user.click(await screen.findByRole('option', { name: 'Grace Hopper' }))
      await user.tab()
      expect(box()).toHaveValue('Ada Lovelace')
    })

    it('inputValue: the app hears every change of the words, a choice’s too', async () => {
      const user = setupUser()
      const heard = vi.fn()
      function Page() {
        const [text, setText] = useState('')
        return (
          <Assignee
            inputValue={text}
            onInputChange={(next) => {
              heard(next)
              setText(next)
            }}
          />
        )
      }
      render(<Page />)
      await user.type(box(), 'gr')
      await user.click(await screen.findByRole('option', { name: 'Grace Hopper' }))
      expect(heard.mock.calls.map(([text]) => text as string)).toEqual(['g', 'gr', 'Grace Hopper'])
      expect(box()).toHaveValue('Grace Hopper')
    })
  })

  describe('in a form', () => {
    const submitted = (form: HTMLFormElement) => Object.fromEntries(new FormData(form))

    it('submits the id under its name; choosing with Enter does not submit, and Enter on the closed box does', async () => {
      const user = setupUser()
      const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        return submitted(e.currentTarget)
      })
      render(
        <form onSubmit={onSubmit}>
          <Assignee name="assignee" />
          <button type="submit">Save</button>
        </form>,
      )
      await user.type(box(), 'gr')
      await user.keyboard('{ArrowDown}{Enter}')
      await closed()
      expect(onSubmit).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(onSubmit).toHaveReturnedWith({ assignee: 'grace' })
    })

    it('a reset calls onChange once, also when the app keeps the choice', async () => {
      const user = setupUser()
      const own = vi.fn()
      const kept = vi.fn()
      const page = (value: string) => (
        <form data-testid="form">
          <Assignee defaultValue="ada" onChange={own} />
          <Combobox label="Reviewer" options={PEOPLE} value={value} onChange={kept} />
        </form>
      )
      const { rerender } = render(page('ada'))
      rerender(page('grace'))
      await user.clear(box())
      await user.type(box(), 'gr{ArrowDown}{Enter}')
      own.mockClear()
      act(() => screen.getByTestId<HTMLFormElement>('form').reset())
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)))
      expect(own.mock.calls).toEqual([['ada']])
      expect(kept.mock.calls).toEqual([['ada']])
    })

    it('a reset brings the first choice back', async () => {
      const user = setupUser()
      render(
        <form data-testid="form">
          <Assignee name="assignee" defaultValue="ada" />
          <button type="reset">Undo</button>
        </form>,
      )
      await user.clear(box())
      await user.type(box(), 'gr')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(box()).toHaveValue('Grace Hopper')
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      await waitFor(() => expect(box()).toHaveValue('Ada Lovelace'))
      expect(submitted(screen.getByTestId('form'))).toEqual({ assignee: 'ada' })
    })

    it('required: a submit with no choice is refused in words, and the summary leads to the box', async () => {
      const user = setupUser()
      const onSubmit = vi.fn()
      render(
        <Form onSubmit={onSubmit}>
          <Assignee name="assignee" isRequired errorMessage="Choose who packs it." />
          <Button type="submit">Save</Button>
        </Form>,
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('task.assignee.error')).toHaveTextContent('Choose who packs it.')
      expect(field()).toHaveAttribute('data-state', 'error')
      expect(box()).toHaveAttribute('aria-invalid', 'true')
      await user.click(screen.getByRole('link', { name: 'Choose who packs it.' }))
      expect(box()).toHaveFocus()
    })
  })

  describe('a choice that is in no options yet, so the box is empty', () => {
    const submitted = (form: HTMLElement) => Object.fromEntries(new FormData(form as HTMLFormElement))
    const Page = ({ onSubmit, ...props }: Partial<ComboboxProps> & { onSubmit?: () => void }) => (
      <form
        data-testid="form"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.()
        }}
      >
        <Assignee name="assignee" filter="none" defaultValue="ada" {...props} />
        <button type="submit">Save</button>
        <button type="reset">Undo</button>
      </form>
    )

    it('is not submitted, and does not answer a required field', async () => {
      const user = setupUser()
      const onSubmit = vi.fn()
      const { rerender } = render(<Page options={[]} isRequired onSubmit={onSubmit} />)
      expect(box()).toHaveValue('')
      expect(submitted(screen.getByTestId('form'))).toEqual({ assignee: '' })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onSubmit).not.toHaveBeenCalled()
      rerender(<Page isRequired onSubmit={onSubmit} />)
      expect(box()).toHaveValue('Ada Lovelace')
      expect(submitted(screen.getByTestId('form'))).toEqual({ assignee: 'ada' })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('is not taken from the app by a visit, by words that are no choice, or by a reset', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      const { rerender } = render(<Page options={[]} onChange={onChange} />)
      await user.click(box())
      await user.tab()
      await user.type(box(), 'x')
      await user.tab()
      expect(box()).toHaveValue('')
      await user.type(box(), 'x')
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset())
      expect(box()).toHaveValue('')
      expect(onChange).not.toHaveBeenCalled()
      rerender(<Page onChange={onChange} />)
      expect(box()).toHaveValue('Ada Lovelace')
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(onChange).not.toHaveBeenCalled()
      expect(box()).toHaveValue('Ada Lovelace')
    })

    it('goes when words of their own are typed over it', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Page options={[]} allowsCustomValue onChange={onChange} />)
      await user.type(box(), 'Mary Jackson')
      await user.tab()
      expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
      expect(submitted(screen.getByTestId('form'))).toEqual({ assignee: 'Mary Jackson' })
    })
  })

  describe('valueLabel: the words of a choice whose option is not loaded', () => {
    const submitted = () => Object.fromEntries(new FormData(screen.getByTestId<HTMLFormElement>('form')))
    const Page = (props: Partial<ComboboxProps>) => (
      <form data-testid="form" onSubmit={(e) => e.preventDefault()}>
        <Assignee name="assignee" filter="none" valueLabel="Ada L." {...props} />
        <button type="reset">Undo</button>
      </form>
    )

    it('are in the box; the choice is submitted and answers a required field; the option’s own words win once it comes', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      const { rerender } = render(<Page options={[]} defaultValue="ada" isRequired onChange={onChange} />)
      expect(box()).toHaveValue('Ada L.')
      expect(submitted()).toEqual({ assignee: 'ada' })
      expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(true)
      await user.click(box())
      await user.tab()
      await user.type(box(), 'x')
      await user.tab()
      expect(box()).toHaveValue('Ada L.')
      expect(onChange).not.toHaveBeenCalled()
      rerender(<Page defaultValue="ada" isRequired onChange={onChange} />)
      expect(box()).toHaveValue('Ada Lovelace')
      rerender(<Page options={[]} defaultValue="ada" isRequired onChange={onChange} />)
      expect(box()).toHaveValue('Ada Lovelace')
    })

    it('are only for the value given: another choice has its own, clearing leaves none, and a reset brings them back', async () => {
      const user = setupUser()
      render(<Page options={PEOPLE.slice(1)} defaultValue="ada" />)
      await user.clear(box())
      expect(submitted()).toEqual({ assignee: '' })
      await user.type(box(), 'gr{ArrowDown}{ArrowDown}{Enter}')
      expect(box()).toHaveValue('Grace Hopper')
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(box()).toHaveValue('Ada L.')
      expect(submitted()).toEqual({ assignee: 'ada' })
    })

    it('follow a controlled value, and are nothing without one', () => {
      const { rerender } = render(<Page options={[]} value="ada" />)
      expect(box()).toHaveValue('Ada L.')
      rerender(<Page options={[]} value="grace" valueLabel="Grace H." />)
      expect(box()).toHaveValue('Grace H.')
      expect(submitted()).toEqual({ assignee: 'grace' })
      rerender(<Page options={[]} value={null} />)
      expect(box()).toHaveValue('')
    })

    it('the server draws them', () => {
      expect(renderToString(<Page options={[]} defaultValue="ada" />)).toContain('Ada L.')
    })
  })

  it('Enter that ends an input method composition in Safari chooses nothing', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee onChange={onChange} />)
    await user.type(box(), 'gr{ArrowDown}')
    fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 })
    fireEvent.keyDown(box(), { key: 'Escape', keyCode: 229 })
    expect(onChange).not.toHaveBeenCalled()
    expect(box()).toHaveValue('gr')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('outside its form, joined to it by `form`: the form checks it and resets it', async () => {
    const user = setupUser()
    const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => e.preventDefault())
    render(
      <>
        <form id="task" onSubmit={onSubmit}>
          <button type="submit">Save</button>
          <button type="reset">Undo</button>
        </form>
        <Assignee form="task" name="assignee" isRequired />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.type(box(), 'gr{ArrowDown}{Enter}')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(box()).toHaveValue(''))
  })

  describe('allowsCustomValue', () => {
    it('keeps and submits the words typed; onChange gives an id or null', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(
        <form data-testid="form">
          <Assignee name="assignee" allowsCustomValue defaultValue="ada" onChange={onChange} />
        </form>,
      )
      await user.clear(box())
      await user.type(box(), 'Mary Jackson')
      await user.tab()
      expect(box()).toHaveValue('Mary Jackson')
      expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
      expect(Object.fromEntries(new FormData(screen.getByTestId('form')))).toEqual({ assignee: 'Mary Jackson' })
    })

    it('a choice is kept when the box is left, though its option is no longer there', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      const { rerender } = render(<Assignee allowsCustomValue filter="none" defaultValue="ada" onChange={onChange} />)
      rerender(<Assignee allowsCustomValue filter="none" defaultValue="ada" onChange={onChange} options={[]} />)
      await user.click(box())
      await user.tab()
      expect(box()).toHaveValue('Ada Lovelace')
      expect(onChange).not.toHaveBeenCalled()
    })

    it('starts with words of its own', () => {
      render(<Assignee allowsCustomValue defaultInputValue="Mary Jackson" />)
      expect(box()).toHaveValue('Mary Jackson')
    })
  })

  it('an option is named by all it shows, and only its label goes in the box', async () => {
    const user = setupUser()
    render(<Assignee />)
    await user.type(box(), 'finance')
    expect(shown()).toEqual([])
    await user.clear(box())
    await user.type(box(), 'ada')
    await user.click(await screen.findByRole('option', { name: 'Ada Lovelace Finance' }))
    expect(box()).toHaveValue('Ada Lovelace')
  })

  it('the page scrolling closes the list and leaves the words, which the next key goes on from', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const onInputChange = vi.fn()
    render(<Assignee onChange={onChange} onInputChange={onInputChange} />)
    await user.type(box(), 'gr')
    await list()
    fireEvent.scroll(document)
    await closed()
    expect(box()).toHaveValue('gr')
    expect(onChange).not.toHaveBeenCalled()
    expect(onInputChange).toHaveBeenLastCalledWith('gr')
    await user.keyboard('a')
    await list()
    expect(shown()).toEqual(['grace'])
    // Leaving the box still settles it: the words are no option.
    fireEvent.scroll(document)
    await closed()
    await user.tab()
    expect(box()).toHaveValue('')
  })

  it('in a disabled FieldGroup it is disabled and says so', () => {
    render(
      <FieldGroup label="Order" isDisabled>
        <Assignee defaultValue="ada" />
      </FieldGroup>,
    )
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(box()).toBeDisabled()
    expect(screen.queryByTestId('task.assignee.clear')).toBeNull()
  })

  it('a disabled option cannot be chosen', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Assignee onChange={onChange} />)
    await user.type(box(), 'old')
    const old = await screen.findByRole('option', { name: 'Old account' })
    expect(old).toHaveAttribute('aria-disabled', 'true')
    await user.click(old)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('read-only keeps its words and has no buttons; disabled says so', async () => {
    const user = setupUser()
    const { rerender } = render(<Assignee defaultValue="ada" isReadOnly />)
    expect(box()).toHaveAttribute('readonly')
    expect(box()).toHaveValue('Ada Lovelace')
    expect(screen.queryByRole('button')).toBeNull()
    expect(field()).toHaveAttribute('data-readonly')
    await user.click(box())
    await user.keyboard('{ArrowDown}{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(box()).toHaveValue('Ada Lovelace')
    await expectNoAxeViolations()
    rerender(<Assignee defaultValue="ada" isDisabled />)
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(box()).toBeDisabled()
    expect(screen.queryByTestId('task.assignee.clear')).toBeNull()
  })

  it('has words of its own, which props replace; (optional) marks a field that is not required', async () => {
    const user = setupUser()
    const { rerender } = render(<Assignee defaultValue="ada" markOptional />)
    expect(screen.getByTestId('task.assignee.label')).toHaveTextContent('Assignee (optional)')
    rerender(<Assignee defaultValue="ada" openLabel="Liste zeigen" clearLabel="Leeren" />)
    expect(screen.getByTestId('task.assignee.open')).toHaveAccessibleName(/Liste zeigen/)
    expect(screen.getByTestId('task.assignee.clear')).toHaveAccessibleName('Leeren')
    await user.clear(box())
    await user.type(box(), 'zz')
    await list()
    expect(screen.getByTestId('task.assignee.empty')).toHaveTextContent('Nothing found.')
  })

  it('the server draws it with its choice, and the input ref is the box', () => {
    expect(renderToString(<Assignee name="assignee" defaultValue="grace" />)).toContain('Grace Hopper')
    let node: HTMLInputElement | null = null
    render(
      <Assignee
        inputRef={(el) => {
          node = el
        }}
      />,
    )
    expect(node).toBe(box())
  })

  it('what is typed is in no id and no data attribute', async () => {
    const user = setupUser()
    render(<Assignee allowsCustomValue />)
    await user.type(box(), 'qzjx')
    await user.tab()
    for (const el of document.querySelectorAll('*')) {
      for (const { name, value } of el.attributes) if (name === 'id' || name.startsWith('data-') || name.startsWith('aria-')) expect(value).not.toContain('qzjx')
    }
  })
})

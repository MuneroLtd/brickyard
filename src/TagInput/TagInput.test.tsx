import { act, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { FieldGroup } from '../FieldGroup/FieldGroup'
import { Form } from '../Form/Form'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { TagInput, type TagInputProps } from './TagInput'

const box = () => screen.getByRole('textbox', { name: 'Recipients' })
const field = () => screen.getByTestId('order.to')
const tags = () => screen.queryAllByTestId('order.to.tag')
const words = () => tags().map((tag) => tag.textContent)
const said = () => screen.getByTestId('order.to.status')
const isAddress = (text: string) => (text.includes('@') ? null : 'Type an address with an @ in it.')

function Recipients(props: Partial<TagInputProps>) {
  return <TagInput label="Recipients" testId="order.to" {...props} />
}

describe('TagInput', () => {
  it('a text box named by its label with its hint, and a named group of tags; passes axe', async () => {
    render(<Recipients description="Press Enter after each address." defaultValue={['ada@example.com', 'alan@example.com']} />)
    expect(box()).toBe(screen.getByTestId('order.to.input'))
    expect(box()).toHaveAccessibleDescription('Press Enter after each address.')
    expect(screen.getByRole('grid', { name: 'Recipients' })).toBeInTheDocument()
    expect(words()).toEqual(['ada@example.com', 'alan@example.com'])
    expect(screen.getByTestId('order.to.label')).toHaveTextContent('Recipients')
    expect(field()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  describe('adding', () => {
    it('Enter adds what is typed, empties the box, keeps focus and is announced', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients onChange={onChange} />)
      await user.type(box(), ' ada@example.com {Enter}')
      expect(onChange).toHaveBeenCalledExactlyOnceWith(['ada@example.com'])
      expect(words()).toEqual(['ada@example.com'])
      expect(box()).toHaveValue('')
      expect(box()).toHaveFocus()
      expect(said()).toHaveAttribute('role', 'status')
      expect(said()).toHaveTextContent('Added: ada@example.com.')
    })

    it('a comma adds; other separators can be named', async () => {
      const user = setupUser()
      const { unmount } = render(<Recipients />)
      await user.type(box(), 'a@x')
      await user.keyboard(',')
      expect(words()).toEqual(['a@x'])
      await user.keyboard('b')
      expect(box()).toHaveValue('b')
      unmount()
      render(<Recipients separators={[';', ' ']} />)
      await user.type(box(), 'a@x;b@x c,d')
      expect(words()).toEqual(['a@x', 'b@x'])
      expect(box()).toHaveValue('c,d')
    })

    it('pasting a list adds all of it; pasting one value only types it', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients onChange={onChange} />)
      await user.click(box())
      await user.paste('a@x, b@x\nc@x\r\n')
      expect(onChange).toHaveBeenCalledExactlyOnceWith(['a@x', 'b@x', 'c@x'])
      expect(said()).toHaveTextContent('Added: a@x, b@x, c@x.')
      await user.paste('d@x')
      expect(words()).toEqual(['a@x', 'b@x', 'c@x'])
      expect(box()).toHaveValue('d@x')
    })

    it('spaces alone, and nothing between two commas, add nothing', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients onChange={onChange} />)
      await user.type(box(), '  ,,{Enter}')
      expect(onChange).not.toHaveBeenCalled()
      expect(field()).toHaveAttribute('data-state', 'idle')
    })

    it('an input method’s Enter picks its word and adds nothing', () => {
      render(<Recipients />)
      fireEvent.change(box(), { target: { value: 'にほん' } })
      fireEvent.keyDown(box(), { key: 'Enter', isComposing: true })
      // Safari sends it once the composition is over.
      fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 })
      expect(tags()).toHaveLength(0)
      expect(box()).toHaveValue('にほん')
    })
  })

  describe('a refused value stays in the box with its reason', () => {
    it('validate: the reason is by the box, read with it and announced, until the words change', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients validate={isAddress} onChange={onChange} />)
      await user.type(box(), 'ada{Enter}')
      expect(onChange).not.toHaveBeenCalled()
      expect(box()).toHaveValue('ada')
      expect(box()).toHaveFocus()
      expect(box()).toHaveAttribute('aria-invalid', 'true')
      expect(box()).toHaveAccessibleDescription('Type an address with an @ in it.')
      expect(screen.getByTestId('order.to.error')).toHaveTextContent('Type an address with an @ in it.')
      expect(said()).toHaveTextContent('Type an address with an @ in it.')
      expect(field()).toHaveAttribute('data-state', 'error')
      await expectNoAxeViolations()
      await user.type(box(), '@x')
      expect(screen.queryByTestId('order.to.error')).toBeNull()
      expect(field()).toHaveAttribute('data-state', 'idle')
      await user.keyboard('{Enter}')
      expect(words()).toEqual(['ada@x'])
    })

    it('one already there, one too many and one too long are refused in words, which props replace', async () => {
      const user = setupUser()
      const { rerender } = render(<Recipients defaultValue={['a@x']} maxTags={2} maxTagLength={5} />)
      const error = () => screen.getByTestId('order.to.error')
      await user.type(box(), 'a@x{Enter}')
      expect(error()).toHaveTextContent('That is already in the list.')
      await user.clear(box())
      await user.type(box(), 'abcdef{Enter}')
      expect(error()).toHaveTextContent('Use 5 characters or fewer.')
      await user.clear(box())
      await user.type(box(), 'b@x{Enter}c@x{Enter}')
      expect(error()).toHaveTextContent('You can add up to 2.')
      rerender(<Recipients defaultValue={['a@x']} maxTags={2} maxTagLength={5} messages={{ tooMany: 'Höchstens 2.' }} />)
      await user.keyboard('{Enter}')
      expect(error()).toHaveTextContent('Höchstens 2.')
    })

    it('from a pasted list, the good ones are added and the others stay', async () => {
      const user = setupUser()
      render(<Recipients validate={isAddress} />)
      await user.click(box())
      await user.paste('a@x, ben, c@x, robin')
      expect(words()).toEqual(['a@x', 'c@x'])
      expect(box()).toHaveValue('ben, robin')
      expect(said()).toHaveTextContent('Added: a@x, c@x. Type an address with an @ in it.')
    })

    it('several refused ones are put right without a word or a tag, until one more is ended', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients validate={isAddress} onChange={onChange} />)
      await user.click(box())
      await user.paste('ada, ben')
      const words1 = said().firstElementChild
      await user.type(box(), '@x', { initialSelectionStart: 3, initialSelectionEnd: 3 })
      expect(box()).toHaveValue('ada@x, ben')
      expect(onChange).not.toHaveBeenCalled()
      expect(said().firstElementChild).toBe(words1)
      expect(screen.queryByTestId('order.to.error')).toBeNull()
      await user.type(box(), '@x,')
      expect(words()).toEqual(['ada@x', 'ben@x'])
      expect(box()).toHaveValue('')
    })
  })

  describe('by keyboard', () => {
    it('Backspace in the empty box moves to the last tag and does not remove it; Backspace in words deletes a letter', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients defaultValue={['a@x', 'b@x']} onChange={onChange} />)
      await user.type(box(), 'cd{Backspace}')
      expect(box()).toHaveValue('c')
      await user.keyboard('{Backspace}')
      expect(box()).toHaveFocus()
      await user.keyboard('{Backspace}')
      expect(tags()[1]).toHaveFocus()
      expect(onChange).not.toHaveBeenCalled()
    })

    it('Backspace held down to empty the box removes no tag, nor does a repeating Delete', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients defaultValue={['a@x']} onChange={onChange} />)
      await user.click(box())
      fireEvent.keyDown(box(), { key: 'Backspace', repeat: true })
      expect(box()).toHaveFocus()
      await user.keyboard('{Backspace}')
      const last = tags()[0] as HTMLElement
      expect(last).toHaveFocus()
      fireEvent.keyDown(last, { key: 'Backspace', repeat: true })
      fireEvent.keyDown(last, { key: 'Delete', repeat: true })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('Delete on a tag removes it: focus goes to the next tag, then the box, and it is announced', async () => {
      const user = setupUser()
      const onChange = vi.fn()
      render(<Recipients defaultValue={['a@x', 'b@x', 'c@x']} onChange={onChange} />)
      await user.click(box())
      await user.keyboard('{Backspace}{ArrowLeft}{ArrowLeft}')
      expect(tags()[0]).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(tags()[1]).toHaveFocus()
      await user.keyboard('{Delete}')
      expect(onChange).toHaveBeenLastCalledWith(['a@x', 'c@x'])
      expect(said()).toHaveTextContent('Removed: b@x.')
      expect(tags()[1]).toHaveTextContent('c@x')
      expect(tags()[1]).toHaveFocus()
      await user.keyboard('{Delete}')
      expect(onChange).toHaveBeenLastCalledWith(['a@x'])
      expect(box()).toHaveFocus()
      await user.keyboard('{Backspace}{Delete}')
      expect(tags()).toHaveLength(0)
      expect(box()).toHaveFocus()
    })

    it('a removal the app refuses does not move focus when the tags change later', async () => {
      const user = setupUser()
      function Page() {
        const [to, setTo] = useState<readonly string[]>(['a@x', 'b@x'])
        return (
          <>
            <Recipients value={to} onChange={() => undefined} />
            <input aria-label="Note" onChange={() => setTo(['b@x'])} />
          </>
        )
      }
      render(<Page />)
      await user.click(screen.getByRole('button', { name: 'Remove a@x' }))
      expect(words()).toEqual(['a@x', 'b@x'])
      await user.type(screen.getByRole('textbox', { name: 'Note' }), 'x')
      expect(words()).toEqual(['b@x'])
      expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus()
    })

    it('Tab goes from the tags to the box', async () => {
      const user = setupUser()
      render(<Recipients defaultValue={['a@x']} />)
      await user.tab()
      expect(tags()[0]).toHaveFocus()
      await user.tab()
      await user.tab()
      expect(box()).toHaveFocus()
    })
  })

  it('the remove button names its tag, and removes it', async () => {
    const user = setupUser()
    render(<Recipients defaultValue={['a@x', 'b@x']} />)
    await user.click(screen.getByRole('button', { name: 'Remove a@x' }))
    expect(words()).toEqual(['b@x'])
    expect(tags()[0]).toHaveFocus()
  })

  describe('in a form', () => {
    const sent = (form: HTMLFormElement) => new FormData(form).getAll('to')

    it('Enter does not submit while the box holds text; in the empty box it does, with every tag under the name', async () => {
      const user = setupUser()
      const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        return sent(e.currentTarget)
      })
      render(
        <form onSubmit={onSubmit}>
          <Recipients name="to" validate={isAddress} />
          <button type="submit">Send</button>
        </form>,
      )
      await user.type(box(), 'a@x{Enter}b@x{Enter}')
      await user.type(box(), 'nope{Enter}')
      await user.clear(box())
      await user.type(box(), ' {Enter}')
      expect(onSubmit).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(onSubmit).toHaveReturnedWith(['a@x', 'b@x'])
    })

    it('words not yet added are not lost: the submit is refused, and says so', async () => {
      const user = setupUser()
      const onSubmit = vi.fn()
      render(
        <Form onSubmit={onSubmit}>
          <Recipients name="to" defaultValue={['a@x']} />
          <Button type="submit">Send</Button>
        </Form>,
      )
      await user.type(box(), 'b@x')
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('order.to.error')).toHaveTextContent('Press Enter to add what is typed, or clear the box.')
    })

    it('a refusal shows at once in a Form too, and its summary leads to the box', async () => {
      const user = setupUser()
      render(
        <Form onSubmit={() => undefined}>
          <Recipients name="to" validate={isAddress} />
          <Button type="submit">Send</Button>
        </Form>,
      )
      await user.type(box(), 'ada{Enter}')
      expect(screen.getByTestId('order.to.error')).toHaveTextContent('Type an address with an @ in it.')
      await user.click(screen.getByRole('button', { name: 'Send' }))
      await user.click(screen.getByRole('link', { name: 'Type an address with an @ in it.' }))
      expect(box()).toHaveFocus()
    })

    it('required: none is refused in words, and one is enough', async () => {
      const user = setupUser()
      const onSubmit = vi.fn()
      render(
        <Form onSubmit={onSubmit}>
          <Recipients name="to" isRequired errorMessage="Add at least one address." />
          <Button type="submit">Send</Button>
        </Form>,
      )
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('order.to.error')).toHaveTextContent('Add at least one address.')
      await user.type(box(), 'a@x{Enter}')
      expect(screen.queryByTestId('order.to.error')).toBeNull()
      expect(box()).not.toHaveAttribute('aria-invalid')
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('a reset brings the first tags back and empties the box', async () => {
      const user = setupUser()
      render(
        <form>
          <Recipients name="to" defaultValue={['a@x']} />
          <button type="reset">Undo</button>
        </form>,
      )
      await user.type(box(), 'b@x{Enter}c')
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(words()).toEqual(['a@x'])
      expect(box()).toHaveValue('')
    })
  })

  it('a reset of a controlled field asks for the tags it began with', async () => {
    const user = setupUser()
    function Page() {
      const [to, setTo] = useState<readonly string[]>(['a@x', 'b@x'])
      return (
        <form>
          <Recipients value={to} onChange={setTo} />
          <button type="reset">Undo</button>
        </form>
      )
    }
    render(<Page />)
    await user.type(box(), 'c@x{Enter}')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(words()).toEqual(['a@x', 'b@x'])
  })

  it('outside its form, joined to it by `form`: the form checks it, submits it and resets it', async () => {
    const user = setupUser()
    const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      return new FormData(e.currentTarget).getAll('to')
    })
    render(
      <>
        <form id="order" onSubmit={onSubmit}>
          <button type="submit">Send</button>
          <button type="reset">Undo</button>
        </form>
        <Recipients form="order" name="to" isRequired />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.type(box(), 'a@x{Enter}')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveReturnedWith(['a@x'])
    await user.type(box(), 'b')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(words()).toEqual([])
    expect(box()).toHaveValue('')
  })

  it('controlled: shows what the app keeps, and a refused change is not shown', async () => {
    const user = setupUser()
    function Page() {
      const [to, setTo] = useState<readonly string[]>(['a@x'])
      return <Recipients value={to} onChange={(next) => next.length < 3 && setTo(next)} />
    }
    render(<Page />)
    await user.type(box(), 'b@x{Enter}c@x{Enter}')
    expect(words()).toEqual(['a@x', 'b@x'])
  })

  it('read-only: a paste and Enter change nothing', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Recipients defaultValue={['a@x']} isReadOnly onChange={onChange} />)
    // No person can send this to a read-only box; a script can.
    fireEvent.change(box(), { target: { value: 'c@x,' } })
    box().focus()
    fireEvent.paste(box(), { clipboardData: { getData: () => 'b@x, c@x' } })
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    expect(words()).toEqual(['a@x'])
    expect(box()).toHaveValue('')
  })

  it('read-only and disabled keep the tags and have no remove buttons', async () => {
    const { rerender } = render(<Recipients defaultValue={['a@x']} isReadOnly />)
    expect(words()).toEqual(['a@x'])
    expect(screen.queryByRole('button')).toBeNull()
    expect(box()).toHaveAttribute('readonly')
    expect(field()).toHaveAttribute('data-readonly')
    await expectNoAxeViolations()
    rerender(<Recipients defaultValue={['a@x']} isDisabled />)
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(box()).toBeDisabled()
    expect(words()).toEqual(['a@x'])
    expect(screen.getByRole('group', { name: 'Recipients' })).toHaveAttribute('aria-disabled', 'true')
    expect(document.querySelector('[tabindex="0"]')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('in a disabled FieldGroup it is disabled, says so and submits nothing', () => {
    const { container } = render(
      <FieldGroup label="Order" isDisabled>
        <Recipients name="to" defaultValue={['a@x']} />
      </FieldGroup>,
    )
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(box()).toBeDisabled()
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('input[type=hidden]')).toBeNull()
  })

  it('a tag is known by its position: its value is in no id, test ID, key or name of a class', async () => {
    const user = setupUser()
    render(<Recipients validate={isAddress} />)
    await user.type(box(), 'qzjx@x{Enter}qzjx{Enter}')
    expect(tags().map((tag) => tag.getAttribute('data-key'))).toEqual(['0'])
    for (const el of document.querySelectorAll('*')) {
      for (const { name, value } of el.attributes) if (name === 'id' || name === 'class' || name.startsWith('data-')) expect(value).not.toContain('qzjx')
    }
    expect(screen.getByTestId('order.to.error')).not.toHaveTextContent('qzjx')
  })

  it('its words can be replaced; (optional) marks a field that is not required', async () => {
    const user = setupUser()
    render(<Recipients defaultValue={['a@x']} removeLabel="Entfernen" addedLabel="Neu" removedLabel="Weg" markOptional />)
    expect(screen.getByTestId('order.to.label')).toHaveTextContent('Recipients (optional)')
    await user.type(screen.getByRole('textbox', { name: 'Recipients (optional)' }), 'b@x{Enter}')
    expect(said()).toHaveTextContent('Neu: b@x.')
    await user.click(screen.getByRole('button', { name: 'Entfernen a@x' }))
    expect(said()).toHaveTextContent('Weg: a@x.')
  })

  it('the server draws the tags and their hidden inputs, and the input ref is the box', async () => {
    const html = renderToString(<Recipients name="to" defaultValue={['a@x']} />)
    expect(html).toContain('type="hidden"')
    expect(html).toContain('a@x')
    let node: HTMLInputElement | null = null
    render(
      <Recipients
        inputRef={(el) => {
          node = el
        }}
      />,
    )
    await act(async () => {})
    expect(node).toBe(box())
  })
})

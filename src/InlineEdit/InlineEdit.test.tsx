import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Dialog, DialogTrigger } from '../Dialog'
import { FieldGroup } from '../FieldGroup'
import { Form } from '../Form'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { InlineEdit } from './InlineEdit'

/** A save that waits until the test answers it. */
function later<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason: Error) => void = () => undefined
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const edit = () => screen.getByRole('button', { name: 'Edit Project name' })
const box = () => screen.getByRole('textbox', { name: 'Project name' })
const root = () => screen.getByTestId('project.name')

describe('InlineEdit', () => {
  it('shows the text with a button that says Edit and what; a press on the text does nothing; passes axe', async () => {
    const user = setupUser()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={() => undefined} testId="project.name" />)
    expect(screen.getByRole('group', { name: 'Project name' })).toBe(root())
    expect(root()).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('project.name.value')).toHaveTextContent('Harbour')
    expect(edit()).toHaveTextContent('Edit')
    await user.dblClick(screen.getByTestId('project.name.value'))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('Edit opens the box with the text in it and focus at its end; Tab goes to Cancel, then Save; passes axe', async () => {
    const user = setupUser()
    render(<InlineEdit label="Project name" description="Shown to everyone." defaultValue="Harbour" onSave={() => undefined} testId="project.name" />)
    await user.tab()
    expect(edit()).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('Harbour')
    expect((box() as HTMLInputElement).selectionStart).toBe(7)
    expect(box()).toHaveAccessibleDescription('Shown to everyone.')
    expect(root()).toHaveAttribute('data-editing', 'true')
    await expectNoAxeViolations()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
  })

  it('Enter saves: the new text shows, focus is on Edit, and the result is announced', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    const status = within(root()).getByRole('status')
    expect(status).toBeEmptyDOMElement()
    await user.click(edit())
    await user.keyboard(' North{Enter}')
    expect(onSave.mock.calls).toEqual([['Harbour North']])
    await waitFor(() => expect(edit()).toHaveFocus())
    expect(screen.getByTestId('project.name.value')).toHaveTextContent('Harbour North')
    expect(status).toHaveTextContent('Saved')
    expect(root()).not.toHaveAttribute('data-editing')
  })

  it('Escape cancels from the box and from a button: the old text stays and focus is on Edit', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard(' North{Escape}')
    expect(edit()).toHaveFocus()
    expect(screen.getByTestId('project.name.value')).toHaveTextContent(/^Harbour$/)
    await user.keyboard('{Enter}')
    expect(box()).toHaveValue('Harbour')
    await user.tab()
    await user.keyboard('{Escape}')
    expect(edit()).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('Save and Cancel are buttons that do the same', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('!')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(edit()).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
    await user.click(edit())
    await user.keyboard('?')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(edit()).toHaveFocus())
    expect(onSave.mock.calls).toEqual([['Harbour?']])
  })

  it('saved with nothing changed, it closes and asks nothing of the server', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('{Enter}')
    expect(edit()).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('while it saves, it says so, keeps focus, and takes no change, no second save and no cancel', async () => {
    const user = setupUser()
    const answer = later<undefined>()
    const onSave = vi.fn(() => answer.promise)
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('!{Enter}')
    await waitFor(() => expect(root()).toHaveAttribute('data-state', 'pending'))
    expect(screen.getByRole('button', { name: /Saving…/ })).toBeInTheDocument()
    expect(box()).toHaveFocus()
    expect(box()).toHaveAttribute('readonly')
    await expectNoAxeViolations()
    await user.keyboard('x{Enter}{Escape}')
    expect(box()).toHaveValue('Harbour!')
    expect(onSave).toHaveBeenCalledTimes(1)
    answer.resolve(undefined)
    await waitFor(() => expect(edit()).toHaveFocus())
  })

  it('refused: it stays open with what was typed, says why, marks the box, and can be saved again', async () => {
    const user = setupUser()
    const onSave = vi.fn((next: string) => (next.length < 3 ? 'Use at least 3 letters.' : undefined))
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    const alert = screen.getByTestId('project.name.error')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert).toBeEmptyDOMElement()
    await user.clear(box())
    await user.keyboard('Ha{Enter}')
    await waitFor(() => expect(alert).toHaveTextContent('Use at least 3 letters.'))
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(box()).toHaveValue('Ha')
    expect(box()).toHaveFocus()
    expect(box()).toBeInvalid()
    expect(box()).toHaveAccessibleDescription('Use at least 3 letters.')
    await expectNoAxeViolations()
    await user.keyboard('ven{Enter}')
    await waitFor(() => expect(screen.getByTestId('project.name.value')).toHaveTextContent('Haven'))
  })

  it('a save that throws keeps what was typed and says so, without calling the text wrong', async () => {
    const user = setupUser()
    const answer = later<undefined>()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={() => answer.promise} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('!{Enter}')
    answer.reject(new Error('offline'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Not saved. Try again.'))
    expect(box()).toHaveValue('Harbour!')
    expect(box()).toBeValid()
    expect(box()).toHaveAccessibleDescription('Not saved. Try again.')
    expect(root()).toHaveAttribute('data-state', 'error')
  })

  it('focus that has left while it saves is not taken back', async () => {
    const user = setupUser()
    const answer = later<undefined>()
    render(
      <>
        <InlineEdit label="Project name" defaultValue="Harbour" onSave={() => answer.promise} testId="project.name" />
        <input aria-label="Other" />
      </>,
    )
    await user.click(edit())
    await user.keyboard('!{Enter}')
    await user.click(screen.getByRole('textbox', { name: 'Other' }))
    answer.resolve(undefined)
    await waitFor(() => expect(edit()).toBeInTheDocument())
    expect(screen.getByRole('textbox', { name: 'Other' })).toHaveFocus()
  })

  it('Enter that ends an input method composition does not save', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('!')
    fireEvent.keyDown(box(), { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box(), { key: 'Escape', isComposing: true })
    // Safari sends these once the composition is over.
    fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 })
    fireEvent.keyDown(box(), { key: 'Escape', keyCode: 229 })
    expect(box()).toHaveValue('Harbour!')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('several lines: Enter starts a new line, and Save saves', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<InlineEdit label="Project name" defaultValue="One" multiline onSave={onSave} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('{Enter}Two')
    expect(onSave).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave.mock.calls).toEqual([['One\nTwo']])
    await waitFor(() => expect(screen.getByTestId('project.name.value').textContent).toBe('One\nTwo'))
  })

  it('in a Form: it submits the saved text under its name, never the draft, Enter submits nothing, and its own error shows at once', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={onSubmit}>
        <InlineEdit label="Project name" name="project" defaultValue="Harbour" onSave={(next) => (next === 'Harbour!' ? 'Taken.' : undefined)} testId="project.name" />
        <Button type="submit">Send</Button>
      </Form>,
    )
    await user.click(edit())
    await user.keyboard('!{Enter}')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Taken.'))
    expect(box()).toBeInvalid()
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    const data = onSubmit.mock.calls[0]?.[0] as FormData
    expect([...data.entries()]).toEqual([['project', 'Harbour']])
  })

  it('in a Dialog, Escape cancels the edit and leaves the dialog open', async () => {
    const user = setupUser()
    render(
      <DialogTrigger>
        <Button>Open</Button>
        <Dialog title="Project">
          <InlineEdit label="Project name" defaultValue="Harbour" onSave={() => undefined} testId="project.name" />
        </Dialog>
      </DialogTrigger>,
    )
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(edit())
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Project' })).toBeInTheDocument()
    expect(edit()).toHaveFocus()
  })

  it('controlled: it shows the value it is given', async () => {
    const user = setupUser()
    function Page() {
      const [name, setName] = useState('Harbour')
      return <InlineEdit label="Project name" value={name} onSave={(next) => setName(next.trim())} testId="project.name" />
    }
    render(<Page />)
    await user.click(edit())
    await user.keyboard(' North  {Enter}')
    await waitFor(() => expect(screen.getByTestId('project.name.value').textContent).toBe('Harbour North'))
  })

  it('an empty text is said, and disabled it cannot be edited, by itself or in a disabled group', async () => {
    const { rerender } = render(<InlineEdit label="Project name" name="p" isDisabled onSave={() => undefined} testId="project.name" />)
    expect(screen.getByTestId('project.name.value')).toHaveTextContent('Empty')
    expect(root()).toHaveAttribute('data-state', 'disabled')
    expect(edit()).toBeDisabled()
    await expectNoAxeViolations()
    rerender(
      <FieldGroup label="Project" isDisabled>
        <InlineEdit label="Project name" onSave={() => undefined} testId="project.name" />
      </FieldGroup>,
    )
    expect(root()).toHaveAttribute('data-state', 'disabled')
    expect(edit()).toBeDisabled()
  })

  it('disabled while it is open, it cannot be edited; enabled again, what was typed is still there', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    const page = (isDisabled: boolean) => <InlineEdit label="Project name" defaultValue="Harbour" isDisabled={isDisabled} onSave={onSave} testId="project.name" />
    const { rerender } = render(page(false))
    await user.click(edit())
    await user.keyboard('!')
    rerender(page(true))
    expect(root()).toHaveAttribute('data-state', 'disabled')
    expect(root()).not.toHaveAttribute('data-editing')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(edit()).toBeDisabled()
    await user.keyboard('x{Enter}')
    expect(onSave).not.toHaveBeenCalled()
    rerender(page(false))
    expect(box()).toHaveValue('Harbour!')
  })

  it('the reason for a refusal goes as soon as the text changes', async () => {
    const user = setupUser()
    render(<InlineEdit label="Project name" defaultValue="Harbour" onSave={() => 'Taken.'} testId="project.name" />)
    await user.click(edit())
    await user.keyboard('!{Enter}')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Taken.'))
    await user.keyboard('?')
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(box()).toBeValid()
    expect(root()).toHaveAttribute('data-state', 'idle')
  })

  it('every word it says itself can be replaced', async () => {
    const user = setupUser()
    const answers = [later<undefined>(), later<undefined>()]
    let call = 0
    render(
      <InlineEdit
        label="Name"
        words={{ edit: 'Ändern', save: 'Sichern', saving: 'Wird gesichert…', cancel: 'Abbrechen', saved: 'Gesichert', failed: 'Nicht gesichert.', empty: 'Leer' }}
        onSave={() => answers[call++]!.promise}
        testId="project.name"
      />,
    )
    expect(screen.getByTestId('project.name.value')).toHaveTextContent('Leer')
    await user.click(screen.getByRole('button', { name: 'Ändern Name' }))
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeInTheDocument()
    await user.keyboard('a')
    await user.click(screen.getByRole('button', { name: 'Sichern' }))
    expect(await screen.findByRole('button', { name: /Wird gesichert…/ })).toBeInTheDocument()
    answers[0]!.reject(new Error('offline'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Nicht gesichert.'))
    await user.click(screen.getByRole('button', { name: 'Sichern' }))
    answers[1]!.resolve(undefined)
    await waitFor(() => expect(within(root()).getByRole('status')).toHaveTextContent('Gesichert'))
  })
})

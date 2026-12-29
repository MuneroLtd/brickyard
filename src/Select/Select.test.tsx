import { render, screen, waitFor } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Select } from './Select'

const OPTIONS = [
  { id: 'north', label: 'North', description: 'The northern stores' },
  { id: 'south', label: 'South' },
  { id: 'archive', label: 'Archive', isDisabled: true },
]

describe('Select', () => {
  it('a button named by the label showing the placeholder; passes axe', async () => {
    render(<Select label="Workspace" options={OPTIONS} testId="top.workspace" />)
    const button = screen.getByTestId('top.workspace.button')
    expect(button).toHaveTextContent('Choose…')
    expect(button).toHaveAccessibleName(/Workspace/)
    expect(button).not.toHaveAttribute('data-state')
    expect(screen.getByTestId('top.workspace')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('opens a listbox of options keyed by id; choosing one reports its id and shows it', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Select label="Workspace" options={OPTIONS} onChange={onChange} testId="test.w" />)
    await user.click(screen.getByTestId('test.w.button'))
    const list = await screen.findByRole('listbox')
    expect(screen.getAllByTestId('test.w.option').map((o) => o.getAttribute('data-key'))).toEqual(['north', 'south', 'archive'])
    expect(list).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /South/ }))
    expect(onChange).toHaveBeenCalledWith('south')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    expect(screen.getByTestId('test.w.button')).toHaveTextContent('South')
  })

  it('keyboard: Enter opens, arrows move, Enter chooses; a disabled option is skipped', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Select label="Workspace" options={OPTIONS} defaultValue="harbour" onChange={onChange} />)
    await user.tab()
    await user.keyboard('{Enter}')
    await screen.findByRole('listbox')
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('south')
  })

  it('keyboard: Space opens; Arrow Up opens at the last option; Home and End move to the ends; Esc keeps the choice', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const many = [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'east', label: 'East' }]
    render(<Select label="Workspace" options={many} onChange={onChange} testId="test.w" />)
    await user.tab()
    await user.keyboard(' ')
    await screen.findByRole('listbox')
    await waitFor(() => expect(screen.getByRole('option', { name: 'North' })).toHaveFocus())
    await user.keyboard('{End}')
    expect(screen.getByRole('option', { name: 'East' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('option', { name: 'North' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await waitFor(() => expect(screen.getByTestId('test.w.button')).toHaveFocus())
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{ArrowUp}')
    await screen.findByRole('listbox')
    await waitFor(() => expect(screen.getByRole('option', { name: 'East' })).toHaveFocus())
  })

  it('keyboard on the closed select: Arrow Right and Left choose the next and previous option, typing chooses by label', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const many = [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'east', label: 'East' }]
    render(<Select label="Workspace" options={many} defaultValue="north" onChange={onChange} testId="test.w" />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith('south')
    await user.keyboard('{ArrowLeft}')
    expect(onChange).toHaveBeenLastCalledWith('north')
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.keyboard('e')
    expect(onChange).toHaveBeenLastCalledWith('east')
    expect(screen.getByTestId('test.w.button')).toHaveTextContent('East')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keyboard in the open list: typing moves focus to the option whose label starts with it', async () => {
    const user = setupUser()
    const many = [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'east', label: 'East' }]
    render(<Select label="Workspace" options={many} testId="test.w" />)
    await user.tab()
    await user.keyboard('{Enter}')
    await screen.findByRole('listbox')
    await user.keyboard('s')
    await waitFor(() => expect(screen.getByRole('option', { name: 'South' })).toHaveFocus())
  })

  it('the closed button shows and says the chosen label only; the list keeps the description', async () => {
    const user = setupUser()
    render(<Select label="Workspace" options={OPTIONS} defaultValue="north" testId="test.w" />)
    const button = screen.getByTestId('test.w.button')
    expect(button.textContent).toBe('North')
    expect(button).toHaveAccessibleName('North Workspace')
    await user.click(button)
    expect(await screen.findByRole('option', { name: 'North' })).toHaveAccessibleDescription('The northern stores')
  })

  it('invalid: the button carries data-invalid, which draws the danger edge', () => {
    const { rerender } = render(<Select label="Workspace" options={OPTIONS} testId="test.w" />)
    expect(screen.getByTestId('test.w.button')).not.toHaveAttribute('data-invalid')
    rerender(<Select label="Workspace" options={OPTIONS} isInvalid errorMessage="Choose a workspace." testId="test.w" />)
    expect(screen.getByTestId('test.w.button')).toHaveAttribute('data-invalid')
  })

  it('invalid: the error in words', () => {
    render(<Select label="Workspace" options={OPTIONS} isInvalid errorMessage="Choose a workspace." testId="test.w" />)
    expect(screen.getByTestId('test.w.error')).toHaveTextContent('Choose a workspace.')
    expect(screen.getByTestId('test.w')).toHaveAttribute('data-state', 'error')
  })

  it('open: the button is expanded (React Aria), the root stays idle, the list part is the listbox; Esc closes and returns focus', async () => {
    const user = setupUser()
    render(<Select label="Workspace" options={OPTIONS} testId="test.w" />)
    expect(screen.getByTestId('test.w')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('test.w.button')).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getByTestId('test.w.button'))
    const list = await screen.findByRole('listbox')
    expect(screen.getByTestId('test.w.list')).toBe(list)
    expect(screen.getByTestId('test.w')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('test.w.button')).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await waitFor(() => expect(screen.getByTestId('test.w.button')).toHaveFocus())
  })

  it('read-only: the chosen label in a focusable read-only box, no list to open, and still submitted', async () => {
    const user = setupUser()
    const { container } = render(
      <form>
        <Select label="Workspace" description="Set by the owner." name="ws" isReadOnly defaultValue="south" options={[{ id: 'north', label: 'North' }, { id: 'south', label: 'South', description: 'Leeds' }]} testId="test.w" />
      </form>,
    )
    const box = screen.getByRole('textbox', { name: 'Workspace' })
    expect(box).toHaveAttribute('aria-readonly', 'true')
    expect(box).toHaveAccessibleDescription('Set by the owner.')
    expect(box).toHaveTextContent(/^South$/)
    expect(box).toHaveAttribute('data-testid', 'test.w.value')
    expect(screen.queryByRole('button')).toBeNull()
    await user.click(box)
    await user.keyboard('{ArrowDown}{Enter}n')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(box).toHaveTextContent(/^South$/)
    expect(new FormData(container.querySelector('form') as HTMLFormElement).get('ws')).toBe('south')
    expect(screen.getByTestId('test.w')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('test.w').querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    await expectNoAxeViolations()
  })
})

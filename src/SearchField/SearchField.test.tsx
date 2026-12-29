import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Button } from '../Button'
import { Form } from '../Form'
import { SearchField } from './SearchField'

describe('SearchField', () => {
  it('a searchbox named by its label inside a search landmark; passes axe', async () => {
    render(<SearchField label="Search orders" variant="toolbar" placeholder="Title or number" testId="top.search" />)
    expect(screen.getByRole('search')).toHaveAttribute('data-testid', 'top.search')
    expect(screen.getByRole('searchbox', { name: 'Search orders' })).toHaveAttribute('enterkeyhint', 'search')
    await expectNoAxeViolations()
  })

  it('Enter submits; the 44 px clear button appears once there is text and clears it', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    const onClear = vi.fn()
    render(<SearchField label="Search" onSubmit={onSubmit} onClear={onClear} testId="test.s" />)
    expect(screen.queryByTestId('test.s.clear')).toBeNull()
    await user.type(screen.getByRole('searchbox'), '1041{Enter}')
    expect(onSubmit).toHaveBeenCalledWith('1041')
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(onClear).toHaveBeenCalled()
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('inputRef reaches the input, so an app-wide shortcut can focus it', () => {
    const ref = createRef<HTMLInputElement>()
    render(
<SearchField label="Search projects" variant="toolbar" inputRef={ref} />,
    )
    expect(ref.current).toBe(screen.getByRole('searchbox', { name: 'Search projects' }))
    ref.current?.focus()
    expect(screen.getByRole('searchbox', { name: 'Search projects' })).toHaveFocus()
  })

  it('the label is a part, shown on page and visually hidden on toolbar', () => {
    const { unmount } = render(<SearchField label="Search notes" testId="notes.search" />)
    const label = screen.getByTestId('notes.search.label')
    expect(label).toHaveTextContent('Search notes')
    expect(screen.getByRole('searchbox', { name: 'Search notes' })).toHaveAccessibleName(label.textContent ?? '')
    unmount()
    render(<SearchField label="Search projects" variant="toolbar" testId="top.search" />)
    expect(screen.getByTestId('top.search.label')).toHaveTextContent('Search projects')
    expect(screen.getByTestId('top.search.label')).toHaveClass('by-visually-hidden')
  })

  it('no testId, no label part', () => {
    render(<SearchField label="Search" />)
    expect(screen.getByText('Search', { selector: 'label' })).not.toHaveAttribute('data-testid')
  })

  it('Esc clears', async () => {
    const user = setupUser()
    render(<SearchField label="Search" />)
    await user.type(screen.getByRole('searchbox'), 'abc{Escape}')
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('disabled, invalid and read-only are on the box, which draws them', () => {
    const { rerender } = render(<SearchField label="Search" testId="test.s" />)
    const box = () => screen.getByTestId('test.s.input').parentElement
    for (const name of ['data-disabled', 'data-invalid', 'data-readonly']) expect(box()).not.toHaveAttribute(name)
    rerender(<SearchField label="Search" isDisabled testId="test.s" />)
    expect(box()).toHaveAttribute('data-disabled')
    rerender(<SearchField label="Search" isInvalid testId="test.s" />)
    expect(box()).toHaveAttribute('data-invalid')
    rerender(<SearchField label="Search" isReadOnly testId="test.s" />)
    expect(box()).toHaveAttribute('data-readonly')
  })

  it('in a Form the box is drawn invalid when its error shows: on a submit attempt, not on leaving the box', async () => {
    const user = setupUser()
    render(
      <Form aria-label="Find" onSubmit={() => undefined}>
        <SearchField label="Search" validate={(v) => (v.length < 3 ? 'Type at least 3 characters.' : null)} testId="test.s" />
        <Button type="submit">Find</Button>
      </Form>,
    )
    const box = screen.getByTestId('test.s.input').parentElement
    await user.type(screen.getByRole('searchbox'), 'ab')
    await user.tab()
    expect(box).not.toHaveAttribute('data-invalid')
    await user.click(screen.getByRole('button', { name: 'Find' }))
    expect(screen.getByTestId('test.s.error')).toHaveTextContent('Type at least 3 characters.')
    expect(box).toHaveAttribute('data-invalid')
  })

  it('the root says error while the field is invalid, and disabled while it is disabled', () => {
    const { rerender } = render(<SearchField label="Search" testId="test.s" />)
    const root = () => screen.getByTestId('test.s')
    expect(root()).toHaveAttribute('data-state', 'idle')
    rerender(<SearchField label="Search" isInvalid testId="test.s" />)
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(root()).toHaveAttribute('role', 'search')
    rerender(<SearchField label="Search" isInvalid isDisabled testId="test.s" />)
    expect(root()).toHaveAttribute('data-state', 'disabled')
  })

  it('invalid: errorMessage says why; with no words there is no bare icon', async () => {
    const { rerender } = render(<SearchField label="Search" isInvalid errorMessage="Type at least 3 characters." testId="test.s" />)
    expect(screen.getByTestId('test.s.error')).toHaveTextContent('Type at least 3 characters.')
    expect(screen.getByRole('searchbox')).toHaveAccessibleDescription('Type at least 3 characters.')
    await expectNoAxeViolations()
    rerender(<SearchField label="Search" isInvalid testId="test.s" />)
    expect(screen.queryByTestId('test.s.error')).toBeNull()
  })

  it('read-only offers no clear button, says so on the root, and carries the mark with the label shown or hidden', () => {
    const { rerender } = render(<SearchField label="Search" isReadOnly defaultValue="atlas" testId="test.s" />)
    expect(screen.queryByTestId('test.s.clear')).toBeNull()
    expect(screen.getByTestId('test.s')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('test.s').querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    rerender(<SearchField label="Search" variant="toolbar" isReadOnly defaultValue="atlas" testId="test.s" />)
    expect(screen.getByTestId('test.s').querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
  })

  it('disabled: the clear button is disabled and has no hand cursor', () => {
    render(<SearchField label="Search" isDisabled defaultValue="atlas" testId="test.s" />)
    const clear = screen.getByTestId('test.s.clear')
    expect(clear).toBeDisabled()
    expect(declared(clear, 'SearchField', 'cursor').at(-1)).toBe('default')
  })
})

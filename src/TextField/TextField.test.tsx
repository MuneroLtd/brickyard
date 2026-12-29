import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { TextField } from './TextField'

describe('TextField', () => {
  it('a textbox named by its visible label, described by its hint, with parts; passes axe', async () => {
    render(<TextField label="Article title" description="As it appears in search results." testId="article.title" />)
    const box = screen.getByRole('textbox', { name: 'Article title' })
    expect(box).toHaveAccessibleDescription('As it appears in search results.')
    expect(screen.getByTestId('article.title.input')).toBe(box)
    expect(screen.getByTestId('article.title')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('multiline is a textarea with rows', () => {
    render(<TextField label="Note" multiline rows={6} />)
    const box = screen.getByRole('textbox', { name: 'Note' })
    expect(box.tagName).toBe('TEXTAREA')
    expect(box).toHaveAttribute('rows', '6')
  })

  // jsdom drops field-sizing, which it does not know: tests/visual/field-grows.spec.ts measures the growing itself.
  it('grows: the box starts at its rows, its text sizes it, and maxRows is where it stops', () => {
    render(<TextField label="Note" multiline grows rows={2} maxRows={8} />)
    const box = screen.getByRole('textbox', { name: 'Note' })
    expect(box.style.getPropertyValue('--field-rows')).toBe('2')
    expect(box.style.getPropertyValue('--field-max-rows')).toBe('8')
    // What a browser that cannot grow the box goes by.
    expect(box).toHaveAttribute('rows', '2')
    expect(declared(box, 'field', 'min-height').at(-1)).toContain('var(--field-rows)')
    expect(declared(box, 'field', 'max-height').at(-1)).toContain('var(--field-max-rows)')
  })

  it('maxRows is never fewer than rows', () => {
    render(<TextField label="Note" multiline grows rows={4} maxRows={2} />)
    expect(screen.getByRole('textbox', { name: 'Note' }).style.getPropertyValue('--field-max-rows')).toBe('4')
  })

  it('grows with no maxRows has no greatest height', () => {
    render(<TextField label="Note" multiline grows />)
    const box = screen.getByRole('textbox', { name: 'Note' })
    expect(box.style.getPropertyValue('--field-rows')).toBe('4')
    expect(declared(box, 'field', 'max-height')).toEqual([])
  })

  it('without grows a multiline box is as before, and grows does nothing to a one-line box', () => {
    const { rerender } = render(<TextField label="Note" multiline maxRows={8} />)
    expect(declared(screen.getByRole('textbox', { name: 'Note' }), 'field', 'min-height').join(' ')).not.toContain('--field-rows')
    expect(screen.getByRole('textbox', { name: 'Note' })).not.toHaveAttribute('style')
    rerender(<TextField label="Note" grows />)
    expect(declared(screen.getByRole('textbox', { name: 'Note' }), 'field', 'min-height').join(' ')).not.toContain('--field-rows')
    expect(screen.getByRole('textbox', { name: 'Note' })).not.toHaveAttribute('style')
  })

  it('a multiline field is a box, not a pill: its corners are the card radius, whatever radius controls get', () => {
    render(<TextField label="Note" multiline />)
    expect(declared(screen.getByRole('textbox', { name: 'Note' }), 'field', 'border-radius').at(-1)).toBe('var(--radius-card)')
  })

  it('field text is never under 16 px, so iOS does not zoom the page into it', () => {
    render(<TextField label="Title" />)
    expect(declared(screen.getByRole('textbox', { name: 'Title' }), 'field', 'font-size').at(-1)).toBe('max(16px, var(--font-size-base))')
  })

  it('controlled typing calls onChange', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<TextField label="Callsign" variant="mono" onChange={onChange} />)
    await user.type(screen.getByRole('textbox'), 'G4X')
    expect(onChange).toHaveBeenLastCalledWith('G4X')
  })

  it('invalid: aria-invalid, the error in words described on the box, data-state=error', async () => {
    render(<TextField label="Name" isInvalid errorMessage="Enter a name, for example Barry." testId="test.f" />)
    const box = screen.getByRole('textbox')
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('test.f.error')).toHaveTextContent('Enter a name, for example Barry.')
    expect(box).toHaveAccessibleDescription(/Enter a name/)
    expect(screen.getByTestId('test.f')).toHaveAttribute('data-state', 'error')
    await expectNoAxeViolations()
  })

  it('required and validated on blur through React Aria validate (aria behaviour)', async () => {
    const user = setupUser()
    render(<TextField label="Email" validationBehavior="aria" validate={(v) => (v.includes('@') ? null : 'Enter an email address with an @.')} testId="test.f" />)
    await user.type(screen.getByRole('textbox'), 'robin')
    await user.tab()
    expect(screen.getByTestId('test.f.error')).toHaveTextContent('Enter an email address with an @.')
  })

  it('markOptional adds (optional) to the label of a non-required field only', () => {
    const { rerender } = render(<TextField label="Notes" markOptional />)
    expect(screen.getByRole('textbox', { name: 'Notes (optional)' })).toBeInTheDocument()
    rerender(<TextField label="Notes" markOptional isRequired />)
    expect(screen.getByRole('textbox', { name: 'Notes' })).toBeInTheDocument()
  })

  it('mono is for ids, codes and frequencies, which are not words: no spell check, on a box or a textarea', () => {
    const { rerender } = render(<TextField label="Callsign" variant="mono" />)
    expect(screen.getByRole('textbox', { name: 'Callsign' })).toHaveAttribute('spellcheck', 'false')
    rerender(<TextField label="Callsign" variant="mono" multiline />)
    expect(screen.getByRole('textbox', { name: 'Callsign' })).toHaveAttribute('spellcheck', 'false')
    rerender(<TextField label="Title" />)
    expect(screen.getByRole('textbox', { name: 'Title' })).not.toHaveAttribute('spellcheck')
  })

  it('read-only: the root says data-readonly, so a test can see it; typing changes nothing', async () => {
    const user = setupUser()
    const { rerender } = render(<TextField label="Serial" isReadOnly value="00000102" testId="settings.serial" />)
    const box = screen.getByRole('textbox', { name: 'Serial' })
    await user.type(box, '9')
    expect(box).toHaveValue('00000102')
    expect(screen.getByTestId('settings.serial')).toHaveAttribute('data-readonly', 'true')
    rerender(<TextField label="Serial" value="00000102" testId="settings.serial" />)
    expect(screen.getByTestId('settings.serial')).not.toHaveAttribute('data-readonly')
  })

  it('read-only and disabled', () => {
    const { rerender } = render(<TextField label="Id" isReadOnly value="ep-004" />)
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
    rerender(<TextField label="Id" isDisabled testId="test.f" />)
    expect(screen.getByRole('textbox')).toBeDisabled()
    expect(screen.getByTestId('test.f')).toHaveAttribute('data-state', 'disabled')
  })

  it('read-only is marked beside the label, which stays the name; disabled and editable are not', () => {
    const { rerender } = render(<TextField label="Account id" isReadOnly defaultValue="acc-2041" testId="test.f" />)
    const mark = () => screen.getByTestId('test.f').querySelector('label [data-read-only-mark]')
    expect(mark()).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Account id')
    rerender(<TextField label="Account id" isDisabled defaultValue="acc-2041" testId="test.f" />)
    expect(mark()).toBeNull()
    rerender(<TextField label="Account id" defaultValue="acc-2041" testId="test.f" />)
    expect(mark()).toBeNull()
  })

  it('invalid with no words shows no bare icon', () => {
    render(<TextField label="Email" isInvalid testId="test.f" />)
    expect(screen.queryByTestId('test.f.error')).toBeNull()
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
  })
})

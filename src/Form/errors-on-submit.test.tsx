// Errors on submit: inside a Form a field shows or clears its error only on a submit attempt, never on blur,
// so nothing below a field moves under a pointer between pressing on the field and pressing Save (GOV.UK validation
// pattern: validate when the user submits, not as they type or leave a field). React Aria commits a field's error when
// its value is committed (on blur) and when the form is submitted (its Forms guide); Brickyard shows only what the
// last submit attempt found. A choice (Select, Checkbox, RadioGroup) never commits on blur; leaving it changes nothing.
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Checkbox } from '../Checkbox'
import { NumberField } from '../NumberField'
import { RadioGroup } from '../RadioGroup'
import { SearchField } from '../SearchField'
import { Select } from '../Select'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { TextField } from '../TextField'
import { Form } from './Form'

interface TypedCase {
  readonly name: string
  /** The field, its test ID "t.form.field". */
  readonly field: ReactNode
  /** Its text box: role and accessible name. */
  readonly role: 'textbox' | 'searchbox'
  readonly box: RegExp
  readonly invalid: string
  readonly valid: string
  readonly error: string
}

const TYPED: readonly TypedCase[] = [
  {
    name: 'TextField',
    field: <TextField name="title" label="Title" isRequired pattern="[A-Z].*" errorMessage="Start the title with a capital." testId="t.form.field" />,
    role: 'textbox',
    box: /^Title/,
    invalid: 'lower case',
    valid: 'Upper case',
    error: 'Start the title with a capital.',
  },
  {
    name: 'TextField multiline (a textarea)',
    field: <TextField name="note" label="Note" multiline validate={(v) => (v.length < 5 ? 'Say what is wrong, in 5 characters or more.' : null)} testId="t.form.field" />,
    role: 'textbox',
    box: /^Note/,
    invalid: 'abc',
    valid: 'The sign is cut off.',
    error: 'Say what is wrong, in 5 characters or more.',
  },
  {
    name: 'NumberField',
    field: <NumberField name="retries" label="Retries" validate={(n) => (n > 40 ? 'Retries: enter 40 or fewer.' : null)} testId="t.form.field" />,
    role: 'textbox',
    box: /^Retries/,
    invalid: '41',
    valid: '12',
    error: 'Retries: enter 40 or fewer.',
  },
  {
    name: 'SearchField',
    field: <SearchField name="q" label="Search notes" validate={(v) => (v.length > 0 && v.length < 3 ? 'Type 3 characters or more.' : null)} testId="t.form.field" />,
    role: 'searchbox',
    box: /^Search notes/,
    invalid: 'ab',
    valid: 'abcd',
    error: 'Type 3 characters or more.',
  },
]

function InForm({ children, onSubmit }: { readonly children: ReactNode; readonly onSubmit: () => void }) {
  return (
    <Form onSubmit={onSubmit} testId="t.form">
      {children}
      <Button type="submit">Save</Button>
    </Form>
  )
}

const errorPart = () => screen.queryByTestId('t.form.field.error')

describe.each(TYPED)('Form: $name shows and clears its error only on a submit attempt', ({ field, role, box: boxName, invalid, valid, error }) => {
  it('blur alone never adds or removes the error; a refused submit shows it, a passing one clears it', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<InForm onSubmit={onSubmit}>{field}</InForm>)
    const box = screen.getByRole(role, { name: boxName })
    const root = screen.getByTestId('t.form.field')

    // Leaving the box with an invalid value: nothing appears.
    await user.type(box, invalid)
    await user.tab()
    expect(errorPart()).toBeNull()
    expect(box).not.toHaveAttribute('aria-invalid', 'true')
    expect(root).not.toHaveAttribute('data-state', 'error')

    // A refused submit shows it, describes the box with it, and lists it in the summary.
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(errorPart()).toHaveTextContent(error)
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveAccessibleDescription(expect.stringContaining(error))
    expect(screen.getByTestId('t.form.summary')).toHaveTextContent(error)

    // Fixing it and leaving the box: the error stays where it is until the next submit.
    await user.clear(box)
    await user.type(box, valid)
    await user.tab()
    expect(errorPart()).toHaveTextContent(error)
    expect(box).toHaveAttribute('aria-invalid', 'true')

    // The next submit passes and clears it.
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(errorPart()).toBeNull()
    expect(box).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByTestId('t.form.summary')).toBeNull()

    // After a passing submit, leaving the box with an invalid value again shows nothing.
    await user.clear(box)
    await user.type(box, invalid)
    await user.tab()
    expect(errorPart()).toBeNull()
  })

  it('in the error state the form passes axe', async () => {
    const user = setupUser()
    const { container } = render(<InForm onSubmit={vi.fn()}>{field}</InForm>)
    await user.type(screen.getByRole(role, { name: boxName }), invalid)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(errorPart()).toHaveTextContent(error)
    await expectNoAxeViolations(container)
  })
})

describe('Form: a reset clears what the fields show', () => {
  it('a reset after a refused submit clears the error and the summary', async () => {
    const user = setupUser()
    render(
      <Form testId="t.form">
        <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." testId="t.form.field" />
        <Button type="submit">Save</Button>
        <Button type="reset">Start again</Button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(errorPart()).toHaveTextContent('Enter a title for the note.')
    await user.type(screen.getByRole('textbox', { name: /^Title/ }), 'Sign cut off')
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(errorPart()).toBeNull()
    expect(screen.queryByTestId('t.form.summary')).toBeNull()
    expect(screen.getByRole('textbox', { name: /^Title/ })).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Form: a choice never changes its error on blur', () => {
  it('Select: leaving it, before or after a refused submit, adds and removes nothing; choosing then Save submits', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <InForm onSubmit={onSubmit}>
        <Select name="kind" label="Kind" isRequired errorMessage="Choose a kind." options={[{ id: 'sign', label: 'Sign' }]} testId="t.form.field" />
      </InForm>,
    )
    await user.tab()
    await user.tab()
    expect(errorPart()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(errorPart()).toHaveTextContent('Choose a kind.')
    await user.click(screen.getByTestId('t.form.field.button'))
    await user.keyboard('{Escape}')
    await user.tab()
    expect(errorPart()).toHaveTextContent('Choose a kind.')
    await user.click(screen.getByTestId('t.form.field.button'))
    await user.click(screen.getByRole('option', { name: 'Sign' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(errorPart()).toBeNull()
  })

  it('Checkbox: leaving it adds and removes nothing; checking it then Save submits', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <InForm onSubmit={onSubmit}>
        <Checkbox name="agree" isRequired errorMessage="Agree to the terms first." testId="t.form.field">
          I agree to the terms
        </Checkbox>
      </InForm>,
    )
    await user.tab()
    await user.tab()
    expect(errorPart()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(errorPart()).toHaveTextContent('Agree to the terms first.')
    screen.getByRole('checkbox', { name: 'I agree to the terms' }).focus()
    await user.tab()
    expect(errorPart()).toHaveTextContent('Agree to the terms first.')
    await user.click(screen.getByRole('checkbox', { name: 'I agree to the terms' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(errorPart()).toBeNull()
  })

  it('RadioGroup: leaving it adds and removes nothing', async () => {
    const user = setupUser()
    render(
      <InForm onSubmit={vi.fn()}>
        <RadioGroup
          name="scope"
          label="Scope"
          options={[
            { value: 'one', label: 'This note' },
            { value: 'all', label: 'Every note' },
          ]}
          validate={(v) => (v === 'all' ? 'Every note is not allowed here.' : null)}
          testId="t.form.field"
        />
      </InForm>,
    )
    await user.click(screen.getByRole('radio', { name: 'Every note' }))
    const shown = errorPart()?.textContent ?? null
    await user.tab()
    expect(errorPart()?.textContent ?? null).toBe(shown)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(errorPart()).toHaveTextContent('Every note is not allowed here.')
    screen.getByRole('radio', { name: 'Every note' }).focus()
    await user.tab()
    expect(errorPart()).toHaveTextContent('Every note is not allowed here.')
  })
})

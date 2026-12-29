import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Form } from '../Form'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded } from '../test/css'
import { Checkbox, CheckboxGroup } from './Checkbox'

describe('Checkbox', () => {
  it('a checkbox named by its label; Space and a click on the words toggle it; the root says idle and React Aria says checked; passes axe', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(
      <Checkbox onChange={onChange} testId="notes.show-resolved">
        Show resolved notes
      </Checkbox>,
    )
    const box = screen.getByRole('checkbox', { name: 'Show resolved notes' })
    const root = screen.getByTestId('notes.show-resolved')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(root).not.toHaveAttribute('data-selected')
    expect(root.querySelectorAll('[data-state]')).toHaveLength(0)
    await user.click(screen.getByText('Show resolved notes'))
    expect(box).toBeChecked()
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(root).toHaveAttribute('data-selected', 'true')
    await user.keyboard(' ')
    expect(box).not.toBeChecked()
    expect(onChange).toHaveBeenCalledTimes(2)
    await expectNoAxeViolations()
  })

  it('the description describes the checkbox and is not part of its name; it is a part under the root', async () => {
    render(
      <Checkbox description="Kept for 30 days, then deleted." testId="notes.show-resolved">
        Show resolved notes
      </Checkbox>,
    )
    const box = screen.getByRole('checkbox', { name: 'Show resolved notes' })
    expect(box).toHaveAccessibleName('Show resolved notes')
    expect(box).toHaveAccessibleDescription('Kept for 30 days, then deleted.')
    const description = screen.getByTestId('notes.show-resolved.description')
    expect(description).toHaveTextContent('Kept for 30 days, then deleted.')
    expect(screen.getByTestId('notes.show-resolved')).toContainElement(description)
    await expectNoAxeViolations()
  })

  it("a caller's aria-describedby still describes the checkbox, beside its description", () => {
    render(
      <>
        <p id="notes-help">Only you see resolved notes.</p>
        <Checkbox description="Kept for 30 days." aria-describedby="notes-help">
          Show resolved notes
        </Checkbox>
      </>,
    )
    const box = screen.getByRole('checkbox', { name: 'Show resolved notes' })
    expect(box).toHaveAccessibleDescription(/Kept for 30 days\./)
    expect(box).toHaveAccessibleDescription(/Only you see resolved notes\./)
  })

  it("indeterminate is exposed as mixed and as React Aria's data-indeterminate on the root", () => {
    render(
      <Checkbox isIndeterminate testId="notes.all">
        All projects
      </Checkbox>,
    )
    expect(screen.getByRole('checkbox')).toHaveProperty('indeterminate', true)
    expect(screen.getByTestId('notes.all')).toHaveAttribute('data-indeterminate', 'true')
    expect(screen.getByTestId('notes.all')).toHaveAttribute('data-state', 'idle')
  })

  it('invalid: the error in words under it, describing the checkbox; the root says error', async () => {
    render(
      <Checkbox isInvalid errorMessage="Tick this to agree to the terms." description="You can read them first." testId="signup.terms">
        I agree to the terms
      </Checkbox>,
    )
    const box = screen.getByRole('checkbox', { name: 'I agree to the terms' })
    expect(screen.getByTestId('signup.terms.error')).toHaveTextContent('Tick this to agree to the terms.')
    expect(box).toHaveAccessibleDescription(/Tick this to agree to the terms\./)
    expect(box).toHaveAccessibleDescription(/You can read them first\./)
    expect(screen.getByTestId('signup.terms')).toHaveAttribute('data-state', 'error')
    await expectNoAxeViolations()
  })

  it("in a Form: a required checkbox left empty is refused, and the summary's link takes focus to the checkbox", async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={onSubmit}>
        <Checkbox name="terms" isRequired errorMessage="Tick this to agree to the terms." testId="signup.terms">
          I agree to the terms
        </Checkbox>
        <Button type="submit">Sign up</Button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('signup.terms.error')).toHaveTextContent('Tick this to agree to the terms.')
    await user.click(await screen.findByRole('link', { name: 'Tick this to agree to the terms.' }))
    expect(screen.getByRole('checkbox', { name: 'I agree to the terms' })).toHaveFocus()
  })

  it('disabled refuses toggling; the root says disabled', async () => {
    const user = setupUser()
    render(
      <Checkbox isDisabled testId="notes.locked">
        Locked
      </Checkbox>,
    )
    await user.click(screen.getByText('Locked'))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(screen.getByRole('checkbox')).toBeDisabled()
    expect(screen.getByTestId('notes.locked')).toHaveAttribute('data-state', 'disabled')
  })
})

describe('CheckboxGroup', () => {
  it('a labelled group whose value is the checked options; parts keyed; passes axe', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(
      <CheckboxGroup
        label="Show notes that are"
        options={[
          { value: 'open', label: 'Open' },
          { value: 'resolved', label: 'Resolved' },
        ]}
        defaultValue={['open']}
        onChange={onChange}
        testId="notes.status"
      />,
    )
    expect(screen.getByRole('group', { name: 'Show notes that are' })).toBeInTheDocument()
    expect(screen.getAllByTestId('notes.status.option').map((o) => o.getAttribute('data-key'))).toEqual(['open', 'resolved'])
    await user.click(screen.getByText('Resolved'))
    expect(onChange).toHaveBeenLastCalledWith(['open', 'resolved'])
    await expectNoAxeViolations()
  })

  it("an option's description describes it and is not part of its name", async () => {
    render(
      <CheckboxGroup
        label="Show notes that are"
        options={[
          { value: 'open', label: 'Open' },
          { value: 'resolved', label: 'Resolved', description: 'Kept for 30 days.' },
        ]}
        testId="notes.status"
      />,
    )
    const resolved = screen.getByRole('checkbox', { name: 'Resolved' })
    expect(resolved).toHaveAccessibleName('Resolved')
    expect(resolved).toHaveAccessibleDescription('Kept for 30 days.')
    await expectNoAxeViolations()
  })

  it('invalid: the error in words, data-state=error', () => {
    render(<CheckboxGroup label="Projects" options={[{ value: 'a', label: 'A' }]} isInvalid errorMessage="Choose at least one project." testId="test.g" />)
    expect(screen.getByTestId('test.g.error')).toHaveTextContent('Choose at least one project.')
    expect(screen.getByTestId('test.g')).toHaveAttribute('data-state', 'error')
  })

  it('read-only: the mark is drawn with no fill, the press changes nothing, and the root says data-readonly', async () => {
    const user = setupUser()
    render(<Checkbox isReadOnly defaultSelected testId="test.c">Email me a copy</Checkbox>)
    const box = screen.getByRole('checkbox', { name: 'Email me a copy' })
    await user.click(screen.getByText('Email me a copy'))
    expect(box).toBeChecked()
    const root = screen.getByTestId('test.c')
    expect(root).toHaveAttribute('data-readonly')
    expect(root.querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    const drawn = root.querySelector('[aria-hidden="true"]') as Element
    expect(cascaded(drawn, 'Checkbox', 'background-color', () => false)).toBe('var(--surface-raised)')
    expect(cascaded(drawn, 'Checkbox', 'color', () => false)).toBe('var(--ink)')
    await expectNoAxeViolations()
  })

  it('a read-only group is marked once, by its label', () => {
    render(<CheckboxGroup label="Show" isReadOnly defaultValue={['a']} options={[{ value: 'a', label: 'Open' }, { value: 'b', label: 'Closed' }]} testId="test.g" />)
    expect(screen.getByTestId('test.g').querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    expect(screen.getByTestId('test.g')).toHaveAttribute('data-readonly')
  })
})

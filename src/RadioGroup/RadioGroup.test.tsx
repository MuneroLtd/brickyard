import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { Form } from '../Form'
import { expectNoAxeViolations } from '../test/a11y'
import { RadioGroup } from './RadioGroup'

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const

describe('RadioGroup', () => {
  it('list: a named radiogroup; an option is named by its label and described by its explanation; passes axe', async () => {
    render(
      <RadioGroup
        label="Purge scope"
        testId="data.scope"
        options={[
          { value: 'old', label: 'Older than 30 days', description: 'Keeps the last month.' },
          { value: 'all', label: 'Everything' },
        ]}
      />,
    )
    expect(screen.getByRole('radiogroup', { name: 'Purge scope' })).toHaveAttribute('data-testid', 'data.scope')
    const old = screen.getByRole('radio', { name: 'Older than 30 days' })
    expect(old).toHaveAccessibleName('Older than 30 days')
    expect(old).toHaveAccessibleDescription('Keeps the last month.')
    expect(screen.getByRole('radio', { name: 'Everything' })).toHaveAccessibleDescription('')
    expect(screen.getAllByTestId('data.scope.option').map((o) => o.getAttribute('data-key'))).toEqual(['old', 'all'])
    expect(screen.getAllByTestId('data.scope.option')[0]).toContainElement(old)
    await expectNoAxeViolations()
  })

  it('the group description is a part and describes the radiogroup', async () => {
    render(<RadioGroup label="Purge scope" description="Deleted notes cannot be brought back." options={THEMES} testId="data.scope" />)
    const group = screen.getByRole('radiogroup', { name: 'Purge scope' })
    expect(screen.getByTestId('data.scope.description')).toHaveTextContent('Deleted notes cannot be brought back.')
    expect(group).toHaveAccessibleDescription('Deleted notes cannot be brought back.')
    await expectNoAxeViolations()
  })

  it("passes React Aria's other props through: isReadOnly keeps the choice", async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<RadioGroup label="Theme" options={THEMES} defaultValue="light" isReadOnly onChange={onChange} testId="settings.theme" />)
    await user.click(screen.getByText('Dark'))
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-readonly', 'true')
  })

  it("passes React Aria's other props through: validate says the error in words", async () => {
    const user = setupUser()
    render(<RadioGroup label="Theme" options={THEMES} validate={(value) => (value === 'dark' ? 'Dark is not ready yet.' : null)} testId="settings.theme" />)
    await user.click(screen.getByText('Dark'))
    expect(screen.getByTestId('settings.theme.error')).toHaveTextContent('Dark is not ready yet.')
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true')
  })

  it("passes React Aria's other props through: a caller's aria-describedby describes the group", () => {
    render(
      <>
        <p id="theme-help">Applies on every device you sign in on.</p>
        <RadioGroup label="Theme" options={THEMES} aria-describedby="theme-help" />
      </>,
    )
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toHaveAccessibleDescription('Applies on every device you sign in on.')
  })

  it('segmented: arrow keys move and choose; the checked one is aria-checked', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<RadioGroup label="Theme" labelVisibility="hidden" variant="segmented" options={THEMES} defaultValue="light" onChange={onChange} />)
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
    expect(onChange).toHaveBeenLastCalledWith('dark')
    await expectNoAxeViolations()
  })

  it('controlled value wins; clicking the words chooses', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<RadioGroup label="Theme" variant="segmented" options={THEMES} value="system" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    await user.click(screen.getByText('Dark'))
    expect(onChange).toHaveBeenCalledWith('dark')
  })

  it('invalid: the error in words, data-state=error', () => {
    render(<RadioGroup label="Provider" options={THEMES} isInvalid errorMessage="Choose a provider." testId="settings.provider" />)
    expect(screen.getByTestId('settings.provider.error')).toHaveTextContent('Choose a provider.')
    expect(screen.getByTestId('settings.provider')).toHaveAttribute('data-state', 'error')
  })

  it('disabled: every option disabled', () => {
    render(<RadioGroup label="Theme" options={THEMES} isDisabled />)
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled()
  })

  it('controlled: the value stays until the caller changes it', async () => {
    const user = setupUser()
    render(<RadioGroup label="Theme" variant="segmented" options={THEMES} value="system" onChange={vi.fn()} testId="test.t" />)
    await user.click(screen.getByText('Dark'))
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked()
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'idle')
  })

  it('disabled refuses pointer and keyboard; data-state=disabled', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<RadioGroup label="Theme" options={THEMES} isDisabled onChange={onChange} testId="test.t" />)
    await user.click(screen.getByText('Dark'))
    await user.keyboard('{ArrowDown}')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'disabled')
  })

  it('Space chooses the focused option when none is chosen; Arrow Up and Left move back and choose, wrapping', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<RadioGroup label="Theme" options={THEMES} onChange={onChange} />)
    await user.tab()
    const light = screen.getByRole('radio', { name: 'Light' })
    expect(light).toHaveFocus()
    expect(light).not.toBeChecked()
    await user.keyboard(' ')
    expect(light).toBeChecked()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
    expect(onChange.mock.calls.map(([value]) => value)).toEqual(['light', 'system', 'dark'])
  })

  it('arrow keys skip an option that is itself disabled', async () => {
    const user = setupUser()
    render(<RadioGroup label="Theme" options={[THEMES[0], { ...THEMES[1], isDisabled: true }, THEMES[2]]} defaultValue="light" />)
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
  })

  it('read-only is marked once, by the group label, which stays the name', () => {
    render(<RadioGroup label="Storage" isReadOnly defaultValue="light" options={THEMES} testId="test.r" />)
    const group = screen.getByRole('radiogroup')
    expect(group).toHaveAccessibleName('Storage')
    expect(group.querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
  })

  it('required, in a Form: a submit with nothing chosen is refused in words, and passes once an option is chosen', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={(data) => onSubmit(data.get('theme'))} testId="test.form">
        <RadioGroup name="theme" label="Theme" options={THEMES} isRequired errorMessage="Choose a theme." testId="test.r" />
        <button type="submit">Save</button>
      </Form>,
    )
    expect(screen.getByTestId('test.r')).toHaveAttribute('data-state', 'idle')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('test.r')).toHaveAttribute('data-state', 'error')
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription(expect.stringContaining('Choose a theme.'))
    await expectNoAxeViolations(document.body)
    await user.click(screen.getByRole('radio', { name: 'Dark' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit.mock.calls).toEqual([['dark']])
  })

  it('validationBehavior="aria" lets a submit through with nothing chosen', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={(data) => onSubmit(data.get('theme'))}>
        <RadioGroup name="theme" label="Theme" options={THEMES} isRequired validationBehavior="aria" errorMessage="Choose a theme." />
        <button type="submit">Save</button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

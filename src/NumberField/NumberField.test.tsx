import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { createRef } from 'react'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Form } from '../Form'
import { expectNoAxeViolations } from '../test/a11y'
import { NumberField } from './NumberField'

describe('NumberField', () => {
  it('a spinbutton-like text box named by its label, its unit and range in words; passes axe', async () => {
    render(<NumberField label="Keep notes for" unit="days" minValue={1} maxValue={365} defaultValue={30} testId="settings.keep" />)
    const box = screen.getByRole('textbox', { name: 'Keep notes for days' })
    expect(box).toHaveValue('30')
    expect(screen.getByTestId('settings.keep.unit')).toHaveTextContent('days')
    expect(screen.getByTestId('settings.keep.description')).toHaveTextContent('From 1 to 365 days.')
    expect(box).toHaveAccessibleDescription(/From 1 to 365 days\./)
    await expectNoAxeViolations()
  })

  it('arrow keys step; the value is clamped to the range', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<NumberField label="Share" unit="%" minValue={0} maxValue={100} defaultValue={99} onChange={onChange} />)
    const box = screen.getByRole('textbox')
    await user.click(box)
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(onChange).toHaveBeenLastCalledWith(100)
    await user.clear(box)
    await user.type(box, '250')
    await user.tab()
    expect(box).toHaveValue('100')
  })

  it('Arrow Down and Page Down step down, Page Up steps up, Home and End set the lowest and highest numbers', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<NumberField label="Keep notes for" unit="days" minValue={1} maxValue={365} defaultValue={30} onChange={onChange} />)
    const box = screen.getByRole('textbox')
    await user.click(box)
    await user.keyboard('{ArrowDown}')
    expect(onChange).toHaveBeenLastCalledWith(29)
    await user.keyboard('{PageDown}')
    expect(onChange).toHaveBeenLastCalledWith(28)
    await user.keyboard('{PageUp}')
    expect(onChange).toHaveBeenLastCalledWith(29)
    await user.keyboard('{End}')
    expect(onChange).toHaveBeenLastCalledWith(365)
    await user.keyboard('{Home}')
    expect(onChange).toHaveBeenLastCalledWith(1)
    expect(box).toHaveValue('1')
  })

  it('commitBehavior validate refuses an out-of-range value instead of clamping it: kept as typed, the error says the range in words', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<NumberField label="Share" unit="%" minValue={0} maxValue={100} commitBehavior="validate" validationBehavior="aria" onChange={onChange} testId="budget.share" />)
    const box = screen.getByRole('textbox', { name: 'Share %' })
    await user.type(box, '250')
    await user.tab()
    expect(box).toHaveValue('250')
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('budget.share.error')).toHaveTextContent('Enter a number from 0 to 100 %.')
    expect(box).toHaveAccessibleDescription(/Enter a number from 0 to 100 %\./)
    await user.clear(box)
    await user.type(box, '40')
    await user.tab()
    expect(onChange).toHaveBeenLastCalledWith(40)
    expect(box).not.toHaveAttribute('aria-invalid')
    await expectNoAxeViolations()
  })

  it('refused with only a minimum or only a maximum, the error says that bound in words', async () => {
    const user = setupUser()
    const { unmount } = render(<NumberField label="Keep notes for" unit="days" minValue={1} commitBehavior="validate" validationBehavior="aria" testId="settings.keep" />)
    await user.type(screen.getByRole('textbox'), '0')
    await user.tab()
    expect(screen.getByTestId('settings.keep.error')).toHaveTextContent('Enter 1 days or more.')
    unmount()
    render(<NumberField label="Seats" maxValue={12} commitBehavior="validate" validationBehavior="aria" testId="team.seats" />)
    await user.type(screen.getByRole('textbox'), '13')
    await user.tab()
    expect(screen.getByTestId('team.seats.error')).toHaveTextContent('Enter up to 12.')
  })

  it("refusing: the range words win over a fixed errorMessage for a range error; the caller's function still decides", async () => {
    const user = setupUser()
    const { unmount } = render(<NumberField label="Share" unit="%" minValue={0} maxValue={100} commitBehavior="validate" validationBehavior="aria" errorMessage="Enter a share." testId="budget.share" />)
    await user.type(screen.getByRole('textbox'), '101')
    await user.tab()
    expect(screen.getByTestId('budget.share.error')).toHaveTextContent('Enter a number from 0 to 100 %.')
    unmount()
    render(<NumberField label="Share" unit="%" minValue={0} maxValue={100} commitBehavior="validate" validationBehavior="aria" errorMessage={() => 'Too much.'} testId="budget.share" />)
    await user.type(screen.getByRole('textbox'), '101')
    await user.tab()
    expect(screen.getByTestId('budget.share.error')).toHaveTextContent('Too much.')
  })

  it('refusing inside a Form: the submit is refused and the range words are the error and the summary line', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={onSubmit} testId="budget.form">
        <NumberField name="share" label="Share" unit="%" minValue={0} maxValue={100} commitBehavior="validate" testId="budget.share" />
        <Button type="submit">Save</Button>
      </Form>,
    )
    const box = screen.getByRole('textbox', { name: 'Share %' })
    await user.type(box, '250')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(box).toHaveValue('250')
    expect(screen.getByTestId('budget.share.error')).toHaveTextContent('Enter a number from 0 to 100 %.')
    expect(await screen.findByRole('link', { name: 'Enter a number from 0 to 100 %.' })).toBeInTheDocument()
  })

  it("the range is formatted as the box formats numbers: the field's locale and formatOptions", () => {
    const { unmount } = render(<NumberField label="Budget" unit="GBP" minValue={1000} maxValue={250000} testId="plan.budget" />)
    expect(screen.getByTestId('plan.budget.description')).toHaveTextContent('From 1,000 to 250,000 GBP.')
    unmount()
    const { unmount: unmount2 } = render(
      <I18nProvider locale="de-DE">
        <NumberField label="Frequency" unit="kHz" minValue={0.5} maxValue={1000.5} testId="tuner.frequency" />
      </I18nProvider>,
    )
    expect(screen.getByTestId('tuner.frequency.description')).toHaveTextContent('From 0,5 to 1.000,5 kHz.')
    unmount2()
    render(<NumberField label="Discount" minValue={0} maxValue={0.5} formatOptions={{ style: 'percent' }} testId="shop.discount" />)
    expect(screen.getByTestId('shop.discount.description')).toHaveTextContent('From 0% to 50%.')
  })

  it('outside its form, joined to it by `form`: the form checks it, submits it once and resets it', async () => {
    const user = setupUser()
    const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      return [...new FormData(e.currentTarget).entries()]
    })
    render(
      <>
        <form id="settings" onSubmit={onSubmit}>
          <button type="submit">Save</button>
          <button type="reset">Undo</button>
        </form>
        <NumberField form="settings" name="keep" label="Keep notes for" isRequired />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.type(screen.getByRole('textbox'), '30')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveReturnedWith([['keep', '30']])
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('inputRef reaches the input, for a caller that moves focus to it', () => {
    const ref = createRef<HTMLInputElement>()
    render(<NumberField label="Seats" inputRef={ref} />)
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Seats' }))
  })

  it('read-only: the root says data-readonly; the arrow keys change nothing', async () => {
    const user = setupUser()
    const { rerender } = render(<NumberField label="Seats" isReadOnly defaultValue={4} testId="team.seats" />)
    const box = screen.getByRole('textbox', { name: 'Seats' })
    await user.click(box)
    await user.keyboard('{ArrowUp}')
    expect(box).toHaveValue('4')
    expect(screen.getByTestId('team.seats')).toHaveAttribute('data-readonly', 'true')
    rerender(<NumberField label="Seats" defaultValue={4} testId="team.seats" />)
    expect(screen.getByTestId('team.seats')).not.toHaveAttribute('data-readonly')
  })

  it('invalid shows the error in words; data-state=error', () => {
    render(<NumberField label="Seconds" isInvalid errorMessage="Enter a whole number of seconds." testId="test.n" />)
    expect(screen.getByTestId('test.n.error')).toHaveTextContent('Enter a whole number of seconds.')
    expect(screen.getByTestId('test.n')).toHaveAttribute('data-state', 'error')
  })

  it('read-only is marked beside the label', () => {
    render(<NumberField label="Seats" isReadOnly defaultValue={4} testId="test.n" />)
    expect(screen.getByTestId('test.n').querySelector('label [data-read-only-mark]')).not.toBeNull()
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Seats')
  })
})

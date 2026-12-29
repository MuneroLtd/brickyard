import { render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { SelectContext, TextFieldContext } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Checkbox, CheckboxGroup } from '../Checkbox'
import { Form } from '../Form'
import { NumberField } from '../NumberField'
import { RadioGroup } from '../RadioGroup'
import { SearchField } from '../SearchField'
import { Select } from '../Select'
import { Slider } from '../Slider'
import { Switch } from '../Switch'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { TextField } from '../TextField'
import { ToggleGroup } from '../ToggleGroup'
import { FieldGroup } from './FieldGroup'

const ORDER = 'The end is before the start.'

function Hours({ onSave = () => undefined }: { readonly onSave?: (data: FormData) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  return (
    <Form
      validationErrors={errors}
      onSubmit={(data) => {
        const wrong = String(data.get('to')) < String(data.get('from'))
        setErrors(wrong ? { hours: ORDER } : {})
        if (!wrong) onSave(data)
      }}
      testId="shop.form"
    >
      <TextField name="shop" label="Shop" isRequired errorMessage="Enter a shop." />
      <FieldGroup label="Opening hours" name="hours" layout="row" testId="shop.hours">
        <TextField name="from" label="From" defaultValue="17:00" />
        <TextField name="to" label="To" defaultValue="09:00" />
      </FieldGroup>
      <Button type="submit">Save</Button>
    </Form>
  )
}

describe('FieldGroup', () => {
  it('is a group named by its legend and described by its hint; each box keeps its own label; passes axe', async () => {
    render(
      <FieldGroup label="Delivery address" description="Where we send the order." testId="order.address">
        <TextField label="Street" />
        <TextField label="Town" />
      </FieldGroup>,
    )
    const group = screen.getByRole('group', { name: 'Delivery address' })
    expect(group.tagName).toBe('FIELDSET')
    expect(group).toHaveAccessibleDescription('Where we send the order.')
    expect(group).toHaveAttribute('data-testid', 'order.address')
    expect(group).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('order.address.label')).toHaveTextContent('Delivery address')
    expect(screen.getByTestId('order.address.description')).toHaveTextContent('Where we send the order.')
    expect(within(group).getByRole('textbox', { name: 'Street' })).toBeInTheDocument()
    expect(within(group).getByRole('textbox', { name: 'Town' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('with no hint and no error it has no description', () => {
    render(
      <FieldGroup label="Size" testId="print.size">
        <NumberField label="Width" />
      </FieldGroup>,
    )
    expect(screen.getByRole('group', { name: 'Size' })).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByTestId('print.size.error')).not.toBeInTheDocument()
  })

  it('an error about the group shows in words, describes the group after the hint, and leaves the boxes alone', async () => {
    render(
      <FieldGroup label="Opening hours" description="Use the 24-hour clock." errorMessage={ORDER} testId="shop.hours">
        <TextField label="From" />
        <TextField label="To" />
      </FieldGroup>,
    )
    const group = screen.getByRole('group', { name: 'Opening hours' })
    expect(group).toHaveAttribute('data-state', 'error')
    expect(group).toHaveAccessibleDescription(`Use the 24-hour clock. ${ORDER}`)
    expect(screen.getByTestId('shop.hours.error')).toHaveTextContent(ORDER)
    expect(screen.getByRole('textbox', { name: 'From' })).not.toHaveAttribute('aria-invalid')
    await expectNoAxeViolations()
  })

  it("Form: the group's error from validationErrors is in the summary, and its link moves focus to the first box", async () => {
    const user = setupUser()
    render(<Hours />)
    await user.type(screen.getByRole('textbox', { name: 'Shop' }), 'Harbour')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const summary = await screen.findByTestId('shop.form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(within(summary).getAllByRole('link').map((a) => a.textContent)).toEqual([ORDER])
    expect(screen.getByTestId('shop.hours.error')).toHaveTextContent(ORDER)
    await expectNoAxeViolations()
    await user.click(within(summary).getByRole('link', { name: ORDER }))
    expect(screen.getByRole('textbox', { name: 'From' })).toHaveFocus()
  })

  it("Form: the group's error goes at the next submit attempt, also one that the browser refuses, and a good submit passes", async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<Hours onSave={onSave} />)
    const shop = screen.getByRole('textbox', { name: 'Shop' })
    const save = screen.getByRole('button', { name: 'Save' })
    await user.type(shop, 'Harbour')
    await user.click(save)
    expect(await screen.findByTestId('shop.hours.error')).toBeInTheDocument()
    // Typing does not move the page under the person: the error stays until they submit.
    const to = screen.getByRole('textbox', { name: 'To' })
    await user.clear(to)
    await user.type(to, '18:00')
    await user.clear(shop)
    expect(screen.getByTestId('shop.hours.error')).toBeInTheDocument()
    await user.click(save)
    await waitFor(() => expect(screen.queryByTestId('shop.hours.error')).not.toBeInTheDocument())
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Enter a shop.'])
    await user.type(shop, 'Harbour')
    await user.click(save)
    expect(onSave).toHaveBeenCalledTimes(1)
    const data = onSave.mock.calls[0]?.[0] as FormData
    expect([...data.keys()]).toEqual(['shop', 'from', 'to'])
    expect(screen.getByRole('group', { name: 'Opening hours' })).toHaveAttribute('data-state', 'idle')
  })

  it('Form: the same errors again, with nothing changed, are shown again; a change or a reset lets the error go', async () => {
    const user = setupUser()
    const same = { hours: ORDER, shop: 'No such shop.' }
    function Page() {
      const [errors, setErrors] = useState<Record<string, string>>({})
      return (
        <Form validationErrors={errors} onSubmit={() => setErrors(same)} testId="shop.form">
          <TextField name="shop" label="Shop" testId="shop.name" />
          <FieldGroup label="Opening hours" name="hours" testId="shop.hours">
            <TextField name="from" label="From" />
            <Checkbox name="late">Late</Checkbox>
          </FieldGroup>
          <Button type="submit">Save</Button>
          <Button type="reset">Undo</Button>
        </Form>
      )
    }
    render(<Page />)
    const save = screen.getByRole('button', { name: 'Save' })
    await user.click(save)
    expect(await screen.findByTestId('shop.hours.error')).toHaveTextContent(ORDER)
    await user.click(save)
    expect(screen.getByTestId('shop.name.error')).toHaveTextContent('No such shop.')
    expect(screen.getByTestId('shop.hours.error')).toHaveTextContent(ORDER)
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['No such shop.', ORDER])
    await user.click(screen.getByRole('checkbox', { name: 'Late' }))
    expect(screen.getByTestId('shop.hours.error')).toBeInTheDocument()
    await user.click(save)
    expect(screen.queryByTestId('shop.hours.error')).not.toBeInTheDocument()
  })

  it('Form: a reset takes the group’s error away', async () => {
    const user = setupUser()
    render(
      <Form validationErrors={{ hours: ORDER }}>
        <FieldGroup label="Opening hours" name="hours" testId="shop.hours">
          <TextField name="from" label="From" />
        </FieldGroup>
        <Button type="reset">Undo</Button>
      </Form>,
    )
    expect(await screen.findByTestId('shop.hours.error')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.queryByTestId('shop.hours.error')).not.toBeInTheDocument()
  })

  it('Form: an errorMessage of its own is listed too, and a message from the server replaces it', async () => {
    const { rerender } = render(
      <Form validationErrors={{ note: 'Enter a note.' }} testId="shop.form">
        <TextField name="note" label="Note" />
        <FieldGroup label="Opening hours" name="hours" errorMessage="Enter both times." testId="shop.hours">
          <TextField label="From" />
        </FieldGroup>
      </Form>,
    )
    expect((await screen.findAllByRole('link')).map((a) => a.textContent)).toEqual(['Enter a note.', 'Enter both times.'])
    rerender(
      <Form validationErrors={{ hours: ['Closed on that day.', 'Choose another.'] }} testId="shop.form">
        <TextField name="note" label="Note" />
        <FieldGroup label="Opening hours" name="hours" errorMessage="Enter both times." testId="shop.hours">
          <TextField label="From" />
        </FieldGroup>
      </Form>,
    )
    await waitFor(() => expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Closed on that day. Choose another.']))
    expect(screen.getByTestId('shop.hours.error')).toHaveTextContent('Closed on that day. Choose another.')
  })

  it("Form: the summary's link passes over a hidden input and a disabled box", async () => {
    const user = setupUser()
    render(
      <Form validationErrors={{ hours: ORDER }}>
        <FieldGroup label="Opening hours" name="hours">
          <input type="hidden" name="day" value="1" />
          <TextField label="Day" isDisabled />
          <TextField label="From" />
        </FieldGroup>
      </Form>,
    )
    await user.click(await screen.findByRole('link', { name: ORDER }))
    expect(screen.getByRole('textbox', { name: 'From' })).toHaveFocus()
  })

  it('disabled: every kind of field in it is disabled and says so, a plain control too, and none is submitted', async () => {
    render(
      <form data-testid="plain-form">
        <FieldGroup label="All" isDisabled testId="all.group">
          <TextField label="Text" name="text" defaultValue="a" testId="all.text" />
          <NumberField label="Number" name="number" defaultValue={2} testId="all.number" />
          <SearchField label="Search" testId="all.search" />
          <Select label="Select" options={[{ id: 'a', label: 'A' }]} testId="all.select" />
          <Checkbox name="check" value="yes" defaultSelected testId="all.check">Check</Checkbox>
          <CheckboxGroup label="Checks" options={[{ value: 'a', label: 'A' }]} testId="all.checks" />
          <RadioGroup label="Radios" name="radio" options={[{ value: 'a', label: 'One' }]} defaultValue="a" testId="all.radio" />
          <Switch testId="all.switch">Switch</Switch>
          <Slider label="Slider" testId="all.slider" />
          <input aria-label="Plain" name="plain" defaultValue="p" />
        </FieldGroup>
      </form>,
    )
    const group = screen.getByRole('group', { name: 'All' })
    expect(group).toBeDisabled()
    expect(group).toHaveAttribute('data-state', 'disabled')
    for (const field of ['text', 'number', 'search', 'select', 'check', 'checks', 'radio', 'switch', 'slider']) {
      expect(screen.getByTestId(`all.${field}`), field).toHaveAttribute('data-state', 'disabled')
    }
    expect(screen.getByRole('textbox', { name: 'Plain' })).toBeDisabled()
    expect([...new FormData(screen.getByTestId<HTMLFormElement>('plain-form')).keys()]).toEqual([])
    await expectNoAxeViolations()
  })

  it('disabled: a ToggleGroup in it says so too', () => {
    render(
      <FieldGroup label="All" isDisabled>
        <ToggleGroup label="Unit" items={[{ id: 'cm', label: 'cm' }, { id: 'in', label: 'in' }]} testId="all.unit" />
      </FieldGroup>,
    )
    expect(screen.getByTestId('all.unit')).toHaveAttribute('data-state', 'disabled')
    expect(screen.getByRole('button', { name: 'cm' })).toHaveAttribute('data-disabled')
  })

  it('turned off and on again, it keeps what was typed and chosen, and the same boxes', async () => {
    const user = setupUser()
    const group = (isDisabled: boolean) => (
      <FieldGroup label="Parcel" isDisabled={isDisabled} testId="parcel.group">
        <TextField label="Name" />
        <NumberField label="Weight" />
        <Select label="Size" options={[{ id: 's', label: 'Small' }, { id: 'l', label: 'Large' }]} testId="parcel.size" />
      </FieldGroup>
    )
    const { rerender } = render(group(false))
    await user.click(within(screen.getByTestId('parcel.size')).getByRole('button'))
    await user.click(await screen.findByRole('option', { name: 'Large' }))
    await user.type(screen.getByRole('textbox', { name: 'Weight' }), '12')
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Lamp')
    // jsdom does not take focus from a control that is disabled, so focus can only go here if the box is replaced.
    expect(name).toHaveFocus()
    rerender(group(true))
    expect(name).toBeInTheDocument()
    expect(name).toBeDisabled()
    expect(name).toHaveFocus()
    rerender(group(false))
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(name)
    expect(name).toBeEnabled()
    expect(name).toHaveFocus()
    expect(name).toHaveValue('Lamp')
    expect(screen.getByRole('textbox', { name: 'Weight' })).toHaveValue('12')
    expect(within(screen.getByTestId('parcel.size')).getByRole('button')).toHaveTextContent('Large')
  })

  it('an enabled group in a disabled one stays disabled and says so, and so do its fields', async () => {
    render(
      <FieldGroup label="Order" isDisabled testId="order.group">
        <FieldGroup label="Delivery" testId="order.delivery">
          <TextField label="Street" testId="order.street" />
          <Switch testId="order.gift">Gift</Switch>
        </FieldGroup>
        <FieldGroup label="Invoice" isDisabled={false} testId="order.invoice">
          <Select label="Terms" options={[{ id: 'a', label: 'A' }]} testId="order.terms" />
        </FieldGroup>
      </FieldGroup>,
    )
    for (const part of ['group', 'delivery', 'street', 'gift', 'invoice', 'terms']) {
      expect(screen.getByTestId(`order.${part}`), part).toHaveAttribute('data-state', 'disabled')
    }
    expect(screen.getByRole('textbox', { name: 'Street' })).toBeDisabled()
    await expectNoAxeViolations()
  })

  it("passes on what an app's own context says, enabled and disabled", () => {
    const group = (isDisabled: boolean) => (
      <TextFieldContext.Provider value={{ isReadOnly: true }}>
        <SelectContext.Provider value={{ isDisabled: true }}>
          <FieldGroup label="Order" isDisabled={isDisabled}>
            <TextField label="Street" testId="order.street" />
            <Select label="Terms" options={[{ id: 'a', label: 'A' }]} testId="order.terms" />
          </FieldGroup>
        </SelectContext.Provider>
      </TextFieldContext.Provider>
    )
    const { rerender } = render(group(false))
    expect(screen.getByTestId('order.street')).toHaveAttribute('data-readonly', 'true')
    expect(screen.getByTestId('order.street')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('order.terms')).toHaveAttribute('data-state', 'disabled')
    rerender(group(true))
    expect(screen.getByTestId('order.street')).toHaveAttribute('data-readonly', 'true')
    expect(screen.getByTestId('order.street')).toHaveAttribute('data-state', 'disabled')
  })

  it('disabled, it turns off the fields an app gives slots to, and keeps what each slot says', () => {
    render(
      <TextFieldContext.Provider value={{ slots: { from: { isReadOnly: true }, to: {} } }}>
        <FieldGroup label="Hours" isDisabled>
          <TextField slot="from" label="From" testId="shop.from" />
          <TextField slot="to" label="To" testId="shop.to" />
        </FieldGroup>
      </TextFieldContext.Provider>,
    )
    expect(screen.getByTestId('shop.from')).toHaveAttribute('data-state', 'disabled')
    expect(screen.getByTestId('shop.from')).toHaveAttribute('data-readonly', 'true')
    expect(screen.getByTestId('shop.to')).toHaveAttribute('data-state', 'disabled')
  })

  it('enabled, it leaves a field its own isDisabled', () => {
    render(
      <FieldGroup label="Size">
        <TextField label="Width" testId="print.width" />
        <TextField label="Height" isDisabled testId="print.height" />
      </FieldGroup>,
    )
    expect(screen.getByTestId('print.width')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('print.height')).toHaveAttribute('data-state', 'disabled')
  })
})

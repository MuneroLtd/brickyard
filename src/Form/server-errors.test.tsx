// What a Form does with a server's errors (`validationErrors`): an error put right in another field does not hold the
// form back, every error is said in words, and the same answer again is a new refusal.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, StrictMode, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Checkbox, CheckboxGroup } from '../Checkbox'
import { Combobox } from '../Combobox'
import { DateTimeField } from '../DateTimeField'
import { FieldGroup } from '../FieldGroup'
import { FileField } from '../FileField'
import { NumberField } from '../NumberField'
import { RadioGroup } from '../RadioGroup'
import { ScheduleField } from '../ScheduleField'
import { SearchField } from '../SearchField'
import { SecretField } from '../SecretField'
import { Select } from '../Select'
import { Slider } from '../Slider'
import { Switch } from '../Switch'
import { TagInput } from '../TagInput'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { TextField } from '../TextField'
import { Form, type FormProps } from './Form'

type Errors = NonNullable<FormProps['validationErrors']>

const summary = () => screen.queryByTestId('t.form.summary')
const form = () => screen.getByTestId('t.form')
const box = (name: string) => screen.getByRole('textbox', { name })
const links = () => within(summary()!).queryAllByRole('link').map((link) => link.textContent)
const plainLines = () => screen.queryAllByTestId('t.form.summary-item').map((line) => line.textContent)

/** A form whose server answers each submit with the next of `answers`; the last one is given again and again. */
function Range({ answers, onSave = () => undefined, children, ...props }: { readonly answers: readonly Errors[]; readonly onSave?: (data: FormData) => void } & Omit<FormProps, 'children' | 'onSubmit' | 'validationErrors'> & { readonly children?: ReactNode }) {
  const [errors, setErrors] = useState<Errors>({})
  const [count, setCount] = useState(0)
  return (
    <StrictMode>
      <Form
        {...props}
        validationErrors={errors}
        onSubmit={(data) => {
          onSave(data)
          setErrors({ ...(answers[Math.min(count, answers.length - 1)] ?? {}) })
          setCount(count + 1)
        }}
        testId="t.form"
      >
        <TextField name="start" label="Start" defaultValue="5" />
        <TextField name="end" label="End" defaultValue="3" />
        {children}
        <Button type="submit">Save</Button>
      </Form>
    </StrictMode>
  )
}

const save = (user: ReturnType<typeof setupUser>) => user.click(screen.getByRole('button', { name: 'Save' }))
const END = { end: 'End is before the start.' }

describe('Form: a server error put right in another field', () => {
  it('lets the form go: the next Save is sent, the old error goes from the field and the summary', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<Range answers={[END, {}]} onSave={onSave} />)
    await save(user)
    await waitFor(() => expect(summary()).toHaveFocus())
    expect(links()).toEqual([END.end])
    await user.clear(box('Start'))
    await user.type(box('Start'), '1')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect((onSave.mock.calls[1]![0] as FormData).get('start')).toBe('1')
    expect(summary()).toBeNull()
    expect(screen.queryByText(END.end)).toBeNull()
    expect(box('End')).not.toHaveAttribute('aria-invalid', 'true')
    expect(form()).toHaveAttribute('data-state', 'idle')
  })

  it('from the keyboard: Enter in the other field sends it', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<Range answers={[END, {}]} onSave={onSave} />)
    await save(user)
    await user.type(box('Start'), '{Enter}')
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('DateTimeField and NumberField let go too', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(
      <Range answers={[{ day: 'Closed on that day.', count: 'Too many for that day.' }, {}]} onSave={onSave}>
        <DateTimeField name="day" label="Day" granularity="day" timeZone="Europe/London" defaultValue="2026-12-26" />
        <NumberField name="count" label="Count" defaultValue={4} />
      </Range>,
    )
    await save(user)
    expect(links()).toEqual(['Closed on that day.', 'Too many for that day.'])
    await user.type(box('Start'), '1')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(summary()).toBeNull()
  })

  it('still asks the browser first: a required field left empty holds it, and only that is listed', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(
      <Range answers={[END, {}]} onSave={onSave}>
        <TextField name="note" label="Note" defaultValue="x" isRequired errorMessage="Enter a note." />
      </Range>,
    )
    await save(user)
    await user.clear(box('Note'))
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(links()).toEqual(['Enter a note.'])
    expect(screen.queryByText(END.end)).toBeNull()
    await waitFor(() => expect(summary()).toHaveFocus())
    await user.type(box('Note'), 'y')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('a required DateTimeField left empty holds it, in its own words', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(
      <Range answers={[END, {}]} onSave={onSave}>
        <DateTimeField name="day" label="Day" granularity="day" timeZone="Europe/London" defaultValue="2026-12-26" isRequired errorMessage="Enter a day." />
      </Range>,
    )
    await save(user)
    const year = screen.getByRole('spinbutton', { name: /year/i })
    await user.click(year)
    await user.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(links()).toHaveLength(1)
    expect(screen.queryByText(END.end)).toBeNull()
  })

  it('a refused submit is not heard by a form listener outside', async () => {
    const user = setupUser()
    const outside = vi.fn()
    render(
      <div onSubmit={outside}>
        <Range answers={[END]}>
          <TextField name="note" label="Note" defaultValue="x" isRequired errorMessage="Enter a note." />
        </Range>
      </div>,
    )
    await save(user)
    await user.clear(box('Note'))
    outside.mockClear()
    await save(user)
    expect(outside).not.toHaveBeenCalled()
  })

  // jsdom does not read formNoValidate itself, so each starts with an error held, when the Form asks for the browser.
  it.each([
    ['a button with formNoValidate', {}, true],
    ['validationBehavior="aria"', { validationBehavior: 'aria' as const }, false],
  ])('%s still skips the browser’s checks', async (_name, props, formNoValidate) => {
    const user = setupUser()
    const onSave = vi.fn()
    render(
      <Form {...props} validationErrors={END} onSubmit={onSave} testId="t.form">
        <TextField name="end" label="End" />
        <TextField name="note" label="Note" isRequired />
        <button type="submit" formNoValidate={formNoValidate}>
          Save a draft
        </button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save a draft' }))
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('a form with no server error keeps the browser’s own checks', () => {
    render(<Range answers={[{}]} />)
    expect(form()).not.toHaveAttribute('novalidate')
  })

  it('a reset lets go as well', async () => {
    const user = setupUser()
    render(
      <Range answers={[{ ...END, nobody: 'Orders are closed.' }]}>
        <Button type="reset">Start again</Button>
      </Range>,
    )
    await save(user)
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(summary()).toBeNull()
    expect(screen.queryByText(END.end)).toBeNull()
    expect(form()).not.toHaveAttribute('novalidate')
  })
})

describe('Form: every server error is said in words', () => {
  it('an error under a name no field has is in the summary, as text, before the links; focus; axe', async () => {
    const user = setupUser()
    render(<Range answers={[{ ...END, '': 'Orders are closed.', customer: ['No such customer.', 'Choose another.'] }]} />)
    await save(user)
    expect(plainLines()).toEqual(['Orders are closed.', 'No such customer.', 'Choose another.'])
    expect(links()).toEqual([END.end])
    expect(within(summary()!).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Orders are closed.', 'No such customer.', 'Choose another.', END.end])
    await waitFor(() => expect(summary()).toHaveFocus())
    await expectNoAxeViolations()
  })

  it('alone, it still opens the summary, and the next Save is sent', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<Range answers={[{ nobody: 'Orders are closed.' }, {}]} onSave={onSave} />)
    await save(user)
    await waitFor(() => expect(summary()).toHaveFocus())
    expect(form()).toHaveAttribute('data-state', 'error')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(summary()).toBeNull()
  })

  it('with errorSummary off, the summary holds only what no field says', async () => {
    const user = setupUser()
    render(<Range answers={[{ ...END, nobody: 'Orders are closed.' }]} errorSummary={false} />)
    await save(user)
    expect(plainLines()).toEqual(['Orders are closed.'])
    expect(links()).toEqual([])
    expect(screen.getAllByText(END.end)).toHaveLength(1)
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('two alike messages: the one with no field is not taken for the one a field says', async () => {
    const user = setupUser()
    render(<Range answers={[{ end: 'Taken.', nobody: 'Taken.' }]} />)
    await save(user)
    expect(plainLines()).toEqual(['Taken.'])
    expect(links()).toEqual(['Taken.'])
  })

  it('an empty error says nothing and is not listed', () => {
    render(
      <Form validationErrors={{ nobody: [], other: '' }} testId="t.form">
        <TextField name="title" label="Title" />
      </Form>,
    )
    expect(plainLines()).toEqual([])
  })

  it('an error the person has answered in its field does not come back as a line of its own', async () => {
    const user = setupUser()
    function App() {
      const [note, setNote] = useState('')
      return (
        <Form validationErrors={{ kind: 'Choose another.' }} testId="t.form">
          <RadioGroup name="kind" label="Kind" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />
          <TextField name="note" label="Note" value={note} onChange={setNote} />
        </Form>
      )
    }
    render(<App />)
    expect(links()).toEqual(['Choose another.'])
    await user.click(screen.getByRole('radio', { name: 'B' }))
    await user.type(box('Note'), 'abc')
    expect(plainLines()).toEqual([])
  })

  it('a field that appears later takes its error from the summary’s plain lines', async () => {
    function App({ more }: { readonly more: boolean }) {
      return (
        <Form validationErrors={ERRORS} testId="t.form">
          {more ? <TextField name="late" label="Late" /> : <TextField name="title" label="Title" />}
        </Form>
      )
    }
    const ERRORS = { late: 'Enter a time.' }
    const page = render(<App more={false} />)
    expect(plainLines()).toEqual(['Enter a time.'])
    page.rerender(<App more />)
    expect(plainLines()).toEqual([])
    expect(links()).toEqual(['Enter a time.'])
  })

  it('hostile text is text, and names an object has already are only names', async () => {
    const user = setupUser()
    const errors = JSON.parse('{"__proto__": "One.", "constructor": "<img src=x onerror=alert(1)>", "toString": "Three."}') as Errors
    function App() {
      const [shown, setShown] = useState<Errors>({})
      return (
        <Form validationErrors={shown} onSubmit={() => setShown(errors)} testId="t.form">
          <TextField name="title" label="Title" />
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<App />)
    await save(user)
    expect(plainLines()).toEqual(['One.', '<img src=x onerror=alert(1)>', 'Three.'])
    expect(summary()!.querySelector('img')).toBeNull()
  })

  it('Checkbox with no errorMessage says the server’s error under itself, and the summary links to it', async () => {
    const user = setupUser()
    render(
      <Range answers={[{ agree: 'Agree to the new terms.' }]}>
        <Checkbox name="agree" testId="t.agree">
          I agree
        </Checkbox>
      </Range>,
    )
    await save(user)
    expect(screen.getByTestId('t.agree.error')).toHaveTextContent('Agree to the new terms.')
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toHaveAccessibleDescription('Agree to the new terms.')
    await user.click(within(summary()!).getByRole('link', { name: 'Agree to the new terms.' }))
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('an error on a CheckboxGroup is said once, not under each of its checkboxes', async () => {
    const user = setupUser()
    render(
      <Range answers={[{ days: 'Choose fewer days.' }]}>
        <CheckboxGroup name="days" label="Days" options={[{ value: 'mon', label: 'Monday' }, { value: 'tue', label: 'Tuesday' }]} defaultValue={['mon']} testId="t.days" />
      </Range>,
    )
    await save(user)
    expect(screen.getAllByText('Choose fewer days.')).toHaveLength(2)
    expect(screen.queryByTestId('t.days.option.error')).toBeNull()
  })

  const options = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ]
  const values = options.map(({ id, label }) => ({ value: id, label }))
  /** Each field that submits under a name, and whether it has a place of its own for an error. */
  const FIELDS: readonly (readonly [string, boolean, ReactNode])[] = [
    ['TextField', true, <TextField name="f" label="F" />],
    ['TextField multiline', true, <TextField name="f" label="F" multiline />],
    ['NumberField', true, <NumberField name="f" label="F" defaultValue={1234.5} />],
    ['SearchField', true, <SearchField name="f" label="F" />],
    ['SecretField', true, <SecretField name="f" label="F" purpose="secret" />],
    ['Select', true, <Select name="f" label="F" options={options} defaultValue="a" />],
    ['Combobox', true, <Combobox name="f" label="F" options={options} defaultValue="a" />],
    ['Checkbox', true, <Checkbox name="f">F</Checkbox>],
    ['CheckboxGroup', true, <CheckboxGroup name="f" label="F" options={values} />],
    ['RadioGroup', true, <RadioGroup name="f" label="F" options={values} />],
    ['TagInput', true, <TagInput name="f" label="F" defaultValue={['one']} />],
    ['FileField', true, <FileField name="f" label="F" />],
    ['DateTimeField', true, <DateTimeField name="f" label="F" timeZone="Europe/London" />],
    ['ScheduleField', true, <ScheduleField name="f" label="F" timeZone="Europe/London" defaultValue={null} />],
    ['FieldGroup', true, (
      <FieldGroup name="f" label="F">
        <TextField name="g" label="G" />
      </FieldGroup>
    )],
    ['Switch', false, <Switch name="f">F</Switch>],
    ['Slider', false, <Slider name="f" label="F" />],
  ]
  it.each(FIELDS)('%s: its error is on screen, once in the summary', (_name, hasPlace, field) => {
    render(
      <Form validationErrors={{ f: 'The server says no.' }} testId="t.form">
        {field}
      </Form>,
    )
    expect(within(summary()!).getAllByText('The server says no.')).toHaveLength(1)
    expect(links()).toEqual(hasPlace ? ['The server says no.'] : [])
    expect(plainLines()).toEqual(hasPlace ? [] : ['The server says no.'])
  })
})

describe('Form: the same answer again', () => {
  it('is a new refusal: on the field, in the summary, and focus goes there', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    render(<Range answers={[END]} onSave={onSave} />)
    for (const time of [1, 2, 3]) {
      await save(user)
      expect(onSave).toHaveBeenCalledTimes(time)
      expect(links()).toEqual([END.end])
      expect(screen.getAllByText(END.end)).toHaveLength(2)
      expect(box('End')).toHaveAttribute('aria-invalid', 'true')
      await waitFor(() => expect(summary()).toHaveFocus())
    }
  })

  it('also when the person changed the field it is about', async () => {
    const user = setupUser()
    render(<Range answers={[END]} />)
    await save(user)
    await user.type(box('End'), '1')
    await save(user)
    expect(links()).toEqual([END.end])
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('in the very same object: shown again while nothing has changed, gone once something has', async () => {
    const user = setupUser()
    const onSave = vi.fn()
    function App() {
      const [errors, setErrors] = useState<Errors>({})
      return (
        <Form
          validationErrors={errors}
          onSubmit={() => {
            onSave()
            setErrors(END)
          }}
          testId="t.form"
        >
          <TextField name="start" label="Start" />
          <TextField name="end" label="End" />
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<App />)
    await save(user)
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(links()).toEqual([END.end])
    await waitFor(() => expect(summary()).toHaveFocus())
    await user.type(box('Start'), '1')
    await save(user)
    expect(onSave).toHaveBeenCalledTimes(3)
    expect(summary()).toBeNull()
  })

  it('an equal object from a re-render of the page is not a new answer and does not pull focus', async () => {
    const user = setupUser()
    function App() {
      const [note, setNote] = useState('')
      return (
        <Form validationErrors={{ end: 'Taken.' }} onSubmit={() => undefined} testId="t.form">
          <TextField name="end" label="End" defaultValue="3" />
          <TextField name="note" label="Note" value={note} onChange={setNote} />
        </Form>
      )
    }
    render(<App />)
    await waitFor(() => expect(summary()).toHaveFocus())
    await user.type(box('Note'), 'abc')
    expect(box('Note')).toHaveFocus()
    expect(box('Note')).toHaveValue('abc')
  })

  it('after the browser refused, a re-render with the old errors does not bring them back', async () => {
    const user = setupUser()
    function App() {
      const [note, setNote] = useState('x')
      return (
        <Form validationErrors={{ end: 'Taken.' }} onSubmit={() => undefined} testId="t.form">
          <TextField name="end" label="End" defaultValue="3" />
          <TextField name="note" label="Note" value={note} onChange={setNote} isRequired errorMessage="Enter a note." />
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<App />)
    await user.clear(box('Note'))
    await save(user)
    expect(links()).toEqual(['Enter a note.'])
    await user.type(box('Note'), 'abc')
    expect(box('Note')).toHaveFocus()
    expect(screen.queryByText('Taken.')).toBeNull()
  })

  it('while the answer is awaited (isPending), old errors passed in a new object stay away; they show when it ends', async () => {
    const user = setupUser()
    let answer = () => undefined as void
    function App() {
      const [message] = useState('Taken.')
      const [isPending, setPending] = useState(false)
      answer = () => setPending(false)
      return (
        <Form validationErrors={{ end: message }} isPending={isPending} onSubmit={() => setPending(true)} testId="t.form">
          <TextField name="end" label="End" defaultValue="3" />
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<App />)
    await save(user)
    expect(form()).toHaveAttribute('data-state', 'pending')
    expect(screen.queryByText('Taken.')).toBeNull()
    act(() => answer())
    expect(links()).toEqual(['Taken.'])
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('two presses in a row while the first is in flight send it once', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    function App() {
      const [isPending, setPending] = useState(false)
      return (
        <Form
          validationErrors={END}
          isPending={isPending}
          onSubmit={() => {
            onSubmit()
            setPending(true)
          }}
          testId="t.form"
        >
          <TextField name="end" label="End" />
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<App />)
    await user.dblClick(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

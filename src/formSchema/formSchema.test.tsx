// A Form with a schema: the browser's checks, then the schema, then the server; each issue on its field and in the summary;
// slow, late and failed checks.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { type ReactNode, StrictMode, useState } from 'react'
import * as v from 'valibot'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { z } from 'zod'
import { Button } from '../Button'
import { Checkbox, CheckboxGroup } from '../Checkbox'
import { Combobox } from '../Combobox'
import { DateTimeField } from '../DateTimeField'
import { FieldGroup } from '../FieldGroup'
import { FileField } from '../FileField'
import { Form, type FormProps } from '../Form'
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
import { formSchema, type SchemaIssue, type SchemaResult, type StandardSchema } from './index'

const FAILED = 'The form could not be checked. Try again.'
const summary = () => screen.queryByTestId('t.form.summary')
const form = () => screen.getByTestId('t.form')
const box = (name: string) => screen.getByRole('textbox', { name })
const links = () => within(summary()!).queryAllByRole('link').map((link) => link.textContent)
const plainLines = () => screen.queryAllByTestId('t.form.summary-item').map((line) => line.textContent)
type User = ReturnType<typeof setupUser>
const save = (user: User) => user.click(screen.getByRole('button', { name: 'Save' }))
const retype = async (user: User, name: string, text: string) => {
  await user.clear(box(name))
  await user.type(box(name), text)
}

/** A schema of our own, for what no library's schema shows. */
const schemaOf = <Output,>(validate: (value: unknown) => SchemaResult<Output> | Promise<SchemaResult<Output>>): StandardSchema<Output> => ({ '~standard': { version: 1, vendor: 'test', validate } })
const refusing = (...issues: readonly SchemaIssue[]) => schemaOf<never>(() => ({ issues }))

function Range<Output>({ children, ...props }: Omit<FormProps<Output>, 'children'> & { readonly children?: ReactNode }) {
  return (
    <StrictMode>
      <Form {...props} testId="t.form">
        <TextField name="start" label="Start" defaultValue="5" />
        <TextField name="end" label="End" defaultValue="3" />
        {children}
        <Button type="submit">Save</Button>
      </Form>
    </StrictMode>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const numbers = ['start', 'end']
const RANGES: readonly (readonly [string, StandardSchema<{ start: number; end: number }>])[] = [
  ['Zod', z.object({ start: z.number('Enter a start.'), end: z.number('Enter an end.') }).refine((x) => x.end > x.start, { path: ['end'], message: 'End is before the start.' })],
  [
    'Valibot',
    v.pipe(
      v.object({ start: v.number('Enter a start.'), end: v.number('Enter an end.') }),
      v.forward(
        v.partialCheck([['start'], ['end']], (x) => x.end > x.start, 'End is before the start.'),
        ['end'],
      ),
    ),
  ],
]

describe.each(RANGES)('formSchema with %s', (_name, range) => {
  it('puts an issue on its field and in the summary, takes focus; put right in the other field, the form goes, with the schema’s value', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<Range schema={formSchema(range, { numbers })} onSubmit={onSubmit} />)
    await save(user)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(links()).toEqual(['End is before the start.'])
    await waitFor(() => expect(summary()).toHaveFocus())
    expect(box('End')).toHaveAttribute('aria-invalid', 'true')
    expect(box('End')).toHaveAccessibleDescription('End is before the start.')
    expect(form()).toHaveAttribute('data-state', 'error')
    await expectNoAxeViolations()

    await retype(user, 'Start', '1')
    await save(user)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![2]).toEqual({ start: 1, end: 3 })
    expect(summary()).toBeNull()
    expect(box('End')).not.toHaveAttribute('aria-invalid', 'true')
    expect(form()).toHaveAttribute('data-state', 'idle')
  })

  it('an empty box holds the form; isRequired on the field gives it its words, whichever library checks', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form schema={formSchema(range, { numbers })} onSubmit={onSubmit} testId="t.form">
        <TextField name="start" label="Start" isRequired errorMessage="Enter when it starts." />
        <TextField name="end" label="End" defaultValue="3" />
        <Button type="submit">Save</Button>
      </Form>,
    )
    await save(user)
    expect(links()).toEqual(['Enter when it starts.'])
    await user.type(box('Start'), '1')
    await user.clear(box('End'))
    await save(user)
    expect(links()).toHaveLength(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('several issues are listed in the order of the fields', async () => {
    const user = setupUser()
    render(<Range schema={formSchema(range, { numbers })} />)
    await retype(user, 'Start', 'five')
    await retype(user, 'End', 'three')
    await save(user)
    expect(links()).toEqual(['Enter a start.', 'Enter an end.'])
  })
})

describe('formSchema: where an issue is said', () => {
  it('with no field of its own, in the summary as text; also with errorSummary off', async () => {
    const user = setupUser()
    render(<Range schema={formSchema(refusing({ message: 'Orders are closed.' }, { message: 'Ask for a quote.' }, { message: 'No such field.', path: ['gone', 'away'] }, { message: 'Too low.', path: ['end'] }))} errorSummary={false} />)
    await save(user)
    expect(plainLines()).toEqual(['Orders are closed.', 'Ask for a quote.', 'No such field.'])
    expect(links()).toEqual([])
    expect(screen.getByText('Too low.')).toBeInTheDocument()
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('one message for each field, the first; each bad item of a list keeps its own', async () => {
    const user = setupUser()
    const issues: SchemaIssue[] = [
      { message: 'Too low.', path: ['end'] },
      { message: 'Not even.', path: ['end'] },
      { message: 'Monday is full.', path: ['days', 0] },
      { message: 'Friday is closed.', path: ['days', { key: 4 }] },
    ]
    render(
      <Range schema={formSchema(refusing(...issues))}>
        <CheckboxGroup name="days" label="Days" options={[{ value: 'mon', label: 'Monday' }]} />
      </Range>,
    )
    await save(user)
    expect(links()).toEqual(['Too low.', 'Monday is full. Friday is closed.'])
  })

  it('a nested path reaches the field with the dotted name, or the group round it', async () => {
    const user = setupUser()
    render(
      <Range schema={formSchema(refusing({ message: 'Enter a city.', path: ['address', 'city'] }, { message: 'No such country.', path: ['address', 'country'] }))}>
        <FieldGroup name="address" label="Address">
          <TextField name="address.city" label="City" />
        </FieldGroup>
      </Range>,
    )
    await save(user)
    expect(links()).toEqual(['Enter a city.', 'No such country.'])
  })

  it('hostile words are text, and hostile names are only names', async () => {
    const user = setupUser()
    render(<Range schema={formSchema(refusing({ message: '<img src=x onerror=alert(1)>', path: ['__proto__'] }, { message: 'b', path: ['constructor'] }, { message: 'c', path: [Symbol('x')] }))} />)
    await save(user)
    expect(plainLines()).toEqual(['<img src=x onerror=alert(1)>', 'b', 'c'])
    expect(summary()!.querySelector('img')).toBeNull()
  })

  it('a refusal always says something: no issues, or one with no words', async () => {
    const user = setupUser()
    const page = render(<Range schema={formSchema(refusing())} />)
    await save(user)
    expect(plainLines()).toEqual([FAILED])
    page.unmount()
    render(<Range schema={formSchema(refusing({ message: '', path: ['end'] }), { failedText: 'Check this.' })} />)
    await save(user)
    expect(links()).toEqual(['Check this.'])
  })

  const options = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ]
  const values = options.map(({ id, label }) => ({ value: id, label }))

  it('every kind of field takes an issue by its name, and none is lost', async () => {
    const user = setupUser()
    const fields: Readonly<Record<string, ReactNode>> = {
      text: <TextField name="text" label="Text" />,
      number: <NumberField name="number" label="Number" defaultValue={1234.5} />,
      search: <SearchField name="search" label="Search" />,
      secret: <SecretField name="secret" label="Secret" purpose="secret" />,
      select: <Select name="select" label="Select" options={options} defaultValue="a" />,
      combo: <Combobox name="combo" label="Combo" options={options} defaultValue="a" />,
      check: <Checkbox name="check">Check</Checkbox>,
      checks: <CheckboxGroup name="checks" label="Checks" options={values} defaultValue={['a']} />,
      radio: <RadioGroup name="radio" label="Radio" options={values} defaultValue="a" />,
      tags: <TagInput name="tags" label="Tags" defaultValue={['one']} />,
      file: <FileField name="file" label="File" />,
      when: <DateTimeField name="when" label="When" timeZone="Europe/London" defaultValue="2026-12-26T09:00:00Z" />,
      day: <DateTimeField name="day" label="Day" granularity="day" timeZone="Europe/London" />,
      schedule: <ScheduleField name="schedule" label="Schedule" timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} />,
      group: (
        <FieldGroup name="group" label="Group">
          <TextField name="group.city" label="City" />
        </FieldGroup>
      ),
      slider: <Slider name="slider" label="Slider" defaultValue={3} />,
      switch: <Switch name="switch">Switch</Switch>,
    }
    const names = [...Object.keys(fields), 'group.city', 'checks.1', 'tags.0']
    render(
      <Form schema={formSchema(refusing(...names.map((name) => ({ message: `<${name}>`, path: name.split('.') }))))} testId="t.form">
        {Object.entries(fields).map(([name, field]) => (
          <div key={name}>{field}</div>
        ))}
        <Button type="submit">Save</Button>
      </Form>,
    )
    await save(user)
    const words = links().join(' ')
    expect(names.filter((name) => !words.includes(`<${name}>`))).toEqual(['slider', 'switch'])
    expect(plainLines()).toEqual(['<slider>', '<switch>'])
  })

  it('1,000 issues are all said', async () => {
    const user = setupUser()
    render(<Range schema={formSchema(refusing(...Array.from({ length: 1000 }, (_, i) => ({ message: `Row ${i}`, path: ['rows', i] }))))} />)
    await save(user)
    expect(plainLines()).toHaveLength(1000)
  })
})

describe('formSchema: which check comes first', () => {
  it('the browser’s; the schema runs only once they pass', async () => {
    const user = setupUser()
    const validate = vi.fn((value: unknown) => ({ value }))
    const onSubmit = vi.fn()
    render(
      <Range schema={formSchema(schemaOf(validate))} onSubmit={onSubmit}>
        <TextField name="must" label="Must" isRequired errorMessage="Fill it in." />
      </Range>,
    )
    await save(user)
    expect(validate).not.toHaveBeenCalled()
    expect(links()).toEqual(['Fill it in.'])
    await waitFor(() => expect(summary()).toHaveFocus())
    await user.type(box('Must'), 'x')
    await save(user)
    expect(validate).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('a DateTimeField’s own limits hold the schema back', async () => {
    const user = setupUser()
    const validate = vi.fn((value: unknown) => ({ value }))
    render(
      <Range schema={formSchema(schemaOf(validate))}>
        <DateTimeField name="day" label="Day" granularity="day" timeZone="Europe/London" defaultValue="2026-12-26" minValue="2026-12-28" />
      </Range>,
    )
    await save(user)
    expect(validate).not.toHaveBeenCalled()
    expect(links()).toHaveLength(1)
  })

  it('a plain control that is not a React Aria field keeps the browser’s own refusal', async () => {
    const user = setupUser()
    const validate = vi.fn((value: unknown) => ({ value }))
    render(
      <Range schema={formSchema(schemaOf(validate))}>
        <input name="code" aria-label="Code" required />
      </Range>,
    )
    let prevented: boolean | null = null
    box('Code').addEventListener('invalid', (event) => (prevented = event.defaultPrevented))
    await save(user)
    expect(prevented).toBe(false)
    expect(validate).not.toHaveBeenCalled()
  })

  it('formNoValidate skips the browser’s checks, not the schema', async () => {
    const user = setupUser()
    const validate = vi.fn((value: unknown) => ({ value }))
    render(
      <Range schema={formSchema(schemaOf(validate))}>
        <TextField name="must" label="Must" isRequired />
        <button type="submit" formNoValidate>
          Save a draft
        </button>
      </Range>,
    )
    await user.click(screen.getByRole('button', { name: 'Save a draft' }))
    expect(validate).toHaveBeenCalledTimes(1)
  })

  it('validationBehavior="aria" leaves it to the schema: one round of errors', async () => {
    const user = setupUser()
    render(
      <Range schema={formSchema(z.object({ must: z.string('Fill it in.'), end: z.string().min(2, 'Two or more.') }))} validationBehavior="aria">
        <TextField name="must" label="Must" isRequired />
      </Range>,
    )
    await save(user)
    expect(links()).toEqual(['Two or more.', 'Fill it in.'])
    expect(box('Must')).toBeRequired()
  })

  it('the server last: its error shows after the schema passes, goes at the next submit, and shows again when said again', async () => {
    const user = setupUser()
    function App() {
      const [errors, setErrors] = useState<Record<string, string>>({})
      return <Range schema={formSchema(z.object({ start: z.string('Enter a start.') }))} validationErrors={errors} onSubmit={() => setErrors({ end: 'Taken.' })} />
    }
    render(<App />)
    await save(user)
    expect(links()).toEqual(['Taken.'])
    await user.clear(box('Start'))
    await save(user)
    expect(links()).toEqual(['Enter a start.'])
    expect(screen.queryByText('Taken.')).toBeNull()
    await user.type(box('Start'), '1')
    await save(user)
    expect(links()).toEqual(['Taken.'])
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('what the schema found stays while the page renders again with the server’s old or cleared errors', async () => {
    const user = setupUser()
    function App() {
      const [note, setNote] = useState('')
      return (
        <Range schema={formSchema(refusing({ message: 'Too low.', path: ['end'] }))} validationErrors={note.length > 1 ? {} : { start: 'Taken.' }}>
          <TextField name="note" label="Note" value={note} onChange={setNote} />
        </Range>
      )
    }
    render(<App />)
    expect(links()).toEqual(['Taken.'])
    await save(user)
    expect(links()).toEqual(['Too low.'])
    await user.type(box('Note'), 'abc')
    expect(box('Note')).toHaveFocus()
    expect(links()).toEqual(['Too low.'])
  })
})

describe('formSchema: a check that takes time', () => {
  function later() {
    const calls: { readonly value: unknown; readonly done: (result: SchemaResult<string>) => void; readonly fail: (error: unknown) => void }[] = []
    const schema = formSchema(schemaOf<string>((value) => new Promise((done, fail) => void calls.push({ value, done, fail }))))
    return { calls, schema }
  }

  it('is pending meanwhile, and tells the page when it starts and ends', async () => {
    const user = setupUser()
    const { calls, schema } = later()
    const onSubmit = vi.fn()
    const onCheckingChange = vi.fn()
    render(<Range schema={schema} onSubmit={onSubmit} onCheckingChange={onCheckingChange} />)
    await save(user)
    expect(form()).toHaveAttribute('data-state', 'pending')
    expect(form()).toHaveAttribute('aria-busy', 'true')
    expect(onCheckingChange.mock.calls).toEqual([[true]])
    await act(async () => calls[0]!.done({ value: 'ok' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(form()).toHaveAttribute('data-state', 'idle')
    expect(onCheckingChange.mock.calls).toEqual([[true], [false]])
  })

  it('a Form that goes while its check runs tells the page that it is over', async () => {
    const user = setupUser()
    const { schema } = later()
    const onCheckingChange = vi.fn()
    const { unmount } = render(<Range schema={schema} onCheckingChange={onCheckingChange} />)
    await save(user)
    unmount()
    expect(onCheckingChange.mock.calls).toEqual([[true], [false]])
  })

  it('a schema that answers at once is never pending', async () => {
    const user = setupUser()
    const onCheckingChange = vi.fn()
    render(<Range schema={formSchema(schemaOf((value) => ({ value })))} onCheckingChange={onCheckingChange} />)
    await save(user)
    expect(onCheckingChange).not.toHaveBeenCalled()
  })

  it('only the last check is heard, whatever order they end in, and what was checked is what is submitted', async () => {
    const user = setupUser()
    const { calls, schema } = later()
    const onSubmit = vi.fn()
    render(<Range schema={schema} onSubmit={onSubmit} />)
    await save(user)
    await retype(user, 'End', '9')
    await save(user)
    await retype(user, 'End', '10')
    await act(async () => calls[1]!.done({ value: 'second' }))
    await act(async () => calls[0]!.done({ issues: [{ message: 'Old.', path: ['end'] }] }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![2]).toBe('second')
    expect((onSubmit.mock.calls[0]![0] as FormData).get('end')).toBe('9')
    expect(screen.queryByText('Old.')).toBeNull()
    expect(form()).toHaveAttribute('data-state', 'idle')
  })

  it('a second submit that the browser refuses ends the first check', async () => {
    const user = setupUser()
    const { calls, schema } = later()
    const onSubmit = vi.fn()
    render(
      <Range schema={schema} onSubmit={onSubmit}>
        <TextField name="must" label="Must" defaultValue="x" isRequired errorMessage="Fill it in." />
      </Range>,
    )
    await save(user)
    await user.clear(box('Must'))
    await save(user)
    await act(async () => calls[0]!.done({ value: 'old' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(links()).toEqual(['Fill it in.'])
    expect(form()).toHaveAttribute('data-state', 'error')
  })

  it('a reset, and leaving the page, end it', async () => {
    const user = setupUser()
    const { calls, schema } = later()
    const onSubmit = vi.fn()
    const page = render(
      <Range schema={schema} onSubmit={onSubmit}>
        <Button type="reset">Start again</Button>
      </Range>,
    )
    await save(user)
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(form()).toHaveAttribute('data-state', 'idle')
    await act(async () => calls[0]!.done({ value: '1' }))
    await save(user)
    page.unmount()
    await act(async () => calls[1]!.done({ value: '1' }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('a late refusal moves focus to the summary', async () => {
    const user = setupUser()
    const { calls, schema } = later()
    render(<Range schema={schema} />)
    await save(user)
    await user.click(box('Start'))
    await act(async () => calls[0]!.done({ issues: [{ message: 'Taken.', path: ['end'] }] }))
    expect(links()).toEqual(['Taken.'])
    await waitFor(() => expect(summary()).toHaveFocus())
  })

  it('a schema that throws, or whose promise fails, says so, submits nothing, reports the error, and can be tried again', async () => {
    const user = setupUser()
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const onSubmit = vi.fn()
    const broken = schemaOf<never>(() => {
      throw new Error('broken')
    })
    const page = render(<Range schema={formSchema(broken)} onSubmit={onSubmit} />)
    await save(user)
    expect(plainLines()).toEqual([FAILED])
    page.unmount()

    const { calls, schema } = later()
    render(<Range schema={schema} onSubmit={onSubmit} />)
    await save(user)
    await act(async () => calls[0]!.fail(new Error('offline')))
    expect(plainLines()).toEqual([FAILED])
    expect(report.mock.calls.map(([error]) => (error as Error).message)).toEqual(['broken', 'offline'])
    expect(onSubmit).not.toHaveBeenCalled()
    await save(user)
    await act(async () => calls[1]!.done({ value: 'ok' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(summary()).toBeNull()
  })
})

describe('formSchema: the rest', () => {
  it('toInput takes the place of the names', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<Range schema={formSchema(z.object({ span: z.number() }), { toInput: (data) => ({ span: Number(data.get('start')) - Number(data.get('end')) }) })} onSubmit={onSubmit} />)
    await save(user)
    expect(onSubmit.mock.calls[0]![2]).toEqual({ span: 2 })
  })

  it('one schema object serves two forms at once', async () => {
    const user = setupUser()
    const schema = formSchema(z.object({ a: z.string('Enter A.') }))
    render(
      <>
        <Form schema={schema} testId="t.one">
          <TextField name="a" label="A" />
          <Button type="submit">Save one</Button>
        </Form>
        <Form schema={schema} testId="t.two">
          <TextField name="b" label="B" />
          <Button type="submit">Save two</Button>
        </Form>
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Save two' }))
    await user.click(screen.getByRole('button', { name: 'Save one' }))
    expect(within(screen.getByTestId('t.one.summary')).getAllByRole('link')).toHaveLength(1)
    expect(within(screen.getByTestId('t.two.summary')).queryAllByRole('link')).toHaveLength(0)
  })

  it('renders on a server', () => {
    const html = renderToString(
      <Form schema={formSchema(z.object({}))} testId="t.form">
        <TextField name="a" label="A" />
      </Form>,
    )
    expect(html).toContain('data-testid="t.form"')
  })

  it('types the value from each library’s schema; without a schema a handler is as before', () => {
    const order = formSchema(z.object({ quantity: z.coerce.number() }))
    const parcel = formSchema(v.object({ weight: v.pipe(v.string(), v.transform(Number)) }))
    const page = [
      <Form key="zod" schema={order} onSubmit={(_data, _event, value) => expectTypeOf(value).toEqualTypeOf<{ quantity: number }>()}>
        x
      </Form>,
      <Form key="valibot" schema={parcel} onSubmit={(_data, _event, value) => expectTypeOf(value).toEqualTypeOf<{ weight: number }>()}>
        x
      </Form>,
      <Form key="none" onSubmit={(data: FormData) => void data.get('x')}>
        x
      </Form>,
    ]
    const props: FormProps = { children: null, onSubmit: (data, event) => void [data.get('x'), event.type] }
    expect([...page, <Form key="spread" {...props} />]).toHaveLength(4)
  })
})

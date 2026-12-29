import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, StrictMode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Button } from '../Button'
import { Dialog, DialogTrigger } from '../Dialog'
import { FieldGroup } from '../FieldGroup'
import { Form } from '../Form'
import { KeymapProvider } from '../Keymap'
import { setupUser } from '../test-kit'
import { TextField } from '../TextField'
import { expectNoAxeViolations } from '../test/a11y'
import { DateTimeField, type DateTimeFieldProps } from './DateTimeField'

const NOW = '2026-12-26T09:00:40Z'

/** The provider an app has: British English, and a clock that stands still. */
function App({ children, now = NOW, locale = 'en-GB' }: { readonly children: ReactNode; readonly now?: string; readonly locale?: string }) {
  return (
    <BrickyardProvider locale={locale} testMode={{ now }}>
      {children}
    </BrickyardProvider>
  )
}

const field = (props: Partial<DateTimeFieldProps> = {}) => <DateTimeField label="Start time" timeZone="Europe/London" name="starts_at" testId="event.starts" {...props} />

const root = () => screen.getByTestId('event.starts')
const box = () => screen.getByRole('group', { name: 'Start time' })
const part = (type: string) => within(box()).getByRole('spinbutton', { name: new RegExp(`^${type}, `) })
const submitted = () => screen.getByTestId<HTMLInputElement>('event.starts.input').value
const problem = () => screen.queryByTestId('event.starts.error')?.textContent ?? null
const open = () => screen.getByRole('button', { name: 'Open the calendar Start time' })
/** The parts as they are read, without the marks React Aria puts round a time for right-to-left pages. */
const shown = () => (box().textContent ?? '').replace(/[\u2066\u2069]/g, '').replace(/\u202f/g, ' ')
const day = (date: string) => screen.getByRole('button', { name: new RegExp(`\\b${date}`) })

describe('DateTimeField: the value and its zone', () => {
  it('shows an instant in its zone, on the 24-hour clock, with GMT beside it and the zone written out; passes axe', async () => {
    render(<App>{field({ defaultValue: '2026-01-02T12:00:00Z', description: 'When the doors open.' })}</App>)
    expect(shown()).toMatch(/^02\/01\/2026, 12:00 GMT$/)
    expect(screen.getByTestId('event.starts.zone')).toHaveTextContent('London time (Europe/London)')
    expect(box()).toHaveAccessibleDescription(expect.stringContaining('London time (Europe/London)'))
    expect(box()).toHaveAccessibleDescription(expect.stringContaining('When the doors open.'))
    expect(submitted()).toBe('2026-01-02T12:00:00Z')
    expect(root()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('in July it reads BST, and the hour is the one on the clock there', () => {
    render(<App>{field({ defaultValue: '2026-07-02T12:00:00Z' })}</App>)
    expect(shown()).toMatch(/^02\/07\/2026, 13:00 BST$/)
  })

  it('a typed time gives the new instant, as a string, and submits it under its name', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={(data) => onSubmit([...data.entries()])}>
          {field({ defaultValue: '2026-01-02T12:00:00Z', onChange })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(part('hour'))
    await user.keyboard('1330')
    expect(onChange).toHaveBeenLastCalledWith('2026-01-02T13:30:00Z')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith([['starts_at', '2026-01-02T13:30:00Z']])
  })

  it('typed from empty: nothing is given until it is whole, then the instant', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ onChange })}</App>)
    await user.click(part('day'))
    await user.keyboard('02072026')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('1300')
    expect(onChange.mock.calls).toEqual([['2026-07-02T12:00:00Z']])
    expect(submitted()).toBe('2026-07-02T12:00:00Z')
  })

  it('cleared, it gives null and submits nothing', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ granularity: 'day', defaultValue: '2026-12-26', onChange })}</App>)
    for (const type of ['day', 'month', 'year']) {
      await user.click(part(type))
      await user.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}')
    }
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(submitted()).toBe('')
  })

  it('an instant the person does not touch goes back as it came, seconds and all; an edited one is to the minute', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: '2026-01-02T12:00:30.500Z' })}</App>)
    expect(submitted()).toBe('2026-01-02T12:00:30.500Z')
    await user.click(part('minute'))
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-01-02T12:01:00Z')
  })

  it('held by the app: it shows what it is given, and keeps it when the app does', async () => {
    const user = setupUser()
    function Held({ take }: { readonly take: boolean }) {
      const [value, setValue] = useState<string | null>('2026-01-02T12:00:00Z')
      return (
        <>
          {field({ value, onChange: take ? setValue : () => undefined })}
          <button type="button" onClick={() => setValue(null)}>
            Empty it
          </button>
        </>
      )
    }
    const { rerender } = render(<App><Held take /></App>)
    await user.click(part('minute'))
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-01-02T12:01:00Z')
    rerender(<App><Held take={false} /></App>)
    await user.click(part('minute'))
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-01-02T12:01:00Z')
    expect(shown()).toContain('12:01')
    await user.click(screen.getByRole('button', { name: 'Empty it' }))
    expect(submitted()).toBe('')
    expect(shown()).toContain('dd/mm/yyyy')
  })

  it('a day alone: a plain date in and out, with no time and no zone', async () => {
    const user = setupUser()
    render(<App>{field({ granularity: 'day', defaultValue: '2026-12-26' })}</App>)
    expect(shown()).toBe('26/12/2026')
    expect(screen.queryByTestId('event.starts.zone')).toBeNull()
    await user.click(part('day'))
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-12-27')
  })

  it.each([
    ['en-US', '01/02/2026, 00:05 '],
    ['en-GB', '02/01/2026, 00:05 '],
    ['de', '02.01.2026, 00:05 '],
  ])('%s: the order is the locale’s and midnight is 00, never 24 or 12 AM', (locale, start) => {
    render(<App locale={locale}>{field({ defaultValue: '2026-01-02T00:05:00Z' })}</App>)
    expect(shown().startsWith(start)).toBe(true)
    expect(within(box()).queryByRole('spinbutton', { name: /AM|PM/i })).toBeNull()
  })

  it.each([
    ['America/New_York', 'New York time (America/New_York)'],
    ['America/Argentina/Buenos_Aires', 'Buenos Aires time (America/Argentina/Buenos_Aires)'],
    ['UTC', 'UTC'],
    ['Etc/GMT+5', 'Etc/GMT+5'],
  ])('%s is written "%s"', (timeZone, words) => {
    render(<App>{field({ timeZone })}</App>)
    expect(screen.getByTestId('event.starts.zone')).toHaveTextContent(words)
  })

  it('a value it cannot read names the prop and the shape, never the value', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    onTestFinished(() => {
      vi.restoreAllMocks()
    })
    expect(() => render(<App>{field({ defaultValue: '2026-01-02T12:00' })}</App>)).toThrow('DateTimeField: value takes an ISO 8601 instant, such as "2026-12-26T09:00:00Z".')
    expect(() => render(<App>{field({ granularity: 'day', defaultValue: '2 January' })}</App>)).toThrow('DateTimeField: value takes a date, such as "2026-12-26".')
  })
})

describe('DateTimeField: clock changes', () => {
  it.each([
    ['March', '2026-03-28T12:00:00Z', '28/03/2026, 12:00 GMT', '29/03/2026, 13:00 BST'],
    ['October', '2026-10-24T12:00:00Z', '24/10/2026, 13:00 BST', '25/10/2026, 12:00 GMT'],
  ])('24 hours on, across the change in %s, is the right instant', (_month, from, before, after) => {
    const next = new Date(Date.parse(from) + 24 * 3600_000).toISOString()
    const { unmount } = render(<App>{field({ defaultValue: from })}</App>)
    expect(shown()).toBe(before)
    unmount()
    render(<App>{field({ defaultValue: next })}</App>)
    expect(shown()).toBe(after)
    expect(submitted()).toBe(next)
  })

  it('a time the clocks skip becomes the same time after the change', async () => {
    const user = setupUser()
    render(<App>{field()}</App>)
    await user.click(part('day'))
    await user.keyboard('290320260130')
    await user.tab()
    await user.tab()
    await user.tab()
    expect(submitted()).toBe('2026-03-29T01:30:00Z')
    expect(shown()).toBe('29/03/2026, 02:30 BST')
    expect(problem()).toBeNull()
  })

  it('a time the clocks repeat is the first of the two; Up on the hour gives the second', async () => {
    const user = setupUser()
    render(<App>{field()}</App>)
    await user.click(part('day'))
    await user.keyboard('251020260130')
    expect(submitted()).toBe('2026-10-25T00:30:00Z')
    expect(shown()).toBe('25/10/2026, 01:30 BST')
    await user.click(part('hour'))
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-10-25T01:30:00Z')
    expect(shown()).toBe('25/10/2026, 01:30 GMT')
  })
})

describe('DateTimeField: checks', () => {
  it('a time before now is refused on leaving the field, in words that name the earliest; put right, the error goes', async () => {
    const user = setupUser()
    render(<App>{field({ minValue: 'now', defaultValue: '2026-12-27T09:00:00Z' })}</App>)
    await user.click(part('day'))
    await user.keyboard('25')
    expect(problem()).toBeNull()
    await user.click(document.body)
    expect(problem()).toBe('Choose a time from 26 December 2026 at 09:00 GMT onwards.')
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(part('day')).toHaveAttribute('aria-invalid', 'true')
    expect(part('minute')).toHaveAccessibleDescription(expect.stringContaining('Choose a time from 26 December 2026 at 09:00 GMT onwards.'))
    await expectNoAxeViolations()
    await user.click(part('day'))
    await user.keyboard('26')
    expect(problem()).toBeNull()
    expect(root()).toHaveAttribute('data-state', 'idle')
  })

  it('the minute the error names is allowed, though its seconds have passed', async () => {
    const user = setupUser()
    render(<App>{field({ minValue: 'now', maxValue: '2026-12-26T09:00:30Z', defaultValue: '2026-12-26T09:00:00Z' })}</App>)
    await user.click(part('day'))
    await user.click(document.body)
    expect(problem()).toBeNull()
  })

  it('a limit after which nothing is taken is named too, and each in its own zone', async () => {
    const user = setupUser()
    render(<App>{field({ timeZone: 'America/New_York', maxValue: '2026-12-30T17:00:00Z', defaultValue: '2026-12-31T17:00:00Z' })}</App>)
    await user.click(part('day'))
    await user.click(document.body)
    expect(problem()).toMatch(/^Choose a time up to 30 December 2026 at 12:00 (GMT-5|EST)\.$/)
  })

  it('for a day, "now" is today where the zone says, and today is allowed', async () => {
    const user = setupUser()
    render(<App now="2026-12-26T13:00:00Z">{field({ granularity: 'day', timeZone: 'Pacific/Auckland', minValue: 'now', defaultValue: '2026-12-27' })}</App>)
    await user.click(part('day'))
    await user.click(document.body)
    expect(problem()).toBeNull()
    await user.click(part('day'))
    await user.keyboard('26')
    await user.click(document.body)
    expect(problem()).toBe('Choose a date from 27 December 2026 onwards.')
  })

  it('a submit is refused: the summary links to the field, and the link goes to its first part', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={onSubmit} testId="event.form">
          {field({ minValue: 'now', defaultValue: '2026-12-20T09:00:00Z' })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    const summary = screen.getByTestId('event.form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(problem()).toBe('Choose a time from 26 December 2026 at 09:00 GMT onwards.')
    await user.click(within(summary).getByRole('link', { name: 'Choose a time from 26 December 2026 at 09:00 GMT onwards.' }))
    expect(part('day')).toHaveFocus()
    await user.keyboard('27')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(screen.queryByTestId('event.form.summary')).toBeNull()
  })

  it('time that passes while the page is open is caught on submit', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    const page = (now: string) => (
      <App now={now}>
        <Form onSubmit={onSubmit} testId="event.form">
          {field({ minValue: 'now', defaultValue: '2026-12-26T09:01:00Z' })}
          <Button type="submit">Save</Button>
        </Form>
      </App>
    )
    const { unmount } = render(page('2026-12-26T09:01:59Z'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    unmount()
    document.documentElement.removeAttribute('data-test-mode')

    // The real clock, moved on with no render in between: only the submit itself can notice.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-26T09:00:00Z') })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    render(
      <BrickyardProvider locale="en-GB">
        <Form onSubmit={onSubmit} testId="event.form">
          {field({ minValue: 'now', defaultValue: '2026-12-26T09:01:00Z' })}
        </Form>
      </BrickyardProvider>,
    )
    vi.setSystemTime(Date.parse('2026-12-26T09:05:00Z'))
    act(() => screen.getByTestId<HTMLFormElement>('event.form').requestSubmit())
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(problem()).toBe('Choose a time from 26 December 2026 at 09:05 GMT onwards.')
    await waitFor(() => expect(screen.getByTestId('event.form.summary')).toHaveFocus())
  })

  it('required and empty: refused with what to enter; errorMessage says it in the app’s words', async () => {
    const user = setupUser()
    const page = (props: Partial<DateTimeFieldProps>) => (
      <App>
        <Form testId="event.form">
          {field({ isRequired: true, ...props })}
          <Button type="submit">Save</Button>
        </Form>
      </App>
    )
    const { rerender } = render(page({}))
    expect(part('day')).toHaveAttribute('aria-required', 'true')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBe('Enter a date and a time.')
    rerender(page({ errorMessage: 'Enter when the event starts.' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBe('Enter when the event starts.')
  })

  it('a field left half filled is refused, though it is not required, and though it held a value before', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={onSubmit}>
          {field({ defaultValue: '2027-01-02T12:00:00Z' })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(part('minute'))
    await user.keyboard('{Backspace}{Backspace}')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBe('Enter the whole date and time, or clear it.')
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(part('minute'))
    await user.keyboard('15')
    // In a Form an error goes on the next submit, as every field's does: nothing moves under a pointer on its way to Save.
    expect(problem()).toBe('Enter the whole date and time, or clear it.')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(problem()).toBeNull()
  })

  it.each([
    ['minute', '0800-06-01T12:00:00Z', /^0800-06-01T/],
    ['day', '0800-06-01', /^0800-06-02$/],
  ] as const)('a value before the year 1000 that the app gave can be edited (%s)', async (granularity, defaultValue, given) => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ granularity, defaultValue, onChange })}</App>)
    await user.click(part(granularity))
    await user.keyboard('{ArrowUp}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(given))
    expect(submitted()).toBe(onChange.mock.lastCall?.[0])
    await user.click(document.body)
    expect(problem()).toBeNull()
  })

  it.each([
    ['its year is typed over', '20'],
    ['its year is cleared', '{Backspace}{Backspace}{Backspace}{Backspace}'],
  ])('while %s, a form that checks nothing does not submit the old value', async (_how, keys) => {
    const user = setupUser()
    const sent: unknown[] = []
    render(
      <App>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            sent.push(new FormData(event.currentTarget).get('starts_at'))
          }}
        >
          {field({ defaultValue: '2027-03-01T09:00:00Z' })}
          <button type="submit">Save</button>
        </form>
      </App>,
    )
    await user.click(part('year'))
    await user.keyboard(keys)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(part('year'))
    await user.keyboard('2027')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(sent).toEqual(['', '2027-03-01T09:00:00Z'])
  })

  it('in a Form, an error waits for a submit; put right, it goes on the next one, though another field holds that back', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={onSubmit} testId="event.form">
          {field({ minValue: 'now', defaultValue: '2026-12-27T09:00:00Z' })}
          <TextField label="Title" name="title" isRequired errorMessage="Enter a title." />
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(part('day'))
    await user.keyboard('25')
    await user.click(screen.getByRole('textbox', { name: /Title/ }))
    expect(problem()).toBeNull()
    expect(part('day')).not.toHaveAttribute('aria-invalid', 'true')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBe('Choose a time from 26 December 2026 at 09:00 GMT onwards.')
    await user.click(part('day'))
    await user.keyboard('28')
    await user.click(document.body)
    expect(problem()).toBe('Choose a time from 26 December 2026 at 09:00 GMT onwards.')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBeNull()
    expect(within(screen.getByTestId('event.form.summary')).getAllByRole('link')).toHaveLength(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it.each([
    ['from empty', null, 'minute', '2027-01-01T09:30:00Z'],
    ['over a value', '2026-12-27T09:00:00Z', 'minute', '2027-01-01T09:00:00Z'],
    ['for a day alone', '2026-12-27', 'day', '2027-01-01'],
  ] as const)('a year is four digits: until then nothing is given, and it is refused as not whole (%s)', async (_from, defaultValue, granularity, whole) => {
    const user = setupUser()
    const onChange = vi.fn()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={onSubmit}>
          {field({ defaultValue, granularity, onChange })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(part('day'))
    await user.keyboard('01')
    await user.keyboard('01')
    if (defaultValue === null) {
      await user.click(part('hour'))
      await user.keyboard('09')
      await user.keyboard('30')
    }
    onChange.mockClear()
    await user.click(part('year'))
    await user.keyboard('27')
    expect(part('year')).toHaveTextContent('27')
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(problem()).toMatch(/^Enter the whole date/)
    expect(part('year')).toHaveTextContent('27')
    await user.click(part('year'))
    await user.keyboard('2027')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(whole)
    expect(submitted()).toBe(whole)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('without a Form summary, a refused submit puts focus in the first part', async () => {
    const user = setupUser()
    render(
      <App>
        <form>
          {field({ isRequired: true })}
          <button type="submit">Save</button>
        </form>
      </App>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(problem()).toBe('Enter a date and a time.')
    expect(part('day')).toHaveFocus()
  })

  it('a server error shows on the field by its name, stays until the next submit, and does not hold back the next submit', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    const errors = { starts_at: 'The hall is taken at this time.' }
    const page = (validationErrors: Record<string, string>) => (
      <App>
        <Form validationErrors={validationErrors} onSubmit={onSubmit} testId="event.form">
          {field({ defaultValue: '2027-01-02T12:00:00Z' })}
          <Button type="submit">Save</Button>
        </Form>
      </App>
    )
    const { rerender } = render(page({}))
    rerender(page(errors))
    expect(problem()).toBe('The hall is taken at this time.')
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(within(screen.getByTestId('event.form.summary')).getByRole('link')).toHaveTextContent('The hall is taken at this time.')
    await user.click(part('day'))
    await user.click(document.body)
    expect(problem()).toBe('The hall is taken at this time.')
    await user.click(part('day'))
    await user.keyboard('03')
    await user.click(document.body)
    expect(problem()).toBe('The hall is taken at this time.')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(problem()).toBeNull()
  })

  it('isInvalid with errorMessage marks it, for a rule of the app', async () => {
    render(<App>{field({ isInvalid: true, errorMessage: 'Choose a weekday.' })}</App>)
    expect(problem()).toBe('Choose a weekday.')
    expect(root()).toHaveAttribute('data-state', 'error')
    await expectNoAxeViolations()
  })

  it('a reset puts back the first value and takes the error away', async () => {
    const user = setupUser()
    render(
      <App>
        <Form testId="event.form">{field({ minValue: 'now', defaultValue: '2026-12-27T09:00:00Z' })}</Form>
      </App>,
    )
    await user.click(part('day'))
    await user.keyboard('20')
    act(() => screen.getByTestId<HTMLFormElement>('event.form').requestSubmit())
    expect(problem()).not.toBeNull()
    act(() => screen.getByTestId<HTMLFormElement>('event.form').reset())
    await waitFor(() => expect(submitted()).toBe('2026-12-27T09:00:00Z'))
    expect(problem()).toBeNull()
  })

  it('every word it says itself can be replaced', async () => {
    const user = setupUser()
    const words = {
      zone: 'Londoner Zeit',
      open: 'Kalender öffnen',
      calendar: 'Tag wählen',
      previous: 'Monat davor',
      next: 'Monat danach',
      empty: 'Geben Sie Datum und Uhrzeit ein.',
      incomplete: 'Geben Sie alles ein.',
      tooEarly: (limit: string) => `Frühestens ${limit}.`,
      tooLate: (limit: string) => `Spätestens ${limit}.`,
    }
    render(<App locale="de">{field({ words, isRequired: true, minValue: 'now', maxValue: '2026-12-28T09:00:00Z' })}</App>)
    expect(screen.getByTestId('event.starts.zone')).toHaveTextContent('Londoner Zeit')
    const type = async (keys: string) => {
      await user.click(within(box()).getAllByRole('spinbutton')[0]!)
      if (keys) await user.keyboard(keys)
      await user.click(document.body)
    }
    await type('')
    expect(problem()).toBe('Geben Sie Datum und Uhrzeit ein.')
    await type('25')
    expect(problem()).toBe('Geben Sie alles ein.')
    await type('251220261000')
    expect(problem()).toBe('Frühestens 26. Dezember 2026 um 09:00 GMT.')
    await type('29')
    expect(problem()).toBe('Spätestens 28. Dezember 2026 um 09:00 GMT.')
    await user.click(screen.getByRole('button', { name: 'Kalender öffnen Start time' }))
    expect(screen.getByRole('dialog', { name: 'Tag wählen' })).toBeInTheDocument()
    expect(screen.getByTestId('event.starts.previous')).toHaveAccessibleName('Monat davor')
    expect(screen.getByTestId('event.starts.next')).toHaveAccessibleName('Monat danach')
  })
})

describe('DateTimeField: keyboard and states', () => {
  it('Tab goes through the parts, each a named spin button, then the calendar button; the arrows step a part and move between parts', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: '2026-01-02T12:00:00Z' })}</App>)
    for (const type of ['day', 'month', 'year', 'hour', 'minute']) {
      await user.tab()
      expect(part(type)).toHaveFocus()
      expect(part(type)).toHaveAttribute('data-key', type)
    }
    await user.keyboard('{ArrowUp}')
    expect(submitted()).toBe('2026-01-02T12:01:00Z')
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(submitted()).toBe('2026-01-02T12:59:00Z')
    await user.keyboard('{ArrowLeft}')
    expect(part('hour')).toHaveFocus()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(open()).toHaveFocus()
  })

  it('read-only: it can be read, reached and submitted, has no calendar button, and never holds back a form', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={(data) => onSubmit(data.get('starts_at'))}>
          {field({ isReadOnly: true, isRequired: true, minValue: 'now', defaultValue: '2026-01-02T12:00:00Z' })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    expect(root()).toHaveAttribute('data-readonly', 'true')
    expect(screen.queryByRole('button', { name: /calendar/ })).toBeNull()
    await user.tab()
    expect(part('day')).toHaveFocus()
    await user.keyboard('{ArrowUp}15')
    expect(submitted()).toBe('2026-01-02T12:00:00Z')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('2026-01-02T12:00:00Z')
    await expectNoAxeViolations()
  })

  it.each([
    ['by its own prop', false],
    ['by the FieldGroup around it', true],
  ])('disabled %s: nothing in it can be used and nothing is submitted; turned on again, it has kept its value', async (_how, byGroup) => {
    const page = (isDisabled: boolean) => (
      <App>
        <form data-testid="form">
          <FieldGroup label="The event" isDisabled={byGroup && isDisabled}>
            {field({ isDisabled: !byGroup && isDisabled, isRequired: true, defaultValue: '2027-01-02T12:00:00Z' })}
          </FieldGroup>
        </form>
      </App>
    )
    const { rerender } = render(page(false))
    const user = setupUser()
    await user.click(part('hour'))
    await user.keyboard('15')
    rerender(page(true))
    expect(root()).toHaveAttribute('data-state', 'disabled')
    expect(open()).toBeDisabled()
    expect(part('day')).toHaveAttribute('aria-disabled', 'true')
    expect([...new FormData(screen.getByTestId<HTMLFormElement>('form')).keys()]).toEqual([])
    await expectNoAxeViolations()
    rerender(page(false))
    expect(root()).toHaveAttribute('data-state', 'idle')
    expect(submitted()).toBe('2027-01-02T15:00:00Z')
  })

  it('an error about a FieldGroup is linked to the first part of its first field', async () => {
    const user = setupUser()
    render(
      <App>
        <Form validationErrors={{ event: 'The end is before the start.' }} testId="event.form">
          <FieldGroup label="The event" name="event">
            {field()}
          </FieldGroup>
        </Form>
      </App>,
    )
    await user.click(screen.getByRole('link', { name: 'The end is before the start.' }))
    expect(part('day')).toHaveFocus()
  })

  it('what a person typed is in no id, and in no attribute of Brickyard’s but the submitted input', async () => {
    const user = setupUser()
    render(<App>{field()}</App>)
    await user.click(part('day'))
    await user.keyboard('171120311947')
    await user.click(document.body)
    const found = [...root().querySelectorAll('*'), root()].flatMap((element) => [...element.attributes].filter((a) => /2031|1947/.test(a.value) && !a.name.startsWith('aria-')).map((a) => `${element.tagName} ${a.name}`))
    expect(new Set(found)).toEqual(new Set(['INPUT value']))
  })

  it('empty, a server draws no zone beside the time, for it cannot know which one it is now; the browser does', async () => {
    const at = (now: string) => <App now={now}>{field()}</App>
    const host = document.createElement('div')
    document.body.append(host)
    host.innerHTML = renderToString(at('2027-01-10T09:00:00Z'))
    expect(host.textContent).not.toMatch(/GMT|BST/)
    const complained = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const hydrated = await act(async () => hydrateRoot(host, at('2027-07-10T09:00:00Z'), { onRecoverableError: (error) => complained(error) }))
    expect(complained.mock.calls).toEqual([])
    expect(shown()).toContain('BST')
    act(() => hydrated.unmount())
    host.remove()
    complained.mockRestore()
  })

  it('renders on a server and hydrates without a warning', async () => {
    const page = (
      <StrictMode>
        <App>{field({ defaultValue: '2026-01-02T12:00:00Z', minValue: 'now' })}</App>
      </StrictMode>
    )
    const host = document.createElement('div')
    document.body.append(host)
    host.innerHTML = renderToString(page)
    expect(host.textContent).toContain('London time (Europe/London)')
    const complained = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const hydrated = await act(async () => hydrateRoot(host, page))
    expect(complained.mock.calls).toEqual([])
    act(() => hydrated.unmount())
    host.remove()
    complained.mockRestore()
  })
})

describe('DateTimeField: the calendar', () => {
  it('Enter opens it on the chosen day; arrows and Page Up and Down move; Escape closes it and focus is on the button; passes axe', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: '2027-01-02T12:00:00Z' })}</App>)
    act(() => open().focus())
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Choose a day' })).toBe(screen.getByTestId('event.starts.calendar'))
    await waitFor(() => expect(day('2 January 2027')).toHaveFocus())
    await expectNoAxeViolations()
    await user.keyboard('{ArrowRight}')
    expect(day('3 January 2027')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(day('10 January 2027')).toHaveFocus()
    await user.keyboard('{PageDown}')
    await waitFor(() => expect(day('10 February 2027')).toHaveFocus())
    await user.keyboard('{PageUp}')
    await waitFor(() => expect(day('10 January 2027')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(open()).toHaveFocus())
    expect(submitted()).toBe('2027-01-02T12:00:00Z')
  })

  it('Alt and Down opens it from a part; Home and End go to the ends of the month; Space picks the day', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: '2027-01-12T12:00:00Z' })}</App>)
    await user.click(part('day'))
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await waitFor(() => expect(day('12 January 2027')).toHaveFocus())
    await user.keyboard('{Home}')
    expect(day('1 January 2027')).toHaveFocus()
    await user.keyboard('{End}')
    expect(day('31 January 2027')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(day('30 January 2027')).toHaveFocus()
    await user.keyboard('[Space]')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(submitted()).toBe('2027-01-30T12:00:00Z')
  })

  it('a picked day keeps the time, and the zone follows the day', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: '2026-03-27T12:30:00Z' })}</App>)
    await user.click(open())
    await user.click(day('30 March 2026'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(submitted()).toBe('2026-03-30T11:30:00Z')
    expect(shown()).toBe('30/03/2026, 12:30 BST')
    await waitFor(() => expect(open()).toHaveFocus())
  })

  it('a time typed before there is a date stays when the day is picked; with no time, it takes the time now', async () => {
    const user = setupUser()
    const { unmount } = render(<App>{field({ minValue: 'now' })}</App>)
    await user.click(part('hour'))
    await user.keyboard('1745')
    await user.click(open())
    await user.click(day('28 December 2026'))
    expect(submitted()).toBe('2026-12-28T17:45:00Z')
    unmount()
    render(<App>{field({ minValue: 'now' })}</App>)
    await user.click(open())
    await user.click(day('26 December 2026'))
    expect(submitted()).toBe('2026-12-26T09:00:00Z')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(document.body)
    expect(problem()).toBeNull()
  })

  it('days outside the limits cannot be picked; the limits themselves can', async () => {
    const user = setupUser()
    render(<App>{field({ minValue: 'now', maxValue: '2026-12-29T09:00:00Z' })}</App>)
    await user.click(open())
    expect(day('25 December 2026')).toHaveAttribute('aria-disabled', 'true')
    expect(day('26 December 2026')).not.toHaveAttribute('aria-disabled')
    expect(day('29 December 2026')).not.toHaveAttribute('aria-disabled')
    expect(day('30 December 2026')).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(day('25 December 2026'))
    expect(submitted()).toBe('')
  })

  it('defaultOpen: it is open at first, on the chosen day', async () => {
    render(<App>{field({ defaultValue: '2027-01-02T12:00:00Z', defaultOpen: true })}</App>)
    expect(screen.getByRole('dialog', { name: 'Choose a day' })).toBeInTheDocument()
    await waitFor(() => expect(day('2 January 2027')).toHaveFocus())
  })

  it('for a day alone, a pick gives the date', async () => {
    const user = setupUser()
    render(<App>{field({ granularity: 'day', defaultValue: '2026-12-26' })}</App>)
    await user.click(open())
    await user.click(day('31 December 2026'))
    expect(submitted()).toBe('2026-12-31')
  })

  it.each([
    ['without key bindings', false],
    ['inside a KeymapProvider', true],
  ])('in a Dialog, %s, Escape closes the calendar and leaves the Dialog open', async (_how, bound) => {
    const user = setupUser()
    const page = (
      <DialogTrigger>
        <Button>Plan it</Button>
        <Dialog title="Plan the event">{field({ defaultValue: '2027-01-02T12:00:00Z' })}</Dialog>
      </DialogTrigger>
    )
    render(<App>{bound ? <KeymapProvider bindings={[]}>{page}</KeymapProvider> : page}</App>)
    await user.click(screen.getByRole('button', { name: 'Plan it' }))
    await user.click(open())
    expect(screen.getByRole('dialog', { name: 'Choose a day' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a day' })).toBeNull())
    expect(screen.getByRole('dialog', { name: 'Plan the event' })).toBeInTheDocument()
  })
})

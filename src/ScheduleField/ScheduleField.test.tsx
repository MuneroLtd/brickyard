import { act, render, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Button } from '../Button'
import { FieldGroup } from '../FieldGroup'
import { Form } from '../Form'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { type Schedule, ScheduleField, type ScheduleFieldProps } from './index'

const NOW = '2026-12-26T09:00:00Z'

function App({ children, now = NOW, locale = 'en-GB' }: { readonly children: ReactNode; readonly now?: string; readonly locale?: string }) {
  return (
    <BrickyardProvider locale={locale} testMode={{ now }}>
      {children}
    </BrickyardProvider>
  )
}

const field = (props: Partial<ScheduleFieldProps> = {}) => <ScheduleField label="Send the report" timeZone="Europe/London" name="schedule" testId="report.schedule" {...props} />

const part = (name: string) => screen.getByTestId(`report.schedule.${name}`)
const sentence = () => part('sentence').textContent
/** Node and the browsers differ on the comma after the day of the week. */
const plain = (text: string | null) => (text ?? '').replace(/^(\w+), /, '$1 ')
const runs = () => within(part('runs')).getAllByRole('listitem').map((li) => plain(li.textContent))
const changes = () => screen.queryAllByTestId('report.schedule.clock-change').map((p) => plain(p.textContent))
const submitted = () => (screen.getByTestId<HTMLInputElement>('report.schedule.input').value === '' ? null : (JSON.parse(screen.getByTestId<HTMLInputElement>('report.schedule.input').value) as unknown))
const hour = () => within(part('time')).getByRole('spinbutton', { name: /^hour/ })
const choose = async (user: ReturnType<typeof setupUser>, box: string, option: string) => {
  await user.click(part(`${box}.button`))
  await user.click(screen.getByRole('option', { name: option }))
}

describe('ScheduleField: the schedule in words', () => {
  it('says the schedule, its zone and the next five runs; passes axe', async () => {
    render(<App>{field({ defaultValue: { repeats: 'week', days: ['wed', 'mon'], time: '09:00' }, description: 'By email.' })}</App>)
    expect(screen.getByRole('group', { name: 'Send the report' })).toHaveAccessibleDescription('By email.')
    expect(sentence()).toBe('Every Monday and Wednesday at 09:00, London time (Europe/London)')
    expect(runs()).toEqual([
      'Monday 28 December 2026, 09:00 GMT',
      'Wednesday 30 December 2026, 09:00 GMT',
      'Monday 4 January 2027, 09:00 GMT',
      'Wednesday 6 January 2027, 09:00 GMT',
      'Monday 11 January 2027, 09:00 GMT',
    ])
    expect(screen.getByRole('list', { name: 'Next runs' })).toBe(part('runs'))
    expect(within(part('runs')).getAllByRole('time')[0]).toHaveAttribute('datetime', '2026-12-28T09:00:00.000Z')
    expect(changes()).toEqual([])
    await expectNoAxeViolations()
  })

  it.each<[Schedule, string]>([
    [{ repeats: 'day', time: '18:30' }, 'Every day at 18:30'],
    [{ repeats: 'week', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], time: '18:30' }, 'Every day at 18:30'],
    [{ repeats: 'month', day: 3, time: '18:30' }, 'On day 3 of every month at 18:30'],
    [{ repeats: 'month', day: 'last', time: '18:30' }, 'On the last day of every month at 18:30'],
  ])('%j', (value, words) => {
    render(<App>{field({ value })}</App>)
    expect(sentence()).toBe(`${words}, London time (Europe/London)`)
  })

  it.each([
    ['Europe/London', '2026-03-27T10:00:00Z', ['28 March 2026, 09:00 GMT', '29 March 2026, 09:00 BST', '30 March 2026, 09:00 BST', '31 March 2026, 09:00 BST', '1 April 2026, 09:00 BST']],
    ['Europe/London', '2026-10-23T10:00:00Z', ['24 October 2026, 09:00 BST', '25 October 2026, 09:00 GMT', '26 October 2026, 09:00 GMT', '27 October 2026, 09:00 GMT', '28 October 2026, 09:00 GMT']],
    ['America/New_York', '2026-03-06T15:00:00Z', ['7 March 2026, 09:00 GMT-5', '8 March 2026, 09:00 GMT-4', '9 March 2026, 09:00 GMT-4', '10 March 2026, 09:00 GMT-4', '11 March 2026, 09:00 GMT-4']],
    ['America/New_York', '2026-10-30T15:00:00Z', ['31 October 2026, 09:00 GMT-4', '1 November 2026, 09:00 GMT-5', '2 November 2026, 09:00 GMT-5', '3 November 2026, 09:00 GMT-5', '4 November 2026, 09:00 GMT-5']],
  ])('%s from %s: 09:00 stays 09:00 across the change, each run with its zone', (timeZone, now, expected) => {
    render(<App now={now}>{field({ timeZone, defaultValue: { repeats: 'day', time: '09:00' } })}</App>)
    expect(runs().map((run) => run.replace(/^\w+ /, ''))).toEqual(expected)
    expect(sentence()).toContain(`(${timeZone})`)
  })

  it('says what happens to a time the clocks skip, and to one they repeat, though they are months away', () => {
    render(<App>{field({ defaultValue: { repeats: 'day', time: '01:30' } })}</App>)
    expect(changes()).toEqual([
      'Sunday 28 March 2027: the clocks go forward and skip 01:30. It runs at 02:30 BST.',
      'Sunday 31 October 2027: the clocks go back and 01:30 comes twice. It runs once, the first time, at 01:30 BST.',
    ])
  })
})

describe('ScheduleField: changing it', () => {
  it('from empty: the zone is written, and nothing is given until it is whole', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ onChange })}</App>)
    expect(sentence()).toBe('London time (Europe/London)')
    expect(screen.queryByTestId('report.schedule.runs')).toBeNull()
    expect(submitted()).toBeNull()
    await choose(user, 'repeats', 'Every week')
    await user.click(screen.getByRole('checkbox', { name: 'Fri' }))
    expect(onChange).not.toHaveBeenCalled()
    await user.click(hour())
    await user.keyboard('0730')
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'week', days: ['fri'], time: '07:30' })
    expect(submitted()).toEqual({ repeats: 'week', days: ['fri'], time: '07:30', timeZone: 'Europe/London' })
  })

  it('gives each change, and keeps the days while another repeat is chosen', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ onChange, defaultValue: { repeats: 'week', days: ['fri'], time: '09:00' } })}</App>)
    await user.click(hour())
    await user.keyboard('0730')
    await user.click(screen.getByRole('checkbox', { name: 'Mon' }))
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'week', days: ['mon', 'fri'], time: '07:30' })
    expect(submitted()).toEqual({ repeats: 'week', days: ['mon', 'fri'], time: '07:30', timeZone: 'Europe/London' })
    await choose(user, 'repeats', 'Every month')
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'month', day: 1, time: '07:30' })
    await choose(user, 'day', 'Last day')
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'month', day: 'last', time: '07:30' })
    await choose(user, 'repeats', 'Every week')
    expect(screen.getByRole('checkbox', { name: 'Fri' })).toBeChecked()
  })

  it('by keyboard alone: the lists, the days and the time', async () => {
    const user = setupUser()
    render(<App>{field()}</App>)
    await user.tab()
    expect(part('repeats.button')).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    // React Aria gives focus back in the next animation frame, which a busy machine draws late.
    await waitFor(() => expect(part('repeats.button')).toHaveFocus())
    expect(part('repeats.button')).toHaveTextContent('Every day')
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{Enter}')
    await waitFor(() => expect(part('repeats.button')).toHaveFocus())
    expect(part('repeats.button')).toHaveTextContent('Every week')
    await user.tab()
    expect(screen.getByRole('checkbox', { name: 'Mon' })).toHaveFocus()
    await user.keyboard('[Space]')
    for (let day = 0; day < 7; day += 1) await user.tab()
    expect(hour()).toHaveFocus()
    await user.keyboard('09')
    await user.keyboard('00')
    await user.keyboard('{ArrowUp}')
    expect(sentence()).toMatch(/^Every Monday at 09:01/)
    await user.keyboard('{ArrowLeft}{ArrowDown}')
    expect(sentence()).toMatch(/^Every Monday at 08:01/)
    await user.keyboard('{ArrowRight}{Backspace}{Backspace}')
    expect(part('time').textContent).toMatch(/08:––/)
  })

  it('offers no day that some months lack', async () => {
    const user = setupUser()
    render(<App>{field({ defaultValue: { repeats: 'month', day: 1, time: '09:00' } })}</App>)
    await user.click(part('day.button'))
    const options = screen.getAllByRole('option').map((o) => o.textContent)
    expect(options).toHaveLength(29)
    expect(options.slice(-2)).toEqual(['28', 'Last day'])
  })

  it('held by the app: another schedule from it is shown, and a half-made change is not lost to a render', async () => {
    const user = setupUser()
    function Held() {
      const [value, setValue] = useState<Schedule | null>({ repeats: 'week', days: ['mon'], time: '09:00' })
      return (
        <>
          {field({ value, onChange: setValue })}
          <button type="button" onClick={() => setValue({ repeats: 'day', time: '12:00' })}>
            At noon
          </button>
          <button type="button" onClick={() => setValue(null)}>
            Empty it
          </button>
        </>
      )
    }
    const { rerender } = render(<App><Held /></App>)
    await user.click(screen.getByRole('checkbox', { name: 'Mon' }))
    rerender(<App><Held /></App>)
    expect(screen.getByRole('checkbox', { name: 'Mon' })).not.toBeChecked()
    expect(submitted()).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: 'Tue' }))
    expect(sentence()).toMatch(/^Every Tuesday at 09:00/)
    await user.click(screen.getByRole('button', { name: 'At noon' }))
    expect(sentence()).toMatch(/^Every day at 12:00/)
    await user.click(screen.getByRole('button', { name: 'Empty it' }))
    expect(sentence()).toBe('London time (Europe/London)')
  })

  it('the app keeps its own schedule: the field shows and submits that one, whichever box was changed', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ value: { repeats: 'week', days: ['mon'], time: '09:00' }, onChange })}</App>)
    const stands = () => {
      expect(sentence()).toMatch(/^Every Monday at 09:00/)
      expect(submitted()).toEqual({ repeats: 'week', days: ['mon'], time: '09:00', timeZone: 'Europe/London' })
    }
    await choose(user, 'repeats', 'Every month')
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'month', day: 1, time: '09:00' })
    stands()
    await user.click(screen.getByRole('checkbox', { name: 'Tue' }))
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'week', days: ['mon', 'tue'], time: '09:00' })
    expect(screen.getByRole('checkbox', { name: 'Tue' })).not.toBeChecked()
    stands()
    await user.click(hour())
    await user.keyboard('{ArrowUp}')
    expect(onChange).toHaveBeenLastCalledWith({ repeats: 'week', days: ['mon'], time: '10:00' })
    expect(part('time').textContent).toMatch(/09:00/)
    stands()
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('a part of the time is cleared: no schedule is said, listed, submitted or given until it is whole again', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<App>{field({ defaultValue: { repeats: 'week', days: ['mon'], time: '09:00' }, onChange })}</App>)
    await user.click(hour())
    await user.keyboard('{Backspace}{Backspace}')
    const none = () => {
      expect(sentence()).toBe('London time (Europe/London)')
      expect(screen.queryByTestId('report.schedule.runs')).toBeNull()
      expect(submitted()).toBeNull()
    }
    none()
    await user.click(screen.getByRole('checkbox', { name: 'Tue' }))
    none()
    expect(part('time').textContent).toMatch(/––:00/)
    expect(onChange).not.toHaveBeenCalled()
    await user.click(hour())
    await user.keyboard('9')
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ repeats: 'week', days: ['mon', 'tue'], time: '09:00' })
    expect(sentence()).toMatch(/^Every Monday and Tuesday at 09:00/)
  })

  it.each(['9:00', '24:00', '09:00:00', 'noon'])('a time that is not one (%s) is refused by name, without the text', (time) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    onTestFinished(() => void vi.restoreAllMocks())
    expect(() => render(<App>{field({ value: { repeats: 'day', time } })}</App>)).toThrow(/^ScheduleField: time takes hours and minutes on the 24-hour clock, such as "09:00"\.$/)
  })

  it.each([31, 29, 0, 1.5, '3', undefined])('a day that is not one (%s), from data that was not checked, is refused by name', (day) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    onTestFinished(() => void vi.restoreAllMocks())
    const value = JSON.parse(JSON.stringify({ repeats: 'month', day, time: '09:00' })) as Schedule
    expect(() => render(<App>{field({ value })}</App>)).toThrow(/^ScheduleField: day takes 1 to 28, or "last"\.$/)
  })

  it('a day that some months lack is not in the type', () => {
    // @ts-expect-error day is 1 to 28, or last
    const late: Schedule = { repeats: 'month', day: 31, time: '09:00' }
    expect(late.repeats).toBe('month')
  })

  it('the week starts where the reader’s does, and the days have their names there', () => {
    const { unmount } = render(<App locale="en-US">{field({ defaultValue: { repeats: 'week', days: ['sun', 'mon'], time: '09:00' } })}</App>)
    expect(screen.getAllByRole('checkbox')[0]).toHaveAccessibleName('Sun')
    unmount()
    render(<App locale="de">{field({ defaultValue: { repeats: 'week', days: ['sun', 'mon'], time: '09:00' } })}</App>)
    expect(screen.getAllByRole('checkbox')[0]).toHaveAccessibleName('Mo')
    expect(sentence()).toContain('Montag und Sonntag')
  })
})

describe('ScheduleField: the time it is', () => {
  it('a server draws no run, and says it the same as the browser that takes over later', async () => {
    const at = (now: string) => <App now={now}>{field({ defaultValue: { repeats: 'day', time: '01:30' } })}</App>
    const html = renderToString(at('2027-01-10T09:00:00Z'))
    expect(html).toContain('Every day at 01:30')
    expect(html).not.toMatch(/2025|2027|clocks/)
    const place = document.createElement('div')
    document.body.append(place)
    place.innerHTML = html
    // The room for them is there: five lines, and one for each clock change in a year.
    expect(place.querySelectorAll('li')).toHaveLength(5)
    expect(place.querySelectorAll('p')).toHaveLength(4)
    const complaints = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const root = await act(async () => hydrateRoot(place, at('2027-07-12T09:00:00Z'), { onRecoverableError: (error) => complaints(error) }))
    onTestFinished(() => {
      act(() => root.unmount())
      place.remove()
      complaints.mockRestore()
    })
    expect(complaints).not.toHaveBeenCalled()
    expect(runs()[0]).toBe('Tuesday 13 July 2027, 01:30 BST')
    expect(changes()).toHaveLength(2)
  })

  it('a page left open counts the runs again when the first has passed, and when it is shown again', () => {
    vi.useFakeTimers({ now: new Date('2026-12-26T08:59:00Z') })
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    onTestFinished(() => {
      vi.useRealTimers()
      visibility.mockRestore()
    })
    render(<BrickyardProvider locale="en-GB">{field({ defaultValue: { repeats: 'day', time: '09:00' } })}</BrickyardProvider>)
    expect(runs()[0]).toBe('Saturday 26 December 2026, 09:00 GMT')
    act(() => void vi.advanceTimersByTime(62_000))
    expect(runs()).toHaveLength(5)
    expect(runs()[0]).toBe('Sunday 27 December 2026, 09:00 GMT')
    // A computer that slept: the clock moved, and no timer ran.
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
    visibility.mockReturnValue('hidden')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(runs()[0]).toBe('Sunday 27 December 2026, 09:00 GMT')
    visibility.mockReturnValue('visible')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(runs()[0]).toBe('Thursday 31 December 2026, 09:00 GMT')
  })
})

describe('ScheduleField: a form', () => {
  it.each([
    ['in a Form', true],
    ['in a plain form', false],
  ])('a reset puts the whole schedule back at once, and says so once (%s)', async (_where, ours) => {
    const user = setupUser()
    const onChange = vi.fn()
    const inside = (
      <>
        {field({ name: ours ? 'schedule' : undefined, defaultValue: { repeats: 'week', days: ['mon'], time: '09:00' }, onChange } as Partial<ScheduleFieldProps>)}
        <button type="reset">Start again</button>
      </>
    )
    render(<App>{ours ? <Form>{inside}</Form> : <form>{inside}</form>}</App>)
    await user.click(screen.getByRole('checkbox', { name: 'Tue' }))
    await user.click(hour())
    await user.keyboard('{ArrowUp}')
    expect(sentence()).toMatch(/^Every Monday and Tuesday at 10:00/)
    onChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(sentence()).toMatch(/^Every Monday at 09:00/)
    expect(screen.getByRole('checkbox', { name: 'Tue' })).not.toBeChecked()
    expect(part('time').textContent).toMatch(/09:00/)
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ repeats: 'week', days: ['mon'], time: '09:00' })
    await choose(user, 'repeats', 'Every month')
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(sentence()).toMatch(/^Every Monday at 09:00/)
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('a reset fills a time left half filled, where the field began with one', async () => {
    const user = setupUser()
    render(
      <App>
        <form>
          {field({ defaultValue: { repeats: 'day', time: '09:00' } })}
          <button type="reset">Start again</button>
        </form>
      </App>,
    )
    await user.click(hour())
    await user.keyboard('{Backspace}{Backspace}')
    expect(submitted()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(part('time').textContent).toMatch(/09:00/)
    expect(sentence()).toMatch(/^Every day at 09:00/)
  })

  it('a reset empties a field that began empty, and a time left half filled', async () => {
    const user = setupUser()
    render(
      <App>
        <form>
          {field()}
          <button type="reset">Start again</button>
        </form>
      </App>,
    )
    await user.click(hour())
    await user.keyboard('09')
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(part('time').textContent).toMatch(/––:––/)
    await user.click(hour())
    await user.keyboard('0930')
    expect(sentence()).toMatch(/^Every day at 09:30/)
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(part('time').textContent).toMatch(/––:––/)
    expect(submitted()).toBeNull()
  })

  it('the time’s error waits for a submit in a Form, and shows on leaving the box outside one', async () => {
    const user = setupUser()
    const cleared = async () => {
      await user.click(hour())
      await user.keyboard('{Backspace}{Backspace}{ArrowRight}{Backspace}{Backspace}')
      await user.click(screen.getByRole('button', { name: 'Save' }).previousElementSibling ?? document.body)
    }
    const page = (
      <>
        {field({ defaultValue: { repeats: 'day', time: '09:00' } })}
        <input aria-label="Note" />
        <Button type="submit">Save</Button>
      </>
    )
    const { unmount } = render(<App>{<Form>{page}</Form>}</App>)
    await cleared()
    expect(screen.queryByTestId('report.schedule.time.error')).toBeNull()
    expect(part('time')).toHaveAttribute('data-state', 'idle')
    expect(hour()).not.toHaveAttribute('aria-invalid', 'true')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(part('time.error')).toHaveTextContent('Enter a time, such as 09:00.')
    expect(hour()).toHaveAttribute('aria-invalid', 'true')
    expect(hour()).toHaveAccessibleDescription(/Enter a time, such as 09:00\./)
    unmount()
    render(<App><form>{page}</form></App>)
    await cleared()
    expect(part('time.error')).toHaveTextContent('Enter a time, such as 09:00.')
  })

  it('with no day and no time it is refused: each box says what to do, and the summary links to each', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={(data) => onSubmit(data.get('schedule'))} testId="report.form">
          {field()}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await choose(user, 'repeats', 'Every week')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(part('days.error')).toHaveTextContent('Choose at least one day.')
    expect(part('time.error')).toHaveTextContent('Enter a time, such as 09:00.')
    const summary = screen.getByTestId('report.form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    await expectNoAxeViolations()
    await user.click(within(summary).getByRole('link', { name: 'Enter a time, such as 09:00.' }))
    expect(hour()).toHaveFocus()
    await user.keyboard('0900')
    await user.click(screen.getByRole('checkbox', { name: 'Mon' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('{"repeats":"week","days":["mon"],"time":"09:00","timeZone":"Europe/London"}')
  })

  it('a time left half filled is refused, though there was a whole one before', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={onSubmit}>
          {field({ defaultValue: { repeats: 'day', time: '09:00' } })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    await user.click(hour())
    await user.keyboard('{Backspace}{Backspace}')
    expect(part('time').textContent).toMatch(/––/)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(part('time.error')).toHaveTextContent('Enter a time, such as 09:00.')
    await user.click(hour())
    await user.keyboard('11')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(sentence()).toMatch(/^Every day at 11:00/)
  })

  it('a server error about the schedule shows on the group', () => {
    render(
      <App>
        <Form validationErrors={{ schedule: 'Reports can be sent once a day at most.' }}>{field({ defaultValue: { repeats: 'day', time: '09:00' } })}</Form>
      </App>,
    )
    expect(part('error')).toHaveTextContent('Reports can be sent once a day at most.')
    expect(screen.getByTestId('report.schedule')).toHaveAttribute('data-state', 'error')
  })

  it('read-only: read and submitted, never refused', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <App>
        <Form onSubmit={(data) => onSubmit(data.has('schedule'))}>
          {field({ isReadOnly: true, defaultValue: { repeats: 'week', days: ['mon'], time: '09:00' } })}
          <Button type="submit">Save</Button>
        </Form>
      </App>,
    )
    expect(screen.queryByTestId('report.schedule.repeats.button')).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: 'Mon' }))
    await user.click(hour())
    await user.keyboard('11')
    expect(sentence()).toMatch(/^Every Monday at 09:00/)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(true)
    await expectNoAxeViolations()
  })

  it.each([
    ['by its own prop', false],
    ['by the FieldGroup around it', true],
  ])('disabled %s: no box can be used and nothing is submitted', async (_how, byGroup) => {
    render(
      <App>
        <form data-testid="form">
          <FieldGroup label="Reports" isDisabled={byGroup}>
            {field({ isDisabled: !byGroup, defaultValue: { repeats: 'week', days: ['mon'], time: '09:00' } })}
          </FieldGroup>
        </form>
      </App>,
    )
    expect(screen.getByTestId('report.schedule')).toHaveAttribute('data-state', 'disabled')
    expect(part('repeats.button')).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeDisabled()
    expect(hour()).toHaveAttribute('aria-disabled', 'true')
    expect([...new FormData(screen.getByTestId<HTMLFormElement>('form')).keys()]).toEqual([])
    await expectNoAxeViolations()
  })

  it('every word it says itself can be replaced', async () => {
    const user = setupUser()
    render(
      <App locale="de">
        {field({
          defaultValue: { repeats: 'day', time: '01:30' },
          words: {
            zone: 'Londoner Zeit',
            repeats: 'Wiederholung',
            everyDay: 'Täglich',
            everyWeek: 'Wöchentlich',
            everyMonth: 'Monatlich',
            days: 'Tage',
            dayOfMonth: 'Tag im Monat',
            lastDay: 'Letzter Tag',
            time: 'Uhrzeit',
            nextRuns: 'Nächste Läufe',
            sentence: (_schedule, { time }) => `Täglich um ${time}`,
            skipped: ({ runsAt }) => `Übersprungen: ${runsAt}`,
            repeated: ({ runsAt }) => `Doppelt: ${runsAt}`,
          },
        })}
      </App>,
    )
    expect(sentence()).toBe('Täglich um 01:30, Londoner Zeit')
    expect(screen.getByRole('list', { name: 'Nächste Läufe' })).toBeInTheDocument()
    expect(changes().map((c) => c.split(':')[0])).toEqual(['Übersprungen', 'Doppelt'])
    expect(part('time')).toHaveTextContent('Uhrzeit')
    await choose(user, 'repeats', 'Monatlich')
    await user.click(part('day.button'))
    expect(screen.getByRole('option', { name: 'Letzter Tag' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/Every|Repeats|Next runs|Day of|clocks/)
  })
})

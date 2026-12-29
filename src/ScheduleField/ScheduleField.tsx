'use client'
// ScheduleField: a schedule that repeats, asked for in three boxes (how often, on which days, at what time) and said back
// as a sentence, with the time zone and the next runs written out. A FieldGroup around our Select and CheckboxGroup and a
// React Aria TimeField.
//
// - The app names the time zone and the field writes it, because "09:00" alone does not say when a server acts.
// - The next runs are worked out as the README says a server should (internal/nextRuns): each from its own day, so the
//   time on the clock stays the same across a clock change. A run in the year ahead whose time the clocks skip or repeat
//   is named, with what happens to it.
// - They depend on the time it is, so they are drawn once the field is in a browser, and counted again when the first has
//   passed or the page is shown again. A server draws the room they will take.
// - onChange hears whole schedules only. While a box is empty or half filled there is no schedule: none is said or
//   submitted, and the form is held back.
// - There is no "day 31": it would skip five months of the year. The days are 1 to 28, and the last day.
import { getDayOfWeek, parseTime, startOfWeek, Time, today } from '@internationalized/date'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DateInput, TimeField, useLocale } from 'react-aria-components'
import { useBrickyard } from '../BrickyardProvider/BrickyardProvider'
import { CheckboxGroup } from '../Checkbox/Checkbox'
import { FieldGroup } from '../FieldGroup/FieldGroup'
import { blank, DatePart, dateParts } from '../internal/DateParts'
import { FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { useGroupDisabled } from '../internal/groupDisabled'
import { clockChanges, type DayOfMonth, DAYS_OF_MONTH, nextRuns, type Schedule, WEEKDAYS, type Weekday } from '../internal/nextRuns'
import { plainZone, zoneInWords } from '../internal/zonedTime'
import { Select } from '../Select/Select'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './ScheduleField.module.css'

/** Every word the field says itself. The names of the days and the dates follow the page's language. */
export interface ScheduleFieldWords {
  /** The time zone. @default the city and the id: "London time (Europe/London)" */
  readonly zone: string
  /** The label of the box that says how often. @default Repeats */
  readonly repeats: string
  /** @default Every day */
  readonly everyDay: string
  /** @default Every week */
  readonly everyWeek: string
  /** @default Every month */
  readonly everyMonth: string
  /** The label of the days of the week. @default Days */
  readonly days: string
  /** The label of the day of the month. @default Day of the month */
  readonly dayOfMonth: string
  /** @default Last day */
  readonly lastDay: string
  /** The label of the time. @default Time */
  readonly time: string
  /** The heading of the next runs. @default Next runs */
  readonly nextRuns: string
  /** No day of the week is ticked. @default Choose at least one day. */
  readonly noDays: string
  /** The time is empty or half filled. @default Enter a time, such as 09:00. */
  readonly noTime: string
  /** The schedule in words, each part as it is written in the page's language. */
  readonly sentence: (schedule: Schedule, parts: { readonly time: string; readonly days: string }) => string
  /** A coming run whose time the clocks skip. */
  readonly skipped: (parts: { readonly date: string; readonly time: string; readonly runsAt: string }) => string
  /** A coming run whose time comes twice. */
  readonly repeated: (parts: { readonly date: string; readonly time: string; readonly runsAt: string }) => string
}

export interface ScheduleFieldProps extends TestIdProps {
  /** What the schedule is for, as the group's legend: "Send the report". */
  readonly label: string
  /** The time zone the times are in, as an IANA id: "Europe/London". The server must use the same one. */
  readonly timeZone: string
  /** The hint, under the legend. */
  readonly description?: string
  /** The schedule (controlled); null for none yet. */
  readonly value?: Schedule | null
  /** The schedule at first (uncontrolled). */
  readonly defaultValue?: Schedule | null
  /** Called with each new schedule, once every box is filled. While one is empty it is not called and the form is held back. */
  readonly onChange?: (schedule: Schedule) => void
  /** The key the schedule is submitted under, as JSON with its `timeZone`, and the group's key in a Form's `validationErrors`. */
  readonly name?: string
  /** What is wrong with the schedule as a whole, in words, for a rule the app checks itself. */
  readonly errorMessage?: string
  /** The schedule can be read and submitted, not changed. */
  readonly isReadOnly?: boolean
  /** No box can be used, and nothing is submitted. */
  readonly isDisabled?: boolean
  /** Replaces the words the field says itself. */
  readonly words?: Partial<ScheduleFieldWords>
}

const WORDS: Omit<ScheduleFieldWords, 'zone'> = {
  repeats: 'Repeats',
  everyDay: 'Every day',
  everyWeek: 'Every week',
  everyMonth: 'Every month',
  days: 'Days',
  dayOfMonth: 'Day of the month',
  lastDay: 'Last day',
  time: 'Time',
  nextRuns: 'Next runs',
  noDays: 'Choose at least one day.',
  noTime: 'Enter a time, such as 09:00.',
  sentence: (schedule, { time, days }) => {
    if (schedule.repeats === 'day') return `Every day at ${time}`
    if (schedule.repeats === 'week') return `Every ${days} at ${time}`
    return schedule.day === 'last' ? `On the last day of every month at ${time}` : `On day ${schedule.day} of every month at ${time}`
  },
  skipped: ({ date, time, runsAt }) => `${date}: the clocks go forward and skip ${time}. It runs at ${runsAt}.`,
  repeated: ({ date, time, runsAt }) => `${date}: the clocks go back and ${time} comes twice. It runs once, the first time, at ${runsAt}.`,
}

const PREVIEW = 5
/** What the room for the runs is worked out from, the same on a server and in a browser: a past year, whose clock changes are settled. */
const A_PAST_YEAR = new Date('2025-01-01T00:00:00Z')
/** The longest wait a browser's timer can hold. */
const LONGEST_WAIT = 2 ** 31 - 1
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

/** What is in the boxes: a part of it is missing until they are all filled. */
interface Draft {
  readonly repeats: Schedule['repeats']
  readonly days: readonly Weekday[]
  readonly day: DayOfMonth | 'last'
  readonly time: string | null
}

interface Held {
  readonly draft: Draft
  /** The last whole schedule the app gave or was given, as JSON. */
  readonly told: string
  /** Counts the times a half-filled time was put back: its box starts again. */
  readonly turn: number
}

const EMPTY: Draft = { repeats: 'day', days: [], day: 1, time: null }

const inOrder = (days: readonly Weekday[]) => WEEKDAYS.filter((day) => days.includes(day))

function draftOf(schedule: Schedule | null | undefined): Draft {
  if (!schedule) return EMPTY
  const { repeats, time } = schedule
  if (!TIME.test(time)) throw new Error('ScheduleField: time takes hours and minutes on the 24-hour clock, such as "09:00".')
  if (schedule.repeats === 'month' && schedule.day !== 'last' && !DAYS_OF_MONTH.includes(schedule.day)) throw new Error('ScheduleField: day takes 1 to 28, or "last".')
  return { ...EMPTY, repeats, time, ...(schedule.repeats === 'week' ? { days: inOrder(schedule.days) } : {}), ...(schedule.repeats === 'month' ? { day: schedule.day } : {}) }
}

function scheduleOf({ repeats, days, day, time }: Draft): Schedule | null {
  if (time === null) return null
  if (repeats === 'day') return { repeats, time }
  if (repeats === 'month') return { repeats, day, time }
  return days.length === 0 ? null : { repeats, days, time }
}

const keyOf = (schedule: Schedule | null) => JSON.stringify(schedule)

/** The app's schedule in the boxes. */
function heldFrom(schedule: Schedule | null | undefined, turn: number): Held {
  const draft = draftOf(schedule)
  return { draft, told: keyOf(scheduleOf(draft)), turn }
}

const hourAndMinute = (time: { readonly hour: number; readonly minute: number }) => new Time(time.hour, time.minute).toString().slice(0, 5)

/** A Sunday, and the six days after it: what the names of the days are written from. */
const dayAt = (n: number) => new Date(Date.UTC(2023, 0, 1 + n))

export function ScheduleField({ label, timeZone, description, value, defaultValue = null, onChange, name, errorMessage, isReadOnly = false, isDisabled = false, words, testId }: ScheduleFieldProps) {
  const { now } = useBrickyard()
  const { locale } = useLocale()
  const off = useGroupDisabled() || isDisabled
  const say = { ...WORDS, zone: zoneInWords(timeZone), ...words }
  const runsId = useId()

  const [initial] = useState(value === undefined ? defaultValue : value)
  const [held, setHeld] = useState(() => heldFrom(initial, 0))
  const { draft, told, turn } = held
  /** What each part of the time's box holds: React Aria keeps the last whole time when a part of it is cleared. */
  const [parts, setParts] = useState<Readonly<Record<string, number | null | undefined>>>({})
  const [onHolds] = useState(() => (type: string, part: number | null | undefined) => setParts((all) => (all[type] === part ? all : { ...all, [type]: part })))
  const isHalf = Object.values(parts).includes(null)
  const schedule = scheduleOf(isHalf ? { ...draft, time: null } : draft)
  const key = keyOf(schedule)

  const [given, setGiven] = useState(() => JSON.stringify(value))
  const appKey = value === undefined ? key : keyOf(scheduleOf(draftOf(value)))
  // Both adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  if (given !== JSON.stringify(value)) {
    // The app set another schedule. What is half made stays when it set none.
    setGiven(JSON.stringify(value))
    setHeld(appKey === key ? { ...held, told: key } : heldFrom(value, isHalf ? turn + 1 : turn))
  } else if (schedule !== null && key === told && key !== appKey) {
    // The app heard the change and kept its own schedule.
    setHeld(heldFrom(value, turn))
  }
  // Here and not as a box changes: a time typed again as it was is no change to React Aria, though a day has changed since.
  useLayoutEffect(() => {
    if (schedule === null || key === told) return
    setHeld((current) => ({ ...current, told: key }))
    onChange?.(schedule)
  }, [schedule, key, told, onChange])

  /** When the runs are counted from; null until the field is in a browser, whose time a server does not know. */
  const [from, setFrom] = useState<Date | null>(null)
  const { runs, moved } = useMemo(() => {
    const whole = JSON.parse(key) as Schedule | null
    const start = from ?? A_PAST_YEAR
    return whole === null ? { runs: [], moved: [] } : { runs: nextRuns(whole, timeZone, start, PREVIEW), moved: clockChanges(whole, timeZone, start) }
  }, [key, timeZone, from])
  useLayoutEffect(() => {
    const look = () => {
      if (document.visibilityState !== 'hidden') setFrom(now())
    }
    setFrom(now())
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [now])
  const firstRun = from === null ? undefined : runs[0]?.at.getTime()
  useEffect(() => {
    const wait = firstRun === undefined ? Infinity : firstRun - now().getTime() + 1000
    if (wait > LONGEST_WAIT) return undefined
    const passed = setTimeout(() => setFrom(now()), wait)
    return () => clearTimeout(passed)
  }, [firstRun, now])

  const resetting = useRef(false)
  const change = (part: Partial<Draft>) => {
    if (resetting.current) return
    setHeld((current) => ({ ...current, draft: { ...current.draft, ...part } }))
    setFrom(now())
  }

  const plan = useRef<HTMLDivElement>(null)
  const reset = useRef(() => undefined as void)
  useLayoutEffect(() => {
    // The schedule it started with. With none, a schedule the app holds stays: onChange has no way to say "none".
    reset.current = () => setHeld({ ...heldFrom(initial ?? value, isHalf ? turn + 1 : turn), told })
  })
  useEffect(() => {
    const form = plan.current?.closest('form')
    if (!form) return undefined
    // React Aria puts each box back by itself, one after the other. Those are not changes a person made: heard before
    // them (capture), the whole schedule is put back at once.
    const onReset = () => {
      resetting.current = true
      setTimeout(() => {
        resetting.current = false
      })
      reset.current()
    }
    form.addEventListener('reset', onReset, { capture: true })
    return () => form.removeEventListener('reset', onReset, { capture: true })
  }, [])

  const dayName = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const shortDay = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone })
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone, timeZoneName: 'short' })
  const at = (run: { readonly at: Date }) => ({ date: date.format(run.at), time: schedule?.time ?? '', runsAt: plainZone(clock.format(run.at)) })
  // The week starts on the day it starts on where the reader is.
  const first = getDayOfWeek(startOfWeek(today('UTC'), locale), 'en-US')
  const week = WEEKDAYS.map((_, n) => (first + n) % 7)
  const chosen = week.filter((n) => draft.days.includes(WEEKDAYS[n] ?? 'sun')).map((n) => dayName.format(dayAt(n)))
  const sentence = schedule === null ? '' : say.sentence(schedule.repeats === 'week' && schedule.days.length === 7 ? { repeats: 'day', time: schedule.time } : schedule, { time: schedule.time, days: new Intl.ListFormat(locale, { type: 'conjunction' }).format(chosen) })

  return (
    <FieldGroup label={label} description={description} errorMessage={errorMessage} {...(name === undefined ? {} : { name })} isDisabled={off} testId={testId}>
      <Select
        label={say.repeats}
        options={[
          { id: 'day', label: say.everyDay },
          { id: 'week', label: say.everyWeek },
          { id: 'month', label: say.everyMonth },
        ]}
        value={draft.repeats}
        onChange={(repeats) => change({ repeats })}
        isReadOnly={isReadOnly}
        width="m"
        testId={tid(testId, 'repeats')}
      />
      {draft.repeats === 'week' ? (
        <CheckboxGroup
          label={say.days}
          options={week.map((n) => ({ value: WEEKDAYS[n] ?? 'sun', label: shortDay.format(dayAt(n)) }))}
          value={[...draft.days]}
          onChange={(days) => change({ days: inOrder(days as Weekday[]) })}
          orientation="horizontal"
          isRequired={!isReadOnly}
          errorMessage={say.noDays}
          isReadOnly={isReadOnly}
          testId={tid(testId, 'days')}
        />
      ) : null}
      {draft.repeats === 'month' ? (
        <Select
          label={say.dayOfMonth}
          options={[...DAYS_OF_MONTH.map((n) => ({ id: String(n), label: String(n) })), { id: 'last', label: say.lastDay }]}
          value={String(draft.day)}
          onChange={(day) => change({ day: DAYS_OF_MONTH.find((n) => String(n) === day) ?? 'last' })}
          isReadOnly={isReadOnly}
          width="m"
          testId={tid(testId, 'day')}
        />
      ) : null}
      <TimeBox key={turn} label={say.time} time={draft.time} isHalf={isHalf} onHolds={onHolds} onChange={(time) => change({ time })} errorMessage={say.noTime} isReadOnly={isReadOnly} isDisabled={off} testId={tid(testId, 'time')} />
      <div ref={plan} className={styles.plan}>
        <p className={styles.sentence} role="status" data-testid={tid(testId, 'sentence')}>
          {sentence ? `${sentence}, ${say.zone}` : say.zone}
        </p>
        {from === null && schedule !== null ? (
          <>
            <p className={cx(styles.heading, styles.coming)}>{blank(say.nextRuns)}</p>
            <ol className={cx(styles.runs, styles.coming)}>
              {runs.map((_, n) => (
                <li key={n}>{blank('0')}</li>
              ))}
            </ol>
            {moved.map((run, n) => (
              <p key={n} className={cx(styles.moved, styles.coming)}>
                {blank((run.clocks === 'skipped' ? say.skipped : say.repeated)({ date: '000000000 00 000000 0000', time: schedule.time, runsAt: `${schedule.time} 000` }))}
              </p>
            ))}
          </>
        ) : null}
        {from !== null && runs.length > 0 ? (
          <>
            <p id={runsId} className={styles.heading}>
              {say.nextRuns}
            </p>
            <ol aria-labelledby={runsId} className={styles.runs} data-testid={tid(testId, 'runs')}>
              {runs.map((run) => (
                <li key={run.at.toISOString()}>
                  <time dateTime={run.at.toISOString()}>
                    {at(run).date}, {at(run).runsAt}
                  </time>
                </li>
              ))}
            </ol>
          </>
        ) : null}
        {(from === null ? [] : moved).map((run) => (
          <p key={run.at.toISOString()} className={styles.moved} data-testid={tid(testId, 'clock-change')}>
            {run.clocks === 'skipped' ? say.skipped(at(run)) : say.repeated(at(run))}
          </p>
        ))}
      </div>
      {name === undefined ? null : <input type="hidden" name={name} value={schedule === null ? '' : JSON.stringify({ ...schedule, timeZone })} disabled={off} data-testid={tid(testId, 'input')} />}
    </FieldGroup>
  )
}

interface TimeBoxProps {
  readonly label: string
  /** The last whole time. */
  readonly time: string | null
  /** A part of the box is empty. */
  readonly isHalf: boolean
  readonly onHolds: (type: string, part: number | null | undefined) => void
  readonly onChange: (time: string | null) => void
  readonly errorMessage: string
  readonly isReadOnly: boolean
  readonly isDisabled: boolean
  readonly testId: string | undefined
}

/** A time on the 24-hour clock, typed hour then minute. Always required: a schedule without a time never runs. */
function TimeBox({ label, time, isHalf, onHolds, onChange, errorMessage, isReadOnly, isDisabled, testId }: TimeBoxProps) {
  const id = useId()
  // The same object while the time is the same: React Aria puts the box back to a value it has not seen, over a half-typed one.
  const value = useMemo(() => (time === null ? null : parseTime(time)), [time])
  return (
    <TimeField
      className={f.contents}
      value={value}
      onChange={(next) => onChange(next === null ? null : hourAndMinute(next))}
      validate={() => (isHalf && time !== null ? errorMessage : null)}
      hourCycle={24}
      shouldForceLeadingZeros
      isRequired={!isReadOnly}
      isReadOnly={isReadOnly}
      isDisabled={isDisabled}
    >
      <SubmittedValidation>
        {({ isInvalid }, gate) => (
          <div id={id} className={f.field} {...gate.rootProps} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
            <FieldLabel isReadOnly={isReadOnly}>{label}</FieldLabel>
            <div className={cx(f.group, dateParts.box, styles.time)} data-readonly={isReadOnly || undefined} data-invalid={isInvalid || undefined} data-disabled={isDisabled || undefined}>
              <DateInput className={cx(dateParts.input)}>{(segment) => <DatePart segment={segment} onHolds={onHolds} shown={gate.inputProps} testId={testId} />}</DateInput>
            </div>
            <FieldErrorText message={errorMessage} inputId={id} testId={testId} />
          </div>
        )}
      </SubmittedValidation>
    </TimeField>
  )
}

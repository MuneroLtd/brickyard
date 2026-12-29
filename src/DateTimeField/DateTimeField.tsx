'use client'
// DateTimeField: one instant, typed part by part or with its day picked from a calendar (RAC DatePicker, DateInput and
// Calendar in a Popover; the APG date picker dialog). The time zone is always the app's choice and always written out.
//
// - Values in and out are strings: an ISO 8601 instant, or a plain date when only the day is asked for. An app never
//   needs a date library. A hidden text input submits the string and is what the browser checks.
// - The clock is the 24-hour one in every locale; the order of day and month is the locale's.
// - The checks are here, not in React Aria, whose messages name a limit without saying what to do and whose hidden input
//   would submit a local time. They run on every submit, because "now" moves on while a page is open, and outside a Form
//   when the person leaves the field too: in a Form an error comes and goes on a submit, as every field's does
//   (SubmittedValidation). A check that fails refuses the submit as a native one does, so a Form's summary lists it.
// - The calendar picks a day and nothing else: a time already typed stays, even when the date was still empty.
// - A field left half filled is refused. React Aria gives it no value, or its last one, and either would be sent in silence.
//   A year of fewer than four digits is half filled: React Aria reads "27" as the year 27.
// - Nothing a server draws depends on the time it is: beside an empty time, the zone's name comes in the browser.
import { type CalendarDate, type DateValue, fromDate, parseAbsolute, parseDate, toCalendarDate, type ZonedDateTime } from '@internationalized/date'
import { type ContextType, type ReactNode, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  DateInput,
  DatePicker,
  Dialog,
  FormValidationContext,
  Group,
  Heading,
  Popover,
  useLocale,
} from 'react-aria-components'
import { useBrickyard } from '../BrickyardProvider/BrickyardProvider'
import { DatePart, dateParts } from '../internal/DateParts'
import { ErrorWords, FieldDescription, FieldLabel, fieldStyles as f } from '../internal/FieldParts'
import { useFormAttempt } from '../internal/formErrors'
import { useGroupDisabled } from '../internal/groupDisabled'
import { CalendarIcon, ChevronLeftIcon } from '../internal/icons'
import { useOverlayIsOpen } from '../internal/overlayState'
import { dayInWords, instantInWords, zoneInWords } from '../internal/zonedTime'
import { EscapeLayer } from '../Keymap/Keymap'
import { useThemeAttributes } from '../Theme/context'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './DateTimeField.module.css'

export type DateTimeFieldGranularity = 'minute' | 'day'

/** Every word the field says itself. The names of its parts (day, month, year) follow the page's language. */
export interface DateTimeFieldWords {
  /** The time zone, under the box. @default the city and the id: "London time (Europe/London)" */
  readonly zone: string
  /** The button that opens the calendar; the field's label is added to its name. @default Open the calendar */
  readonly open: string
  /** The calendar's name. @default Choose a day */
  readonly calendar: string
  /** The calendar's button to the month before. @default the page's language's word for it */
  readonly previous: string
  /** The calendar's button to the month after. @default the page's language's word for it */
  readonly next: string
  /** A required field was left empty, and there is no `errorMessage`. @default Enter a date and a time. */
  readonly empty: string
  /** Some parts are filled in and others are not. @default Enter the whole date and time, or clear it. */
  readonly incomplete: string
  /** Before `minValue`, which it gets in words. @default Choose a time from {limit} onwards. */
  readonly tooEarly: (limit: string) => string
  /** After `maxValue`, which it gets in words. @default Choose a time up to {limit}. */
  readonly tooLate: (limit: string) => string
}

export interface DateTimeFieldProps extends TestIdProps {
  /** The visible label above the box. */
  readonly label: string
  /** The time zone the date and time are in, as an IANA id: "Europe/London". With `granularity="day"` it decides which day "now" is. */
  readonly timeZone: string
  /** The hint, under the label: what happens at this time, or the range. */
  readonly description?: string
  /** An ISO 8601 instant, or null for none (controlled). With `granularity="day"`, a date: "2026-12-26". */
  readonly value?: string | null
  /** The value at first (uncontrolled), written as `value` is. */
  readonly defaultValue?: string | null
  /** Called with the new instant ("2026-12-26T09:00:00Z") or date once it is whole, and with null when it is cleared. */
  readonly onChange?: (value: string | null) => void
  /** The earliest value allowed, written as `value` is, or "now": the time when it is checked. */
  readonly minValue?: string
  /** The latest value allowed, written as `value` is, or "now". */
  readonly maxValue?: string
  /** minute: a date and a time. day: a date alone, with no time and no zone. @default minute */
  readonly granularity?: DateTimeFieldGranularity
  /** The key the value is submitted under, and the field's key in a Form's `validationErrors`. */
  readonly name?: string
  /** The field must be filled in before the form is submitted. */
  readonly isRequired?: boolean
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** Marks the value as wrong, with `errorMessage`, for a rule the app checks itself. It holds back the form. */
  readonly isInvalid?: boolean
  /** The error in words, when `isInvalid` is set or a required field is empty. Limits have their own, in `words`. */
  readonly errorMessage?: string
  /** The value can be read and submitted, not changed. */
  readonly isReadOnly?: boolean
  /** The field cannot be used, and nothing is submitted. */
  readonly isDisabled?: boolean
  /** The calendar is open at first. */
  readonly defaultOpen?: boolean
  /** Replaces the words the field says itself. */
  readonly words?: Partial<DateTimeFieldWords>
}

const WORDS = {
  minute: {
    open: 'Open the calendar',
    calendar: 'Choose a day',
    empty: 'Enter a date and a time.',
    incomplete: 'Enter the whole date and time, or clear it.',
    tooEarly: (limit: string) => `Choose a time from ${limit} onwards.`,
    tooLate: (limit: string) => `Choose a time up to ${limit}.`,
  },
  day: {
    open: 'Open the calendar',
    calendar: 'Choose a day',
    empty: 'Enter a date.',
    incomplete: 'Enter the whole date, or clear it.',
    tooEarly: (limit: string) => `Choose a date from ${limit} onwards.`,
    tooLate: (limit: string) => `Choose a date up to ${limit}.`,
  },
} as const

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** Counted from until the browser says what time it is; the same day on a server and in a browser. */
const A_PAST_DAY = new Date('2025-01-01T00:00:00Z')

const isShortYear = (value: DateValue): boolean => value.year < 1000 || value.era === 'BC'

const minuteOf = (time: ZonedDateTime): ZonedDateTime => time.set({ second: 0, millisecond: 0 })

/** An app's string as React Aria's value. The error names the prop and what it takes, never the string. */
function read(prop: string, text: string, timeZone: string, dayOnly: boolean): CalendarDate | ZonedDateTime {
  try {
    if (!dayOnly) return parseAbsolute(text, timeZone)
    return DAY.test(text) ? parseDate(text) : toCalendarDate(parseAbsolute(text, timeZone))
  } catch (error) {
    // A time zone that does not exist: the browser's own message names it. The other has the string in it.
    if (error instanceof RangeError) throw error
  }
  throw new Error(`DateTimeField: ${prop} takes ${dayOnly ? 'a date, such as "2026-12-26"' : 'an ISO 8601 instant, such as "2026-12-26T09:00:00Z"'}.`)
}

/** React Aria's value as the app's string: an instant to the minute, in UTC, or the date. */
function write(value: DateValue): string {
  return 'timeZone' in value ? minuteOf(value).toAbsoluteString().replace('.000Z', 'Z') : toCalendarDate(value).toString()
}

/** A limit as a value to compare with: to the minute, as the box shows it, so the minute the error names is allowed. */
function limitOf(prop: string, limit: string, now: Date, timeZone: string, dayOnly: boolean): CalendarDate | ZonedDateTime {
  const at = limit === 'now' ? fromDate(now, timeZone) : read(prop, limit, timeZone, dayOnly)
  if (dayOnly) return toCalendarDate(at)
  return 'timeZone' in at ? minuteOf(at) : at
}

interface Heard {
  readonly errors: ContextType<typeof FormValidationContext>
  readonly message: string
  /** The value the server refused: its error stays until that has changed. */
  readonly about: string | null
}

export function DateTimeField({
  label,
  timeZone,
  description,
  value,
  defaultValue = null,
  onChange,
  minValue,
  maxValue,
  granularity = 'minute',
  name,
  isRequired = false,
  markOptional = false,
  isInvalid = false,
  errorMessage,
  isReadOnly = false,
  isDisabled = false,
  defaultOpen = false,
  words,
  testId,
}: DateTimeFieldProps) {
  const theme = useThemeAttributes()
  const { now } = useBrickyard()
  const { locale } = useLocale()
  const id = useId()
  const zoneId = `${id}-zone`
  const errorId = `${id}-error`
  const titleId = `${id}-calendar`
  const dayOnly = granularity === 'day'
  const say = { ...WORDS[granularity], ...words }
  const off = useGroupDisabled() || isDisabled

  const [own, setOwn] = useState(defaultValue)
  const held = value === undefined ? own : value
  // A date whose year is still being typed: React Aria's value, not yet the app's. Another value from the app ends it.
  const [short, setShort] = useState<{ readonly value: DateValue; readonly over: string | null } | null>(null)
  const unfinished = short !== null && short.over === held ? short.value : null
  const date = useMemo(() => (held === null ? null : read('value', held, timeZone, dayOnly)), [held, timeZone, dayOnly])
  // What the box counts from while it is empty, and the zone it then shows: when the field was first in a browser, whose
  // time a server does not know.
  const [firstSeen, setFirstSeen] = useState<Date | null>(null)
  const placeholder = useMemo(() => {
    const at = fromDate(firstSeen ?? A_PAST_DAY, timeZone)
    return dayOnly ? toCalendarDate(at) : minuteOf(at)
  }, [firstSeen, timeZone, dayOnly])
  /** When the calendar was opened; null while it is closed. "now" is that moment for the days it crosses out. */
  const [openedAt, setOpenedAt] = useState<Date | null>(() => (defaultOpen ? now() : null))

  const [problem, setProblem] = useState('')
  /** A Form counts the submits; null outside one. */
  const attempt = useFormAttempt()
  const errors = useContext(FormValidationContext)
  const [heard, setHeard] = useState<Heard>({ errors: {}, message: '', about: null })
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  if (heard.errors !== errors) setHeard({ errors, message: name === undefined ? '' : [errors[name] ?? []].flat().join(' '), about: held })
  const message = problem || heard.message || (isInvalid ? (errorMessage ?? '') : '')
  const wrong = isInvalid || message !== ''

  const input = useRef<HTMLInputElement>(null)
  const group = useRef<HTMLDivElement>(null)
  /** The latest value, for a check in the same event that changed it. */
  const latest = useRef(held)
  const yearIsShort = useRef(false)
  /** What each part of the box holds, null while it is empty: React Aria keeps a half-filled date to itself. */
  const typed = useRef(new Map<string, number | null>())

  const change = (next: DateValue | null) => {
    let to = next
    // Picked in the calendar with no date before it: React Aria adds a time of its own, over the one already typed.
    if (openedAt !== null && latest.current === null && next !== null && 'timeZone' in next) {
      const hour = typed.current.get('hour') ?? null
      const minute = typed.current.get('minute') ?? null
      const clock = fromDate(now(), timeZone)
      to = next.set(hour === null && minute === null ? { hour: clock.hour, minute: clock.minute } : { hour: hour ?? clock.hour, minute: minute ?? 0 })
    }
    // A year the app gave is whole, however short: only another one is being typed.
    const year = latest.current === null ? null : read('value', latest.current, timeZone, dayOnly).year
    const beingTyped = to !== null && isShortYear(to) && to.year !== year ? to : null
    yearIsShort.current = beingTyped !== null
    setShort(beingTyped === null ? null : { value: beingTyped, over: latest.current })
    if (beingTyped !== null) return
    const text = to === null ? null : write(to)
    if (text === latest.current) return
    latest.current = text
    setOwn(text)
    onChange?.(text)
  }

  /** What is wrong now, in words; '' when nothing is. */
  const check = (): string => {
    if (off || isReadOnly) return ''
    const parts = [...typed.current.values()]
    const text = latest.current
    if (parts.some((part) => part !== null) && (text === null || parts.includes(null) || yearIsShort.current)) return say.incomplete
    if (text === null) return isRequired ? (errorMessage ?? say.empty) : ''
    const at = limitOf('value', text, now(), timeZone, dayOnly)
    const inWords = (limit: CalendarDate | ZonedDateTime) => ('timeZone' in limit ? instantInWords(limit.toDate(), timeZone, locale) : dayInWords(limit.toDate('UTC'), locale))
    const min = minValue === undefined ? null : limitOf('minValue', minValue, now(), timeZone, dayOnly)
    if (min !== null && at.compare(min) < 0) return say.tooEarly(inWords(min))
    const max = maxValue === undefined ? null : limitOf('maxValue', maxValue, now(), timeZone, dayOnly)
    if (max !== null && at.compare(max) > 0) return say.tooLate(inWords(max))
    return ''
  }

  /** Tells the browser what is wrong, so it holds back the form; outside a Form an error on screen goes as soon as it is put right. */
  const settle = () => {
    const found = check()
    input.current?.setCustomValidity(found || (isInvalid && !off && !isReadOnly ? errorMessage || label : ''))
    if (found === '' && attempt === null) setProblem('')
  }

  const forgetAnswered = () => {
    if (latest.current !== heard.about) setHeard((current) => (current.message === '' ? current : { ...current, message: '' }))
  }

  const leave = () => {
    if (attempt !== null) return
    setProblem(check())
    forgetAnswered()
  }

  /** A part of the box is empty: what it shows is not the value held, and nothing is submitted. */
  const [hasGap, setHasGap] = useState(false)
  const actions = useRef({ check, settle, forgetAnswered })
  const [holds] = useState(() => (type: string, part: number | null | undefined) => {
    if (part === undefined) typed.current.delete(type)
    else typed.current.set(type, part)
    setHasGap([...typed.current.values()].includes(null))
    actions.current.settle()
  })
  useLayoutEffect(() => {
    latest.current = held
    yearIsShort.current = unfinished !== null
    actions.current = { check, settle, forgetAnswered }
    settle()
  })
  // A submit in the Form, though another field may have refused it: an error that has been put right goes.
  useLayoutEffect(() => {
    if (attempt === null) return
    setProblem((current) => (current === '' ? '' : actions.current.check()))
    actions.current.forgetAnswered()
  }, [attempt])
  useLayoutEffect(() => setFirstSeen((seen) => seen ?? now()), [now])

  // The form's own events, on the elements themselves: `invalid` does not bubble, and a submit is checked again before
  // the app hears of it.
  useEffect(() => {
    const box = input.current
    const form = box?.form
    if (!box || !form) return undefined
    const refused = (event: Event) => {
      setProblem(actions.current.check())
      const first = [...form.elements].find((element) => 'validity' in element && !(element as HTMLInputElement).validity.valid)
      // A Form with a summary has already prevented this: focus goes to the summary, not to the box.
      if (!event.defaultPrevented && first === box) group.current?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus()
      event.preventDefault()
    }
    const submitted = (event: Event) => {
      setHeard((current) => (current.message === '' ? current : { ...current, message: '' }))
      actions.current.settle()
      if (form.noValidate || box.validity.valid) return
      event.preventDefault()
      event.stopImmediatePropagation()
      box.checkValidity()
    }
    const reset = () => {
      setShort(null)
      setProblem('')
      setHeard((current) => ({ ...current, message: '' }))
    }
    box.addEventListener('invalid', refused)
    form.addEventListener('submit', submitted, { capture: true })
    form.addEventListener('reset', reset)
    return () => {
      box.removeEventListener('invalid', refused)
      form.removeEventListener('submit', submitted, { capture: true })
      form.removeEventListener('reset', reset)
    }
  }, [])

  const dayLimit = (prop: string, limit: string | undefined) => (limit === undefined || openedAt === null ? undefined : toCalendarDate(limitOf(prop, limit, openedAt, timeZone, dayOnly)))
  const firstDay = dayLimit('minValue', minValue)
  const lastDay = dayLimit('maxValue', maxValue)

  return (
    <DatePicker<DateValue>
      className={f.contents}
      value={unfinished ?? date}
      onChange={change}
      onBlur={leave}
      isOpen={openedAt !== null}
      onOpenChange={(open) => setOpenedAt(open ? now() : null)}
      placeholderValue={placeholder}
      granularity={granularity}
      hourCycle={24}
      shouldForceLeadingZeros
      isRequired={isRequired}
      isDisabled={off}
      isReadOnly={isReadOnly}
      isInvalid={wrong}
      validationBehavior="aria"
      {...describedBy(dayOnly ? '' : zoneId, message ? errorId : '')}
    >
      <div id={id} className={f.field} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled: off, isInvalid: wrong })} data-readonly={isReadOnly || undefined}>
        <FieldLabel markOptional={markOptional && !isRequired} isReadOnly={isReadOnly} testId={testId}>
          {label}
        </FieldLabel>
        <FieldDescription testId={testId}>{description}</FieldDescription>
        <Group ref={group} isDisabled={off} className={cx(f.group, dateParts.box, styles.box, dayOnly && styles.day)} data-readonly={isReadOnly || undefined}>
          <DateInput className={cx(dateParts.input)}>{(segment) => <DatePart segment={segment} onHolds={holds} noZoneYet={firstSeen === null && held === null} testId={testId} />}</DateInput>
          {isReadOnly ? null : (
            <Button className={cx(styles.open)} aria-label={say.open} data-testid={tid(testId, 'open')}>
              <CalendarIcon size={20} />
            </Button>
          )}
        </Group>
        {/* What is submitted, and what the browser checks. Text, not type="hidden", which the browser never checks. */}
        <input ref={input} type="text" hidden name={name} value={hasGap || unfinished !== null ? '' : (held ?? '')} onChange={ignore} disabled={off} data-testid={tid(testId, 'input')} />
        {dayOnly ? null : (
          <span id={zoneId} className={styles.zone} data-testid={tid(testId, 'zone')}>
            {say.zone ?? zoneInWords(timeZone)}
          </span>
        )}
        {message ? <ErrorWords id={errorId} message={message} inputId={id} name={name} testId={testId} /> : null}
        <Popover className={cx(styles.popover)} placement="bottom start" offset={6} containerPadding={4} {...theme}>
          <Dialog className={cx(styles.dialog)} aria-labelledby={titleId} data-testid={tid(testId, 'calendar')}>
            {({ close }) => (
              <CalendarLayer close={close}>
                <span id={titleId} hidden>
                  {say.calendar}
                </span>
                <Calendar {...(firstDay ? { minValue: firstDay } : {})} {...(lastDay ? { maxValue: lastDay } : {})}>
                  <div className={styles.head}>
                    <Button slot="previous" className={cx(styles.step)} {...(say.previous ? { 'aria-label': say.previous } : {})} data-testid={tid(testId, 'previous')}>
                      <ChevronLeftIcon size={20} className={styles.back} />
                    </Button>
                    <Heading className={cx(styles.month)} />
                    <Button slot="next" className={cx(styles.step)} {...(say.next ? { 'aria-label': say.next } : {})} data-testid={tid(testId, 'next')}>
                      <ChevronLeftIcon size={20} className={styles.on} />
                    </Button>
                  </div>
                  <CalendarGrid className={cx(styles.grid)} weekdayStyle="short">
                    <CalendarGridHeader>{(day) => <CalendarHeaderCell className={cx(styles.weekday)}>{day}</CalendarHeaderCell>}</CalendarGridHeader>
                    <CalendarGridBody>{(day) => <CalendarCell date={day} className={cx(styles.cell)} />}</CalendarGridBody>
                  </CalendarGrid>
                </Calendar>
              </CalendarLayer>
            )}
          </Dialog>
        </Popover>
      </div>
    </DatePicker>
  )
}

/** The hidden input is written by React only. */
const ignore = () => undefined

function describedBy(...ids: readonly string[]): { readonly 'aria-describedby'?: string } {
  const named = ids.filter(Boolean).join(' ')
  return named === '' ? {} : { 'aria-describedby': named }
}

/** The calendar's key layer, open while it is: Esc closes the calendar before anything around it. */
function CalendarLayer({ close, children }: { readonly close: () => void; readonly children: ReactNode }) {
  return (
    <EscapeLayer onEscape={close} active={useOverlayIsOpen()}>
      {children}
    </EscapeLayer>
  )
}

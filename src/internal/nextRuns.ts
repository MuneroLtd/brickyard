// When a repeating schedule runs, as instants (ScheduleField). A schedule is a time on the clock in one place, so each run
// is worked out from its own day there: adding 24 hours to the last one is an hour out after a clock change.
//
// A time the clocks skip runs that long after the change (01:30 at 02:30), and a time that comes twice runs the first
// time: the "compatible" rule of the Temporal proposal and of java.time, and the one DateTimeField follows.
import { type CalendarDate, fromDate, getDayOfWeek, parseTime, toCalendarDate, toCalendarDateTime, toZoned } from '@internationalized/date'

/** The days of the week, Sunday first, as Date and React Aria's date library count them. */
export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

export type Weekday = (typeof WEEKDAYS)[number]

/** The days every month has. A month's last day is `last`. */
export const DAYS_OF_MONTH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28] as const

export type DayOfMonth = (typeof DAYS_OF_MONTH)[number]

/** A time each day, on some days of each week, or on one day of each month. The time is on the 24-hour clock: "09:00". */
export type Schedule =
  | { readonly repeats: 'day'; readonly time: string }
  | { readonly repeats: 'week'; readonly days: readonly Weekday[]; readonly time: string }
  | { readonly repeats: 'month'; readonly day: DayOfMonth | 'last'; readonly time: string }

export interface Run {
  readonly at: Date
  /** What a clock change does to this run: its time does not come that day, or comes twice. */
  readonly clocks?: 'skipped' | 'repeated'
}

const YEAR = 366

function falls(schedule: Schedule, day: CalendarDate): boolean {
  if (schedule.repeats === 'day') return true
  // In en-US the week starts on Sunday, so 0 is Sunday whatever the page's locale is.
  if (schedule.repeats === 'week') return schedule.days.includes(WEEKDAYS[getDayOfWeek(day, 'en-US')] ?? 'sun')
  return day.day === (schedule.day === 'last' ? day.calendar.getDaysInMonth(day) : schedule.day)
}

/** The run on a day, or null when the schedule has none there or it is not after `from`. */
function runOn(schedule: Schedule, day: CalendarDate, timeZone: string, from: Date): Run | null {
  if (!falls(schedule, day)) return null
  const wanted = toCalendarDateTime(day, parseTime(schedule.time))
  const run = toZoned(wanted, timeZone)
  const at = run.toDate()
  if (at <= from) return null
  if (toCalendarDateTime(run).compare(wanted) !== 0) return { at, clocks: 'skipped' }
  return toZoned(wanted, timeZone, 'later').compare(run) === 0 ? { at } : { at, clocks: 'repeated' }
}

/** The next runs after `from`, at most `count` and none more than a year on. */
export function nextRuns(schedule: Schedule, timeZone: string, from: Date, count: number): readonly Run[] {
  const today = toCalendarDate(fromDate(from, timeZone))
  const found: Run[] = []
  for (let n = 0; n <= YEAR && found.length < count; n += 1) {
    const run = runOn(schedule, today.add({ days: n }), timeZone, from)
    if (run) found.push(run)
  }
  return found
}

/** The runs in the year after `from` whose time a clock change skips or repeats. */
export function clockChanges(schedule: Schedule, timeZone: string, from: Date): readonly Run[] {
  const today = toCalendarDate(fromDate(from, timeZone))
  const offset = (n: number) => toZoned(today.add({ days: n }), timeZone).offset
  // Asking for every day of the year is slow enough to feel while typing. The clocks are the same all week in most weeks,
  // so only a week that ends on another offset is read, with a day more on each side for a change at midnight.
  const found: Run[] = []
  let read = -1
  for (let week = 0; week <= YEAR; week += 7) {
    if (offset(week) === offset(week + 7)) continue
    for (let n = Math.max(week - 1, read + 1); n <= Math.min(week + 8, YEAR); n += 1) {
      read = n
      const run = runOn(schedule, today.add({ days: n }), timeZone, from)
      if (run?.clocks) found.push(run)
    }
  }
  return found
}

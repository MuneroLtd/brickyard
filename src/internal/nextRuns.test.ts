// @vitest-environment node
// When a schedule runs, worked out against the time zone database Node has. Every expected instant below was written by
// hand from the published clock changes: the EU's last Sundays of March and October at 01:00 UTC, and the USA's second
// Sunday of March and first of November at 02:00 local time.
import { describe, expect, it } from 'vitest'
import { clockChanges, nextRuns, type Run, type Schedule } from './nextRuns'

const runs = (schedule: Schedule, timeZone: string, from: string, count = 5) => nextRuns(schedule, timeZone, new Date(from), count).map((run) => run.at.toISOString().replace(':00.000Z', 'Z'))

describe('the next five runs, across both clock changes', () => {
  it.each<[string, string, string, readonly string[]]>([
    ['Europe/London', 'forward', '2026-03-27T10:00:00Z', ['2026-03-28T09:00Z', '2026-03-29T08:00Z', '2026-03-30T08:00Z', '2026-03-31T08:00Z', '2026-04-01T08:00Z']],
    ['Europe/London', 'back', '2026-10-23T10:00:00Z', ['2026-10-24T08:00Z', '2026-10-25T09:00Z', '2026-10-26T09:00Z', '2026-10-27T09:00Z', '2026-10-28T09:00Z']],
    ['America/New_York', 'forward', '2026-03-06T15:00:00Z', ['2026-03-07T14:00Z', '2026-03-08T13:00Z', '2026-03-09T13:00Z', '2026-03-10T13:00Z', '2026-03-11T13:00Z']],
    ['America/New_York', 'back', '2026-10-30T15:00:00Z', ['2026-10-31T13:00Z', '2026-11-01T14:00Z', '2026-11-02T14:00Z', '2026-11-03T14:00Z', '2026-11-04T14:00Z']],
  ])('%s, clocks %s: every day at 09:00 stays 09:00 on the clock there', (timeZone, _way, from, expected) => {
    expect(runs({ repeats: 'day', time: '09:00' }, timeZone, from)).toEqual(expected)
  })

  it.each<[string, string, string, string, string]>([
    ['Europe/London', '01:30', '2026-03-28T12:00:00Z', '2026-03-29T01:30Z', '2026-03-30T00:30Z'],
    ['America/New_York', '02:30', '2026-03-07T12:00:00Z', '2026-03-08T07:30Z', '2026-03-09T06:30Z'],
  ])('%s: %s, which the clocks skip, runs an hour later that day, and once', (timeZone, time, from, that, next) => {
    expect(runs({ repeats: 'day', time }, timeZone, from, 2)).toEqual([that, next])
    expect(nextRuns({ repeats: 'day', time }, timeZone, new Date(from), 2).map((run) => run.clocks)).toEqual(['skipped', undefined])
  })

  it.each<[string, string, string, string]>([
    ['Europe/London', '2026-10-24T12:00:00Z', '2026-10-25T00:30Z', '2026-10-26T01:30Z'],
    ['America/New_York', '2026-10-31T12:00:00Z', '2026-11-01T05:30Z', '2026-11-02T06:30Z'],
  ])('%s: 01:30, which comes twice, runs the first time, and once', (timeZone, from, that, next) => {
    expect(runs({ repeats: 'day', time: '01:30' }, timeZone, from, 2)).toEqual([that, next])
    expect(nextRuns({ repeats: 'day', time: '01:30' }, timeZone, new Date(from), 2).map((run) => run.clocks)).toEqual(['repeated', undefined])
  })

  it('between the two 01:30s, the run has been: the next is tomorrow’s', () => {
    expect(runs({ repeats: 'day', time: '01:30' }, 'Europe/London', '2026-10-25T01:00:00Z', 1)).toEqual(['2026-10-26T01:30Z'])
  })

  it('each week on some days, and across a change', () => {
    expect(runs({ repeats: 'week', days: ['sun', 'wed'], time: '09:00' }, 'Europe/London', '2026-03-25T12:00:00Z')).toEqual(['2026-03-29T08:00Z', '2026-04-01T08:00Z', '2026-04-05T08:00Z', '2026-04-08T08:00Z', '2026-04-12T08:00Z'])
  })

  it('each month on a day, and on the last one, in a leap year too', () => {
    expect(runs({ repeats: 'month', day: 28, time: '09:00' }, 'UTC', '2026-12-28T09:00:00Z', 2)).toEqual(['2027-01-28T09:00Z', '2027-02-28T09:00Z'])
    expect(runs({ repeats: 'month', day: 'last', time: '09:00' }, 'Europe/London', '2028-01-31T10:00:00Z')).toEqual(['2028-02-29T09:00Z', '2028-03-31T08:00Z', '2028-04-30T08:00Z', '2028-05-31T08:00Z', '2028-06-30T08:00Z'])
  })

  it('a run at this very moment has been; one a minute on is next; the day is the one where the zone is', () => {
    expect(runs({ repeats: 'day', time: '09:00' }, 'UTC', '2026-12-26T09:00:00Z', 1)).toEqual(['2026-12-27T09:00Z'])
    expect(runs({ repeats: 'day', time: '09:01' }, 'UTC', '2026-12-26T09:00:00Z', 1)).toEqual(['2026-12-26T09:01Z'])
    expect(runs({ repeats: 'week', days: ['sun'], time: '08:00' }, 'Pacific/Auckland', '2026-12-26T12:00:00Z', 1)).toEqual(['2026-12-26T19:00Z'])
  })
})

describe('the runs a clock change moves, in the year ahead', () => {
  const moved = (schedule: Schedule, timeZone = 'Europe/London') => clockChanges(schedule, timeZone, new Date('2026-12-26T09:00:00Z')).map((run) => `${run.clocks} ${run.at.toISOString().slice(0, 16)}`)

  it('one skipped and one repeated, for a time in that hour', () => {
    expect(moved({ repeats: 'day', time: '01:30' })).toEqual(['skipped 2027-03-28T01:30', 'repeated 2027-10-31T00:30'])
  })

  it('none for a time outside it, for a day that is never a Sunday, or where the clocks do not change', () => {
    expect(moved({ repeats: 'day', time: '09:00' })).toEqual([])
    expect(moved({ repeats: 'week', days: ['mon'], time: '01:30' })).toEqual([])
    expect(moved({ repeats: 'day', time: '01:30' }, 'UTC')).toEqual([])
  })
})

describe('clockChanges reads only the weeks in which the clocks change', () => {
  // Changes at 01:00, 02:00 and midnight, by half an hour, for the month of Ramadan, and never.
  const zones = ['Europe/London', 'America/New_York', 'America/Santiago', 'Africa/Cairo', 'Australia/Lord_Howe', 'Africa/Casablanca', 'Asia/Tokyo']
  const times = ['00:00', '00:30', '01:30', '02:15', '02:30', '23:30']

  it.each(zones)('%s: the same runs as reading every day', (zone) => {
    for (const from of [new Date('2026-01-02T12:00:00Z'), new Date('2026-07-15T03:00:00Z')]) {
      for (const time of times) {
        const schedule = { repeats: 'day', time } as const
        const until = from.getTime() + 365 * 86_400_000
        const within = (runs: readonly Run[]) => runs.filter((run) => run.clocks !== undefined && run.at.getTime() < until)
        expect(within(clockChanges(schedule, zone, from)), time).toEqual(within(nextRuns(schedule, zone, from, 367)))
      }
    }
  })
})

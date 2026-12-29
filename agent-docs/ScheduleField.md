# ScheduleField

A schedule that repeats, said back as a sentence, with its time zone and its next five runs.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- People choose when something runs again and again: a report, a backup, a reminder.
- The run is at a clock time in one time zone, such as 09:00 in London all year.

## When not to
- Something happens once: use DateTimeField.
- A few ready-made schedules are enough: Hourly, Daily, Weekly: use Select.
- An interval: every 15 minutes: use NumberField.

## Example
```tsx
import { ScheduleField } from '@munero/brickyard/ScheduleField'

<ScheduleField
  name="schedule"
  label="Send the report"
  timeZone="Europe/London"
  defaultValue={{
    repeats: 'day',
    time: '09:00',
  }}
  testId="report.schedule"
/>
```

## Props: ScheduleFieldProps
- `label`: `string`, required. What the schedule is for, as the group's legend: "Send the report".
- `timeZone`: `string`, required. The time zone the times are in, as an IANA id: "Europe/London". The server must use the same one.
- `description`: `string`. The hint, under the legend.
- `value`: `Schedule | null`. The schedule (controlled); null for none yet.
- `defaultValue`: `Schedule | null`. The schedule at first (uncontrolled).
- `onChange`: `((schedule: Schedule) => void)`. Called with each new schedule, once every box is filled. While one is empty it is not called and the form is held back.
- `name`: `string`. The key the schedule is submitted under, as JSON with its `timeZone`, and the group's key in a Form's `validationErrors`.
- `errorMessage`: `string`. What is wrong with the schedule as a whole, in words, for a rule the app checks itself.
- `isReadOnly`: `boolean`. The schedule can be read and submitted, not changed.
- `isDisabled`: `boolean`. No box can be used, and nothing is submitted.
- `words`: `Partial<ScheduleFieldWords>`. Replaces the words the field says itself.

## Types
- `Schedule = { repeats: 'day'; time: string } | { repeats: 'week'; days: Weekday[]; time: string } | { repeats: 'month'; day: DayOfMonth | 'last'; time: string }`
- `ScheduleFieldWords = { zone: string; repeats: string; everyDay: string; everyWeek: string; everyMonth: string; days: string; dayOfMonth: string; lastDay: string; time: string; nextRuns: string; noDays: string; noTime: string; sentence: (schedule: Schedule, parts: { time: string; days: string }) => string; skipped: (parts: { date: string; time: string; runsAt: string }) => string; repeated: (parts: { date: string; time: string; runsAt: string }) => string }`
- `Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat"`
- `DayOfMonth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the group (fieldset)
- `.label`: the legend
- `.description`: the hint
- `.repeats`: the Select that says how often, with its own parts (repeats.button)
- `.days`: the days of the week, with their own parts (days.option, days.error)
- `.day`: the Select for the day of the month, with its own parts (day.button)
- `.time`: the time, with its own parts (time.segment, time.error)
- `.sentence`: the schedule in words, with the time zone
- `.runs`: the list of the next five runs
- `.clock-change`: a coming run whose time the clocks skip or repeat
- `.input`: the hidden input that submits the schedule, when there is a name
- `.error`: what is wrong with the schedule as a whole

```ts
const group = page.getByRole('group', { name: 'Send the report' })
await group.getByRole('button', { name: 'Repeats' }).click()
await page.getByRole('option', { name: 'Every week' }).click()
await group.getByText('Mon', { exact: true }).click()
await group.getByRole('spinbutton', { name: 'hour' }).fill('17')
await expect(page.getByTestId('report.schedule.sentence')).toContainText('Every Monday at 17:00')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: `errorMessage`, or a server error from the Form under `name`. An empty box carries its own error state.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these throws an error in development:
- time takes hours and minutes on the 24-hour clock, such as "09:00".
- day takes 1 to 28, or "last".

## Notes
- The server decides when things run. Make it follow the same rules, or the list is wrong: work out each run from its own day in `timeZone`, never by adding 24 hours to the last one.
- When the clocks go forward and skip a time, the run is that long after the change: 01:30 runs at 02:30. When they go back and a time comes twice, it runs once, the first time. A coming run that this moves is named under the list. Many schedulers do otherwise by default (cron may skip it or run it twice), so test yours on both days.
- The value is `{ repeats: 'day', time }`, `{ repeats: 'week', days, time }` or `{ repeats: 'month', day, time }`. `time` is "09:00" on the 24-hour clock, `days` are sun to sat, `day` is 1 to 28 or "last". It is submitted under `name` as JSON, with the `timeZone`. Check it again on the server.
- `onChange` hears whole schedules only. While a box is empty or half filled it is not called, nothing is submitted and the form is held back.
- Day 29, 30 and 31 are not offered, because some months lack them. The last day of the month is.
- The field always asks for a whole schedule. Where having one is a choice, put a Switch before it and show it when that is on.
- The next runs are drawn in the browser, which knows what time it is. A server-rendered page leaves room for them. They are counted again when the first has passed and when the page is shown again.
- Time zones and clock changes come from the browser's own data. A country can change its rules before a run listed here.

Keyboard, roles and accessibility: [the full page](../src/ScheduleField/README.md), also at https://brickyard.munero.co.uk/components/schedulefield/.

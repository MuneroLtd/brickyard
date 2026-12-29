# DateTimeField

A date and a time, or a date alone, typed or picked from a calendar, in a time zone that is always named.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- A moment something happens: when an event starts, when a page goes live.
- A day with no time, with `granularity="day"`: an invoice date, a due date.

## When not to
- A length of time: 30 minutes, 14 days: use NumberField.
- A choice of a few times: Now, Tonight, Tomorrow morning: use RadioGroup.
- A date from memory in any order, such as part of an old record: use TextField.

## Example
```tsx
import { DateTimeField } from '@munero/brickyard/DateTimeField'

<DateTimeField
  name="starts_at"
  label="Start time"
  timeZone="Europe/London"
  minValue="now"
  isRequired
  testId="event.starts"
/>
```

## Props: DateTimeFieldProps
- `label`: `string`, required. The visible label above the box.
- `timeZone`: `string`, required. The time zone the date and time are in, as an IANA id: "Europe/London". With `granularity="day"` it decides which day "now" is.
- `description`: `string`. The hint, under the label: what happens at this time, or the range.
- `value`: `string | null`. An ISO 8601 instant, or null for none (controlled). With `granularity="day"`, a date: "2026-12-26".
- `defaultValue`: `string | null`. The value at first (uncontrolled), written as `value` is.
- `onChange`: `((value: string | null) => void)`. Called with the new instant ("2026-12-26T09:00:00Z") or date once it is whole, and with null when it is cleared.
- `minValue`: `string`. The earliest value allowed, written as `value` is, or "now": the time when it is checked.
- `maxValue`: `string`. The latest value allowed, written as `value` is, or "now".
- `granularity`: `'minute' | 'day'`, default `minute`. minute: a date and a time. day: a date alone, with no time and no zone.
- `name`: `string`. The key the value is submitted under, and the field's key in a Form's `validationErrors`.
- `isRequired`: `boolean`. The field must be filled in before the form is submitted.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `isInvalid`: `boolean`. Marks the value as wrong, with `errorMessage`, for a rule the app checks itself. It holds back the form.
- `errorMessage`: `string`. The error in words, when `isInvalid` is set or a required field is empty. Limits have their own, in `words`.
- `isReadOnly`: `boolean`. The value can be read and submitted, not changed.
- `isDisabled`: `boolean`. The field cannot be used, and nothing is submitted.
- `defaultOpen`: `boolean`. The calendar is open at first.
- `words`: `Partial<DateTimeFieldWords>`. Replaces the words the field says itself.

## Types
- `DateTimeFieldWords = { zone: string; open: string; calendar: string; previous: string; next: string; empty: string; incomplete: string; tooEarly: (limit: string) => string; tooLate: (limit: string) => string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field wrapper (data-readonly when read-only)
- `.label`: the label
- `.description`: the hint
- `.segment`: one part of the date or time (data-key = day, month, year, hour, minute, timeZoneName)
- `.input`: the hidden input that submits the value
- `.open`: the button that opens the calendar
- `.zone`: the time zone in words
- `.error`: the error in words
- `.calendar`: the dialog with the calendar
- `.previous`: the calendar's button to the month before
- `.next`: the calendar's button to the month after

```ts
const start = page.getByRole('group', { name: 'Start time' })
await start.getByRole('spinbutton', { name: 'day' }).fill('2')
await start.getByRole('spinbutton', { name: 'month' }).fill('7')
await start.getByRole('spinbutton', { name: 'year' }).fill('2040')
await start.getByRole('spinbutton', { name: 'hour' }).fill('13')
await start.getByRole('spinbutton', { name: 'minute' }).fill('30')
await expect(page.getByTestId('event.starts.input')).toHaveValue('2040-07-02T12:30:00Z')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: a check that failed when the form was submitted (outside a Form, when the field was left too), a server error from the Form, or `isInvalid`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- Values are strings: an ISO 8601 instant in UTC ("2026-12-26T09:00:00Z"), or a date ("2026-12-26") with `granularity="day"`. A time without a zone ("2026-12-26T09:00") is refused, because it names no instant.
- Check the limits again on the server. The browser's clock can be wrong, "now" passes between the check and the request, and a request can be sent without the page. Allow for the minute: the field accepts the minute it is now.
- When the clocks go forward, a time they skip becomes the time that long after the change: 01:30 becomes 02:30. When they go back, a time that comes twice is the first of the two; Up on the hour gives the second.
- The clock is the 24-hour one in every language. The order of day and month, the first day of the week and the names of the parts follow BrickyardProvider's `locale`, or the browser's language when it is not set.
- `errorMessage` is for an empty required field and for `isInvalid`. The words for the limits are in `words`.

Keyboard, roles and accessibility: [the full page](../src/DateTimeField/README.md), also at https://brickyard.munero.co.uk/components/datetimefield/.

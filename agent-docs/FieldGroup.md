# FieldGroup

Several fields that answer one question, under one legend, with one error for what is wrong between them.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- One question that takes several fields: an address, a start and an end, a width and a height.
- `layout="row"`: short fields that are read together, such as From and To.
- A first and a last day, or a start and an end: the date range recipe is under Notes.

## When not to
- One of several options: it has a legend of its own: use RadioGroup.
- Any number of options: it has a legend of its own: use CheckboxGroup.
- A titled section of a page, or fields that are each a question of their own: use Card.

## Example
```tsx
import { FieldGroup } from '@munero/brickyard/FieldGroup'
import { TextField } from '@munero/brickyard/TextField'

<FieldGroup
  label="Opening hours"
  description="Use the 24-hour clock."
  name="hours"
  layout="row"
  testId="shop.hours"
>
  <TextField
    label="From"
    name="from"
    width="s"
  />
  <TextField
    label="To"
    name="to"
    width="s"
  />
</FieldGroup>
```

## Props: FieldGroupProps
- `label`: `string`, required. The question the boxes answer together, as the group's legend. Each box still has its own label.
- `description`: `ReactNode`. The hint, under the legend: what is asked for, or an example.
- `errorMessage`: `string`. What is wrong with the boxes together, in words. Shown while it is set. An error about one box goes on that box.
- `name`: `string`. The group's key in a Form's `validationErrors`; that message replaces `errorMessage`. Nothing is submitted under it.
- `isDisabled`: `boolean`. No box in the group can be used, and none is submitted.
- `layout`: `'stack' | 'row'`, default `stack`. stack: one box under another. row: side by side, wrapping where they do not fit.
- `children`: `ReactNode`, required. The boxes: TextField, NumberField, Select and the other fields.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the fieldset
- `.label`: the legend, which names the group
- `.description`: the hint; it describes the group
- `.error`: the error about the group; it describes the group

```ts
const hours = page.getByRole('group', { name: 'Opening hours' })
await hours.getByRole('textbox', { name: 'To' }).fill('08:00')
await page.getByRole('button', { name: 'Save' }).click()
await expect(page.getByTestId('shop.hours')).toHaveAttribute('data-state', 'error')
await page.getByRole('link', { name: 'Choose an end after the start.' }).click()
await expect(hours.getByRole('textbox', { name: 'From' })).toBeFocused()
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: `errorMessage` is set, or a Form's `validationErrors` has a message under the group's `name`. The message from the Form goes at the first submit attempt after a field in the group has changed, and on a reset.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- **A date range** is two DateTimeFields in a row and one rule in the Form's schema. Say on the page whether the last day is included.

  ```tsx
  import * as v from 'valibot'

  const booking = formSchema(
    v.object({
      stay: v.pipe(
        v.object({ from: v.string(), to: v.string() }),
        v.check(({ from, to }) => from <= to, 'Choose a last day that is not before the first day.'),
      ),
    }),
  )

  <Form schema={booking} onSubmit={(data, event, { stay }) => ask(stay)}>
    <FieldGroup label="Stay" name="stay" description="Both days are included." layout="row">
      <DateTimeField
        label="First day"
        name="stay.from"
        granularity="day"
        timeZone="Europe/London"
        isRequired
        errorMessage="Enter the first day."
      />
      <DateTimeField
        label="Last day"
        name="stay.to"
        granularity="day"
        timeZone="Europe/London"
        isRequired
        errorMessage="Enter the last day."
      />
    </FieldGroup>
    <Button type="submit" variant="primary">Ask for these days</Button>
  </Form>
  ```

  The rule helps the person; the server decides. It checks the order, the limits and which days are free again, because a day can be taken while the page is open. A day in a time zone is not always 24 hours long, so work out where the last day ends on the server, from the date and the zone.

Keyboard, roles and accessibility: [the full page](../src/FieldGroup/README.md), also at https://brickyard.munero.co.uk/components/fieldgroup/.

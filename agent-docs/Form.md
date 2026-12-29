# Form

Wraps fields. A failed submit lists every error with a link to its field, and server errors land on the right one.

Status: stable, added in 0.4.0.

## When to use
- Any set of fields that is submitted together.
- Rules that compare fields, or that the app already has as a Zod, Valibot or ArkType schema: pass `schema`, made by `formSchema()`.

## When not to
- Settings that act at once need no form or submit: use Switch.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Form } from '@munero/brickyard/Form'
import { TextField } from '@munero/brickyard/TextField'

<Form
  onSubmit={(data) => save(data)}
  testId="review.note-form"
>
  <TextField
    name="title"
    label="Title"
    isRequired
    errorMessage="Enter a title."
  />
  <TextField
    name="note"
    label="Note"
    description="What is wrong, and where."
    multiline
    markOptional
  />
  <Button type="submit" variant="primary">
    Save note
  </Button>
</Form>
```

Yours to write:
- `save`: `(data: FormData) => void`

## Props: FormProps
- `children`: `ReactNode`, required. The fields and the submit button.
- `onSubmit`: `((data: FormData, event: FormEvent<HTMLFormElement>, value: Output) => void)`. Called with the form's data when the browser's checks pass, and the schema's if there is one: `value` is what the schema made of it.
- `schema`: `FormSchema<Output>`. Checks the whole form once the browser's checks pass: `formSchema()` round a Zod, Valibot or ArkType schema. The server must check every value again.
- `onCheckingChange`: `((isChecking: boolean) => void)`. Called with true when a schema that takes time starts a check, and with false when the check ends. For the submit Button's `isPending`.
- `validationErrors`: `Readonly<Record<string, string | string[]>>`. The server's errors, by field `name`. Pass a new object for each answer, and none once the form is saved.
- `errorSummary`: `boolean`, default `true`. Show the error summary on a failed submit. Off, it still appears for a server error that no field shows.
- `summaryTitle`: `string | ((attempt: SummaryAttempt) => string)`, default `There is a problem`. The summary's heading, or a function that makes it from the errors listed under it.
- `isPending`: `boolean`. The submission is in flight: aria-busy and data-state="pending". Make the submit Button isPending too.
- From React Aria: `action`, `aria-describedby`, `aria-details`, `aria-label`, `aria-labelledby`, `autoCapitalize`, `autoComplete`, `encType`, `id`, `method`, `onReset`, `role`, `target`, `validationBehavior`.

## Types
- `SummaryAttempt = { count: number; errors: string[] }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: form
- `.summary`: the error summary (focused on a failed submit)
- `.summary-item`: a line of the summary for an error that no field shows

```ts
await page.getByRole('button', { name: 'Save note' }).click()
await expect(page.getByTestId('review.note-form.summary')).toBeFocused()
await page.getByRole('link', { name: 'Enter a title.' }).click()
```

## States
`data-state` on the root: `idle`, `error`, `pending`.
- error: a submit failed (the browser's checks, the schema or server errors): the summary lists every error the fields show, in their order, and takes focus; each field shows its own error too, and keeps showing it until the next submit attempt.
- pending: `isPending`, or a schema that takes time is checking: aria-busy. With `isPending` a submit (button or Enter) is refused; make the submit Button isPending too.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

## Notes
- A schema helps the person fill in the form. It protects nothing: the server must check every value again, with its own copy of the rules.
- `formSchema()` takes any schema that follows [Standard Schema](https://standardschema.dev), such as one made with Zod, Valibot or ArkType. Brickyard depends on none of them. Its file is loaded only by a page that imports it.

  ```tsx
  import { Form } from '@munero/brickyard/Form'
  import { formSchema } from '@munero/brickyard/formSchema'
  import { z } from 'zod'

  const order = formSchema(
    z.object({
      title: z.string('Enter a title.'),
      quantity: z.number('Enter a number.').max(40, 'Enter 40 or fewer.'),
      days: z.array(z.string()).min(1, 'Choose a day.'),
    }),
    { numbers: ['quantity'], lists: ['days'] },
  )

  <Form schema={order} validationErrors={serverErrors} onSubmit={(data, event, value) => save(value)} testId="orders.new">
    <TextField name="title" label="Title" isRequired errorMessage="Enter a title." />
    <NumberField name="quantity" label="Quantity" />
    <CheckboxGroup name="days" label="Days" options={days} />
    <Button type="submit" variant="primary">Save order</Button>
  </Form>
  ```
- A form submits text and files, so name what is anything else: `numbers`, `booleans` (one checkbox or switch) and `lists` (a CheckboxGroup, a TagInput, several files). Text that is not a number stays text, and the schema refuses it. For anything more, `toInput` makes the schema's input from the form's data.
- An empty box is left out of the input, so an optional value passes. For a value that is required, set `isRequired` and `errorMessage` on the field: a rule such as `min(1)` never sees an empty box.
- A field named `address.city` is `{ address: { city } }` to the schema, and an issue at `address.city` reaches that field. An issue on one item of a list reaches the field that holds the list. A form cannot have both `address` and `address.city`: the check fails, and the error it reports names the two.
- The schema runs only when the browser's checks pass, so a person can meet two rounds of errors. With `validationBehavior="aria"` only the schema decides, in one round.
- A schema may take time. Only the latest check is heard, a reset ends it, and `onSubmit` gets the data that was checked. If the schema itself fails, the summary says so (`failedText`), nothing is submitted, and the error goes to `reportError`.
- A schema holds functions, so a Form with one is made in a client component.

Keyboard, roles and accessibility: [the full page](../src/Form/README.md), also at https://brickyard.munero.co.uk/components/form/.

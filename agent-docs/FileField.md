# FileField

Choose one file or several, with the limits said first and each upload's progress.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- A file that goes with a form: an invoice, a photo, a data set.
- Files that the app uploads as soon as they are chosen, each with its progress.

## When not to
- Text that a person can paste: use TextField (multiline).
- The progress of work that is not a file being sent: use Progress.

## Example
```tsx
import { FileField } from '@munero/brickyard/FileField'

<FileField
  name="invoice"
  label="Invoice"
  accept={['.pdf', '.png']}
  maxSizeBytes={5 * 1024 * 1024}
  testId="order.invoice"
/>
```

## Props: FileFieldProps
- `label`: `string`, required. The visible label.
- `accept`: `readonly string[]`. The kinds taken: extensions (".pdf") and types ("text/csv", "image/*").
- `maxSizeBytes`: `number`. The largest file taken, in bytes: `5 * 1024 * 1024` is 5 MB.
- `allowsMultiple`: `boolean`, default `false`. More than one file, chosen together or one after another.
- `files`: `readonly FileFieldFile[]`. The files and how far each upload is (controlled: the app keeps and uploads them). Nothing is then submitted under `name`.
- `onSelect`: `((files: File[]) => void)`. Called with the files that were chosen and taken.
- `onRemove`: `((id: string) => void)`. Called with the id of the file whose Remove was pressed.
- `description`: `string`. The hint, read with the button.
- `limitsText`: `string`, default `written from `accept` and `maxSizeBytes`: PDF or PNG. Up to 5 MB.`. The limits, written before choosing.
- `errorMessage`: `ErrorMessage`. The error in words when the whole field is wrong: "Choose the invoice." A function gets React Aria's validation result.
- `messages`: `FileFieldMessages`. The reasons a file is not taken, in the app's words.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `chooseLabel`: `string`, default `Choose a file, or Choose files with `allowsMultiple``. The button's words; the label is read after them.
- `removeLabel`: `string`, default `Remove`. The remove button's word; the file's name is read after it.
- `uploadingText`: `string`, default `Uploading`. What a file says while it uploads.
- `uploadedText`: `string`, default `Uploaded`. What a file says once it is uploaded.
- `addedLabel`: `string`, default `Added`. Announced before the names of files that were taken.
- `removedLabel`: `string`, default `Removed`. Announced before the name of a file that was removed.
- `buttonRef`: `Ref<HTMLButtonElement>`. The button that opens the picker, for a caller that moves focus to it.
- From React Aria: `form`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `name`.

## Types
- `FileFieldFile = { id: string; name: string; sizeBytes: number; progress?: number; error?: string }`
- `FileFieldMessages = { wrongKind?: string; tooLarge?: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field
- `.label`: the label
- `.description`: hint
- `.limits`: the kinds and the size taken
- `.file`: each file (data-key is its id)
- `.name`: each file's name
- `.remove`: each file's Remove button
- `.choose`: the button that opens the picker
- `.picker`: the file input behind the button, for setInputFiles
- `.refused`: each file that was not taken, with its reason (data-key is its position)
- `.error`: the field's error
- `.status`: the polite live region that says what was added, refused, removed or uploaded

```ts
const file = { name: 'may.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }
await page.getByTestId('order.invoice.picker').setInputFiles(file)
await expect(page.getByTestId('order.invoice.name')).toHaveText('may.pdf')
await page.getByRole('button', { name: 'Remove may.pdf' }).click()
await expect(page.getByTestId('order.invoice.file')).toHaveCount(0)
```

## States
`data-state` on the root: `idle`, `pending`, `success`, `error`, `disabled`.
- pending: a file is uploading.
- success: every file is uploaded.
- error: a file was refused or failed, isInvalid, isRequired on a failed submit, or a server error.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- The checks of kind and size help the person choosing. They are not a security control: a request need not come from this page. Check the kind, the size and the content on the server.
- A file whose type the browser does not know is taken when `accept` has only types. With an extension in `accept`, its name must end in one.
- In a form it submits its files under `name`; read them with `formData.getAll(name)`. The form needs `encType="multipart/form-data"` when the browser sends it.
- With `files` the app keeps the files and uploads them, and nothing is submitted under `name`. Start in `onSelect`, then pass each file's `progress` (0 to 100) and `error`.
- Give each of `files` an id of its own, never its name: ids are written in the page.
- A size counts 1,024 bytes to the kB.
- The limits are written in English from `accept` and `maxSizeBytes`. For another language pass `limitsText` and `messages`.

Keyboard, roles and accessibility: [the full page](../src/FileField/README.md), also at https://brickyard.munero.co.uk/components/filefield/.

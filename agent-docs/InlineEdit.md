# InlineEdit

A text with an Edit button that turns it into a box where it stands, with Cancel and Save.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- One text on a page that is mostly read, changed now and then and saved by itself: a project's name, a note.
- `multiline`: a text of several lines. Enter starts a new line and the Save button saves.

## When not to
- The text is one of several that are saved together in a form: use TextField.
- The edit needs more than one field: use Dialog.

## Example
```tsx
import { InlineEdit } from '@munero/brickyard/InlineEdit'

<InlineEdit
  label="Project name"
  defaultValue="Harbour refit"
  onSave={(name) => rename(name)}
  testId="project.name"
/>
```

Yours to write:
- `rename`: `(name: string) => string | Promise<string | void | undefined>`

## Props: InlineEditProps
- `label`: `string`, required. What the text is: "Project name". Shown above it, and part of the Edit button's name.
- `description`: `string`. The hint, shown while editing.
- `value`: `string`. The saved text, when the app holds it. Change it in `onSave`.
- `defaultValue`: `string`, default `""`. The saved text at the start, when the component holds it.
- `onSave`: `InlineEditSave`, required. Called with the new text, when it has changed. Return nothing once it is saved, or a string that says why it was refused; return a promise and it waits. If it throws, the box stays open and says that it failed.
- `name`: `string`. The saved text is submitted under this name in a form.
- `multiline`: `boolean`. Several lines: Enter starts a new line, and only the Save button saves.
- `autoComplete`: `string`. What the browser may fill in, as on an input ("organization").
- `isDisabled`: `boolean`. The text cannot be edited, and it is not submitted. An open box closes, and is back with its draft once enabled.
- `words`: `Partial<InlineEditWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `InlineEditSave = (value: string) => string | undefined | void | Promise<string | undefined | void>`
- `InlineEditWords = { edit: string; save: string; saving: string; cancel: string; saved: string; failed: string; empty: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the group, named by the label
- `.value`: the saved text, while reading
- `.edit`: the Edit button
- `.field`: the TextField, while editing
- `.error`: the alert region for a save that was refused or failed; empty until one is
- `.save`: the Save button
- `.cancel`: the Cancel button
- `.status`: the status region that announces the save

```ts
const name = page.getByRole('group', { name: 'Project name' })
await name.getByRole('button', { name: 'Edit Project name' }).click()
await name.getByRole('textbox', { name: 'Project name' }).fill('Quay Street')
await name.getByRole('button', { name: 'Save' }).click()
await expect(page.getByTestId('project.name.value')).toHaveText('Quay Street')
await expect(name.getByRole('button', { name: 'Edit Project name' })).toBeFocused()
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `disabled`.
- idle: Reading, or editing with nothing wrong. `data-editing` is on the root while the box is open.
- pending: `onSave` has not answered. The box is read-only and Save says so.
- error: `onSave` returned a reason or threw. The box is open with what was typed. The words go once it is changed.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

## Notes
- `onSave` gets the new text, only when it has changed. Return nothing once it is saved. Return a string to refuse it: "Another project has this name." If it throws, InlineEdit shows `words.failed` and does not pass the error on, so report it yourself.
- In a form, the saved text is submitted under `name`. A draft that is not saved is never submitted.

Keyboard, roles and accessibility: [the full page](../src/InlineEdit/README.md), also at https://brickyard.munero.co.uk/components/inlineedit/.

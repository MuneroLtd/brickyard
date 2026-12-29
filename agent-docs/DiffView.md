# DiffView

What changed between two texts, line by line.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- A file, a template or a page's words as they were and as they are now.
- A change someone has to approve: each line that was added or removed is marked.
- Two people changed one text at the same time: the recipe is under Notes.

## When not to
- Two pictures to compare: use Compare.
- Code with nothing to compare it to: use Code.
- A few facts that changed: say each change in words: use KeyValue.

## Example
```tsx
import { DiffView } from '@munero/brickyard/DiffView'

<DiffView
  label="Changes to the greeting"
  before={'Hello,\nYour mug is ready.'}
  after={'Hello Mira,\nYour mug is ready.'}
  testId="greeting.changes"
/>
```

## Props: DiffViewProps
- `label`: `string`. Its name: "Changes to the welcome email". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names it.
- `before`: `string`, required. The text as it was. Empty for a new one.
- `after`: `string`, required. The text as it is now. Empty for one that was deleted.
- `layout`: `'unified' | 'split'`, default `unified`. unified: one column, the removed lines above the added ones. split: side by side where its own space is 840 px wide or more, and one column under that.
- `contextLines`: `number`, default `3`. How many unchanged lines are shown round a change.
- `words`: `Partial<DiffViewWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `DiffViewWords = { added: string; removed: string; linesAdded: string; lineAdded: string; linesRemoved: string; lineRemoved: string; noChanges: string; lineBreaks: string; showUnchanged: string; showSomeUnchanged: string; showMore: string; showSomeMore: string; showCharacters: string; showSomeCharacters: string; before: string; after: string; lineBefore: string; lineAfter: string; change: string; text: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the whole; `data-layout` is how it stands now, unified or split
- `.summary`: how many lines were added and removed, or that none were
- `.table`: the lines
- `.line`: one row; `data-change` is added, removed or, side by side, changed; `data-key` is its place, never its text
- `.fold`: the button that opens lines that did not change
- `.more`: the button that draws more lines of a long difference
- `.more-characters`: the button that draws more of a very long line

```ts
const changes = page.getByRole('table', { name: 'Changes to the greeting' })
await expect(page.getByTestId('greeting.changes.summary')).toHaveText('1 line added, 1 line removed')
await expect(changes.getByRole('row', { name: 'Removed Hello,' })).toBeVisible()
await expect(changes.getByRole('row', { name: 'Added Hello Mira,' })).toBeVisible()
```

## States
`data-state` on the root: `idle`, `empty`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.

## Notes
- Pass the two texts. It works out the difference itself, on the server or in the browser, and needs no library.
- Lines are drawn as text, never as HTML, and none goes into an id or an attribute.
- Lines that did not change are folded, except those round a change (`contextLines`). It draws 500 lines at first and more on request, and a line over 2,000 characters is cut, with a button for the rest. In a line over 2,000 characters, or of more than 400 words and signs, the words that changed are not marked.
- What it marks as the same is the same. It may mark more lines as changed than it has to: a line that moved, or a stretch of repeated lines with more than 1,000 changes in it.
- `split` stands side by side where its own space is 840 px wide or more, and in one column under that.
- Line breaks of different kinds count as the same. When nothing else differs, it says so.
- A character that cannot be seen and can change how a line reads is drawn as its code, such as U+202E: controls, marks of direction, soft hyphens, fillers, blank symbols, tag characters and the others that Unicode says to draw as nothing. The flags of England, Scotland and Wales are written with tag characters, so their codes show too.
- Joiners and variation selectors are drawn as codes except where an emoji or a script needs them.
- Each line runs the way its own text is read. The numbers and signs stand on the side where the text as a whole starts, whatever the page's language.
- **Two versions in conflict**, when two people changed one text at the same time, is two DiffViews and a question. Neither version is lost silently: save both before the page is shown, choose nothing for the person, and say what becomes of the version that is not kept.

  ```tsx
  <Form onSubmit={(data) => save(data)} validationErrors={serverErrors}>
    <p>Priya and Sam changed this note at the same time. Both versions are saved.</p>

    <h2 id="priya">Priya’s version, saved today at 14:02</h2>
    <DiffView labelledBy="priya" before={original} after={priya.text} />
    <input type="hidden" name="revision" value={priya.revision} />

    <h2 id="sam">Sam’s version, saved today at 14:05</h2>
    <DiffView labelledBy="sam" before={original} after={sam.text} />
    <input type="hidden" name="revision" value={sam.revision} />

    <RadioGroup
      name="keep"
      label="Which text should the note have?"
      description="The other versions stay in the note’s history."
      options={[
        { value: 'priya', label: 'Priya’s version' },
        { value: 'sam', label: 'Sam’s version' },
        { value: 'new', label: 'A new text, from both' },
      ]}
      value={keep}
      onChange={setKeep}
      isRequired
      errorMessage="Choose a text for the note."
    />
    {keep === 'new' ? (
      <TextField
        name="text"
        label="New text"
        multiline
        value={draft}
        onChange={setDraft}
        isRequired
        errorMessage="Write the new text."
      />
    ) : null}
    <Button type="submit" variant="primary">Save the note</Button>
  </Form>
  ```

  Start the new text empty, with a button for each version to start from; never fill it with a merge nobody has read. The server decides: it checks that the person may change the note, and refuses when either revision has moved on. Answer that with an error on `keep`, and keep what the person wrote. If the other version cannot be kept, say before Save that it will be deleted.

Keyboard, roles and accessibility: [the full page](../src/DiffView/README.md), also at https://brickyard.munero.co.uk/components/diffview/.

# ChapterList

The chapters of a video, podcast or course in one strip, with the current one marked. Choosing one goes to it.

Status: stable, added in 0.9.0.

## When to use
- The shots of an episode under a review player; a podcast's tracks; a course's lessons: press one to go to its start (`onSelect`, the app seeks).
- `currentId` marks the part playing now (an accent edge, the word "current", `aria-current`); `followCurrent` keeps it in view as it moves, without moving focus.
- `isBusy` while the chapters load (skeleton chapters, `aria-busy`); an empty list says so (`emptyText`).

## When not to
- Switching the panel shown below (ChapterList has no panels and selects nothing): use Tabs.
- A vertical list of like things, each with its own link or actions: use RowList.
- Editing a timeline: trimming, dragging, resizing, a playhead (ChapterList is read-only): use An app component.

## Example
```tsx
import { ChapterList } from '@munero/brickyard/ChapterList'

<ChapterList
  chapters={shots}
  currentId={playingShotId}
  onSelect={(id) =>
    player.seekTo(startOf(id))
  }
  followCurrent
  testId="review.chapters"
/>
```

Yours to write:
- `shots`: `readonly Chapter[]`
- `playingShotId`: `string`
- `player`: `{ seekTo: (seconds: number) => void }`
- `startOf`: `(id: string) => number`

## Props: ChapterListProps
- `chapters`: `readonly Chapter[]`, required. The chapters, in order. Equal width each.
- `currentId`: `string`. The id of the chapter playing now: aria-current, an accent edge and the word "current".
- `onSelect`: `((id: string) => void)`. Called with a chapter's id when the user chooses it (Enter or a press). Arrow keys never call it.
- `followCurrent`: `boolean`, default `false`. Keep the current chapter in view as currentId changes (the strip scrolls; focus never moves).
- `isBusy`: `boolean`, default `false`. Loading: aria-busy on the list, data-state="loading"; with no chapters yet, skeleton chapters; chapters on screen stay, under a striped bar.
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it.
- `label`: `string`, default `Chapters`. The list's accessible name.
- `emptyText`: `string`, default `No chapters yet.`. What an empty list says.
- `loadingText`: `string`, default `Loading chapters…`. What a list loading with no chapters yet says to assistive tech.
- `currentText`: `string`, default `current`. The word that marks the current chapter, on screen and in its name.
- `toText`: `string`, default `to`. The word between a chapter's start and end in its name ("0:41 to 0:53"); the screen shows a dash.
- `markersText`: `string`, default `markers`. The word that introduces a chapter's markers in its name ("markers: retake").

## Types
- `Chapter = { id: string; label: string; start: number; end: number; thumbnail?: string; markers?: ChapterMarker[] }`
- `ChapterMarker = { label: string; tone?: TagTone }`
- `TagTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'special'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the strip (`data-state`)
- `.list`: the listbox (`aria-busy` while loading)
- `.chapter`: each chapter, an option (data-key = its id; `aria-current="true"` on the current one)
- `.chapter.marker`: each marker Tag of a chapter (`data-tone`)
- `.empty`: the words of an empty list
- `.loading`: the skeleton chapters of a list loading with none yet
- `.error`: a failed load (EmptyState error: its parts are error.title, error.body, error.trace and error.retry), in place of the content or before it

```ts
await page.getByRole('listbox', { name: 'Chapters' }).getByRole('option', { name: /^Rooftop chase/ }).click()
await expect(page.locator('[data-testid="review.chapters.chapter"][aria-current="true"]')).toHaveAttribute('data-key', 'shot-3')
await expect(page.getByTestId('review.chapters')).toHaveAttribute('data-state', 'idle')
```

## States
`data-state` on the root: `idle`, `empty`, `loading`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- A chapter is `{ id, label, start, end, thumbnail?, markers? }`: `start` and `end` in seconds (shown as m:ss, h:mm:ss from an hour), `thumbnail` an image URL, `markers` a list of `{ label, tone? }` shown as Tags.
- Chapter widths are component tokens `--chapterlist-width`, `--chapterlist-text-width` and `--chapterlist-max-width` (13rem, 11rem, 20rem by default; docs/THEMING.md).
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`. Each chapter keeps its width.

Keyboard, roles and accessibility: [the full page](../src/ChapterList/README.md), also at https://brickyard.munero.co.uk/components/chapterlist/.

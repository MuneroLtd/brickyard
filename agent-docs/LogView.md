# LogView

The lines of a log as they come, to follow, pause and search.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- The output of a build, an import or a job, while it runs or after.
- Many thousands of lines of text, each with a time and a level.

## When not to
- The few steps of a task, each done or not: use StepList.
- Events a person opens or acts on: use RowList.
- Values to compare across columns: use Table.

## Example
```tsx
import { LogView } from '@munero/brickyard/LogView'

<LogView
  label="Build log"
  lines={[
    {
      id: 1,
      time: '09:41:07',
      level: 'info',
      text: 'Build started',
    },
    {
      id: 2,
      time: '09:41:12',
      level: 'warning',
      text: 'Cache is full',
    },
    {
      id: 3,
      time: '09:41:19',
      level: 'error',
      text: 'Build stopped',
    },
  ]}
  isStreaming
  testId="build.log"
/>
```

## Props: LogViewProps
- `label`: `string`. The log's name: "Build log". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of the element that names it: a heading above it.
- `lines`: `readonly LogLine[]`, required. The lines, oldest first. Pass a new array when lines come, with the lines before unchanged.
- `isStreaming`: `boolean`, default `false`. More lines are coming: it opens at the end, follows, and has a Pause button.
- `isFollowing`: `boolean`. Whether it stays at the newest line (controlled).
- `defaultFollowing`: `boolean`, default `true`. Whether it follows at first, when uncontrolled.
- `onFollowingChange`: `((isFollowing: boolean) => void)`. Called when it stops or starts following: by the button, or by a scroll away from the end or back to it.
- `actions`: `ReactNode`. Your own controls beside the search: a CopyButton, a link to the file.
- `emptyText`: `ReactNode`, default `No lines yet.`. What a log with no lines says.
- `isBusy`: `boolean`, default `false`. The lines are loading: data-state="loading". Lines on screen stay, under a striped bar.
- `error`: `ReactNode`. The load or the stream failed: a `<LoadFailure>` (from EmptyState), in place of the lines, or over them.
- `words`: `Partial<LogWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `LogLine = { id: string | number; text: string; level?: LogLevel; time?: string }`
- `LogWords = { search: string; clearSearch: string; pause: string; follow: string; following: string; paused: string; newLines: string; found: string; notFound: string; loading: string; debug: string; info: string; warning: string; error: string }`
- `LogLevel = 'debug' | 'info' | 'warning' | 'error'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the bar, the notes and the lines
- `.search`: the SearchField
- `.follow`: the button that pauses and follows, while it streams
- `.status`: a polite live region: following or paused
- `.new`: how many lines came since it was paused
- `.found`: how many lines the search leaves
- `.found-status`: a polite live region: that count, once for each search
- `.lines`: the region that scrolls
- `.line`: a line; `data-key` is its id. Only the lines in view are drawn
- `.none`: the words when a search finds nothing
- `.empty`: the words when there are no lines
- `.loading`: the loading words, while busy with no lines yet
- `.error`: a failed load or stream, in place of the lines or over them

```ts
const log = page.getByRole('region', { name: 'Build log' })
await expect(log.getByRole('listitem')).toHaveCount(3)
await page.getByRole('button', { name: 'Pause' }).click()
await expect(page.getByTestId('build.log.status')).toHaveText('Paused')
await page.getByRole('searchbox', { name: 'Search this log' }).fill('error')
await expect(page.getByTestId('build.log.line')).toHaveCount(1)
```

## States
`data-state` on the root: `idle`, `empty`, `loading`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.

## Notes
- A line is drawn as text, so markup and script in it are shown and never run. Codes a terminal uses for colour are shown too: take them out before you pass the line.
- Up to 500 lines are all drawn. Of more, only the lines in view are, so the browser's own search and a selection reach only those. The search box looks through every line. To copy a whole log, pass a CopyButton in `actions`.
- Measured with 100,000 lines in Chromium. Keep the newest 100,000 of a stream that does not end and drop the oldest: the line being read stays in place.
- A line's `id` must stay the same when older lines are dropped, so use a sequence number and not its place in the array.
- To show another log in the same place, give each LogView a `key` of its own. Without one, lines with the same ids are taken for the same lines.
- The search ignores capitals. It looks in the text, the time and the word for the level.
- `--logview-height` sets how high the lines are: 24rem, and at most 60% of the window, unless you say otherwise.
- A log can hold secrets. Take them out on the server, before a line is sent to the browser.

Keyboard, roles and accessibility: [the full page](../src/LogView/README.md), also at https://brickyard.munero.co.uk/components/logview/.

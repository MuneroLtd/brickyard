# Tree

Items inside items: branches that open and close.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Things that sit inside each other to any depth: folders and files, departments, categories.
- Choosing one place in such a structure.

## When not to
- The pages of the app, one or two levels: use AppNav.
- One part of a page that folds: use Disclosure.
- Nothing sits inside anything else: use RowList.
- Data to read, as JSON: use JsonView.

## Example
```tsx
import { Tree } from '@munero/brickyard/Tree'

<Tree
  label="Files"
  items={[
    {
      id: 'designs',
      label: 'Designs',
      children: [
        { id: 'cover', label: 'Cover' },
        { id: 'poster', label: 'Poster' },
      ],
    },
    { id: 'notes', label: 'Notes.txt' },
  ]}
  defaultExpandedKeys={['designs']}
  selectionMode="single"
  testId="project.files"
/>
```

## Props: TreeProps
- `label`: `string`. The tree's name: "Folders". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names it.
- `items`: `readonly TreeItem[]`, required. The items of the first level, each with its own.
- `expandedKeys`: `readonly string[]`. The ids of the open branches (controlled).
- `defaultExpandedKeys`: `readonly string[]`. The ids open at first, when uncontrolled.
- `onExpandedChange`: `((keys: readonly string[]) => void)`. Called with the ids of every open branch when one opens or closes.
- `onLoad`: `((id: string) => void)`. Called with the id of a branch to load: one with `hasChildren` and no `children`, once when it is open, however it opened, and on Try again.
- `selectionMode`: `'none' | 'single'`, default `none`. none: a press opens a branch, and acts on a leaf. single: a press chooses an item.
- `selectedKey`: `string | null`. The id of the chosen item (controlled). null: none.
- `defaultSelectedKey`: `string`. The id chosen at first, when uncontrolled.
- `onSelectionChange`: `((id: string) => void)`. Called with the id of the item chosen.
- `onAction`: `((id: string) => void)`. Called with the id of a leaf that is pressed, with selectionMode="none". Not for a link.
- `emptyText`: `ReactNode`. What a tree with no items says: "No folders yet."
- `isBusy`: `boolean`, default `false`. The items are loading: data-state="loading". Items on screen stay, under a striped bar.
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState), in place of the items, or over them when there are any.
- `words`: `Partial<TreeWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `TreeItem = { id: string; label: string; description?: string; icon?: ReactNode; href?: string; children?: TreeItem[]; hasChildren?: boolean; loadError?: string; disabledReason?: string }`
- `TreeWords = { loading: string; empty: string; retry: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the tree
- `.item`: a row; `data-key` is its id
- `.toggle`: the button that opens and closes a branch
- `.branch-loading`: the row in a branch whose items are on their way; `data-branch` is the branch's id
- `.branch-error`: the row that says why a branch did not load; pressed, it tries again; `data-branch` is the branch's id
- `.branch-empty`: the row in a branch with no items; `data-branch` is the branch's id
- `.status`: a polite live region: the open branch that is loading or has failed
- `.empty`: what a tree with no items says
- `.loading`: the loading words, while busy with no items yet
- `.error`: a failed load, in place of the items or over them

```ts
const files = page.getByRole('treegrid', { name: 'Files' })
await files.getByRole('row', { name: 'Poster' }).click()
await expect(files.getByRole('row', { name: 'Poster' })).toHaveAttribute('aria-selected', 'true')
await files.getByRole('row', { name: 'Designs' }).getByRole('button').click()
await expect(files.getByRole('row', { name: 'Designs' })).toHaveAttribute('aria-expanded', 'false')
await expect(page.getByTestId('project.files.item')).toHaveCount(2)
```

## States
`data-state` on the root: `idle`, `empty`, `loading`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.

## Notes
- Items are plain data, so a server component can pass them. Only the rows of open branches are drawn.
- To load a branch when it opens, give it `hasChildren` and no `children`. `onLoad` is called with its id, once, whether a person or the app opened it; pass its `children` when they come, or a `loadError`. Clear the `loadError` when Try again calls `onLoad`.
- `children: []` is a branch with nothing in it, and says so.
- With `selectionMode="single"` a press chooses a branch and its button opens it; with none, a press on the row opens it.
- `href` may be relative, or start with http, https, mailto or tel. An item with any other address, such as `javascript:`, is not a link.
- An id is part of the page's HTML: use a stable id, never a value a person typed.

Keyboard, roles and accessibility: [the full page](../src/Tree/README.md), also at https://brickyard.munero.co.uk/components/tree/.

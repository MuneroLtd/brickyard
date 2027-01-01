# Changelog

Every release names each changed prop, part and `data-state` value. Since 1.0.0 a breaking change to a stable component
comes only in a major release; an experimental component may change in any release.

## 1.0.1 (2027-01-02)

- **How a release is published:** the code of the library's dependencies no longer runs where it could reach the right to
  publish to npm. One job builds and packs; another checks the packed file, installs nothing and publishes it.
- **Components page:** it names the current release, and says what the New and Updated labels mean.
- **Upgrading from 1.0.0:** nothing to change. No component, theme or token differs.

## 1.0.0 (2027-01-01)

- **Stable components:** 55 components are stable. A change that breaks their props, parts, `data-state` values or roles
  now comes only in a major release.
- **Experimental components:** 28 components are still experimental and may change in any release. A component's status is
  on its page, in `llms.txt` and in `index.json`.
- **Upgrading from 0.19.1:** nothing to change. No component, theme or token differs.

## 0.19.1 (2026-12-29)

- **Contributing guide:** how to report a fault, ask for a change and send a pull request on GitHub.
- **README:** links to the issues and the contributing guide.

## 0.19.0 (2026-12-29)

- **Button: `lineClamp={1}`** holds the label, and the `detail`, to one line each and cuts what does not fit with an
  ellipsis. It is for text the app does not write, such as the signed-in person's name on the button that opens their
  account menu. The accessible name keeps every word; what the button opens must show the whole text. The button carries
  `data-line-clamp="1"`. Without the prop a label wraps, as before.
- **AppBar `actions`:** a button with `lineClamp` takes the free room before the context does, and no more than its
  text needs. A long name never makes the bar taller than a short one does.
- **EmptyState `attempt`:** a raised `attempt` is always announced again. Before, now and then, the `announce` part kept
  its words without a change, so a screen reader said nothing when a retry failed. LoadFailure, and the lists and tables
  that show it, had the same fault and have the fix. The `announce` part is now empty for a tenth of a second before its
  words come, the first time too: a test that reads it must wait for them.
- **Widget `error`:** a retry that fails again (`isRetrying` goes back to false) is announced again. It never was.

## 0.18.1 (2026-12-28)

**Breaking: the Petty Bean theme is removed.** Munero is the one theme the package ships.

- **Removed:** the theme id `petty-bean` for `theme` on Theme and BrickyardProvider and `mainTheme` on AppShell; its entry
  in `THEMES`; `themes/petty-bean.tokens.json`; `dist/themes/petty-bean.css`; and its fonts, Archivo Black and Fira Sans.
- **To upgrade:** an app that names `petty-bean` takes the theme as its own. Copy `themes/petty-bean.tokens.json` and,
  from `dist/fonts`, its three font files and their licences out of 0.17.0, name the fonts in the theme file, and follow
  [Making a theme](https://brickyard.munero.co.uk/docs/theming/#making-a-theme). An app that loads Archivo Black or Fira
  Sans from `styles.css` needs its own copy. Other apps change nothing.
- **A focus ring drawn inside a control's edge stays whole in a theme whose ring is wider than its gap:** Tabs, AppNav,
  SearchField, SecretField, TagGroup, and the lists of Select and Combobox. In Munero nothing changes.

## 0.17.0 (2026-12-28)

- **AppBar: `status`.** What is going on, before the actions; the new part is `status`. On a compact bar (a phone) it takes
  a full row under the brand and the actions, and the bar has `data-status-row`.
- **ToggleGroup: `allowsNone`.** For a filter that can be off: none need be pressed, and pressing the pressed item lets it
  go. `value` can then be null, and `onChange` is called with null. Without `allowsNone` nothing changes.
- **Icon: `filter`.** A funnel.
- **Combobox: the list stays open in Safari's engine** when the box was off screen as it took focus. The page scrolled to the
  box after the list had opened, and that closed it.
- **TextField: the `width` note gives the number of digits each width shows.** The widths are the same.
- **WidgetGrid: the page layout schema is served at the address its `$id` gives.**

## 0.16.0 (2026-12-28)

- **TextField: `grows` and `maxRows`.** With `multiline`, the box starts at `rows` and grows with its text. `maxRows` is the
  most it shows before the text scrolls. It needs Chrome 123, Safari 26.2 or Firefox 152; an older browser shows a box of
  `rows` rows. Without `grows` nothing changes.

## 0.15.0 (2026-12-27)

Repairs, and two new props.

- **A press at the edge of a control counts.** Button, ToggleGroup, Pagination, ChapterList, AppNav's side menu, a linked
  Card and TagGroup's remove button shrank while pressed, so a press within a pixel or two of the edge could be lost.
  The box now stays still: what is inside it shrinks, or the background changes.
- **Container: as wide as its `width` allows inside a Stack.** In a flex column it shrank to fit its content. A page that
  relied on that needs its own width.
- **AppShell, Grid, WidgetGrid: the layout follows the component's own width in a scaled box,** such as a preview.
- **TagGroup: a tag of several lines keeps its words inside its corners.**
- **RadioGroup: `isRequired` holds a form back.** A form with nothing chosen was submitted without a value. It is now
  refused, with `errorMessage` at the group and in the summary, as for every other field; `isInvalid` and `validate`
  hold it back too. To let the submit through as before, pass `validationBehavior="aria"`.
- **Form: `summaryTitle` can be a function.** It is given `{ count, errors }`, the errors the summary lists, so a title
  with a number in it matches the list. New type `SummaryAttempt`.
- **Prose: a code block has a role and a name.** It is a tab stop, and screen readers had nothing to say for it. New prop
  `codeLabel` (default "Code"); a `pre` with its own `aria-label` keeps it.

## 0.14.3 (2026-12-27)

The website and the docs, and one repair.

- **DataTable: the focus ring of a sort button is whole.** On a narrow screen the table's edge cut 2 px of it.
- **Website: one menu on every page.** Get started, Components, Examples and Docs. Examples is new: a dashboard, agent
  control, an app page and a publication, each with links to the components it uses.
- **Website: a picked theme shows from the first frame.** A page flashed the system's colours first when the picked theme
  differed from them.
- **Website: the catalogue opens faster.** A component's examples are drawn as you scroll near them.
- **Website: every picture in the component list is whole.**
- **Docs:** the guide to choosing a component compares 10 more groups that look alike. Theming lists `--logview-height`,
  and Testing lists the `page-overflow` and `prose-leak` checks.
- **Package:** both registries now serve the same archive, with one checksum.

## 0.14.2 (2026-12-27)

Three repairs, and plainer wording throughout the docs.

- **LogView: a long time or level leaves room for the text.** Side by side, each could take half of the row, and the text
  was then one letter wide. Each now takes 40% at most, and wraps.
- **LogView: a log that grows past its box can be reached by keyboard at once.** Its tab stop came a moment later.
- **JsonView: faster with long data.** Moving through a long list redraws every open row, so fewer are open at once.
  Lists of more than 100 entries now fold into ranges of 50, 500, 5,000 and so on, at most 20 at a time (they were ranges
  of 100, up to 100 at a time). The last of 10,000 entries is three steps away; it was two. `defaultOpenLevels` stops at
  about 100 rows; it was 500. No prop, part or `data-state` value changes, but a test that opens a range by its name
  needs the new name.
- **Docs:** the Testing page names every component whose `data-state` can be `success`. The READMEs, notes and examples
  are shorter and use neutral data.

## 0.14.1 (2026-12-27)

Components work in Next.js server components, the package is smaller, and the new components are marked experimental.

- **Next.js: components work in a server component.** Importing one failed `next build` with "createContext is not a
  function". The modules that need a browser now carry `"use client"`, and plain values (`THEMES`, `NOT_AVAILABLE`,
  `themeAttributes()`, WidgetGrid's layout functions) can be read on the server. The overview shows the setup and lists the
  seven components that need a client file of your own.
- **A smaller package:** 5.9 MB unpacked, from 8.4 MB. Tests, catalogue files, the second copies of `index.json` and of
  the fonts, and each `meta.json` no longer ship. Component source, READMEs and source maps do.
- **Files inside `dist` have moved.** `dist/chunks` is gone. Nothing changes for an import that `exports` lists.
- **Types:** the package type-checks with `skipLibCheck` off. Two declarations used a type that only Vite has.
- **The 23 components added in 0.13.0 are `experimental`.** They were marked stable on their first release. The
  contributing guide says what stable needs. `llms.txt` and the catalogue show the status.
- **DataTable: many rows cost less.** A selectable row is less than half the elements it was: 2,000 rows of one column make
  12,028, from 26,028, and appear in about a fifth of the time. A tick redraws one row's checkbox. The `select` part is now
  the checkbox's `label` element. Show at most 500 rows at a time, with Pagination or LoadMore for the rest.
- **DataTable: one focus ring.** The ring of a row's checkbox is one line, not two.
- **Form: a server error no longer holds the form.** Each submit lets go of the errors in `validationErrors` and calls
  `onSubmit` again once the browser's checks pass. Before, an error stayed until its own field changed, even when the
  answer was in another field. An app that used `validationErrors` to hold a submit back must check in `onSubmit`, or use
  a field's `validate`.
- **Form: a server error that no field shows is a line in the summary** (new part `summary-item`), with
  `errorSummary={false}` too. An app that already shows such errors itself will show them twice.
- **Form: the same errors in a new object after a submit are shown again**, and focus moves to the summary again. You must
  pass a new `validationErrors` object for each answer: the same object again can show nothing. Pass `isPending` while you
  wait for the answer, and clear `validationErrors` once the form is saved.
- **Checkbox: an error shows without `errorMessage`**, in the browser's or the server's words. A required Checkbox
  without that prop now says so under itself.
- **StepList: a step's `status` can be `stopped`** (new `data-status` value `stopped`, with the word "Stopped"), for a run
  that a person stopped. The root's `data-state` is then `idle`. An exhaustive `Record<StepStatus, …>` of your own needs
  the new member.
- **Agent docs:** `@munero/brickyard/agent-docs/<Name>.md`, one file under 8 KB for each component, and
  `agent-docs/components.md`, a list of them all. `llms.txt` points an agent to them; `index.json` is for tools.
- **Lint rules: five more** in `@munero/brickyard/eslint`: `prefer-component`, `no-hard-coded-style`,
  `no-hard-coded-class`, `no-internal-class` and `exception-needs-reason`. They warn in `configs.recommended`. If you run
  ESLint with `--max-warnings 0`, turn off the ones you are not ready for. `configs.strict` makes all seven errors.
- **New: `formSchema()`**, in `@munero/brickyard/formSchema`. Form's new `schema` prop checks the whole form with a Zod,
  Valibot or ArkType schema, after the browser's checks and before `onSubmit`, which gets the checked value as its third
  argument. The server must check every value again.
- **Form: `onCheckingChange`** says when a schema that takes time starts and ends its check. `data-state` is `pending`
  meanwhile.
- **New: FilterBar** (experimental). A panel to set a list's filters, a removable chip for each, and the number of
  results. `readFilters()` and `writeFilters()` keep the filters in the address. `data-state` is `idle`, `loading`,
  `error` or `empty`. Filters only hide rows: check on the server what each person may see. Props `label`, `filters`,
  `value`, `defaultValue`, `onChange`, `children`, `search`, `resultCount`, `isBusy`, `error` and `words`; parts
  `search`, `open`, `panel`, `apply`, `chips`, `chips.tag`, `chips.remove`, `clear`, `count` and `error`.
- **New: ChangeSet** (experimental). Review proposed changes one by one, mark them, and send the decisions together.
  `data-state` is `idle`, `pending`, `error`, `success` or `empty`. Props `label`, `labelledBy`, `changes`, `total`,
  `ifOneFails`, `onSend`, `onRetry`, `isSending`, `error`, `foot`, `headingLevel` and `words`; parts `summary`,
  `change`, `open`, `status`, `target`, `effects`, `requested-by`, `needs`, `open-need`, `risk`, `reversibility`,
  `details`, `partial`, `new-version`, `choice`, `next`, `status-detail`, `retry`, `foot`, `more`, `result`,
  `approve-all`, `left-out`, `reject-all`, `clear`, `to-send`, `more-titles`, `tally`, `error`, `send`, `announced` and
  `announced-failure`.
- **New: ActivityTrail** (experimental). Who did what, to what and when, with an undo that can fail. `data-state` is
  `idle`, `loading`, `error` or `empty`; an entry has `data-actor` and `data-undo`. Props `label`, `labelledBy`,
  `events`, `timeZone`, `groupBy`, `headingLevel`, `onUndo`, `filters`, `foot`, `isBusy`, `loadingText`, `error`,
  `emptyText` and `words`; parts `zone`, `group`, `event`, `target`, `actor`, `time`, `details`, `undo`, `undo-error`,
  `undone`, `loading`, `empty`, `error`, `announced` and `announced-failure`.
- **New: RunView** (experimental). A run with its status, time, cost and output, and Pause, Resume, Stop and Retry
  where you allow them. `data-state` is idle, pending, success or error; `data-status` holds the exact status. Props
  `name`, `status`, `timeZone`, `statusDetail`, `startedBy`, `startedAt`, `endedAt`, `cost`, `costLimit`, `onPause`,
  `onResume`, `onStop`, `onRetry`, `pending`, `error`, `children`, `headingLevel` and `words`; parts `name`, `status`,
  `status-detail`, `facts`, `pause`, `resume`, `stop`, `retry`, `error`, `body`, `announced` and `announced-failure`.
- **New: AccessGrant** (experimental). What an agent or app asks to do, to what and until when. A person grants it,
  denies it or takes it back. `data-state` is idle, pending, error or disabled; `data-status` holds the exact status.
  Props `requestedBy`, `permissions`, `periods`, `timeZone`, `revokeEffect`, `onGrant`, `onDeny`, `onRevoke`, `reason`,
  `status`, `granted`, `endsAt`, `statusDetail`, `pendingChoice`, `error`, `headingLevel` and `words`; parts
  `requested-by`, `reason`, `permissions`, `permission`, `period`, `high-risk-count`, `deny`, `grant`, `granted`,
  `status`, `ends`, `status-detail`, `revoke`, `revoke-effect`, `error` and `announced`.
- **Tree: an empty or loading tree shows a focus ring.** It took focus with no sign of it.
- **LoadMore: the page stays still when the list ends.** The end words took 20 px less than the button.
- **Toast: the focus ring of a link in a message is whole** on a narrow screen. The panel's edge cut it.
- **Docs:** FieldGroup's README has a recipe for a date range, and DiffView's one for two versions in conflict.
- **An accessibility page on the site:** what was tested, the results, and the known gaps.

### Upgrading a theme of your own from 0.12

0.13.0 removed two tokens and added six.

1. Delete `breakpoint.desktop`, which had no effect, and `accent-soft`. Where your own CSS reads `--accent-soft`, use `--selected-soft` for a chosen item.
2. Add `selected`, `on-selected` and `selected-soft`: the fill of a chosen or filled control, the words on it, and the
   tint behind a selected row. To keep the look of 0.12, give them the values of `accent`, `on-accent` and the old
   `accent-soft`.
3. Add `action`, `on-action` and `action-edge`: the primary Button's fill, its words and its edge. To keep the look of
   0.12, give them the values of `accent`, `on-accent` and `accent`.
4. Raise any text size below 12 px (0.75rem) to at least that. A copy of the 0.12 Munero theme has two:
   `font.size.2xs` and `typography.chip`.
5. Run `npx @munero/brickyard theme <theme.tokens.json>`. It names what is still missing or too small, and any pair of
   colours below AAA.

## 0.13.0 (2026-12-26)

A new look for every component, 23 new components, a front page that shows a test at work, and themes an app can make
itself. `--accent-soft` is removed.

- **New: ActionReview.** A person approves or rejects one action before it runs. It states the action, its target, its effects
  and whether it can be undone. Props `action`, `target`, `effects`, `reversibility`, `requestedBy`, `status`, `statusDetail`,
  `onApprove`, `onReject`, `pendingChoice`, `error`, `approveLabel`, `rejectLabel`, `headingLevel` and `words`; parts `action`,
  `target`, `effects`, `requested-by`, `reversibility`, `error`, `status`, `status-detail`, `reject` and `approve`;
  `data-state` `idle`, `pending`, `error` and `disabled`; `data-status` `waiting`, `approved`, `rejected` and `expired`.
  `onApprove` and `onReject` may return a promise; the buttons are held until it ends.
- **New: Breadcrumbs.** The pages above this one, each a link, and this page's name. In a narrow container it folds to the page
  above and a button that shows every level. Props `items`, `current`, `label` and `moreLabel`; parts `item`, `current` and
  `more`; `data-state` `idle`; `data-expanded` while a narrow trail shows every level.
- **New: Combobox.** One choice from a long list, found by typing. Props `label`, `options`, `value`, `defaultValue`,
  `onChange`, `inputValue`, `defaultInputValue`, `onInputChange`, `filter`, `isBusy`, `loadingText`, `emptyText`, `error`,
  `valueLabel`, `allowsCustomValue`, `description`, `errorMessage`, `markOptional`, `openLabel`, `clearLabel`, `width` and
  `inputRef`; parts
  `label`, `description`, `input`, `clear`, `open`, `list`, `option`, `loading`, `empty`, `status`, `failure` and `error`;
  `data-state` `idle`, `loading`, `error` and `disabled`, and `empty` on the list.
- **New: CommandPalette.** The app's actions in a dialog, found by typing, each with its keyboard shortcut from the app's
  Keymap table. Props `title`, `actions`, `onAction`, `trigger`, `shortcut`, `isOpen`, `onOpenChange`, `placeholder`,
  `emptyText`, `foundLabel`, `closeLabel` and `keyNames`; parts `scrim`, `title`, `input`, `close`, `list`, `option`, `keys`,
  `empty` and `status`; its list's `data-state` is `idle` or `empty`.
- **New: CopyButton.** Copies a text to the clipboard and says beside the button whether it worked. Props `value`, `label`,
  `showLabel`, `copiedText`, `failedText`, `variant` and `onCopy`; parts `button` and `status`; `data-state` `idle`, `success`
  and `error`.
- **New: DataTable.** A table that sorts and has rows to select, beside the simple Table. It sorts the rows itself or asks the
  server (`sortMode`), and selects one row or many (`selectionMode`), with a reason on each row that cannot be chosen. Props
  `caption`, `labelledBy`, `captionVisibility`, `columns`, `rows`, `sort`, `defaultSort`, `onSortChange`, `sortMode`,
  `selectionMode`, `selectedKeys`, `defaultSelectedKeys`, `onSelectionChange`, `selectionActions`, `name`, `emptyText`,
  `isBusy`, `loadingText`, `error`, `density`, `narrowLayout`, `stackBelow` and `words`; parts `table`, `caption`,
  `selection-status`, `selection-actions`, `sort-status`, `sort`, `select-all`, `row`, `select`, `reason`, `cell-label`,
  `empty`, `loading` and `error`; `data-state` `idle`, `loading`, `error` and `empty`.
- **New: DateTimeField.** A date and a time, or a date alone, typed or picked from a calendar, in a time zone that is always
  named. Props `label`, `timeZone`, `description`, `value`, `defaultValue`, `onChange`, `minValue`, `maxValue`,
  `granularity`, `name`, `isRequired`, `markOptional`, `isInvalid`, `errorMessage`, `isReadOnly`, `isDisabled`,
  `defaultOpen` and `words`; parts `label`, `description`, `segment`, `input`, `open`, `zone`, `error`, `calendar`,
  `previous` and `next`; `data-state` `idle`, `error` and `disabled`. `@internationalized/date` is now a direct dependency;
  React Aria already installs it.
- **New: DiffView.** What changed between two texts, line by line, in one column or side by side. Each changed line has a sign
  and a word, unchanged lines are folded, and very long texts open in parts. Props `label`, `labelledBy`, `before`, `after`,
  `layout`, `contextLines` and `words`; parts `summary`, `table`, `line`, `fold`, `more` and `more-characters`; `data-state`
  `idle` and `empty`; `data-change` on a line.
- **New: FieldGroup.** Several fields that answer one question, under one legend: an address, a start and an end. Props
  `label`, `description`, `errorMessage`, `name`, `isDisabled` and `layout` (`stack`, `row`); parts `label`, `description`
  and `error`; `data-state` `idle`, `error` and `disabled`. `isDisabled` disables every field inside.
- **New: FileField.** Choose one file or several, with the limits said first. It keeps the files for a form to submit, or shows
  each upload's progress when the app passes `files`. Props `label`, `accept`, `maxSizeBytes`, `allowsMultiple`, `files`,
  `onSelect`, `onRemove`, `description`, `limitsText`, `errorMessage`, `messages`, `markOptional`, `chooseLabel`,
  `removeLabel`, `uploadingText`, `uploadedText`, `addedLabel`, `removedLabel` and `buttonRef`; parts `label`,
  `description`, `limits`, `file`, `name`, `remove`, `choose`, `picker`, `refused`, `error` and `status`; `data-state`
  `idle`, `pending`, `success`, `error` and `disabled`.
- **New: InlineEdit.** One text that is changed where it stands. Props `label`, `value`, `defaultValue`, `onSave`,
  `description`, `name`, `multiline`, `autoComplete`, `isDisabled` and `words`; parts `value`, `edit`, `field`, `error`, `save`,
  `cancel` and `status`; `data-state` `idle`, `pending`, `error` and `disabled`; `data-editing` while the box is open.
- **New: JsonView.** JSON data to read, as a tree that folds and opens. Long lists and texts are folded into ranges, and what the
  data holds is always drawn as text. Props `value`, `label` or `labelledBy`, `defaultOpenLevels` and `words`. Parts: `entry`,
  `toggle`, `range` and `text`. `data-state`: `idle`.
- **New: LoadMore.** The button at the foot of a list that loads the next page. Props `label`, `onPress`, `href`, `isBusy`,
  `busyText`, `hasMore`, `endText`, `error` and `announcement`; parts `button`, `end`, `error` and `status`; `data-state`
  `idle`, `pending`, `error` and `empty`.
- **New: LogView.** The lines of a log as they come, to follow, pause and search. Props `label` or `labelledBy`, `lines`, `isStreaming`,
  `isFollowing`, `defaultFollowing`, `onFollowingChange`, `actions`, `emptyText`, `isBusy`, `error` and `words`; parts `search`,
  `follow`, `status`, `new`, `found`, `found-status`, `lines`, `line`, `none`, `empty`, `loading` and `error`; `data-state`
  `idle`, `empty`, `loading` and `error`. The CSS variable `--logview-height` sets its height.
- **New: Menu.** A button that opens a list of actions or links. Props `trigger`, `label`, `items`, `sections`, `onAction`,
  `placement`, `isOpen`, `defaultOpen` and `onOpenChange`; parts `menu`, `section`, `item` and `item-description`;
  `data-state` `idle`, and `disabled` on an item with a `disabledReason`.
- **New: Pagination.** The numbered pages of a list that a server cuts up, as links or as buttons. Props `pageCount`, `page`,
  `defaultPage`, `href`, `onPageChange`, `label` and `words`; parts `previous`, `page`, `status` and `next`; `data-state`
  `idle`, and `disabled` on an end that leads nowhere.
- **New: SaveBar.** What is not saved on a page, with Save and Discard. Props `unsaved`, `form`, `onSave`, `onDiscard`,
  `isPending`, `error` and `words`; parts `unsaved`, `nothing`, `status`, `error`, `discard`, `save`, `dialog`, `keep` and
  `confirm`; `data-state` `idle`, `pending`, `error`, `success` and `empty`.
- **New: ScheduleField.** A schedule that repeats every day, week or month, said back as a sentence with its time zone and its
  next five runs, and what a clock change does to one. Props `label`, `timeZone`, `description`, `value`, `defaultValue`,
  `onChange`, `name`, `errorMessage`, `isReadOnly`, `isDisabled` and `words`; parts `label`, `description`, `error`, `repeats`,
  `days`, `day`, `time`, `sentence`, `runs`, `clock-change` and `input`; `data-state` `idle`, `error` and `disabled`. Exports
  the type `DayOfMonth`: 1 to 28, or `last`.
- **New: SecretField.** A masked box for a password or a key. `purpose` (`current-password`, `new-password`, `secret`) sets
  `autocomplete`; `canReveal`, `revealLabel` and `hideLabel` set the button that shows the value. Parts `label`,
  `description`, `input`, `reveal` and `error`; `data-state` `idle`, `error` and `disabled`; `data-revealed` while shown.
  The value is in no attribute and not in the server's HTML.
- **New: TagInput.** Several short values, each checked as it is added. Props `label`, `value`, `defaultValue`, `onChange`,
  `validate`, `maxTags`, `maxTagLength`, `separators`, `description`, `errorMessage`, `messages`, `markOptional`,
  `removeLabel`, `addedLabel`, `removedLabel`, `placeholder` and `inputRef`; parts `label`, `description`, `tag`, `remove`,
  `input`, `error` and `status`; `data-state` `idle`, `error` and `disabled`.
- **New: Toast** (`ToastRegion`, `createToasts`). Messages about work that ended after the person moved on; each stays until it
  is closed. Region props `toasts`, `label`, `closeLabel` and `closeAllLabel`; message fields `id`, `title`, `text`, `tone` and
  `action`; parts `toast`, `action`, `close` and `close-all`; `data-state` `empty` and `idle`, and `error` on a failure.
- **New: Tooltip.** A short extra note on a button or link, on keyboard focus and mouse hover. Props `trigger`, `text`,
  `placement`, `isOpen`, `defaultOpen` and `onOpenChange`; `data-state` `idle`.
- **New: Tree.** Items inside items, each branch opened and closed, and loaded when it is first opened if the app says so. Props
  `label`, `labelledBy`, `items`, `expandedKeys`, `defaultExpandedKeys`, `onExpandedChange`, `onLoad`, `selectionMode`,
  `selectedKey`, `defaultSelectedKey`, `onSelectionChange`, `onAction`, `emptyText`, `isBusy`, `error` and `words`; parts
  `item`, `toggle`, `branch-loading`, `branch-error`, `branch-empty`, `status`, `empty`, `loading` and `error`; `data-state`
  `idle`, `empty`, `loading` and `error`; `data-branch` on the row that says a branch loads, failed or is empty.
- **Site: a new layout for the front page.** The state a test waits for is the largest thing on it, beside the test and a
  small working app that changes both. The page has its own frame; the side menu stays on the docs.
- **Colours: each has one job.** New tokens `--selected`, `--on-selected` and `--selected-soft` colour what is chosen or
  filled: Checkbox, Switch, Slider, RadioGroup, ToggleGroup, TagGroup, Select's list, selected rows, Progress and the
  current item's tint in AppNav and StepList. The accent marks the current place and focus. Breaking:
  `--accent-soft` is removed; a theme sets the three new tokens in its place. In Munero, `--info` is slate, so it differs
  from `--success`.
- **An app can make its own theme.** `npx @munero/brickyard theme <theme.tokens.json>` checks a theme file (every token, 44 px
  targets, smallest sizes, zoom, AAA contrast in light and dark) and writes its stylesheet. `BrickyardProvider` takes the app's themes in
  `themes` (type `ThemeEntry`), read by `theme`, `<Theme theme>` and AppShell's `mainTheme`. The guide is `docs/THEMING.md`.
  Breaking changes, each with what an app does about it:
  - `useTheme().info` can be `undefined`, for a theme that is neither shipped nor listed: read `info?.breakpoints`.
  - `ThemeId` accepts any string, so a `switch` or `Record` over it is no longer exhaustive: use
    `(typeof THEMES)[number]['id']` for the shipped names, which still complete in an editor.
  - A theme id that is not listed no longer takes Munero's breakpoints: layout stays compact, with a warning in
    development. Add the theme to `themes`.
  - `--bp-desktop` is removed: delete it from your CSS, where it had no effect.
- **Nested themes: a theme's component tokens stay in it.** They reached a different theme nested inside.
- **The main action has its own colours.** New tokens `--action`, `--on-action` and `--action-edge` colour the primary
  Button. In Munero they are amber with near-black words in light and dark; in light an edge in dark amber carries the
  shape. Breaking: a theme sets these three too.
- **Munero text: five sizes below headings.** The smallest is 13 px and body text is 16 px, in rem, so both follow the reader's
  text size. A Card's title is larger than the titles of its sections.
- **RowList: a selected row has a bar and a tint.** The outline is left to focus. A failed row that is
  selected keeps its danger edge and has the bar on its end edge; in high contrast the danger edge is a double line. Focus on a selected row and on
  ChapterList's current item is clear to see. A link row's title is underlined, as are a link Card's title and a link Tag.
- **Button: waiting has its own look.** A pending Button or IconButton keeps its colours and its
  width, and shows a turning ring.
  A refused primary button is grey, and the reason stands off the button as a field's hint does. The quiet variant has a light edge.
- **ToggleGroup and RadioGroup: a very long word breaks inside its segment.** In a row on a narrow screen its end
  was cut off. Words on several lines keep clear of a segment's edge and of a scrolling tab's corners.
  A segmented RadioGroup beside other content keeps its words whole and no longer widens a narrow page.
- **Kbd, Tag, TagGroup, Select, Switch, Checkbox and an inline Link keep their words whole beside long text.** In a narrow row a
  short word such as "Esc" broke into letters. A word of more than 20 letters still breaks, so it never widens a phone page.
- **AppNav: a tab with a short word is a whole target wide.** On the narrowest screens it was a few pixels under.
- **PageHeader and Card: a long word in an action breaks inside its button** on a narrow screen instead of passing the edge.
- **NumberField: the unit goes under the box where the two do not fit side by side.**
- **Fields share one box.** Select and SearchField take the corner, ground and text size of TextField.
- **Tag: success and info pills are tinted, and a neutral dot is grey.** Skeleton is darker, and the veil of Dialog
  and Drawer is 55%.
- **RadioGroup: an option's description sits directly under its label.** Segmented options keep their width when chosen,
  and wrap onto a second line rather than break a word.
- **Slider: the filled part is a thicker bar than the rest of the line,** and runs into the knob. Progress with no known end has stripes at 3:1
  or more.
- **Forced colours in Firefox: what is chosen or filled is solid,** in the text and background colours, reversed. Firefox's
  own selection colours were see-through in dark and too weak behind words in light.
- **Read-only has its own look.** Read-only fields and choices keep full-contrast words in a quiet box or an unfilled
  mark, with a padlock by the label; disabled ones still dim. The root carries `data-readonly`. Select and Slider take
  `isReadOnly`; Select has a new part, `value`.
- **Lists can fail and refresh.** RowList, Table, ChapterList and StepList take `error`, a `<LoadFailure>`: what failed
  and Try again, in place of the content or, after a failed refresh, over it. New part `error`, and
  `data-state="error"`. With `isBusy` and rows on screen, the rows stay under a striped bar (`data-refreshing`); an app
  that already passes `isBusy` with rows starts to show it. RowList and Table draw skeleton lines while loading.
- **SearchField: `errorMessage`** and `data-state="error"`; a read-only one has no clear button. A wrapper with
  `display: contents` now stands round the search landmark, so a parent's `> *` rule reaches the wrapper instead.
- **EmptyState, Widget: an error has an alert icon.** EmptyState exports `LoadFailure`, for a
  list's `error`, and the type `LoadError`, for Widget's.
- **Select, RadioGroup: the chosen option can be read in forced colours,** and Select's has a bar at its start edge.
- **Fields: an error with no words** keeps the red edge and no longer shows an icon on its own.
- **Lists line up with their container's title.** RowList, Table, KeyValue and EmptyState line up with the title in a padded Card, Dialog,
  Drawer, Popover, Disclosure or Notice; a selected or failed row's tint reaches a little past the words. An app's own
  padded box can set `--content-inset: 0px`. Paragraph margins no longer add to the gap of Stack, Cluster, Grid and Split.
- **ToggleGroup: waiting has its own look.** The item keeps its colours and turns a ring, and carries `data-pending`.
  Hover underlines instead of tinting. Labels wrap between words, and a wrapped row fills its width, as a segmented
  RadioGroup's does. A scrolling row takes its parent's full width, so beside another item in a Cluster it goes
  on a line of its own, and fades the end that hides items (`data-more-start`, `data-more-end`).
- **Table: columns out of view are marked.** The end that hides them fades (`data-more-start`, `data-more-end`). The
  table has a new outer element; the test ID stays on the region.
- **ChapterList: the end that hides chapters fades,** as in Table. In a padded container its first chapter, and a scrolling
  ToggleGroup's first item, line up with the title above.
- **Tabs: a label longer than the row wraps.** On link tabs, Home and End now open the first and last tab, as the arrow
  keys do; they only moved focus. A tab nearly as wide as the row is shown whole when it takes focus: Firefox cut its start.
- **AppNav, ChapterList, Tabs, ToggleGroup: no empty tab stop in Firefox.** A row that scrolls took a press of Tab for itself,
  before its items.
- **PageHeader: a display title fits its header,** and the header keeps a width in a parent as wide as its content.
  KeyValue does too.
- **AppNav: the tab bar takes a second line at large text** rather than break a word. Labels stand further apart, and an
  item alone on a line no longer fills it.
- **Compact density: spacing steps rise in order.**
- **SearchField: the placeholder and every state are drawn as TextField's are.** The placeholder is at 7:1 or more; it
  was the browser's own grey. A disabled, invalid or read-only box now looks it, and carries `data-disabled`,
  `data-invalid` or `data-readonly`.
- **SearchField: never wider than its container.** In a parent that lets it choose its own width, it kept the browser's
  default width for an input and ran past a narrow card.
- **Select: the closed box shows the chosen option's label only, and keeps its 44 px height when one is chosen.** It grew
  to 51 px, or 71 px when the option had a description. A label too long for one line still wraps, and the box grows with
  it. Descriptions stay in the list. The button's accessible name no longer includes the description: a test that
  matches the old name needs changing.
- **Select: an invalid Select has the danger edge.** The `button` part carries `data-invalid`.
- **Button: a label beside long text keeps its words whole.** It could shrink until it broke into single letters. A word
  too long for a phone still breaks, with no sideways scroll. IconButton holds its 44 px beside long text.
- **KeyValue: the default grid takes its columns from its own width.** It stayed at one column unless a parent was a size
  container. A default grid of 22rem or more now has two columns, a narrower one has one even in a wide container, and a
  single item takes the full width. A grid with `columns` set is unchanged.
- **Switch, Checkbox and RadioGroup: a test can press them by role.** `getByRole(...).click()` and `.check()` timed out,
  because the label lay over the input. The input now lies over the switch's track, the box, the circle or the whole
  segment; a press on the words works as before, and on a list option's words `getByText(...).click()` now works too. A
  pressed segment takes the selected tint and no longer shrinks, which lost presses at its edge. CSS of yours that reached the hidden input or the `span` round
  it may need a change.
- **Site: a component's page opens on the component at work,** with its controls beside it and the state, role and test ID
  a test finds under it. The role is the one a test uses, and the page says whether it is on the element with the test ID
  or inside it.
- **Site: a page is finished from its first paint.** Each page links the stylesheets of its own parts, asks for its fonts
  first and shows the menu in its form for the window, so it no longer shows unstyled text, moves as the fonts arrive or
  shows a phone's tab bar on a wide window.
- **Site: the component index shows every component.** Each is drawn small, with one short sentence, in groups
  by family.
- **Component pages: the usage code is the code of the example shown.** AppShell's example
  is a small app.
- **The family "Layout and content" is now "Content"** in `index.json` and the catalogue. Breaking for a tool that finds
  the family by its name.
- **Component index: a catalogue entry can give an `example`** (what its page opens on; `fill` when it takes the width it
  is given) and a `preview` (a small still picture for a list of components). New types `CatalogueExample` and `CataloguePreview`.
- **Every published prop has a description.** Meter and Progress state the defaults of `minValue` (0) and `maxValue` (100). Usage examples are set over short lines.
- **Catalogue: Figure, Compare and MediaTile draw real pictures.** Dialog and Drawer gain the state "closed, with the
  button that opens it".
- **Other names.** `index.json` gives each component `aliases`, the other common names it is known by, and `llms.txt` lists
  them.
- **Site: a Testing page.** A form whose states you can watch, with the Playwright test that waits for them.
- **Site: Get started and Testing as markdown.** Both have a Copy page button, and `llms.txt` lists them under Guides.
- **Docs corrected.** Brickyard does not read `prefers-contrast`, and its components have not had a full manual test with a
  screen reader. The overview said otherwise. It also claimed size budgets, phone and tablet test profiles and checks on real
  devices before each release; none of these exists.
- **Finding a component by another name.** The site's component filter and search find Dialog from "modal", and say when
  Brickyard has no such component.
- **Which component to wait for after an action.** The testing guide and `llms.txt` said to wait for `success` on any
  component. Only CopyButton, FileField, Progress, SaveBar, StatusLine and StepList have it, and they now say so. `llms.txt` also names each component's
  README in the installed package.
- **Testing guide corrected.** An init script for test mode that works; what test mode fixes, and that an app's own
  `new Date()` stays real; a loaded list is `idle`; press by role, not by a root's test ID; the ESLint example has its
  imports and a TypeScript parser. The mention of a generated `test-map.json` is gone: the package makes none.
- **The Playwright steps in each README run as printed.** Corrected in Drawer, Meter, Split, StatusLine, TagGroup,
  TextField and WidgetGrid: a wrong name or value, a role that two elements have, or steps in an order that could not
  work. Keymap's steps now check that an open overlay holds the page's keys.
- **Switch, Link and PageHeader: the press area and focus ring end with the words.** Blank space beside a Switch's label
  no longer toggles it. A Link with `variant="standalone"` or `variant="back"` is as wide as its words where a parent
  stretched it, and still at least 44 by 44 px. PageHeader's back link follows.
- **Code: a code block and bare code are drawn in the theme's mono face.** They fell back to the browser's own.
- **Icon: the three dots of `more` are larger.**
- **Component index:** a `CatalogueState` can say `overPage`: it is drawn over the page, so a page of examples frames it.
- **Component index:** the roles listed for a component leave out React Aria's live announcer.
- **Form: an error link to a group goes to its first usable control.**
- **Switch, Slider:** `data-state` is `disabled` inside a disabled FieldGroup.
- **NumberField: a form it is joined to by `form` checks and resets it.** Outside its form, a required empty field no longer
  lets that form be sent.
- **Keymap: in Safari, the key that ends an input method's composition runs no binding.**
- **Code and data in the mono face: signs such as != and </ are no longer joined.**

## 0.12.1 (2026-12-24)

A safer picture request in Avatar, a new front page for the site, and a first test on Get started that passes. No prop,
part, token or `data-state` value changed.

- **Avatar: a safer picture request and a bound on `initials`.** The `image` part now has
  `referrerpolicy="no-referrer"`, so the picture's host is not told which page asked for it. `initials` is read up to 64
  characters, so a very long value no longer slows the page; two letters or emoji show as before. The README says which
  addresses are safe to pass as `src`.
- **Site: a new front page.** It says what the library is and its limits, and shows a working form beside the Playwright
  test for it. The menu has four items: Get started, Components, Testing and Theming. The changelog is linked from the
  footer.
- **Get started: the first test now passes.** The old one waited for a `data-state` that Button does not have. The page
  shows a component and a test that match, and both are run with the site's own tests.

## 0.12.0 (2026-12-20)

A new Avatar, a failed-row tone and a start slot on Row, and a status slot on Card. Row's selection is now an outline.

- **Avatar: a small mark of a thing's initials, or its picture, before its name**. New component `Avatar` (props
  `initials: string`, `src?: string`, `testId?`; type `AvatarProps`), family Labels, its own entry point
  `@munero/brickyard/Avatar`. `initials` shows at most two graphemes, counted with `Intl.Segmenter`, so an accented
  letter or an emoji sequence is one. With `src` the picture shows once it has loaded; the initials show while it
  loads and stay when it fails, including a failure before hydration. The root is `aria-hidden="true"` and never
  focusable, the image has `alt=""`, and there is no label prop: the name beside it carries the meaning. Chip height
  (`--size-chip`) and square, the theme's control radius, the label type, `ink-muted` on `surface-raised` with a 1 px
  border in `border`, and no margin. Parts `${testId}.initials` and `${testId}.image`. `data-state` `idle` (no
  picture, or the picture loaded), `loading` (the picture requested) or `error` (the picture failed).
- **Row: `tone`, `start` and a selection outline.** New prop `tone` (type `RowTone`: `'neutral' | 'danger'`, default
  `'neutral'`) on every row kind, link rows included. `danger` draws a 3 px danger edge on the inline start and a
  danger-soft tint, and sets `data-tone="danger"`. Row has a new `data-state` value, `error`, for a danger row (it was
  always `idle`). The word stays in a Tag in `end` or in the row's text; no `aria-invalid` is set. New prop `start`
  and part `start`: a mark (an Avatar) before the title and meta, kept beside them at any width. A selected row now has a 1 px accent outline round
  the whole row in place of the 3 px start bar. Link rows show it too, and forced colours draw it in `Highlight`. A
  selected danger row keeps its danger edge and tint; `aria-current` is unchanged.
- **Card: `status`.** Card has a new prop `status` and a new part `status` (`${testId}.status`). A short status, such as a Tag, sits right
  after the heading and outside it, before `sub` and `actions`. The heading keeps the title alone as its name, as do a
  `region` and a Table named through `headingId`. With `href` the status still shows, and the title link's
  `aria-describedby` names it. A link or a button in the status is refused in development. Card's `sub` and `actions`
  now wrap together as one group at the end of the header. The actions no longer wrap alone to the start of a line.
  Their parts are unchanged. Widget has no `status`. No `data-state` value changes.

## 0.11.3 (2026-12-19)

The first release published to npmjs.com from its release tag. No component, prop, part or `data-state` value
changes.

## 0.11.2 (2026-12-19)

Each release is now published to npmjs.com from its release tag.

- **The site shows how to install the package.** Home and Get started show `npm install @munero/brickyard` in a
  copyable block, with the peer dependencies and a link to the package on npmjs.com. Get started then shows the
  stylesheet import and the `BrickyardProvider` example from the README. No component, prop, part or `data-state`
  value changes.

## 0.11.1 (2026-12-18)

The package is published on npmjs.com under the MIT licence. No component, prop, part or `data-state` value changes.

- **The package is MIT-licensed and public**. `package.json` `license` is `MIT` and the package ships `LICENSE`. The
  README is a short product README; how components are built and tested moved to `docs/OVERVIEW.md` (the site's
  Overview). The package ships only the public docs and the changelog, and `package.json` names no registry.
  `repository`, `homepage` and `bugs` point at the GitHub repository and the site.

## 0.11.0 (2026-12-18)

The redesigned site: every page is pre-rendered, each component has its own page with a live example, its states and its recent changes, and new or updated components are labelled. Every page passes WCAG 2.2 AAA checks in Chromium, Firefox and WebKit at phone and desktop widths. Several components now fill their container, meet the 44 px target size or draw a fuller focus ring.

### Site

- **The site has real paths, each page static HTML**. `/`, `/start/`, `/components/`,
  `/components/<name>/` for every component, `/docs/`, `/docs/principles/`, `/docs/theming/`, `/docs/inventory/` and
  `/changelog/` are pre-rendered at build time and hydrated in the browser; any other address is a 404 with a
  not-found page (`404.html`). Every page sits in one shell: a "Skip to content" link first, the banner, the site
  navigation ("Site": Get started, Components, Docs, Changelog) and main. The catalogue (every component live in every
  state, and its Layout, Dashboard, Stress test, App page and Content site views) moved from `/components/` to
  `/catalogue/` unchanged; `/components/index.json` and its schema stay where they were. The old catalogue addresses
  redirect: `/components/#<name>` to that component's page, `/components/?page=<view>` and the catalogue's switches
  (`?test`, `width`, `density`) to `/catalogue/`. `llms.txt` links the catalogue at `catalogue/`. No component, prop,
  part or `data-state` value changes.
- **The landing page is redesigned**. The h1 is "Accessible React components that AI agents
  can test and drive" (10 words); the one primary action is "Get started" (to `/start/`), with Components as the
  secondary link; four live components (ToggleGroup, Switch, TextField and Checkbox, each in a catalogue state) sit
  under it, each linking its page; the facts are the component count, the theme count, the example Playwright step
  count and the version, all read from `index.json` (the hardcoded 7:1 and 44 px figures are gone); a dated "What's
  new" line names the newest release in CHANGELOG.md and links its entry on `/changelog/`; a "Read the docs" list links
  every doc; the Install section is the not-yet-public notice alone, with no command. CHANGELOG.md has one reader,
  `scripts/changelog.mjs` (`changelogSection`, moved from `scripts/release.mjs`, `latestRelease`, and
  `changelogReleases` and `changesFor` for the component pages). No component, prop, part or `data-state` value
  changes.
- **Each component page is built from `index.json` and its `<Name>.catalogue.tsx`**.
  `/components/<name>/` shows the status and the first release, every catalogue state live on its own tile, prop
  controls on a first example where the states differ in a documented variant, the usage with a Copy button, the
  props, each part's test ID with its `data-state` values, a Key | Action keyboard table and the WAI-ARIA pattern link,
  the Playwright steps, the accessibility notes and "Recent changes" read from this file. An "On this page" list leads
  each page. From 600 px a side list names every component, with a filter; below 600 px a back link goes to
  Components. A state that opens an overlay, takes focus or draws a page's own landmarks is shown in a frame: the
  catalogue's new single-state view, `/catalogue/?state=<name>&n=<index>`. `npm run check` now fails when a built
  page is missing a catalogue state or shows one the catalogue no longer has (`scripts/check-component-pages.mjs`).
  No component, prop, part or `data-state` value changes.
- **Docs are built from their markdown, and a broken link fails the build**. The site build
  parses Principles, Theming, Inventory, the README's public sections (at `/docs/overview/`), the new contributing page
  (`docs/CONTRIBUTING.md`, at `/docs/contributing/`) and the changelog. Each page renders through Prose, Link and Code.
  A link from one doc to another names the markdown file, as in the repository; the build points it at the page.
  The build stops on a link to a missing doc, a missing heading or a README section the site leaves out. It names the
  file, the line and the link. Each docs page lists its sections under "On this page". From 600 px the list of docs
  sits beside the page (on the changelog, the releases); below 600 px a doc has a back link to Docs. No component,
  prop, part or `data-state` value changes.
- **Search, and the bar's Search and Theme buttons**. Every page's bar has Search and
  Theme (worded buttons from 600 px, icon buttons below). Search opens a Drawer (a panel at the end edge from 1000 px,
  a sheet from the bottom below) with the field "Search the site": component names and summaries and the H2 and H3
  headings of every doc, matched by words, components first. The count of results is a polite status ("3 results for
  “tag”"), no match says so politely and points at the inventory, and each result is a link to its page or heading.
  "/" opens search from any page; a switch in search turns the key off (WCAG 2.1.4), and the choice is kept. Theme
  picks the theme and the colour scheme, kept from page to page; `?brand=` and `?theme=` still win. The index is built
  at build time into `/search.json` and fetched when search first opens. The route table no longer imports
  `index.json`, so each page's entry script dropped from 586 kB to 381 kB (minified). No component, prop, part or
  `data-state` value changes.
- **Each page loads only the data it shows**. A component page
  fetches its own `index.json` entry, not all 426 kB of it. Its recent changes come from a 5 kB list made at build
  time, not from `CHANGELOG.md` itself. The landing page's figures and the component index come from the build too.
  No page script holds the whole of `index.json`. The search index lists the headings of all five docs. It reads them
  from the build that renders those pages, so it never names a README section the site leaves out. No component,
  prop, part or `data-state` value changes.
- **Every component and doc page has a markdown twin; the site has `sitemap.xml` and `robots.txt`**. `/components/<name>/index.md` is that component's README and `/docs/<doc>/index.md` the doc's
  markdown (the Overview: the README's public sections), links rewritten to twins, served as `text/markdown;
  charset=utf-8`. Each of those pages links its twin (`<link rel="alternate" type="text/markdown">`). Its "Copy page"
  button puts the twin's text on the clipboard and says so in a status line. When the browser refuses, the line says
  so and links the twin. `llms.txt` gains Components, Docs and Pages lists: every component and doc by its twin, the
  other pages by their address. `sitemap.xml` lists every page. `robots.txt` allows every page and names the sitemap.
  `npm run llms:check:built` now fails naming the route in these cases: a built page missing from the
  sitemap or `llms.txt`; a twin missing, stale or unlinked; a page not linking `/llms.txt`. It also fails when
  `/search.json` is missing or does not parse, leaves out a component or doc, or links a page the build does not
  have. The catalogue's clipboard helper
  moved to `apps/copy.tsx`, shared by both apps, and the docs list to `scripts/doc-sources.mjs`. No component, prop,
  part or `data-state` value changes.
- **The site marks new and updated components**. Each row on `/components/` carries a
  "New" or "Updated" Tag in its `end` part, and each side-list link on a component page carries the same word after
  the name ("Button Updated component"). The window is every dated release in the newest minor line (0.10.x today):
  New when the component's `addedIn` is in it, else Updated when a bullet there is led by its name. The index intro
  names the window and links its newest release. Each release on `/changelog/` now opens with one line: the
  components it touched, each linked with its Tag, or "No component changed" and its bullet leads. The labels are
  worked out at build time (`recentLabel`, `releaseLabels` and `recentWindow` in `scripts/changelog.mjs`), so no page
  script carries the changelog. No component, prop, part or `data-state` value changes.
- **Every Recent changes line says what changed**. The 0.9.0 Slider and ChapterList
  bullets and the 0.6.0 WidgetGrid bullet were led by the component's name alone. ChapterList's page listed
  "ChapterList" and nothing else. Each lead now says what changed, the name first. A test in
  `scripts/changelog.test.mjs` fails on the next bullet whose bold lead is only a component name. No component, prop,
  part or `data-state` value changes.
- **Every site-chrome link is a 44 px target with room for its focus ring**. The component
  side list uses the docs side list's rows: standalone links, with the current component as text marked
  `aria-current="page"` rather than a link to itself, its New or Updated word and the hidden "component" kept. Each
  Recent changes version link and each docs table link alone in its cell (the `/docs/principles/` sources) is a
  standalone link. The side list's scroll box keeps padding and `scroll-padding` of the focus width plus offset, and
  scrolls a row that takes focus while partly out of sight fully into it (Firefox leaves it where it is). The
  site suite's axe step judges each target-size report again with the target scrolled into view, since axe counts a
  link under the sticky tab bar as obscured (dequelabs/axe-core#3720; `tests/visual/site-axe.spec.ts`).
- **Published copy states each rule, decision and change on its evidence.** The docs, the changelog and the
  component pages no longer carry people's names, quotes, sign-offs, tracker ids, plan paths or the apps behind a
  request; research citations stay. Headings lose their name and date suffixes, so their anchors change: on
  `/docs/overview/`, AI-native testability is now `#ai-native-testability`, and the same for Open source,
  Accessibility, How components are built and Browsers and devices; on `/docs/principles/`, Theming and
  Widgets and user-designable pages; on `/docs/inventory/`, the 0.5.0 additions, ChapterList and Compare, and
  Slider. A new copy rule, C26 (`scripts/check-copy.mjs`,
  docs/PRINCIPLES.md 11.2), fails `npm run copy:check` on those forms in each published source and
  `npm run copy:check:built` in every built page, markdown twin, `llms.txt` and `search.json`. ChapterList and
  StepList notes are reworded, with no prop, part or `data-state` value change.

### Changed

- **ToggleGroup: an item with a detail line is named by all it shows; pending items are `aria-disabled`** (accessibility). An item's name is now its label, its status and then its detail
  (`aria-labelledby` on both, "Low 8 kHz", "High · busy 48 kHz"), so a speech user can say any of the words they see
  (WCAG 2.5.3); the detail is no longer the item's description (`aria-describedby` removed). A test that finds an item
  with a detail by its label alone needs the detail added, or `exact: false`. While `isPending` every item carries
  `aria-disabled="true"` as well as the toolbar's `aria-busy`: an inactive control, still focusable, as a pending
  Button is, so its dimmed (0.55) look is exempt from contrast (1.4.3). No prop, part or `data-state` value changes.
- **Slider: a disabled Slider's root carries `aria-disabled="true"`**. With
  `isDisabled`, the root (`role="group"`, the part with no name) now carries `aria-disabled="true"` beside React Aria's
  `data-disabled`, so its dimmed (0.55) label and value are an inactive component's text to assistive technology and
  to axe, which WCAG 1.4.3 exempts; an enabled Slider carries none. The thumb input stays `disabled`. The catalogue's
  axe guard no longer leaves `[data-state="disabled"]` components out. No prop, part or `data-state` value changes.
- **Disclosure: the section and row focus ring is one pixel wider, 3 px in Munero** (accessibility). A section or row head draws its keyboard focus ring on the `trigger` part's `::after`, inside the
  head, so a card's edge never clips it. An inset ring 2 px wide falls short of the area WCAG 2.4.13 asks for. It is
  now `calc(var(--focus-width) + 1px)` wide, offset inward by the same; the inline trigger's ring is unchanged. No
  prop, part or `data-state` value changes.

### Added

- **index.json: `keyboard`, `apgPattern`, `status`, `deprecation`, `addedIn` and each part's `data-state`**.
  Every component entry now carries three required fields. `keyboard` is an array of
  `{key, action}`: the keys it answers to, as Playwright's `press()` takes them, modifiers first. It is `[]` where the
  component handles no key beyond Tab. `status` is `stable`, `experimental` or `deprecated`, and a deprecated entry
  also carries `deprecation: {reason, useInstead}`. `addedIn` is the first release that shipped it. `apgPattern` links
  the WAI-ARIA Authoring Practices pattern it follows, where one fits. Every component is `stable` today. `addedIn` is
  0.4.0 for most, 0.5.0 for Code and Keymap, and 0.9.0 for ChapterList, Compare, Slider and ToggleGroup.
  `measured.partDataStates` and each `measured.states[].partDataStates` record the `data-state` values of every
  test-ID part; the root's stay in `dataStates`. The component index kit (`@munero/brickyard/component-index`) returns
  them for an app's own components too (`Measured.partDataStates`, `MeasuredState.partDataStates`). Each generated
  README shows the status and first release, a Keyboard table and the pattern link under Accessibility, and the parts'
  `data-state` values under Measured. A declared key that the component's tests never press fails the index schema
  test. No prop, part, `data-state` value or export changes.
- **index.json: the 0.10.0 components carry `keyboard`, `status` and `addedIn`**.
  Disclosure and StepList are `stable` with `addedIn` 0.10.0. Disclosure's `keyboard` is Enter and Space on the
  trigger, and its `apgPattern` is the WAI-ARIA disclosure pattern. StepList's `keyboard` is `[]`: it is read-only.
  AppShell, Button, Card, PageHeader, Split, StatusLine, Table, Tabs and TypedConfirm keep the `keyboard`, `status`,
  `addedIn` and `apgPattern` they already had. Their 0.10.0 changes add no key. Both READMEs gain the status line and
  the Keyboard table. No prop, part, `data-state` value or export changes.
- **TypedConfirm: `initialFocus="none"`** (accessibility). `TypedConfirmInitialFocus` gains
  `'none'`, and the type is now exported: for the body shown in a page outside a dialog, where nothing takes focus on
  mount, so a keyboard or screen-reader user starts at the top of the page (WCAG 2.4.3). The default stays `input`.
  No part or `data-state` value changes.

### Fixed

- **The visual audit (`@munero/brickyard/visual-audit`) no longer reports the lines a line clamp hides as overlapping**.
  The overlap check measured a text's lines against its ancestors' clipping only, so the
  lines past a `-webkit-line-clamp` on the text's own element counted as drawn over whatever came next (a clamped
  search result over the next result at 320 px). A line-clamped element now clips its own text, and a clamped ancestor
  clips in the block direction; a line the clamp shows is still measured. `audit` keeps its signature and options.
- **The visual audit (`@munero/brickyard/visual-audit`) treats content hidden until found as hidden and reads a focus
  ring drawn on `::before` or `::after`**. Its one hidden test now counts computed
  `content-visibility: hidden` (what `hidden="until-found"` computes to), so a closed panel's words, and everything in
  it, no longer count as drawn over the text where they would sit; `content-visibility: auto` stays visible. The
  focus-ring check also reads the outline of each element's `::before` and `::after`, measured on the box an
  absolutely positioned one covers, so a ring drawn there (Disclosure's section and row heads) is judged for contrast,
  for showing focus and for being cut off instead of reported as "no outline appears on focus". `audit` keeps its
  signature and options.
- **Link's `disabled` catalogue example is a standalone link with a 44 px target**. The
  example sits alone on its line, so it now takes `variant="standalone"` rather than the inline variant, which measured
  47 x 22 px. The state keeps its name; no Link prop, part or `data-state` value changes.
- **TagGroup: every tag is at least 44 x 44 px, static ones too** (accessibility). In a
  static group (no `onRemove`) the `tag` part was 32 px tall (`--size-chip`). A short label made it narrower than
  44 px too. Yet each tag is a grid row that a press focuses, so a pointer target (WCAG 2.5.5). The `tag` part now has
  a `min-block-size` and `min-inline-size` of `--size-target` (44 px), removable or not, with its label centred. A
  removable tag keeps its size. A static group's row grows 12 px in the Munero theme and 8 px in Petty Bean. No prop
  or `data-state` value changes.
- **Card, ChapterList, Disclosure, KeyValue, AppBar, PageHeader and Tabs fill their container in any parent**.
  Each root is an inline-size container, which is as wide as if it were empty. A parent
  that sizes its children to fit, such as a grid with `justify-items: start`, collapsed it. On the site's component
  pages ChapterList's strip was 0 px, every Card 2 px, Disclosure and KeyValue 0 px and AppBar 32 px. These roots now
  declare `inline-size: 100%`: Card, ChapterList (the strip), Disclosure in every variant, KeyValue, AppBar and
  PageHeader. Tabs declares it on its root and on the row around its `list` part. DisclosureGroup's root declares it
  too: its members fill it, so it had taken their empty width. AppShell's `action-bar` part declares
  `justify-self: stretch`. ChapterList's `list` part no longer draws its own focus ring. It is as wide as all its
  chapters, so the ring ran off the window. With keyboard focus on the listbox, the scroller around it draws the
  ring, inside its own padding. Chapter rings are unchanged. No prop, part or `data-state` value changes.
- **Prose: a table's scroller no longer cuts the focus ring of a link in it**. The plain
  table (the scroller Prose makes focusable while it overflows) gains padding and `scroll-padding` of
  `calc(var(--focus-width) + var(--focus-offset))`, and a link that takes focus while partly scrolled out of sight is
  scrolled in sideways, ring and all: no engine scrolls a partly visible element on focus. No prop, part or
  `data-state` value changes.

### For contributors

- `node scripts/release.mjs publish-tag X.Y.Z [--dry-run]` publishes a pushed annotated tag `vX.Y.Z` from a clean
  clone at that tag, and never creates or pushes a tag. It refuses a pre-release or malformed version, a dirty tree, a
  tag missing here or on origin, a lightweight tag, a local tag unlike origin's, a tag commit that is not HEAD or not
  on `origin/main`, a `package.json` of another version and a missing CHANGELOG section. A version the registry
  already holds prints `status: already-published` with the registry's record and publishes nothing. Otherwise it
  publishes once under the dist-tag `latest` when the version is above the registry's `latest`, else `release-X.Y`,
  and prints `status: published` and the record (`package`, `registry`, `commit`, `shasum`, `integrity`, `files`,
  `publisher`, `dist-tag`) on stdout.
- **The site suite covers every page**. `tests/visual/site.spec.ts` opens every route
  (each component page and doc included) and the not-found page at 320, 390 and 1440 px in light and dark, and checks
  for sideways scroll, axe at WCAG 2.2 AAA and the visual audit; a keyboard-only path goes through the site navigation
  into a component page and the docs. The route list (`tests/visual/site-pages.ts`) comes from `index.json` and the
  docs' sources, and `site-routes.spec.ts` holds it equal to the pages the build wrote. Firefox and WebKit take no
  screenshot over 32,767 device pixels a side. So a page taller than that at 320 px gets its evidence as full-page
  clips within the limit, top to bottom (`shotSlices` in `site-pages.ts`). The old-address cases wait for the redirect to commit
  at the new address (`waitForURL`), no longer reading `location.href` in a page that is still loading.

## 0.10.1 (2026-12-18)

This release names five colour primitives in the Munero theme. Nothing on screen changes.

### Added

- **Five named colour primitives in the Munero theme**. `primitive.color` gains `night-825`,
  `navy-shadow-18`, `navy-shadow-12`, `black-shadow-40` and `black-shadow-30`. Each shadow keeps its alpha in the
  `alpha` field beside a 6-digit `hex`. `color.dark.surface-overlay` and the light and dark `shadow-key` and
  `shadow-ambient` now alias them in place of literal values. Nothing on screen changes: the generated
  `theme-munero.css` is the same byte for byte.

## 0.10.0 (2026-12-17)

Components for an app on a phone. A table can show each row as a card, and the page's action stays on screen. A
run's steps and folding sections each get a component. A button can say why it cannot act yet, a card takes a footer
of actions, and tabs keep the selected tab in view.

Two new components, each its own entry point: `StepList`, and `Disclosure` with `DisclosureGroup`. Button, Card,
PageHeader, Tabs, Table, AppShell and Split gain props, each named below with its parts and attributes. Every new
prop is optional.

Some things change with no code change in an app:

- Tabs keep the selected tab in view and fade an end that hides tabs (`followSelected` and `edgeFade` default on).
- A refused or pending Button dims its fill, not its label or its focus ring.
- TypedConfirm's confirm button is refused with a reason line under the actions. Its `data-state` is `disabled`
  until the word matches, and the line is the new part `confirm.reason`.
- A Table's scroll region is positioned, so hidden text inside it no longer widens the page.
- A React Aria control draws no focus ring after a pointer press.

### Added

- **PageHeader `narrowTitle`: a long title stays readable in a narrow container**. New prop `narrowTitle?: 'display' | 'label'` (type `PageHeaderNarrowTitle`, exported),
  unset = `'display'`, today's header. With `'label'`, under 37.5rem of the header's own container the title takes
  the label role (`--type-label`) and wraps in full: nothing is cut, there is no clamp or ellipsis, and the h1's
  accessible name is always the whole title. The bound is in rem, so it grows with the text size. The default size
  only: a `size="display"` headline keeps its hero role under either value. The actions keep their 30rem rule as 0.9.2
  shipped it. No new part, test ID or `data-state` value; README's "nobody writes `-webkit-` by hand" rule unchanged.
- **Card: a `footer` of actions and a `CardSection` export**. New prop `footer?: ReactNode` and new part `${testId}.footer`: a div after the body and any
  sections, with a top rule in `border` and the header's inline padding, holding a wrapping Cluster of actions that
  is start-aligned while the card is narrower than 30rem of its own width and sits in one end-aligned row at 30rem
  and wider (a container query on the card). A Button with `fullWidth` takes the whole row while the card is narrow
  and keeps its natural width when wide. A footer passed with `href` is not rendered, as `actions` is not. It is
  never a `footer` element, so no `as` value adds a contentinfo landmark. New export `CardSection` (props `id`,
  `title?`, `testId?`, `children`; type `CardSectionProps`) and new part `${testId}.section` with `data-key` from
  `id`: a ruled, always-open part after the body, padded even under `padding="none"`, its title a heading one level
  below the card's (h3 to h5), a div and never a named landmark. Order is header, body, sections, footer; a
  CardSection is a direct child of the card (fragments are fine), and one elsewhere is refused in development.
  `isBusy` covers the sections and the footer; no new `data-state` value (`idle`, `loading` as before).
- **StatusLine: in a Card `footer` use `variant="plain"`** (docs only, the `variant` JSDoc and README): the footer
  pads its row. No prop, part or `data-state` change; retiring `variant="card"` is not decided.
- **Tabs: `followSelected` and `edgeFade`, both on by default**. New props
  `followSelected?: boolean` (default `true`, every Tabs, link and button tabs alike) and `edgeFade?: boolean` (default
  `true`). `followSelected` keeps the selected tab in view: only the row scrolls (never the page, never focus),
  instantly, correct right to left. On load, when the row first has a size, once its webfonts load and whenever its
  width changes, the selected tab is centred as far as the row allows (the size-driven follows stop once the user has
  scrolled the row); on a change of selection (a press, an arrow key, the app's or the router's `selectedKey`) and on
  a press of the selected tab, the row moves only as far as needed, stopping a fade's width in from the edge.
  `followSelected={false}` keeps 0.9's behaviour. `edgeFade` fades each end of the row that hides tabs, one target
  (`--size-target`) wide, with a static mask on the row; the `list` part (`${testId}.list`) gains the attributes
  `data-more-start` and `data-more-end`, each set while that end's tab is hidden by more than its own inline padding
  (never when every tab fits). The row's `scroll-padding-inline` is the fade's width, so a selected or focused tab
  stops clear of the fade (WCAG 2.4.12). No `data-state` value, part or test ID is added or removed; APG keys are
  unchanged.
- **One way to bring an item into a scrolling row**: Tabs' `followSelected`, ChapterList's
  `followCurrent` and ToggleGroup's `variant="scroll"` now share one internal helper. ChapterList and ToggleGroup
  behave as before (no prop, part or `data-state` change); ToggleGroup's scroll row gains a `scroll-padding-inline`
  equal to its existing focus-ring padding, the room it already kept.

- **Button `disabledReason`: a button that cannot act yet keeps its tab stop, refuses the press and says why**.
  New props `disabledReason` (a sentence) and
  `onRefusedPress`. With a reason the button renders `aria-disabled="true"` (focus kept), refuses a click, a tap,
  Enter, Space and a form submit (a `type="submit"` button renders `type="button"`) and runs none of its press
  handlers; `data-state` is `disabled`, and `pending` wins (the reason is not rendered while pending). New part
  `${testId}.reason`: a line of its own under the row, in the buttons' order, taking the row's justification and capped
  at the reading measure, in muted ink at AAA; its id joins the caller's `aria-describedby`. A refused press points at
  the reason: the line gains "Not yet:" in body ink, semibold (new attribute `data-attention` on the reason part), and
  the same words go to a polite live region (`role="status"`, after the reason), until the reason is met;
  `onRefusedPress`, when given, replaces Button's answer: the caller then owns the answer to a refused press and must
  still say why (as TypedConfirm does in its alert), never making the refusal silent. With `href`, a reason renders
  React Aria's `<span role="link" aria-disabled="true">` in the tab order, with no `href`, so it cannot be followed
  until the reason is met; when the reason clears on a focused link, the `<a href>` that replaces the span takes the
  focus, and the reverse when a reason arrives (2.4.3). Button's README gains the rule that where a row can refuse more than one button, each reason starts
  with its action's name.
- **StepList: a run's steps and which one it is on, on a phone too**. New component `@munero/brickyard/StepList`: exports `StepList`, `STEP_LIST_SUMMARY_TEXT`
  and `STEP_STATUS_TEXT`, types `Step`, `StepStatus`, `StepListProps`, `StepListSummaryText` and
  `StepListSummaryStep`. Props `steps` (each `id`, `name`, `status` `'done' | 'current' | 'next' | 'failed'`,
  optional `stateText` and `meta`), `label` (default "Steps"), `isBusy`, `summaryText` (any of `current`, `stopped`,
  `failed`, `allDone`, `notStarted`, `partway`, English defaults), `emptyText` (default "No steps yet."),
  `loadingText` (default "Loading the steps…") and `testId`. The root is a div (`data-state`, `aria-busy` while
  busy) holding part `${testId}.summary` (a paragraph, `data-failed` while a step has failed, with the danger edge:
  "Step 4 of 6: Import 2,480 orders, Running. Step 3 failed: Check the product images.") and an `ol` with
  `role="list"` named by `label`; parts `${testId}.step` (an li, `data-key` the step id, `data-status` `done`,
  `current`, `next` or `failed`), `${testId}.step.state` (the state word on screen: "Done", "In progress", "Not
  started", "Failed", or the step's `stateText` as written) and `${testId}.step.meta`; `aria-current="step"` on at
  most one step (the current one; else the failed step a stopped run ended on; none when every step is done). With no
  steps the root holds part `${testId}.empty`, or while busy `${testId}.loading` over skeleton rows, never an empty
  `ol`. Root `data-state` through `dataStateFrom` (P7's one precedence): `pending` while a step is current, a failed
  one included, `loading`, `error` once the run ends on a failure, `success`, `empty`, `idle`. A link straight in a
  step's meta gets a 44 px target; the step name is in a rem size. README and INVENTORY no longer list a stepper as
  still to come.
- **Table `narrowLayout="stack"`: one card per row on a narrow container, still a table to a screen reader**.
  New props `narrowLayout?: 'scroll' | 'stack'`
  (type `TableNarrowLayout`, default `'scroll'`, today's Table unchanged) and `stackBelow?: 'medium' | 'expanded'`
  (type `TableStackBelow`, default `'medium'`), the size class of the table's own region from which it is a table
  again, as Disclosure's `foldBelow`: `medium` stacks under the theme's medium class (600 px on Munero), `expanded`
  under the expanded class (840 px), measured by `useContainerBreakpoint`. New column prop `isAction?: boolean`
  (default false): a column of a row's Buttons or Links, its controls in one row that wraps with a `--space-2` gap in
  either layout, its header visible in the table. Stacked, each body row is a block divided by the table's own rule
  (no border or background per row), the first row-header column moved first in the header row and every body row
  (the scroll layout keeps the app's order), then one line per cell with new part `${testId}.cell-label`
  (`aria-hidden`, the column's header) beside the value in a label column at least 6rem and 40% of the card; the row
  header, an `isAction` column and an empty header have no label and take the card's width; the roles are restated
  on the real elements (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`) only while stacked; the
  header row is visually hidden, never `display: none`; and the region has a tab stop only while it scrolls. With
  `narrowLayout="stack"` the root carries `data-layout` (`stacked` | `table`) and `data-bp`; `data-state` values
  unchanged (`idle`, `empty`, `loading`). P19b amended.
- **AppShell `actionBar`: the page's action stays on screen**. New props `actionBar?: ReactNode` and `actionBarLabel?: string` (default `'Page actions'`) and new
  part `${testId}.action-bar`: a `section` (a region named by `actionBarLabel`) after the aside in the DOM, in its own
  grid row after the aside's in every layout (stacked above the tab bar; with a rail under the aside, beside the rail;
  from large beside the aside, spanning main only). It sticks to the bottom of the window: on a phone directly on the
  tab bar at the tab bar's exact measured height (new shell custom property `--by-shell-tabbar-height`, never
  rounded), with no tab bar at the bottom edge with the home-indicator inset; it is an inline-size container, and
  README states the one-row rule (one action and at most one short line, the line left out where it cannot share the
  row, e.g. under 22rem). While it sticks its height is added to the measured `--by-shell-tabbar` scroll-padding (which
  now also applies to a shell with an action bar and no tab bar), and the focusin fallback measures from its top. On a
  window under 30rem tall one media query, `(height < 30rem)`, makes it static at the end of the page and the
  scroll-padding stops counting it; the tab bar keeps sticking. It renders whenever the page's Split side is not
  pinned: present in the first render and removed before the first paint once a Split with `sideSticky` reports its
  side pinned side by side, so a page with no sticky Split keeps it at every width, desktop included. The root gains
  `data-has-action-bar` while the bar is rendered; `AppShellState` (`useAppShell()`) gains `sidePinned` and
  `actionBarShown`. `data-state` unchanged (`idle`).
- **Split `sideSticky`, `sideAction` and `sideBodyLabel`: a side that stays on screen and holds the page's action**.
  New props `sideSticky?: boolean` (default false),
  `sideAction?: ReactNode` and `sideBodyLabel?: string` (default `sideLabel`, else `'Side details'`), and new parts
  `${testId}.side-action` and `${testId}.side-body` (rendered with `sideSticky` or `sideAction`; a Split with neither
  renders as before). With `sideSticky` the Split measures whether its side sits side by side (the side and main part
  do not overlap across the row; no breakpoint) and, while it does, carries `data-pinned` and sticks the side one
  section space below the top of the window (`align-self: flex-start`), held to the window's height; a taller side
  still sticks, `side-action` at its top and only `side-body` scrolling, a named group and tab stop only while it
  overflows, with no `overscroll-behavior`. Stacked it never sticks. Inside an AppShell it reports `sidePinned`, and
  `sideAction` is left out wherever the shell renders its action bar, so the action is in one place at every width.
  The root gains `data-side-sticky` with `sideSticky`; `data-state` unchanged (`idle`).
- **Disclosure and DisclosureGroup: a new component that folds a section, a row or an answer in place**.
  New entry point
  `@munero/brickyard/Disclosure` exporting `Disclosure`, `DisclosureGroup` and `NOT_AVAILABLE` ("Not available:"),
  types `DisclosureProps`, `DisclosureGroupProps`, `DisclosureVariant`, `DisclosureFoldBelow`; on React Aria's
  Disclosure, DisclosurePanel and DisclosureGroup. Disclosure props: `title` (required), `summary`, `variant`
  (`section` default, `row`, `inline`), `headingLevel` (2, 3 or 4, default 3), `reason`, `id`, `defaultExpanded`,
  `isExpanded`, `onExpandedChange`, `foldBelow` (`medium` or `expanded`), `children`, `testId`. Parts
  `${testId}.trigger` (React Aria's Button in the `trigger` slot, `aria-expanded`, `aria-controls`, at least 44 px tall;
  in an `h2`–`h4` for section and row, in the text flow for inline), `${testId}.summary` (outside the button, in its
  `aria-describedby`; text and Tags only), `${testId}.reason` (attribute `data-refused` after a refused press) and
  `${testId}.panel` (role group; closed it is `hidden="until-found"`, and it sets no display, so a closed panel draws
  nothing in every engine; find in page opens it in Chromium 102+, Firefox 148+ and Safari 26.2+, where Safari does
  not scroll to the match, webkit.org/b/304174, and on a page of thousands of elements searches slowly, so a fragment
  that matches nothing, a disabled panel's text included, holds the page as long). Open is `data-expanded` on the
  root, never `data-state`; root attribute `data-variant`;
  `data-state` values `idle` and `disabled`. Given `reason`, the Disclosure is disabled: the trigger keeps its tab stop
  with `aria-disabled="true"`, the summary stays, the reason follows it after "Not available:", a press, Enter or Space
  opens nothing, puts the line in ink and says "<name>: Not available: <reason>" in a polite live region, and its
  closed panel is plain `hidden`, so find in page cannot open it (React Aria 1.22.1 toggles on `beforematch` with no
  disabled check; Disclosure refuses that change too). `foldBelow` closes it under the size class of its own width
  and opens it from the class at each crossing until the reader presses, after which their choice holds; a controlled
  one gets `onExpandedChange` with the class's state at a crossing; once wide it reads as narrow again only 24 px under
  the class's start. A panel that closes with focus inside hands focus to its trigger. Keyboard focus rings the whole
  head (section, row) or the words, rounded (inline); after a pointer press, Tab first or not and disabled too, the
  trigger draws no ring (the library rule under Fixed). The Disclosure is its own size
  container (the section summary goes under the name below 30rem of it). Printed, every panel shows and the chevrons
  go. Motion on `--motion-state` (the chevron) and `--motion-enter` with `--motion-travel` (the panel). DisclosureGroup
  props: `allowsMultipleExpanded` (default true: several open; one open the app's opt-in, where the trigger just
  pressed keeps its place by scrolling its own scroll container), `expandedKeys`, `defaultExpandedKeys`,
  `onExpandedChange`, `children`, `testId` (root `data-state` `idle`, no role of its own). On a group member,
  `foldBelow`, `defaultExpanded` and `isExpanded` are unsupported: a development warning, and the group decides.
  Internally `useContainerBreakpoint` gains an optional dead band and a null "not measured yet" start; its existing
  callers are unchanged.

### Changed

- **Table: the scroll region is `position: relative`, in both layouts**, so what is
  absolutely positioned inside it (a visually hidden record name in an action, the stacked header row) stays inside
  its scroll box: in 0.9.2 such text in a table that scrolls sideways escaped the region and widened the page. No
  prop, part or `data-state` change.

- **Button, refused and pending: never faded as a whole.** A button with `aria-disabled="true"` (a `disabledReason`, or
  `isPending`) no longer takes `opacity: 0.55`: its fill and border carry the dimming and its label stays at AAA (the
  primary on `--accent-soft` in `--accent`, secondary and quiet in `--ink-muted`, danger in its own words on a dimmed
  `--danger-soft`), so its focus ring paints at full strength (2.4.13); hover changes nothing on it, and in forced
  colours it is drawn in GrayText. IconButton shares Button's stylesheet, so a pending IconButton takes the same look.
  `isDisabled` (out of the tab order) keeps the whole-element fade.
- **TypedConfirm moves onto `disabledReason`.** The confirm part is refused with Button's `disabledReason` "Enabled
  once the box says WORD." (its `data-state` is now `disabled` until the word matches), so the reason moves from the
  start of the actions row to a line under the actions, ending under the buttons, as new part
  `${testId}.confirm.reason`. A press before the word matches still marks the box invalid, says what to type in the
  alert and puts focus back in the box (through `onRefusedPress`); Enter in the box does the same. TypedConfirm's own
  `reason` class is gone.

### Fixed

- **No focus ring after Tab and then a pointer press, on any React Aria control**.
  base.css's reset layer gains `[data-rac]:focus-visible:not([data-focus-visible]) { outline: none }`. A press that
  moves no focus leaves the browser's `:focus-visible` on while React Aria drops `data-focus-visible`, so the global
  ring drew round Button and IconButton, Link, a ToggleGroup item, a TagGroup remove button and an empty TagGroup list
  (and would on SearchField's clear button, which Tab does not reach yet). Keyboard focus draws each component's own
  ring as before; text fields, the Select trigger and TypedConfirm keep their ring on `:focus-visible`. AppBar's home
  link, AppNav's links, ChapterList's list and chapters, RowList's row link, Select's options, Tabs' tabs and panel and
  TagGroup's tags drop their own `outline: none`, which the rule now covers. No prop, part or `data-state` change.

### For contributors

- The catalogue reads `?filter=` (the side column's filter, kept in the URL as you type), so a browser test opens one
  component's section rather than all 16,092 nodes, which WebKit takes over 15 s to lay out again.
  `tests/visual/disclosure.spec.ts` opens `?filter=Disclosure`; find in page now passes
  in WebKit, with the timeout back at 15 s and one 60 s wait for the first render. New
  `tests/visual/focus-after-press.spec.ts`: Tab, a pointer press and a key on
  Button, IconButton, Link, a ToggleGroup item and a TagGroup remove button, in three engines, light and dark.
- `npm run consumer:check` (in `npm run release`) builds its scratch app's lock with a pinned npm 11.21.3.
  The npm that runs the release fetches it with `npm exec`; the pack stays on that npm. Every npm
  below 11.6.0, npm 10 included, crashed building the lock with "Cannot read properties of null (reading
  'edgesOut')" (npm/cli #9787). New exports `LOCK_NPM` and `lockNpmCommand` in
  `scripts/check-consumer-lock.mjs`; nothing in the package changes.

## 0.9.2 (2026-12-03)

A fix release: a RadioGroup option's target is at least 44 px each way however short its label, and a segmented
option's input covers its divider. Nothing on the page moves. No prop, part, `data-state` value, test ID or export
changes.

### Fixed

- **RadioGroup: a short option's target is 44 px each way, with no layout change**.
  0.9.1 made the native input fill the option's button, but a button is only as wide as its circle and label, so a
  list option with a short label ("All", 40.6 to 41 px) or a horizontal row option ("A", 33 px) stayed under 44 px.
  Each list option's button (the label React Aria presses) now carries a centred, unseen hit extension at least
  `--size-target` each way (a `::after` on the label, so a press on it presses the option), and the input is sized
  to exactly that box and no further. The extensions overlap no neighbouring target in a list, a horizontal row or a
  segmented control. Layout, spacing and focus rings are as 0.9.1 drew them.
- **RadioGroup segmented: the input covers the 1 px divider.** A segmented option's input filled its padding box,
  which leaves out the divider, so every segment but the last measured 43 px wide in 0.9.1; it now spans the divider
  and every segment's input is 44 px.
- **Switch: no change needed.** A switch's row is its 40 px track, the gap and its label, so it is at least 44 px wide
  even with a one-word label (the new catalogue example "On" proves it).

### Rendering in Chromium (0.9.1, not reverted)

- 0.9.1 said its before and after screenshots were pixel-identical. That was wrong: the comparison read only the
  alpha channel. Measured in RGB, 0.9.1 changed how Chromium anti-aliases the text of RadioGroup and Switch (glyph
  edges only, the same glyphs in the same places), changed-pixel counts against 0.9.0, light / dark: RadioGroup
  section 4584 / 4676, Switch section 2287 / 2295, focused list option 727 / 745, focused segmented option 87 / 87,
  focused switch 1297 / 1296 (largest channel difference 101 of 255). WebKit's Switch section differs by 2 pixels
  (channel difference 2); Firefox is identical. 0.9.2 does **not** revert this: an input made transparent instead of
  clipped (and with `appearance: none`) left Chromium's text exactly as 0.9.1 draws it, so the clip stays. 0.9.2 is
  pixel-identical to 0.9.1 in RGB in all three engines, light and dark.

### For contributors

- `tests/visual/input-target.spec.ts` now measures each option's target, its button grown about its centre to at least
  `--size-target` each way: a point 1 px inside each edge of it presses that option, the input's box is that target,
  no two targets in a group overlap, and the input stays unseen and outside the pointer's path; axe `target-size`
  still judges and passes every input.
- The catalogue's RadioGroup gains "short labels: a list, a row, segmented" and Switch gains "a short label".

## 0.9.1 (2026-12-03)

A fix release: the native input in RadioGroup and Switch fills the control's 44 px target. No prop, part, `data-state` value, test ID or export changes.

### Fixed

- **RadioGroup and Switch: the native input fills the 44 px target**. React Aria renders
  each radio's and switch's `<input>` inside a visually hidden 1 px wrapper in its label, so the input kept the
  engine's own size (12 to 14 px), and axe-core's `target-size` rule, which measures the input, failed every
  RadioGroup option (list and segmented) and every Switch in an app's 2.5.5 Target Size (Enhanced) run at 44 px,
  although the pressable row was already 44 px. The input and its wrapper now fill the row: a list option's button
  (circle and label), a segmented option, a switch's row. The input stays clipped out of sight and presses still land
  on the row, so nothing looks or acts differently (before and after screenshots are pixel-identical in Chromium,
  Firefox and WebKit, light and dark). No prop, part, `data-state` value or test ID changes.

### For contributors

- `tests/visual/input-target.spec.ts`: every RadioGroup and Switch input on the catalogue's components page is at
  least `--size-target` each way, inside its label and unseen, and axe `target-size` at 44 px (target-offset off)
  judges and passes each one, light and dark, in the three engines.

## 0.9.0 (2026-12-01)

### Added

- **AppNav: a detail line in the More sheet, a compact rail, and a start-edge bar on the current item**.
  New `AppNavItem.detail` (string): one line under the label in the More sheet only (not the rail or the tab bar),
  the link's description (`aria-describedby`) while its name stays the label; new part `more-item-detail`. New prop
  `railSize` (`'wide' | 'compact'`, default `wide`), on the root as `data-rail-size`: compact is a narrow column
  (new size token `--size-rail-compact`, 6rem in Munero, 6.5rem in Petty Bean), each item an icon over a short label
  that wraps, at least 56 px tall. The current item in the rail and in the More sheet now carries a 3 px accent bar
  on its start edge as well as the tint, so the current page is never told by colour alone (WCAG 1.4.1; the sheet
  only tinted it before). Sheet rows gain a hover ground and a pressed scale (0.99); rail items a pressed scale
  (0.97), both on `--motion-state`. No `data-state` value changes.

- **Tag: a link pill**. New prop `href` (string, pill only): the pill is a link to that place,
  named by its words, inside a hit area of at least the theme's target size (`--size-target`, 44 px in Munero, WCAG
  2.5.5) while the pill keeps its shipped size. New part `link` (`${testId}.link`, the `a`), which carries React
  Aria's `data-hovered` (underlines the words), `data-focus-visible` (a focus ring round the pill, not the hit area)
  and `data-pressed` (the pill scales to 0.97 on `--motion-state`). Outside production `href` on a chip, or with
  `announce`, throws. No `data-state` value changes.

- **KeyValue `columns`: `2` (the default) or `4`**. `columns={4}` lays a grid of facts out in four
  columns once the list itself is 62.5rem wide, two from 22rem and one below, and never more columns than items (three
  facts, three columns). The items follow the list's own width, as figures do, so a list in a panel under 62.5rem
  keeps two columns at any window width; the dividers follow the column count (only the last row has none). A grid
  option only: `layout="rows"` and `size="figure"` ignore it. New exported type `KeyValueColumns`; new catalogue
  state "grid in four columns (columns={4})". No part, `data-state` value or test ID changes; `columns={2}` is the
  grid as it shipped.

- **ToggleGroup, a new component**. A named row of toggle buttons where exactly one is pressed: a view or
  mode switch, or a device or channel picker that acts at once. Props: `label`, `labelVisibility` (`visible` ·
  `hidden`), `items` (`id`, `label`, optional `detail`, `status`, `isDisabled`), `value`, `defaultValue`,
  `onChange` (only for a new id, never while pending), `variant` (`row` · `scroll`), `isPending`, `isDisabled`,
  `testId`. Buttons with `aria-pressed` in a `toolbar` named by the label (not a radiogroup): one tab stop, Left/Right
  (flipped right to left), Home and End move focus, Space and Enter press; pressing the pressed item does nothing.
  `isPending` sets `aria-busy` on the toolbar and refuses presses while focus stays put. An item is named by its label
  and its status in words; its detail describes it. The `scroll` variant scrolls only its own row to the pressed item
  when the value changes after mount, never on the first render. `data-state`: `idle` · `pending` · `disabled`;
  `data-variant` `row` · `scroll` on the root. Parts: `${testId}.label`, `${testId}.toolbar`, `${testId}.item`
  (with `data-key` = the item's id).

- **Slider: new component, a value set along a track**, on React Aria's Slider. Props `label`,
  `unit`, `value`, `defaultValue`, `minValue`, `maxValue`, `step`, `fractionDigits`, `onChange`, `onChangeEnd`,
  `isDisabled`, `name`, `testId`. Parts `label`, `track`, `fill`, `thumb`, `value` (the `<output>`, tied to the
  thumb and describing it, so the unit is heard: "−52 dB", a negative written with the minus sign). `data-state`
  `idle` · `disabled`; dragging grows the knob (React Aria's `data-dragging`) and is not a `data-state`. A 44 px
  thumb; the keys and a click on the track set it without dragging (WCAG 2.5.7). Component tokens
  `--slider-label-width`, `--slider-track-min-width`, `--slider-value-width`, `--slider-value-max-width`,
  `--slider-rail-height`, `--slider-knob-size`.

- **ChapterList: new component, a strip of chapters for one timed medium**: video chapters, podcast
  tracks or course lessons as one horizontal strip, read-only, on React Aria's `ListBox` (`orientation="horizontal"`, `selectionMode="none"`,
  `onAction`). Props `chapters` (`{ id, label, start, end, thumbnail?, markers? }`, times in seconds), `currentId`,
  `onSelect`, `followCurrent`, `isBusy`, `label` (default "Chapters"), and the words it writes: `emptyText`
  ("No chapters yet."), `loadingText` ("Loading chapters…"), `currentText` ("current"), `toText` ("to"),
  `markersText` ("markers"). Arrows move focus (reversed right to left), Home/End, typeahead; Enter or a press calls
  `onSelect`, arrows never do. The current chapter has `aria-current="true"`, an accent edge and the word "current" on
  screen and in its name. `followCurrent` scrolls only the strip, never moves focus, waits while focus or the pointer is
  in it, and jumps under reduced motion. Markers are Tags, thumbnails Figures with `alt=""`. Parts `list`,
  `chapter` (`data-key`), `chapter.marker`, `empty`, `loading`; `data-state` `idle` · `empty` · `loading`.

- **Component tokens `--chapterlist-width`, `--chapterlist-text-width`, `--chapterlist-max-width`**:
  ChapterList's chapter widths, falling back to 13rem, 11rem and 20rem; a theme sets them only to change them.

- **Compare: two whole pictures compared, at one size and shape**. New component
  `@munero/brickyard/Compare`: `before` and `after` (`{ src, alt }`, alt required in the types), `beforeLabel` and
  `afterLabel` (Before and After by default; each its frame's caption, under the picture), `caption` (the pair's,
  under both frames), one shared `ratio` (16/9 default; no `auto`), `fit` and `ground` for both frames, `layout`
  `auto` (side by side from the theme's medium breakpoint of its own width, stacked below) · `side` · `stacked`, and
  `loading`. Parts `${testId}.before` and `${testId}.after` (each a Figure, with its own `.media` and `.caption`)
  and `${testId}.caption`; `data-layout` side or stacked on the root; `data-state` `idle`. No reveal slider.

### Changed

- **Form: errors appear and clear on submit, never on blur**. Inside a
  Form, TextField (and `multiline`), NumberField and SearchField show or clear their error only on a submit attempt:
  a refused or a passing submit, server errors arriving in `validationErrors`, or a reset. Leaving the box, or typing,
  no longer adds or removes the error, so after a refused submit, fixing the field just above Save and pressing Save
  once submits: before, the press's pointerdown left the field, its error went, Save moved up by the error's height
  and the press was lost (tablet and desktop, every engine). GOV.UK validation pattern ("validate when the user
  submits", design-system.service.gov.uk/patterns/validation/). React Aria's validation still decides whether the
  submit is refused; it commits a field's error when the value is committed, "e.g. on blur" (React Aria Forms guide),
  and Brickyard now shows only what the latest attempt found. A shown error does not update while typing. Outside a
  Form these fields behave as before (shown when the box is left; as typed with `validationBehavior="aria"`). Select,
  Checkbox and RadioGroup never changed their error on blur and are unchanged: a choice updates it when made.
  Changed for these fields in a Form: the root's `data-state` (`error` / `idle`), the box's `aria-invalid` and the
  `error` part follow the latest submit attempt rather than the last time the box was left; the `error` part is a
  plain `span` named in the box's `aria-describedby` (no longer React Aria's FieldError element, so no
  `react-aria-FieldError` class or `slot` on it). No prop, part name, `data-state` value, test ID or export changes.

- **Tag: only the neutral dot pulses, and the pulse pauses while the page is hidden**. `pulse` on a pill whose `tone` is not `neutral` now throws outside production (before, any pill's
  dot pulsed): a warning, fault or special state is read in words, never as motion. In a production build such a
  dot stays still. The dot gains the class that sets `animation-play-state: paused` while
  `document.visibilityState` is `hidden`; reduced motion and test mode still stop it. No prop, part or
  `data-state` value changes.

## 0.8.1 (2026-12-01)

A fix release: Form's error summary keeps focus (a 0.7.0 regression), the landing page's llms.txt link names its purpose, and the repo's checks can no longer skip themselves from an unusual checkout path. No prop, part, `data-state` value, test ID or export changes.

### Fixed

- **Form: the error summary keeps focus when a field already shows its error** (0.7.0
  regression). When a refused field's error was on screen before the submit (a NumberField whose `validate()` error
  shows once the box is left, or a second press with the errors still showing), the summary took focus and React
  Aria then moved focus to the first refused field, so the summary stayed on screen unfocused (Chromium, Firefox and
  WebKit). The Form now turns off React Aria's first-invalid-field focus while the summary is on, so focus moves
  once per refused submit, to the summary (GOV.UK error summary). With `errorSummary={false}` React Aria still
  focuses the first refused field. No prop, part, `data-state` value or test ID changes.

- **Landing page: the llms.txt link names its purpose.** It reads "The llms.txt guide for AI agents" (WCAG 2.4.9, AAA), not the bare file name. No component changes.

### For contributors

- Every script in `scripts/` detects being run directly through one shared check (`scripts/is-main.mjs`), so a checkout path with a space or a symlink no longer makes `npm run llms:check` (and four other checks) exit 0 without running. The gen-llms-txt tests delete their temporary folders.
- The visual suite's first wait for the stress and code-size pages is sized to measured WebKit render times under load (`tests/visual/first-render.ts`); no global timeout changes.

## 0.8.0 (2026-12-01)

The rest of the first batch of app requests, without a new look: Tag states and a status pill, TagGroup and EmptyState announcements, Progress value text, TypedConfirm focus, the entity heading's name, and tests Brickyard lacked. Additive except the entity heading's accessible name, which now reads kind then identity (same look).

### Changed

- **PageHeader `entity`: the kind is inside the h1**. The heading now reads kind then identity
  ("Project Atlas", WCAG 1.3.1, 2.4.6), so `getByRole('heading', { name: 'Project Atlas' })` finds it and a screen
  reader hears what kind of page this is. Same look: the h1 stacks the kind over the name exactly as the identity
  column did (pixel-identical at 320, 390 and 1440 px, light and dark). The `kind` part is now inside the `title`
  part, whose text includes the kind ("Project Atlas"); `focusPageTitle` focuses the whole heading. No prop or
  `data-state` value changes; the `page` variant is unchanged.
- **Progress keeps the value in `aria-valuetext`**. A determinate bar that is done or stopped now
  reads its percentage as well as its status: "Done, 100%", "Stopped at 62%", and with `valueText` "Stopped at
  62%: the disk is full" (before: "Done", "Stopped: the disk is full"). A running bar with `valueText` reads
  "42%: 120 of 286 pages" (before: the words alone); without it, React Aria's own percentage as before.
  Indeterminate is unchanged. New parts `${testId}.label` (the label) and `${testId}.fill` (the filled part of the
  track; absent while indeterminate). The visible words, `data-state` and `data-status` values do not change.

### Added

- **Tag: an error state, a `dot` part and a status pill**. Tone `danger` now sets `data-state="error"`
  (it was always `idle`), as Notice does; `data-state` gains `error`. New props `announce` (boolean, default
  `false`) and `label` (string): a pill with both is `role="status"` named by the label, so a change of its words is
  announced (WCAG 4.1.3). Outside production, blank words (nothing, or an empty or whitespace-only string) throw, as do
  `announce` without a `label`, `announce` on a chip and a `label` without `announce`. The pill's dot is the new part
  `${testId}.dot`. New catalogue states: a danger chip and a status pill. No visual change.
- **TagGroup: focus after the last tag, nothing when empty, keyed remove buttons**. New prop
  `focusWhenEmpty` (`RefObject<HTMLElement | null>`): once the user removes the last tag (its button, or
  Delete/Backspace) and the app's `items` come back empty, focus moves to that control (the app's Filter button).
  `emptyText` now takes `null` (`string | null`): an empty group then renders nothing at all, root and label
  included. The `remove` part carries `data-key` (the tag's id), as the `tag` part already did. No
  `data-state` value changes.
- **EmptyState: `announce` and a `body` part**. New prop `announce` (`boolean`, default
  `false`) for the empty variant that replaces results the user just asked for (a search, a filter): its first
  sentence is said politely from a visually hidden `role="status"` region, mounted empty and filled after mount
  (the error variant's alert region works the same way); `attempt` re-announces it. The `announce` part is now
  that status region too. The children's wrapper is the new part `${testId}.body`. No `data-state` value
  changes and no visual change.
- **IconButton: an `icon` part**. The icon's `aria-hidden` wrapper is `${testId}.icon`, on the
  button and on the link; components built on it gain the part under their own test IDs (WidgetGrid's
  `widget.<id>.arrange.icon` and `widget.<id>.remove.icon`). No prop or `data-state` value changes.
- **TypedConfirm: `initialFocus` and `defaultValue`**. `initialFocus` (`TypedConfirmInitialFocus`:
  `input` | `cancel`, default `input`) says what takes focus when it opens; `cancel` starts on Cancel, the least
  destructive action, for a confirm that is hard to undo. `defaultValue` (default empty) is what the box holds when
  it opens; equal to the word, the action is enabled at once. No part or `data-state` value changes.

## 0.7.0 (2026-11-30)

What an agent needs to start from the site (`llms.txt`, the index schema), the first contributions from an app (link tabs, a controllable More sheet, SearchField `inputRef`), and two fixes (Form's error summary, PageHeader on a phone). Additive: nothing is removed or renamed.

### Added

- **SearchField `inputRef` and a `label` part**. `inputRef` (`Ref<HTMLInputElement>`) reaches the
  searchbox, so an app-wide shortcut can focus it, as NumberField's already does. The label is now the part
  `${testId}.label` on both variants (visually hidden on `toolbar`). No `data-state` value changes; the shared
  field label takes the test ID, and only SearchField passes it so far.
- **Tabs: link tabs and `panelState`.** A tab may take an `href` the app gives (a path, or `?tab=<id>`; Brickyard
  imposes no convention): every tab is then an `<a>` with `role="tab"`, and choosing one (a press, or an arrow key)
  navigates there through the BrickyardProvider's router. Link tabs require `selectedKey` (new `LinkTabsProps`, with
  `LinkTabItem`); leaving it out is a type error and throws outside production. New prop `panelState`
  (`TabPanelState`: `idle` | `loading` | `empty` | `error`, default `idle`) sets the root's `data-state`, which
  gains `loading`, `empty` and `error`, and puts `aria-busy="true"` on the `panel` part while loading (never on
  the tab list). The `tab` part is an `<a>` for link tabs. No visual change.
- **`llms.txt`, where an agent starts.** Served at https://brickyard.munero.co.uk/llms.txt (linked from the landing
  page, and as its `<link rel="describedby">`) and shipped in the package (`files`, and the export
  `@munero/brickyard/llms.txt`), in llmstxt.org's format: the package's name, summary and version, the testing rules
  from `index.json`'s `conventions` (locate, test IDs, waiting on `data-state`, test mode and `?test`, the test kit),
  the lint plugin's two rules, the component list, and links to `components/index.json`, the catalogue, the catalogue
  in test mode and a page per topic of the README's AI-native testability section (`testing.md`, `testing/*.md`).
  No prop, part, `data-state` value or test ID changes.
- **`index.schema.json`: the `$schema` that `index.json` names now resolves.** A JSON Schema (2020-12) for
  `index.json`, served beside it at https://brickyard.munero.co.uk/components/index.schema.json (before, that URL
  was a 404). An agent or editor can validate an index against it. No prop, part, `data-state` value or test ID
  changes.
- **AppNav: the app can hold the More sheet open or closed.** New props `isMoreOpen` and `onMoreOpenChange`
  (`(isOpen: boolean) => void`): the More tab, Esc, the scrim, Close and a picked link each call
  `onMoreOpenChange`, and the sheet follows `isMoreOpen`; leave `isMoreOpen` out and AppNav keeps the state, as
  before. The docs now say where the rail starts: inside an AppShell at the shell's medium size class (600 px of the
  shell's own width in the shipped themes), on its own at 1000 px of window. No part, `data-state` value or test ID
  changes.

### Fixed

- **PageHeader on a narrow container.** Under 30rem (a container query on the header), a header with a sub-line puts
  its actions on their own row under the identity, start-aligned, so the title and sub-line keep their measure. Until
  now the actions stayed beside a squeezed title whenever the identity's 16rem basis plus the actions just fitted (a
  390 px phone broke the sub-line onto two lines), and wrapped under it, end-aligned, when they did not. A new catalogue
  state shows it (a sub-line and one action). No prop, part, `data-state` value or test ID changes.
- **Form's error summary lists every refused field**. It read the fields' errors from the
  page one animation frame after a refused submit, but React Aria shows a field's error over two renders, so in a
  browser the frame could come first: a refused submit listed only some fields (Enter in a field left out the third
  of three in Chromium and WebKit) or showed no summary at all and left focus where it was (WebKit, Firefox). Each
  Brickyard field now registers its error with the Form while it shows; the summary lists those in the fields' order
  and takes focus once per refused submit, and an error that renders later joins the list without moving focus again.
  The summary now also follows the fields between submits: an error the user clears drops out of it. No prop, part,
  `data-state` value or test ID changes.

### For contributors

- `scripts/gen-llms-txt.mjs` writes `llms.txt` (`npm run llms`, which `npm run build` runs after the index);
  `npm run llms:check` fails when the committed file is stale and `npm run llms:check:built` when a page of the built
  `apps/site/dist` is missing or stale (`npm run check` runs the first before the build and the second after the site
  build), and the landing page's build refuses a stale `llms.txt`. A version bump
  needs `npm run index` and then `npm run llms`. `tests/visual/llms-txt.spec.ts` checks the built site serves it as
  text and that every link in it answers with what it names.
- `npm run index` also writes `index.schema.json` (from `scripts/gen-index.mjs`, strict: a field `index.json` gains
  is described there first, or `scripts/index-schema.test.mjs` fails); the catalogue build copies it beside
  `index.json`, and `npm run llms:check:built` fails when the file the `$schema` URL names is missing or stale in the
  built site. `npm run check` now runs `npm run catalog:build` before that check.
- `tests/visual/appnav-rail.spec.ts`: AppNav in an AppShell is a tab bar at 599 px of shell width and a rail at
  600 px, and on a long page at 1024 and 1440 px, light and dark, the rail stays in view after scrolling while the nav
  column runs the page's full height.

## 0.6.1 (2026-11-30)

One fix found installing 0.6.0 in an app: its optional peer dependencies made the app's lint and test tools count as
production. No prop, part, `data-state` value, test ID or export is added, changed or removed.

### Fixed

- **An app's dev tools stay dev-only.** 0.6.0 listed `eslint`, `vitest` and `@testing-library/user-event` (and, since
  0.5.0, `@testing-library/react` and `typescript`) as optional peer dependencies of the package. npm marks a lockfile
  entry `"dev"` only when nothing but the app's devDependencies reaches it, and it counts an optional peer of a non-dev
  package as reaching it (docs.npmjs.com, package-lock.json; arborist's calc-dep-flags.js), so an app that installs
  Brickyard as a dependency had all five, and everything they pull in, marked `"devOptional"`: production to a licence
  check that allows dev-only licences. An app's lockfile counted 62 production packages at 0.5.0, 258 at 0.6.0 and 44
  at 0.6.1 (npm 11). `peerDependencies` is now `react` and `react-dom` only, and `peerDependenciesMeta` is gone.

### Changed

- **The subpaths' floors are checked when they load, not by npm at install.** `@munero/brickyard/eslint` needs `eslint`
  >=9.10.0; `@munero/brickyard/test-kit` needs `vitest` >=3.2.0 and `@testing-library/user-event` ^14.5.0;
  `@munero/brickyard/component-index` needs `@testing-library/react` ^16.3.0 and `typescript` >=5.0.0: the floors the
  peers declared. The app installs them as devDependencies (README → What the Node-side subpaths run inside). Each
  subpath looks for them beside Brickyard and in the app (`process.cwd()`; the lint plugin reads the app's ESLint
  first) and, when one is below its floor, throws one error naming what it needs, what it found and where, and the
  `npm install --save-dev` command; npm no longer warns at install. A package found in neither place is warned about
  once and the subpath runs. In Vitest's browser mode, with no file system to read, the test kit checks user-event's
  API instead (`setup()` and the named `userEvent` export 14.5.0 added). An app with them in range sees no change.
- **The test kit refuses a test whose context has no `signal`** (Vitest before 3.2.0) when the test begins, naming
  the floor, where it read the signal's `aborted` of `undefined` before.

### For contributors

- `npm run consumer:check`, in `npm run release` after `npm run check` and before publishing, as it needs the network:
  packs Brickyard, installs the tarball into a scratch app with react and react-dom as dependencies and Brickyard's own
  ESLint, Vitest, user-event, Testing Library and TypeScript as devDependencies (`npm install --package-lock-only`,
  npm's public registry, an empty npmrc), and fails when any of them, or lightningcss, lacks `"dev": true`, or when a
  package the app's dependencies do not reach counts as production. About 20 s.
- `npm run check` stays offline: `scripts/package-json.test.mjs` holds the peers to `react` and `react-dom`, with
  no `peerDependenciesMeta`, and checks that `check` does not run `consumer:check` and `release` does.

## 0.6.0 (2026-11-30)

The lint plugin and the test kit on 0.5.2: the test-ID scheme and a handle for every interactive component, held at
the call site by ESLint, and a user-event instance per test that stops when its test does. No prop, part or
`data-state` value is added, changed or removed, and every component renders the same test IDs as in 0.5.2, except a
WidgetGrid key that is off the scheme, which is now escaped (Changed).

### Added

- `@munero/brickyard/eslint` (Node only, inside ESLint; optional peer `eslint` >=9.10.0, the first to ship its own
  types): the default export is the
  plugin, `{ meta: { name, namespace: 'brickyard', version }, rules, configs }`.
  - Rule `testid-scheme`, option `{ segments?: number | { min?: number, max?: number } }` (default two or more): a
    `testId` or `data-testid` written as a string is on the scheme with that many segments; one built in code comes
    from a test-ID value (`testId` or a name ending in `TestId`, a member of that name, `tid(...)`, `keyedTid(...)`)
    with fixed kebab parts. `tid('<literal root>', '<part>')` is counted as the ID it renders, root and part together;
    TypeScript's `!`, `as` and `satisfies` are looked through; a template string with no expression is a string.
  - Rule `interactive-needs-handle`, option `{ folders?: { from: string, index: string }[] }`: a component whose
    measured root role is a widget role a user operates needs `label`, `aria-label`, `aria-labelledby`, text or a
    `testId`. Among Brickyard's own components that is Button, IconButton, Link and RadioGroup, whose measured roots
    are `button`, `link` and `radiogroup`; Checkbox, Switch, TextField, Select, NumberField, SearchField and Tabs
    measure a `generic` or `search` root (the field or wrapper around the control), so the rule does not reach them.
    An app's registered folders are judged by their own index (a list of named entries or an object keyed by name;
    `measured.rootRoles` or `rootRoles`).
  - `configs.recommended`: both rules as errors under the `brickyard` namespace.
  - Types `BrickyardPlugin`, `BrickyardRules`, `TestIdSchemeOptions`, `InteractiveNeedsHandleOptions`,
    `ComponentFolder`.
- `@munero/brickyard/test-kit` (Vitest and Testing Library only; optional peers `vitest` >=3.2.0 and
  `@testing-library/user-event` ^14.5.0, the first to export its `Options` and `UserEvent` types):
  `setupUser(options?, context?)`, `beginTest(signal)`, `endTest(signal?)`, `installTestKit()`, and the types
  `SetupUserOptions` (user-event's options with `delay` a number) and `TestLifetimeContext` (`signal`,
  `onTestFinished?`). Each running test keeps its own lifetime, keyed by its signal; a concurrent test passes its
  context (`setupUser(options, context)`), and `setupUser()` without one refuses while tests run concurrently. A
  call still in flight when its test ends is dropped (it never settles); one in a test that times out rejects; one
  made after the test has ended (in an `onTestFinished` hook) rejects at once. Each attempt of a retried or repeated
  test gets a fresh lifetime (Vitest 4.1 reuses one signal for every attempt, so a timed-out attempt's signal is not
  carried into its retry).
- `@munero/brickyard/testing` (also on the barrel): `keyedTid(base, key)`, `${base}.${key}` for an ID ending in a
  stable code key, the key escaped when it is off the scheme (Changed, below); outside production a base off the part
  pattern, or a key no widget registry or layout allows (capitals, spaces, empty, a dot or hyphen first), throws. WidgetGrid's own keyed
  parts are built with it: `keyedTid(tid(testId, 'widget'), item.id)` gives `<testId>.widget.<id>` (`dashboard.grid.widget.orders`),
  and `keyedTid(tid(testId, 'add'), type.id)` gives `<testId>.add.<type-id>` (`dashboard.grid.add.sales.orders`).
  `testIdKey(key)`, the key mapping keyedTid applies, and `fromTestIdKey(part)`, its way back, for a test that reads a
  key from a rendered ID (`fromTestIdKey('k02faqdstatus')` is `2fa.status`).
- `index.json` conventions: `testIds` names `keyedTid`, with the `widget.<id>` and `add.<type-id>` examples, and the lint
  plugin; `testKit` is new.

### Changed

- **WidgetGrid: keyed IDs from `keyedTid`, Arrange parts written out.** It builds its keyed IDs (`widget.<id>`,
  `add.<type-id>`) with `keyedTid` and writes each Arrange action's part out (`arrange.move-up` ... `arrange.shorter`)
  instead of deriving it from the action's words.
- **Keyed IDs for ids off the scheme:** a registry type id or layout instance id the schemas allow but the test-ID scheme
  does not (a digit first, `a..b`, a hyphen last) is escaped: `k0` and the id with `q` written `qq`, `.` written `qd`
  and `-` written `qh`. `2fa.status` gives `<testId>.add.k02faqdstatus`; a widget of type `sales.24h` added to a grid
  (instance `24h`) gives `<testId>.widget.k024h`, where 0.5.2 rendered the off-scheme `<testId>.widget.24h` and
  `<testId>.add.sales.24h`. Every id already on the scheme renders as before, except one starting with `k0`, which is
  escaped too (`k0rating` gives `k0k0rating`), so no two ids give the same part. Nothing throws for an id a registry
  or layout accepts; `data-key` still holds the id itself.
- **WidgetGrid `addItem`** always gives an id the layout schema accepts, unique in the layout: the type's last segment
  with its leading hyphens dropped (`widget` when nothing is left), cut to the schema's 41 characters with room for a
  `-2`, `-3` ... suffix. `sales.-x` gives `x` (0.5.2 gave `-x`, which `validateLayout` refused); a type whose last
  segment already fits gets the same id as before.
- **Test kit, a retried attempt:** a second timeout cannot abort that attempt's users, because Vitest 4.1.12 reuses the
  test's already-aborted signal for every attempt; they stop when the attempt ends (`endTest`) instead.

### For contributors

- `eslint.config.ts` replaces `eslint.config.js` (ESLint loads it through the new dev dependency `jiti`), adding the
  plugin on `src` and `apps`, a ban on `Date.now`, `Math.random` and argument-less `new Date()` in components
  (`BrickyardProvider`, the clock and seed source, excepted), and a ban on importing `@testing-library/user-event`
  outside the test kit. Brickyard's own tests take every user from `setupUser`. `npm run build` proves the built plugin
  in plain Node (`scripts/check-eslint-plugin.mjs`).

## 0.5.2 (2026-11-30)

One fix found testing an app on 0.5.1. `npm run check` passes; the figure, pages and stress
visual specs pass in Chromium, Firefox and WebKit.

### Not additive: what an existing call sees differently

- **Figure's iframe has `will-change: opacity`** (`.media > iframe`). Chrome treated an opaque, separately composited
  embed (a cross-origin page drawing with WebGL) as an occluder and skipped painting beneath it, so Figure's rounded
  `overflow: hidden` clip left its corners unpainted: transparent holes, 138 pixels at the bottom corners of an
  app's video player. The iframe now stays composited without occluding, and looks the same. The browser-level evidence
  is the app's reproduction (0 holes after the fix); a synthetic Brickyard page never reproduced it, so Brickyard's own
  test pins the rule.

## 0.5.1 (2026-11-30)

Three fixes found testing an app against 0.4.1 and checked on 0.5.0 (6ff148d) before each fix: each has a
test that failed first. `npm run check` passes; the skip, figure, button, popover, appshell and stress visual specs pass
in Chromium, Firefox and WebKit.

### Not additive: what an existing call sees differently

- **AppShell's skip link is at least 44 px tall once focused** (WCAG 2.5.5 Target Size (Enhanced)): it is an
  inline-flex box with `min-block-size: var(--size-target)` and its label centred (was 38.5 px in Munero).
- **The visual audit (`@munero/brickyard/visual-audit`) measures a stretched link by the box it covers:** when a
  target's `::before` or `::after` is absolutely positioned with pixel insets (a whole-card link, Card `href`), the
  target size is the larger of the link's own box and that box (its containing block's padding box less the insets),
  since a click there lands on the link. A Card link is no longer reported at its title's size.
- **Button drops a late live-announcer message:** React Aria's first announcement on a page waits 100 ms, so a pending
  Button that unmounts within that time (a dialog closing on its action) left a `role=img` message named by ids that
  no longer exist (axe `role-img-alt`). The first Button to mount installs one MutationObserver per document body that
  removes such a message as it lands; the cleanup at unmount stays.

### Added

- Visual suite: `tests/visual/skip.spec.ts` (the focused skip link, both themes, light and dark, 390 and 1366 px); a
  stress case with a whole-card link and a short title.

## 0.5.0 (2026-11-29)

Five contributions on 0.4.1 with its linter (0ada67d): the testability base, key layers and overlays, form fields,
content and feedback, and Row `lineClamp` with an inline `Code`. `npm run check` (tokens, contrast, CSS tokens,
index, lint, typecheck, unit tests, build, site build) passes, and `npm run lint` reports no problem: one line keeps a
disable with its reason (`src/Keymap/engine.ts`, `Register` is empty on purpose, for declaration merging).

### Not additive: what an existing call sees differently

- **data-state is seven values** (`idle | pending | success | error | empty | loading | disabled`): every value a
  component wrote before that is not one of them is mapped onto them (Changed, below). A test that waited for
  `[data-state=open]`, `checked`, `invalid` and the rest reads React Aria's attribute instead, as listed.
- **Drawer and Dialog while they close:** the closing guard (inert, the focused control blurred, so Enter just after
  Esc presses nothing) is kept, and the Drawer's new `closed` value is mapped to `idle`, as Dialog's `closed` is:
  `data-state` stays `idle` (`loading` on a busy Drawer) from open until the overlay unmounts. A test reads
  "closing" from the `inert` attribute on the overlay's scrim (`<testId>.scrim`), the attribute the guard sets.
- **NumberField range wording is a visible text change:** the range hint is formatted by `Intl.NumberFormat` in the
  field's locale with its `formatOptions`, so numbers are grouped and styled as the box shows them: "From 1,000 to
  250,000 GBP." (was "From 1000 to 250000 GBP."), "From 0,5 to 1.000,5 kHz." under `de-DE`, "From 0% to 50%." with
  `formatOptions={{ style: 'percent' }}`.
- **Code and Prose inline code size:** `max(0.9em, var(--font-size-xs))` (was 0.9em in Prose): unchanged in body text,
  larger in small text (a Notice, a Row's meta, a KeyValue label), where 0.9em fell under the smallest text there.
- **`npm run index` / `npm run index:check`** run the generator inside Vitest (`src/index.test.tsx`) instead of
  `node scripts/gen-index.mjs`, and the index is measured from `src/<Name>/<Name>.catalogue.tsx` beside every
  component. **New optional peer dependencies** `@testing-library/react` (^16.3.0) and `typescript` (>=5.0.0), used
  only by `@munero/brickyard/component-index` (a test-runner kit); an app that does not import it needs neither.
- **`tid` throws outside production** on an off-scheme root or part (Changed, below): a one-segment `testId` such as
  `"hero"` is now an error in development and tests.
- **Checkbox's root is a `div`** (React Aria CheckboxField around a CheckboxButton), not a `label`: its DOM event props
  are typed for a `div`, and `render` (React Aria's DOM render prop, which 0.4.1 passed through) is no longer a prop.
  The label alone names the checkbox; `description` describes it (it was part of the name). A list RadioGroup's
  option is a RadioField: its `description` describes it and is no longer part of its name.
- **Content and feedback rendering:** a Notice banner or box body (`<testId>.body`) and its text and actions wrappers
  are `div`s, not `span`s (inline unchanged), and a box's corners are `min(radius-control, radius-card)`; a Table's
  scroll region takes the same corner limit; bare paragraphs directly in a Card body lose their margins, sit the
  paragraph gap apart and stop at the reading measure; a Card inside a Card throws in development; an empty RowList is
  a `div` holding one paragraph (`<testId>.empty` is a `p`, no longer an `li` in a `ul`, so it is no longer a
  `list` and carries no `label`); a busy RowList or Table with no rows says `loadingText` ("Loading…") instead of
  rendering nothing.
- **Behaviour on overlays:** Dialog, Drawer, Popover and AppNav's More sheet open a modal key layer while open, but
  only inside a `KeymapProvider`; an app without one sees no change.

### Added

- `@munero/brickyard/testing`: `TEST_ID_PATTERN`, `TEST_ID_PART_PATTERN`, `isTestId`, `tid`, `itemIds`, `DATA_STATES`,
  `dataStateFrom`, `stateAttributes`, `REACT_ARIA_TEST_IDS`, `isReactAriaTestId`, `ownTestIds`, `TEST_MODE_ATTRIBUTE`
  (also on the barrel).
- `@munero/brickyard/component-index` (test runners only; optional peers `@testing-library/react` and `typescript`):
  `measureCatalogues`, `measureComponent`, `measureState`, `readProps`, `staleComponents`, `indexText`,
  `catalogueRoot`, `catalogueName`, `kebab`, `STATE_ATTRIBUTES`.
- `index.json`: `measured` per component (`rootRoles`, `roles`, `testIdParts`, `dataStates`, `stateAttributes`,
  `states`), from `src/<Name>/<Name>.catalogue.tsx`; conventions `measured`; each README has a Measured section.
- `BrickyardProvider`: `currentHref` (where the router is, for relative hrefs; default the page address).
  `navigate` now also receives React Aria's router options (its type widens; a one-argument function still fits).
- `Progress`: `data-status` (`running`, `done`, `stopped`: the `status` prop).
- `WidgetGrid`: `data-editing` and `data-dragging` on the root and on each cell.
- `@munero/brickyard/Keymap`: `KeymapProvider` (`bindings`, the app's table), `useKeyBinding(id, handler, options?)`,
  `EscapeLayer` (`onEscape`, `active`, `modal`), `createKeymap`, `isTextEntry`, `bindingFor`, and the types
  `KeyBinding`, `KeyBindingTable`, `Register` (augment it to type the ids), `RegisteredBindings`, `BindingId`,
  `KeyHandler`, `KeyEventSource`, `Keymap`, `LayerOptions`, `KeyBindingOptions`, `EscapeLayerProps`,
  `KeymapProviderProps` (also on the barrel).
- Popover: `defaultOpen`; `PopoverSection` (`testId`, `children`) with `PopoverSectionProps`.
- Checkbox: `<testId>.description` part; CheckboxGroup options' `description` describes the option.
- RadioGroup: React Aria's group props pass through (`isReadOnly`, `validate`, `validationBehavior` (default `aria`, as
  before), `id`, `form`, `aria-describedby`, `aria-label`, `aria-labelledby`, `aria-details`, `aria-errormessage`,
  `onFocus`, `onBlur`, `onFocusChange`, `slot` and the DOM event props); `<testId>.description` part on the group
  description; `data-readonly` on a read-only option.
- Switch: `<testId>.reason` part on the disabled reason.
- TextField: `variant="mono"` sets `spellcheck="false"`; `data-readonly` on the root.
- NumberField: `commitBehavior` documented (`'snap'`, the default, clamps on blur as before; `'validate'` refuses an
  out-of-range value: kept as typed, `data-state` `error`, the error part says the range in words, and in a Form the
  submit is refused); `inputRef`; `data-readonly` on the root. FieldParts' `errorText` (internal).
- Card: `region` (a landmark named by its heading, opt-in), `headingId`.
- RowList: `labelledBy`, `loadingText`, `<testId>.loading` part. Row: `lineClamp` (`1 | 2 | 3 | 4`, link rows only;
  type `RowLineClamp`), `<testId>.text` part with `data-line-clamp`.
- Table: `labelledBy` (`caption` becomes optional: give one of the two), `loadingText`, `<testId>.loading` and
  `<testId>.table` parts.
- KeyValue: an item's `missingText`; `data-missing="true"` on a value said in words.
- Meter: `instant` (`data-instant="true"`), `<testId>.label` and `<testId>.fill` parts.
- Code (`@munero/brickyard/Code`): inline code in an app's own text, the `code` element, `data-state="idle"`.
- The visual audit (`@munero/brickyard/visual-audit`) accepts an ellipsis inside a link or button named from its
  content, and still reports one that hides text for good.
- Catalogue states (`<Name>.catalogue.tsx`) for 0.4.1's PageHeader `size="display"` and AppBar `width="text"`, so
  the measured index covers them.

### Changed

- `tid` throws outside production (`process.env.NODE_ENV !== 'production'`) on an off-scheme root or part: a root is
  two or more kebab-case segments joined by dots, each starting with a letter.
- `DataState` is `idle | pending | success | error | empty | loading | disabled` (14 values removed: `open`,
  `closed`, `checked`, `unchecked`, `indeterminate`, `invalid`, `selected`, `running`, `done`, `stopped`, `unknown`,
  `matched`, `unmatched`, `refused`).
- `data-state` values, per component:
  - Checkbox: on the root (the field, a `div`: React Aria CheckboxField) instead of an inner span; `unchecked`, `checked`, `indeterminate` → `idle` (read
    `data-selected`, `data-indeterminate`, `aria-checked`); `invalid` → `error`. CheckboxGroup: `invalid` → `error`.
  - Dialog: `open`, `closed` → `idle`. Drawer: `open`, and `closed` while it closes, → `idle` (`loading` stays; closing is the scrim's `inert`). Popover: root gains `idle`; its
    `dialog` part `open` → `idle`.
  - Form, NumberField, RadioGroup, TextField: `invalid` → `error`. TextField's `input` part: no `data-state`
    (React Aria's `data-invalid` and `aria-invalid` say it).
  - Select: root `open`, `closed` → `idle`, `invalid` → `error`; the `button` part: no `data-state` (read
    `aria-expanded`).
  - Switch: the track (no test ID) has no `data-state` (the `control` part's `data-selected` says on).
  - Meter: `unknown` → `empty`. Progress: `running` → `pending`, `done` → `success`, `stopped` → `error`.
  - RowList's Row: `selected` → `idle` (it is `aria-current`).
  - TypedConfirm: `unmatched`, `matched` → `idle` (the `confirm` part is `aria-disabled` until the word matches),
    `refused` → `error`.
  - Widget: `ready` → `idle` (the `state` prop is unchanged).
  - WidgetGrid: root and cells `editing`, `dragging` → `idle` (with `data-editing`, `data-dragging`).
  - Stack, Cluster, Container, Split, Grid and GridItem: roots gain `data-state="idle"`.
- WidgetGrid without a `testId` renders no test IDs (it rendered `widget.<id>` and its parts before).
- Test mode: scrolling is instant too (`scroll-behavior: auto`), on `<html>` itself as well; `BrickyardProvider` keeps
  a `data-test-mode` the page set before the app loaded and treats it as test mode.
- `npm run index` and `npm run index:check` run the generator inside Vitest (`src/index.test.tsx`).
- Dialog, Drawer: closing keeps `idle` (the Drawer closing guard is new; Dialog's covers a trigger-opened dialog too):
  see Not additive.
- Code and Prose inline code: see Not additive.
- Table's scroll region and Notice box corners: see Not additive.
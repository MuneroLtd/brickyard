// React Aria Components writes a few `data-testid` values of its own, whatever the caller passed: one segment each, so
// they are off the test-ID scheme and can never collide with an ID of ours. The policy is to name them, not to strip
// them: they stay as React Aria renders them, every Brickyard check (the component index, an app's own index) skips
// exactly these, and any other `data-testid` rendered without a `testId` is a defect. Read in react-aria-components
// 1.22.1 and react-aria (its HiddenSelect):
//   underlay                     the modal Popover's click-outside layer (dist/private/Popover.mjs:220): Popover, Select
//   hidden-select-container      the hidden native select kept for form autofill (react-aria HiddenSelect): Select
//   hidden-dateinput-container   the hidden native date input (dist/private/HiddenDateInput.mjs:111): date fields
//   loadMoreSentinel             the infinite-scroll sentinel (ListBox, GridList, Menu, Tree, Table)
//   cursor-overlay               the Table's column-resize cursor layer (dist/private/Table.mjs:843)

/** The `data-testid` values React Aria Components renders itself. */
export const REACT_ARIA_TEST_IDS: ReadonlySet<string> = new Set(['underlay', 'hidden-select-container', 'hidden-dateinput-container', 'loadMoreSentinel', 'cursor-overlay'])

/** Whether a `data-testid` is one React Aria renders itself, rather than one a `testId` gave. */
export function isReactAriaTestId(value: string): boolean {
  return REACT_ARIA_TEST_IDS.has(value)
}

/** Every `data-testid` under an element that a `testId` gave: React Aria's own left out. */
export function ownTestIds(within: ParentNode): string[] {
  return [...within.querySelectorAll('[data-testid]')].map((element) => element.getAttribute('data-testid') ?? '').filter((id) => !isReactAriaTestId(id))
}

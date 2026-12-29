// Small helpers every component uses. The test-ID, state and React Aria test-ID helpers are public through
// `@munero/brickyard/testing`, so an app's own components use the same ones.

/** Joins class names, dropping falsy ones. */
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(' ')
}

export { TEST_ID_PATTERN, TEST_ID_PART_PATTERN, isTestId, tid, itemIds, keyedTid, testIdKey, fromTestIdKey } from './testid'
export type { TestIdProps } from './testid'
export { DATA_STATES, dataStateFrom, stateAttributes } from './state'
export type { DataState, DataStateInput } from './state'
export { REACT_ARIA_TEST_IDS, isReactAriaTestId, ownTestIds } from './reactAria'

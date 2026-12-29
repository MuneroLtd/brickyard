// The testability base, public: the test-ID scheme and its builders, the one data-state with its precedence, React
// Aria's own test IDs, and test mode. An app's own components import these, so they follow the same rules as
// Brickyard's (docs/OVERVIEW.md → AI-native testability). Nothing here imports a test runner: it is safe in production code.
export { TEST_ID_PATTERN, TEST_ID_PART_PATTERN, isTestId, tid, itemIds, keyedTid, testIdKey, fromTestIdKey } from '../utils/testid'
export type { TestIdProps } from '../utils/testid'
export { DATA_STATES, dataStateFrom, stateAttributes } from '../utils/state'
export type { DataState, DataStateInput } from '../utils/state'
export { REACT_ARIA_TEST_IDS, isReactAriaTestId, ownTestIds } from '../utils/reactAria'
export { TEST_MODE_ATTRIBUTE } from '../BrickyardProvider/testMode'

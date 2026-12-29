// The state a component shows to tests (docs/OVERVIEW.md → AI-native testability): `data-state` on its root, so a test waits for
// `[data-state=success]` rather than for a timeout. It says only what React Aria has no attribute for (idle, success,
// error, empty, loading) plus pending and disabled, derived from the very props a component hands React Aria
// (isPending, isDisabled, isInvalid), so it can never disagree with React Aria's own data-pending, data-disabled,
// data-invalid and aria-invalid. What React Aria already renders (data-pressed, data-hovered, data-focus-visible,
// data-selected, data-current, data-open, aria-checked, aria-expanded) is never re-expressed on data-state.
//
// One precedence, first match wins:
//   pending > disabled > loading > error > success > empty > idle
// An action in flight is said before anything else (React Aria marks a pending button aria-disabled too); a control
// that cannot be used is said before what its content is doing; content still loading is said before its last
// outcome; an error before a success; and a region with nothing to show is empty only once it has loaded without error.

/** The states a component may put on `data-state`. */
export type DataState = 'idle' | 'pending' | 'success' | 'error' | 'empty' | 'loading' | 'disabled'

/** Every state, in precedence order. */
export const DATA_STATES: readonly DataState[] = ['pending', 'disabled', 'loading', 'error', 'success', 'empty', 'idle']

/** What a component knows about itself; the first three are the props it hands React Aria. */
export interface DataStateInput {
  /** An action is in flight (React Aria's `isPending`: `data-pending`). */
  readonly isPending?: boolean | undefined
  /** The control cannot be used (React Aria's `isDisabled`: `data-disabled`). */
  readonly isDisabled?: boolean | undefined
  /** The value or the last action failed (React Aria's `isInvalid`: `data-invalid`, `aria-invalid`). */
  readonly isInvalid?: boolean | undefined
  /** The content is loading; `stateAttributes` adds `aria-busy`. */
  readonly isLoading?: boolean | undefined
  /** Loaded, with nothing to show. */
  readonly isEmpty?: boolean | undefined
  /** The last action succeeded. */
  readonly isSuccess?: boolean | undefined
}

/** The one `data-state` for what a component knows about itself, by the precedence above. */
export function dataStateFrom(input: DataStateInput): DataState {
  if (input.isPending === true) return 'pending'
  if (input.isDisabled === true) return 'disabled'
  if (input.isLoading === true) return 'loading'
  if (input.isInvalid === true) return 'error'
  if (input.isSuccess === true) return 'success'
  if (input.isEmpty === true) return 'empty'
  return 'idle'
}

/** A root's state attributes: `data-state`, and `aria-busy` while it is loading. */
export function stateAttributes(input: DataStateInput): { readonly 'data-state': DataState; readonly 'aria-busy'?: true } {
  const state = dataStateFrom(input)
  return state === 'loading' ? { 'data-state': state, 'aria-busy': true } : { 'data-state': state }
}

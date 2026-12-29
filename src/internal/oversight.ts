// The words and types that ChangeSet, ActivityTrail, RunView and AccessGrant share with ActionReview, so one idea has one
// name in all of them: who acted, how risky a thing is, whether it can be undone, and where it stands.
//
// - Who acted always has a word for its kind. The kind comes from the app's server and never from the name: an agent
//   called Mira still says Agent.
// - Risk has three levels, because only two things are done with it: a risky item is held back, or it is not. One that
//   nobody has stated is treated as high.
// - A status is set by the app. No component reads its own clock to change one.
import type { ActionReviewReversibility, ActionReviewStatus } from '../ActionReview/ActionReview'

/** A person, a program that decides for itself, or a fixed rule: a schedule, an import, the app. */
export type ActorKind = 'human' | 'agent' | 'system'

/** Who did a thing, or asks to do it. */
export interface Actor {
  /** What it is. Take it from what your server knows, never from the name. */
  readonly kind: ActorKind
  /** Its name, drawn as text. */
  readonly name: string
  /** The person it acts for: "Mira Novak". */
  readonly onBehalfOf?: string | undefined
}

/** Whether a thing can be undone: ActionReview's three words. */
export type Reversibility = ActionReviewReversibility

/** How risky a thing is. A high risk needs its reason; one that nobody has stated is unknown, and is treated as high. */
export type Risk = { readonly level: 'standard' } | { readonly level: 'high'; readonly reason: string } | { readonly level: 'unknown' }

export type DecisionStatus = ActionReviewStatus
/** Where a proposed change stands. applied means that it happened, approved only that it may. */
export type ChangeStatus = DecisionStatus | 'stale' | 'applying' | 'applied' | 'failed' | 'skipped'
/** Where a grant stands. */
export type GrantStatus = 'waiting' | 'granted' | 'denied' | 'expired' | 'revoked'
/** Where a run stands. stopping means that it was asked to stop, stopped that it has. */
export type RunStatus = 'queued' | 'running' | 'waiting' | 'pausing' | 'paused' | 'stopping' | 'stopped' | 'done' | 'failed'

/** The words for who acted. */
export interface ActorWords {
  /** @default Person */
  readonly human: string
  /** @default Agent */
  readonly agent: string
  /** @default System */
  readonly system: string
  /** After the kind, when it acts for someone. @default for {name} */
  readonly onBehalfOf: string
}
export const ACTOR_WORDS: ActorWords = { human: 'Person', agent: 'Agent', system: 'System', onBehalfOf: 'for {name}' }

/** The words for a risk. Nothing is said of a standard one: a mark on every item is a mark nobody reads. */
export interface RiskWords {
  /** Before the reason. @default High risk */
  readonly highRisk: string
  /** @default Risk not known */
  readonly unknownRisk: string
}
export const RISK_WORDS: RiskWords = { highRisk: 'High risk', unknownRisk: 'Risk not known' }

/** The words for whether it can be undone. */
export interface ReversibilityWords {
  /** @default Can be undone. */
  readonly undoable: string
  /** @default Cannot be undone. */
  readonly permanent: string
  /** @default Not known whether it can be undone. */
  readonly unknown: string
}
export const REVERSIBILITY_WORDS: ReversibilityWords = {
  undoable: 'Can be undone.',
  permanent: 'Cannot be undone.',
  unknown: 'Not known whether it can be undone.',
}

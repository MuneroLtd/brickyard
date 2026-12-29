// The shared types of ChangeSet, ActivityTrail, RunView and AccessGrant: a high risk with no reason, and a kind of actor
// nobody has named, fail tsc.
import type { Actor, Risk } from '../../src/internal/oversight'

export const standard: Risk = { level: 'standard' }
export const unknown: Risk = { level: 'unknown' }
export const high: Risk = { level: 'high', reason: 'An email cannot be called back.' }

// @ts-expect-error -- a high risk needs its reason
export const noReason: Risk = { level: 'high' }

// @ts-expect-error -- three levels, not five
export const medium: Risk = { level: 'medium' }

export const agent: Actor = { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' }

// @ts-expect-error -- the kind is never left out: a name alone does not say what acted
export const noKind: Actor = { name: 'Mira' }

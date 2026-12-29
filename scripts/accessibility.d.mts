// Types for scripts/accessibility.mjs, as the site's build and its page import it.

export interface Counts {
  readonly passed: number
  readonly failed: number
  readonly skipped: number
}

/** What every recorded run says of itself. */
export interface Run {
  readonly commit: string
  /** The version in package.json at that commit. */
  readonly version: string
  /** The day it ran, YYYY-MM-DD. */
  readonly date: string
  readonly axe: string
  /** The source it ran on is the source this page was built from. */
  readonly isCurrent: boolean
}

export interface ComponentRun extends Run {
  readonly tags: readonly string[]
  readonly off: readonly { readonly rule: string; readonly reason: string }[]
  /** Each component's own tests, by its name. */
  readonly tests: Readonly<Record<string, Counts>>
}

export interface BrowserRun extends Run {
  readonly engine: string
  /** Which part of the suite, "1/4"; "1/1" is all of it. */
  readonly shard: string
  /** The test files in this run, and how many there are at that commit. */
  readonly files: number
  readonly specs: number
  readonly all: Counts
  readonly axeChecks: Counts & { readonly schemes: readonly string[]; readonly widths: readonly number[] }
}

/** One component's manual results in one set, from the newest version tested. */
export type ManualResult = { readonly set: string; readonly version: string; readonly date: string } & (
  | { readonly changedIn: readonly string[] }
  | { readonly changedIn?: undefined; readonly steps: number; readonly passed: number; readonly failed: number; readonly couldNot: number }
)

export interface AccessibilityData {
  readonly version: string
  readonly sets: readonly { readonly id: string; readonly reader: string; readonly browser: string }[]
  readonly components: ComponentRun | null
  readonly browsers: readonly BrowserRun[]
  readonly manual: Readonly<Record<string, readonly ManualResult[]>>
  readonly gaps: readonly string[]
}

/** Everything the page shows, checked; throws on a manual result that cannot stand as evidence. */
export function accessibilityData(root: string): AccessibilityData

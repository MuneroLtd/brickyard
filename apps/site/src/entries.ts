// The site's typed view of index.json's components (index.schema.json holds every entry to it).
import index from '@munero/brickyard/index.json'

export interface Part {
  readonly part: string | null
  readonly element: string
}
export interface Prop {
  readonly name: string
  readonly type: string
  readonly required: boolean
  readonly default?: string
  readonly description: string
}
export interface MeasuredState {
  readonly name: string
  readonly dataState: string | null
  readonly roles: readonly string[]
  readonly rootRole: string | null
}
/** The fields of an index.json entry the page reads (index.schema.json holds them). */
export interface Entry {
  readonly name: string
  readonly family: string
  readonly summary: string
  readonly status: 'stable' | 'experimental' | 'deprecated'
  readonly deprecation?: { readonly reason: string; readonly useInstead: string }
  readonly addedIn: string
  readonly whenToUse: readonly string[]
  readonly whenNot: readonly { readonly use: string; readonly when: string }[]
  readonly variants?: Readonly<Record<string, readonly string[]>>
  readonly parts: readonly Part[]
  readonly a11y: readonly string[]
  readonly keyboard: readonly { readonly key: string; readonly action: string }[]
  readonly apgPattern?: string
  readonly playwright: readonly string[]
  readonly example: string
  readonly import: string
  readonly exports?: readonly string[]
  readonly props: Readonly<Record<string, { readonly props: readonly Prop[] }>>
  readonly measured: {
    readonly dataStates: readonly string[]
    readonly partDataStates: Readonly<Record<string, readonly string[]>>
    readonly states: readonly MeasuredState[]
  }
}

// index.json's components differ in which optional fields they carry, so its inferred type is a union of shapes; the
// schema (index.schema.json, checked by npm run index:check) is what holds them to this interface.
export const ENTRIES = index.components as unknown as readonly Entry[]

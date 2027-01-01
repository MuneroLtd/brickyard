// Types for scripts/changelog.mjs, the one CHANGELOG.md reader, as the site's build and tests import it.

/** The text under "## <version>" in CHANGELOG.md, up to the next "## " heading, trimmed; null when there is none. */
export function changelogSection(text: string, version: string): string | null

/** The newest dated release in CHANGELOG.md. */
export interface Release {
  readonly version: string
  /** The date in its heading, YYYY-MM-DD. */
  readonly date: string
  /** The heading's text as written, without the "## ": "0.9.2 (2026-12-03)". */
  readonly heading: string
  /** Its section, from changelogSection. */
  readonly notes: string
}

export function latestRelease(text: string): Release | null

/** One release as written, from changelogReleases. */
export interface ChangelogRelease {
  /** The heading's text as written, without the "## ": "Unreleased", "0.9.2 (2026-12-03)". */
  readonly heading: string
  /** "Unreleased", or the version the heading starts with ("0.9.2"). */
  readonly version: string
  /** Each bullet's leading bold text as written (code spans keep their backticks), or null when it has none. */
  readonly bullets: readonly { readonly lead: string | null }[]
}

export function changelogReleases(text: string): ChangelogRelease[]

/** A lead shown without its bullet's text, with no colon, comma or semicolon at its end. */
export function leadAlone(lead: string): string

/** One component's changes in one release, from changesFor. */
export interface ComponentReleaseChanges {
  readonly heading: string
  readonly version: string
  readonly leads: readonly string[]
}

export function changesFor(releases: readonly ChangelogRelease[], name: string): ComponentReleaseChanges[]

/** A component's New or Updated label. */
export type RecentLabel = 'new' | 'updated'

/** What a label needs of a component's index.json entry. */
export interface LabelEntry {
  readonly name: string
  /** The first release that shipped it ("0.10.0"). */
  readonly addedIn: string
}

/** The releases the labels look at: every dated release in the newest released minor line that touched a component, newest first. */
export interface RecentWindow {
  /** "0.10.x" */
  readonly line: string
  readonly releases: readonly ChangelogRelease[]
}

/** The releases whose heading is dated, newest first: Unreleased and undated headings left out. */
export function datedReleases(releases: readonly ChangelogRelease[]): ChangelogRelease[]

export function recentWindow(releases: readonly ChangelogRelease[], entries: readonly LabelEntry[]): RecentWindow | null

export function recentLabel(window: RecentWindow | null, entry: LabelEntry): RecentLabel | null

export function releaseLabels(releases: readonly ChangelogRelease[], version: string, entries: readonly LabelEntry[]): { readonly name: string; readonly label: RecentLabel }[]

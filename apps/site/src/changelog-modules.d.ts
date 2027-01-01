// What the pages take from CHANGELOG.md, served at build time by apps/site/changelog-modules.ts.
declare module 'virtual:brickyard/latest-release' {
  const latest: {
    /** "0.9.2" */
    readonly version: string
    /** The date in its changelog heading, YYYY-MM-DD. */
    readonly date: string
    /** Its entry on the changelog page: /changelog/#<the heading's id>. */
    readonly href: string
  }
  export default latest
}

declare module 'virtual:brickyard/component-changes' {
  /** One component's changes in one release, as its page lists them. */
  export interface ReleaseChanges {
    /** "Unreleased", or the release's version ("0.9.2"). */
    readonly version: string
    /** The release's heading id on /changelog/. */
    readonly id: string
    /** The bold leads of the bullets that name the component, as written (code spans keep their backticks). */
    readonly leads: readonly string[]
  }
  /** Every component in index.json, by name, with its recent changes, newest first; empty for one no bullet names. */
  const changes: Readonly<Record<string, readonly ReleaseChanges[]>>
  export default changes
}

declare module 'virtual:brickyard/recent-labels' {
  /** The New and Updated labels over the window: every dated release in the newest minor line that changed a component. */
  const recent: {
    /** The window's minor line: "0.10.x". */
    readonly line: string
    /** The window's newest release: "0.10.1". */
    readonly version: string
    /** The window's newest release on the changelog page: /changelog/#<the heading's id>. */
    readonly href: string
    /** Each labelled component, by name; a component with neither label is not here. */
    readonly labels: Readonly<Record<string, 'new' | 'updated'>>
  }
  export default recent
}

declare module 'virtual:brickyard/release-summaries' {
  /** One dated release's summary on /changelog/. */
  export interface ReleaseSummary {
    /** The components it touched, New first, then by name; empty when it touched none. */
    readonly components: readonly { readonly name: string; readonly label: 'new' | 'updated' }[]
    /** When it touched no component, the bold leads of its bullets as written; otherwise empty. */
    readonly leads: readonly string[]
  }
  /** Every dated release's summary, by its heading id on /changelog/. */
  const summaries: Readonly<Record<string, ReleaseSummary>>
  export default summaries
}

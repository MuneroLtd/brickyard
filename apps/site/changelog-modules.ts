// What the site's pages take from CHANGELOG.md, read at build time through the one CHANGELOG reader
// (scripts/changelog.mjs) and handed to the pages as small virtual modules, so no page ships the changelog itself:
//
//   virtual:brickyard/latest-release     the landing page's "What's new" line: the newest dated release
//   virtual:brickyard/component-changes  each component page's "Recent changes": per component, the
//                                        releases with a bullet led by its name, and those leads
//   virtual:brickyard/recent-labels      the New and Updated labels on /components/ and the side list:
//                                        the window's line, its newest release's link, and names with their label
//   virtual:brickyard/release-summaries  the line at the top of each release on /changelog/: the
//                                        components it touched with their labels, or its bullet leads when none
//
// Every link goes to the release's heading on /changelog/ by the id the docs build gives that heading (docs/build.ts, the
// changelog page's own tree), so a link lands on the entry the page shows; a release the page has no heading for fails
// the build.
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { changelogReleases, changesFor, datedReleases, latestRelease, leadAlone, recentLabel, recentWindow, releaseLabels, type ChangelogRelease, type LabelEntry, type RecentLabel } from '../../scripts/changelog.mjs'
import { buildDocs } from './src/docs/build'

export const LATEST_RELEASE = 'virtual:brickyard/latest-release'
export const COMPONENT_CHANGES = 'virtual:brickyard/component-changes'
export const RECENT_LABELS = 'virtual:brickyard/recent-labels'
export const RELEASE_SUMMARIES = 'virtual:brickyard/release-summaries'

/** One component's changes in one release, as its page lists them. */
export interface ReleaseChanges {
  readonly version: string
  /** The release's heading id on /changelog/. */
  readonly id: string
  readonly leads: readonly string[]
}

/** The changelog page's heading id for each release heading, by the heading's text. */
function releaseIds(root: string): ReadonlyMap<string, string> {
  const changelog = buildDocs(root).get('changelog')
  if (!changelog) throw new Error('the docs build made no changelog tree (docs/sources.ts CHANGELOG_SOURCE)')
  return new Map(changelog.toc.map((h) => [h.label, h.id]))
}

function idOf(ids: ReadonlyMap<string, string>, heading: string): string {
  const id = ids.get(heading)
  if (id === undefined) throw new Error(`CHANGELOG.md: the changelog page has no heading "## ${heading}" to link to`)
  return id
}

/** The newest release as the landing page shows it; the build fails when the changelog names none. */
export function readLatestRelease(root: string): { readonly version: string; readonly date: string; readonly href: string } {
  const latest = latestRelease(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'))
  if (!latest) throw new Error('CHANGELOG.md names no release as "## <version> (<YYYY-MM-DD>)": the landing page has no What\'s new line')
  return { version: latest.version, date: latest.date, href: `/changelog/#${idOf(releaseIds(root), latest.heading)}` }
}

/** Every component in index.json with its recent changes (an empty list for one no bullet names), in index.json's order. */
export function readComponentChanges(root: string): Record<string, readonly ReleaseChanges[]> {
  const releases = changelogReleases(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'))
  const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8')) as { readonly components: readonly { readonly name: string }[] }
  const ids = releaseIds(root)
  return Object.fromEntries(
    index.components.map((c) => [c.name, changesFor(releases, c.name).map((r) => ({ version: r.version, id: idOf(ids, r.heading), leads: r.leads }))]),
  )
}

function readReleases(root: string): ChangelogRelease[] {
  return changelogReleases(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'))
}

function readEntries(root: string): readonly LabelEntry[] {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8')) as { readonly components: readonly LabelEntry[] }
  return index.components.map((c) => ({ name: c.name, addedIn: c.addedIn }))
}

/** The labels on /components/ and the side list; the build fails when the changelog names no dated release. */
export function readRecentLabels(root: string): { readonly line: string; readonly version: string; readonly href: string; readonly labels: Record<string, RecentLabel> } {
  const releases = readReleases(root)
  const entries = readEntries(root)
  const window = recentWindow(releases, entries)
  const newest = window?.releases[0]
  if (!window || !newest) throw new Error('CHANGELOG.md names no release as "## <version> (<YYYY-MM-DD>)": the component index has no New or Updated window')
  const labels: Record<string, RecentLabel> = {}
  for (const entry of entries) {
    const label = recentLabel(window, entry)
    if (label) labels[entry.name] = label
  }
  return { line: window.line, version: newest.version, href: `/changelog/#${idOf(releaseIds(root), newest.heading)}`, labels }
}

/** One dated release's summary on /changelog/: the components it touched, or (none) the bold leads of its bullets. */
export interface ReleaseSummary {
  readonly components: readonly { readonly name: string; readonly label: RecentLabel }[]
  readonly leads: readonly string[]
}

/** Every dated release's summary, by its heading id on /changelog/. Unreleased is not a release and has none. */
export function readReleaseSummaries(root: string): Record<string, ReleaseSummary> {
  const releases = readReleases(root)
  const entries = readEntries(root)
  const ids = releaseIds(root)
  return Object.fromEntries(
    datedReleases(releases).map((r) => {
      const components = releaseLabels(releases, r.version, entries)
      const leads = components.length ? [] : r.bullets.flatMap((b) => (b.lead === null ? [] : [leadAlone(b.lead)]))
      return [idOf(ids, r.heading), { components, leads }]
    }),
  )
}

/** Serves the modules to the site's build, its dev server and the tests. */
export function changelogModules(root: string): Plugin {
  const watched = [path.join(root, 'CHANGELOG.md'), path.join(root, 'index.json')]
  const modules: Record<string, () => unknown> = {
    [LATEST_RELEASE]: () => readLatestRelease(root),
    [COMPONENT_CHANGES]: () => readComponentChanges(root),
    [RECENT_LABELS]: () => readRecentLabels(root),
    [RELEASE_SUMMARIES]: () => readReleaseSummaries(root),
  }
  return {
    name: 'brickyard-changelog-modules',
    resolveId: (id) => (id in modules ? `\0${id}` : undefined),
    load(id) {
      const read = id.startsWith('\0') ? modules[id.slice(1)] : undefined
      if (!read) return undefined
      for (const file of watched) this.addWatchFile(file)
      return `export default ${JSON.stringify(read())}`
    },
  }
}

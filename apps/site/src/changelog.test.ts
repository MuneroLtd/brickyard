// @vitest-environment node
// What the pages take from CHANGELOG.md (apps/site/changelog-modules.ts, through the
// one reader scripts/changelog.mjs). Each component page's "Recent changes" and the landing page's "What's new" link a
// release by the id the changelog page gives its heading, so every link lands on a heading the page shows.
// The New and Updated labels (recentLabel over the newest minor line, releaseLabels
// over one release), over a fixture CHANGELOG.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import changes from 'virtual:brickyard/component-changes'
import latest from 'virtual:brickyard/latest-release'
import recent from 'virtual:brickyard/recent-labels'
import summaries from 'virtual:brickyard/release-summaries'
import { changelogReleases, recentLabel, recentWindow, releaseLabels } from '../../../scripts/changelog.mjs'
import { readComponentChanges, readLatestRelease, readRecentLabels, readReleaseSummaries } from '../changelog-modules'
import { buildDocs } from './docs/build'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const page = buildDocs(ROOT).get('changelog')
const RELEASE_IDS = new Set(page?.toc.map((h) => h.id))

describe('virtual:brickyard/component-changes', () => {
  it('is what the build reads: every component in index.json, in its order', () => {
    expect(changes).toEqual(readComponentChanges(ROOT))
    expect(Object.keys(changes)).toEqual(index.components.map((c) => c.name))
  })

  it("links each release by the id of its heading on the changelog page", () => {
    const linked = Object.values(changes).flatMap((list) => list.map((r) => r.id))
    expect(linked.length).toBeGreaterThan(0)
    for (const id of linked) expect(RELEASE_IDS, id).toContain(id)
  })

  it('takes a component its bullets, newest first: Disclosure was added in 0.10.0', () => {
    const disclosure = changes.Disclosure ?? []
    expect(disclosure.map((r) => r.version)).toContain('0.10.0')
    for (const r of disclosure) for (const lead of r.leads) expect(lead.startsWith('Disclosure')).toBe(true)
  })

  it('ships leads only, never the changelog text: a few kilobytes for every component together', () => {
    expect(JSON.stringify(changes).length).toBeLessThan(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').length / 4)
  })
})

describe('virtual:brickyard/recent-labels and virtual:brickyard/release-summaries', () => {
  it('are what the build reads, every summary keyed by a release heading id on the changelog page', () => {
    expect(recent).toEqual(readRecentLabels(ROOT))
    expect(summaries).toEqual(readReleaseSummaries(ROOT))
    for (const id of Object.keys(summaries)) expect(RELEASE_IDS, id).toContain(id)
    expect(RELEASE_IDS).toContain(recent.href.replace('/changelog/#', ''))
  })

  it('ship names and words only: the label map holds no changelog text', () => {
    expect(Object.values(recent.labels).every((l) => l === 'new' || l === 'updated')).toBe(true)
    expect(JSON.stringify(recent).length).toBeLessThan(2_000)
  })

  it('give 0.10.0 Disclosure and StepList as New, and 0.10.1 no component and its one bullet lead', () => {
    expect(summaries['0100-2026-12-17']?.components.slice(0, 2)).toEqual([
      { name: 'Disclosure', label: 'new' },
      { name: 'StepList', label: 'new' },
    ])
    expect(summaries['0101-2026-12-18']).toEqual({ components: [], leads: ['Five named colour primitives in the Munero theme'] })
  })

  it('end no lead on the punctuation before its text, which is not shown', () => {
    for (const s of Object.values(summaries)) for (const lead of s.leads) expect(lead).not.toMatch(/[\s:,;]$/)
  })
})

describe('virtual:brickyard/latest-release', () => {
  it('is the newest dated release, linked to its heading on the changelog page', () => {
    expect(latest).toEqual(readLatestRelease(ROOT))
    expect(RELEASE_IDS).toContain(latest.href.replace('/changelog/#', ''))
  })
})

// Unreleased, 0.2.1, 0.2.0, 0.1.1 and 0.1.0: the window is 0.2.x (0.2.1 and 0.2.0).
const FIXTURE = changelogReleases(`# Changelog

## Unreleased

- **Charlie: coming soon** (x).

## 0.2.1 (2026-02-02)

- **Alpha: a fix** (x).
- **ButtonGroup: wraps** (x).

## 0.2.0 (2026-02-01)

### Added

- **Alpha: a new component** (x).
- **Bravo: a new prop** (x).
- **RadioGroup and Tag: both changed**, led by RadioGroup.

## 0.1.1 (2026-01-02)

- **Charlie: an old fix** (x).

## 0.1.0 (2026-01-01)

- **Bravo, Button, Charlie, Tag, RadioGroup, ButtonGroup: first release** (x).
`)

const ENTRIES = [
  { name: 'Alpha', addedIn: '0.2.0' },
  { name: 'Bravo', addedIn: '0.1.0' },
  { name: 'Button', addedIn: '0.1.0' },
  { name: 'ButtonGroup', addedIn: '0.1.0' },
  { name: 'Charlie', addedIn: '0.1.0' },
  { name: 'RadioGroup', addedIn: '0.1.0' },
  { name: 'Tag', addedIn: '0.1.0' },
]
const label = (name: string) => recentLabel(recentWindow(FIXTURE, ENTRIES), ENTRIES.find((e) => e.name === name) ?? { name, addedIn: '' })

describe('recentLabel', () => {
  it('looks at every dated release in the newest minor line, Unreleased and older lines left out', () => {
    expect(recentWindow(FIXTURE, ENTRIES)).toEqual({ line: '0.2.x', releases: FIXTURE.filter((r) => r.version === '0.2.1' || r.version === '0.2.0') })
    expect(recentWindow(changelogReleases('# Changelog\n\n## Unreleased\n\n- **Alpha** x\n'), ENTRIES)).toBeNull()
    expect(recentLabel(null, { name: 'Alpha', addedIn: '0.2.0' })).toBeNull()
  })

  it('passes over a newer line that touched no component, and keeps the newest line when none touched any', () => {
    const release = (version: string, lead: string) => `## ${version} (2026-03-01)\n\n- **${lead}:** x.\n\n`
    const quiet = changelogReleases(`# Changelog\n\n${release('1.0.0', 'Stable components')}${release('0.2.1', 'Alpha')}${release('0.1.0', 'Bravo')}`)
    const window = recentWindow(quiet, ENTRIES)
    expect(window?.line).toBe('0.2.x')
    expect(recentLabel(window, { name: 'Alpha', addedIn: '0.1.0' })).toBe('updated')
    expect(recentWindow(changelogReleases(`# Changelog\n\n${release('1.0.0', 'Licence')}${release('0.3.1', 'Docs')}`), ENTRIES)?.line).toBe('1.0.x')
  })

  it('is New when added in the window, even with a bullet there too: New wins over Updated', () => {
    expect(label('Alpha')).toBe('new')
  })

  it('is Updated when added before the window and led by a bullet in it', () => {
    expect(label('Bravo')).toBe('updated')
    expect(label('ButtonGroup')).toBe('updated')
  })

  it('is nothing when its only bullets are in Unreleased or an older line', () => {
    expect(label('Charlie')).toBeNull()
  })

  it('never takes a bullet led by a longer name ("ButtonGroup" is not Button), and a bullet led by two names counts for the first', () => {
    expect(label('Button')).toBeNull()
    expect(label('RadioGroup')).toBe('updated')
    expect(label('Tag')).toBeNull()
  })
})

describe('releaseLabels', () => {
  it('labels one release alone: New for a component added in it, Updated for one its bullets lead, New first then by name', () => {
    expect(releaseLabels(FIXTURE, '0.2.0', ENTRIES)).toEqual([
      { name: 'Alpha', label: 'new' },
      { name: 'Bravo', label: 'updated' },
      { name: 'RadioGroup', label: 'updated' },
    ])
  })

  it('gives nothing to a component only in another release, and nothing for a release it does not name', () => {
    expect(releaseLabels(FIXTURE, '0.2.0', ENTRIES).map((l) => l.name)).not.toContain('ButtonGroup')
    expect(releaseLabels(FIXTURE, '0.2.1', ENTRIES)).toEqual([
      { name: 'Alpha', label: 'updated' },
      { name: 'ButtonGroup', label: 'updated' },
    ])
    expect(releaseLabels(FIXTURE, '9.9.9', ENTRIES)).toEqual([])
  })
})

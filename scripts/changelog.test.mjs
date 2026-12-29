// The one CHANGELOG.md reader (scripts/changelog.mjs): release.mjs takes a version's notes from it, the site's landing
// page takes its dated "What's new" line from it, and each component page its "Recent changes":
// the bullets led by its bold name, under the release each sits in. A page lists only those leads,
// so no lead in the shipped CHANGELOG.md may be a component's name alone.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { changelogReleases, changelogSection, changesFor, latestRelease, leadAlone } from './changelog.mjs'

const CHANGELOG = '# Changelog\n\nIntro.\n\n## Unreleased\n\n- Coming.\n\n## 0.7.0 (2026-12-01)\n\nNew things.\n\n### Added\n\n- A prop.\n\n## 0.6.1 (2026-11-30)\n\nOld fix.\n'

describe('changelogSection', () => {
  it("returns one version's section up to the next heading, and null when absent", () => {
    expect(changelogSection(CHANGELOG, '0.7.0')).toBe('New things.\n\n### Added\n\n- A prop.')
    expect(changelogSection(CHANGELOG, '0.6.1')).toBe('Old fix.')
    expect(changelogSection(CHANGELOG, '0.7')).toBeNull()
    expect(changelogSection(CHANGELOG, '0.5.0')).toBeNull()
  })
})

describe('latestRelease', () => {
  it('is the first released version, with the date in its heading and its notes; Unreleased is skipped', () => {
    expect(latestRelease(CHANGELOG)).toEqual({ version: '0.7.0', date: '2026-12-01', heading: '0.7.0 (2026-12-01)', notes: 'New things.\n\n### Added\n\n- A prop.' })
  })

  it('is null when no heading names a dated release', () => {
    expect(latestRelease('# Changelog\n\n## Unreleased\n\n- Coming.\n')).toBeNull()
    expect(latestRelease('# Changelog\n\n## 0.7.0\n\nNo date.\n')).toBeNull()
  })

  it("reads this repository's CHANGELOG.md: the newest release is the package version", () => {
    const pkg = JSON.parse(readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf8'))
    const latest = latestRelease(readFileSync(path.join(import.meta.dirname, '../CHANGELOG.md'), 'utf8'))
    expect(latest?.version).toBe(pkg.version)
    expect(latest?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

const RELEASES = `# Changelog

Every release names each changed prop.

## Unreleased

### Added

- **Tag: a link pill**. New prop \`href\`, the pill is a link,
  and the text goes on.
- **TagGroup: focus after the last tag**.
- **Nothing: a component that does not exist** (x).

## 0.9.2 (2026-12-03)

### Fixed

- **Tag** keeps its dot. A plain bullet follows.
- A bullet with no bold lead names **Tag** later on.
- **RadioGroup and Tag: both changed**, led by RadioGroup.
- **\`Tag\` in code** is not led by the name.
`

describe('changelogReleases', () => {
  it('reads each release heading and the bold lead of every bullet under it, joining wrapped lines', () => {
    const releases = changelogReleases(RELEASES)
    expect(releases.map((r) => [r.heading, r.version])).toEqual([
      ['Unreleased', 'Unreleased'],
      ['0.9.2 (2026-12-03)', '0.9.2'],
    ])
    expect(releases[0]?.bullets.map((b) => b.lead)).toEqual(['Tag: a link pill', 'TagGroup: focus after the last tag', 'Nothing: a component that does not exist'])
    expect(releases[1]?.bullets.map((b) => b.lead)).toEqual(['Tag', null, 'RadioGroup and Tag: both changed', '`Tag` in code'])
  })
})

describe('changesFor', () => {
  const releases = changelogReleases(RELEASES)

  it('takes the bullets whose bold lead starts with the name as a whole word, newest first, under their release', () => {
    expect(changesFor(releases, 'Tag')).toEqual([
      { heading: 'Unreleased', version: 'Unreleased', leads: ['Tag: a link pill'] },
      { heading: '0.9.2 (2026-12-03)', version: '0.9.2', leads: ['Tag'] },
    ])
  })

  it('never gives a bullet to a name that is only a prefix, a later word, or code', () => {
    expect(changesFor(releases, 'TagGroup')).toEqual([{ heading: 'Unreleased', version: 'Unreleased', leads: ['TagGroup: focus after the last tag'] }])
    expect(changesFor(releases, 'RadioGroup')).toEqual([{ heading: '0.9.2 (2026-12-03)', version: '0.9.2', leads: ['RadioGroup and Tag: both changed'] }])
    for (const name of ['Tag', 'TagGroup', 'RadioGroup']) expect(changesFor(releases, name).flatMap((r) => r.leads)).not.toContain('Nothing: a component that does not exist')
  })

  it('shows a lead alone without the punctuation that led into its text, and keeps the rest', () => {
    for (const lead of ['Guide:', 'Guide,', 'Guide;', 'Guide: ', 'Guide']) expect(leadAlone(lead)).toBe('Guide')
    expect(leadAlone('Tag: a link, and a pill.')).toBe('Tag: a link, and a pill.')
  })

  it('takes the colon off a lead that ends on one, since the text after it is not shown', () => {
    const led = changelogReleases('# Changelog\n\n## 0.9.3 (2026-12-04)\n\n- **Tag drops a late message:** the first one on a page waits.\n')
    expect(changesFor(led, 'Tag')).toEqual([{ heading: '0.9.3 (2026-12-04)', version: '0.9.3', leads: ['Tag drops a late message'] }])
  })

  it('gives nothing (not an error) to a component with no bullet', () => {
    expect(changesFor(releases, 'Slider')).toEqual([])
  })
})

// The leads that say nothing but a component's name ("**Slider**"): a component page's Recent changes would list the
// name and no change. A lead may start with the name, as changesFor needs, and must go on.
const bareNameLeads = (text, names) =>
  changelogReleases(text).flatMap((r) =>
    r.bullets.flatMap((b) => (b.lead !== null && names.has(b.lead.replace(/[\s:.,;]+$/, '')) ? [`${r.version}: **${b.lead}**`] : [])),
  )

describe('no bullet is led by a bare component name', () => {
  const index = JSON.parse(readFileSync(path.join(import.meta.dirname, '../index.json'), 'utf8'))
  const names = new Set(index.components.map((c) => c.name))

  it('finds a fixture bullet led by the name alone, and passes one led by the name and what changed', () => {
    const fixture = '## 0.9.0 (2026-12-03)\n\n- **Slider** (new component): a value set along a track.\n- **Slider:** a colon is no change.\n- **Slider: new component, a value set along a track** (x).\n- **Tag: a link pill** (y).\n'
    expect(bareNameLeads(fixture, names)).toEqual(['0.9.0: **Slider**', '0.9.0: **Slider:**'])
  })

  it("passes on this repository's CHANGELOG.md", () => {
    expect(bareNameLeads(readFileSync(path.join(import.meta.dirname, '../CHANGELOG.md'), 'utf8'), names)).toEqual([])
  })
})

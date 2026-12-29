// Every address the old one-page catalogue answered at /components/ lands on its new path.
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { oldUrlTarget, redirectScript } from './redirect'

const SLUGS = index.components.map((c) => c.name.toLowerCase())

describe('oldUrlTarget', () => {
  it('sends a component anchor to that component’s page', () => {
    expect(oldUrlTarget('', '#tag', SLUGS)).toBe('/components/tag/')
    expect(oldUrlTarget('?page=components', '#button', SLUGS)).toBe('/components/button/')
  })

  it('sends every component anchor to its own page', () => {
    for (const s of SLUGS) expect(oldUrlTarget('', `#${s}`, SLUGS)).toBe(`/components/${s}/`)
  })

  it('keeps the theme and scheme a review link asked for, and drops the old view', () => {
    expect(oldUrlTarget('?page=components&brand=harbour&theme=dark', '#tag', SLUGS)).toBe('/components/tag/?brand=harbour&theme=dark')
    expect(oldUrlTarget('?page=components&theme=dark', '', SLUGS)).toBe('/components/?theme=dark')
  })

  it('sends the catalogue’s other views to the catalogue, which keeps them', () => {
    expect(oldUrlTarget('?page=layout', '', SLUGS)).toBe('/catalogue/?page=layout')
    expect(oldUrlTarget('?page=dashboard', '', SLUGS)).toBe('/catalogue/?page=dashboard')
    expect(oldUrlTarget('?page=stress&dir=rtl', '', SLUGS)).toBe('/catalogue/?page=stress&dir=rtl')
    expect(oldUrlTarget('?page=shell&rail=compact', '', SLUGS)).toBe('/catalogue/?page=shell&rail=compact')
    expect(oldUrlTarget('?page=site&brand=harbour', '', SLUGS)).toBe('/catalogue/?page=site&brand=harbour')
  })

  it('sends a catalogue switch (test mode, stage width, density) to the catalogue, anchor and all', () => {
    expect(oldUrlTarget('?test', '', SLUGS)).toBe('/catalogue/?test=')
    expect(oldUrlTarget('?page=components&test&width=phone', '#togglegroup', SLUGS)).toBe('/catalogue/?page=components&test=&width=phone#togglegroup')
    expect(oldUrlTarget('?density=compact', '#tag', SLUGS)).toBe('/catalogue/?density=compact#tag')
  })

  it('leaves the new component index alone', () => {
    expect(oldUrlTarget('', '', SLUGS)).toBeNull()
    expect(oldUrlTarget('', '#top', SLUGS)).toBeNull()
    expect(oldUrlTarget('?theme=dark', '', SLUGS)).toBeNull()
  })

  it('treats an unknown view as the component index', () => {
    expect(oldUrlTarget('?page=nonsense', '', SLUGS)).toBe('/components/')
  })
})

describe('redirectScript', () => {
  /** Runs the inline script against a stand-in window and returns what it did, in order. */
  function steps(search: string, hash: string): readonly string[] {
    const did: string[] = []
    const location = { search, hash, replace: (to: string) => did.push(to) }
    const window = { stop: () => did.push('stop') }
    const body = redirectScript(SLUGS).replace(/^<script>|<\/script>$/g, '')
    new Function('location', 'window', body)(location, window)
    return did
  }

  it('is one inline script that runs the same mapping in the page', () => {
    expect(redirectScript(SLUGS)).toMatch(/^<script>[\s\S]+<\/script>$/)
    expect(steps('', '#tag').at(-1)).toBe('/components/tag/')
    expect(steps('?page=layout', '').at(-1)).toBe('/catalogue/?page=layout')
  })

  it("stops the old page's own loads before it moves on, and leaves the component index alone", () => {
    expect(steps('', '#tag')).toEqual(['stop', '/components/tag/'])
    expect(steps('', '')).toEqual([])
  })

  it('cannot be closed early by a slug', () => {
    expect(redirectScript(['</script><b>'])).not.toContain('</script><b>')
  })
})

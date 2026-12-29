/// <reference types="@testing-library/jest-dom/vitest" />
// The changelog page: each dated release opens with one line of what it touched, from the build
// (virtual:brickyard/release-summaries): its components as links to their pages, each with a New or Updated Tag, New
// first; or "No component changed" and its bullets' bold leads as plain text. The heading keeps its id and the notes
// follow unchanged. Axe over the whole page is DocPage.test.tsx's.
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import summaries from 'virtual:brickyard/release-summaries'
import { matchRoute } from '../routes'
import { SiteApp } from '../SiteApp'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('../search/SearchDrawer')

async function renderChangelog() {
  const route = matchRoute('/changelog/')
  const page = await route.load()
  return render(<SiteApp route={route}>{page}</SiteApp>)
}

/** The summary right after a release's heading, or null when the heading has none. */
function summaryAfter(id: string): HTMLElement | null {
  const heading = document.getElementById(id)
  expect(heading?.tagName, id).toBe('H2')
  const next = heading?.nextElementSibling
  return next instanceof HTMLElement && next.dataset.testid === 'changelog.summary' ? next : null
}

describe('each release on /changelog/ opens with its components', () => {
  it('0.10.0 lists its components, each a link to its page with its Tag, New first (Disclosure and StepList New)', async () => {
    await renderChangelog()
    const summary = summaryAfter('0100-2026-12-17')
    expect(summary?.tagName).toBe('UL')
    const items = within(summary as HTMLElement).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual(summaries['0100-2026-12-17']?.components.map((c) => `${c.name} component ${c.label === 'new' ? 'New' : 'Updated'}`))
    expect(items.slice(0, 2).map((li) => li.textContent)).toEqual(['Disclosure component New', 'StepList component New'])
    for (const li of items) {
      const link = within(li).getByRole('link')
      // named "<Name> component" (the second word visually hidden), never the bare name: "Link" alone says nothing (WCAG 2.4.9)
      expect(link.textContent).toMatch(/^\S+ component$/)
      expect(link).toHaveAttribute('href', `/components/${(link.textContent ?? '').split(' ')[0]?.toLowerCase()}/`)
      // the Tag sits beside the link, never inside it or a link of its own
      expect(li.querySelector('[data-tone]')?.closest('a')).toBeNull()
    }
  })

  it('0.10.1 says "No component changed" and gives its bullet lead as plain text', async () => {
    await renderChangelog()
    const summary = summaryAfter('0101-2026-12-18')
    expect(summary?.tagName).toBe('P')
    expect(summary?.textContent).toBe('No component changed · Five named colour primitives in the Munero theme')
    expect(within(summary as HTMLElement).queryByRole('link')).toBeNull()
  })

  it("gives every dated release a summary and Unreleased none, and the release's notes follow unchanged", async () => {
    await renderChangelog()
    // Right after a release the changelog has no Unreleased section; when it has one, it carries no summary.
    if (document.getElementById('unreleased')) expect(summaryAfter('unreleased')).toBeNull()
    for (const id of Object.keys(summaries)) expect(summaryAfter(id), id).not.toBeNull()
    expect(screen.getAllByTestId('changelog.summary')).toHaveLength(Object.keys(summaries).length)
    expect(summaryAfter('0101-2026-12-18')?.nextElementSibling?.textContent).toBe('This release names five colour primitives in the Munero theme. Nothing on screen changes.')
  })
})

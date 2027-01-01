/// <reference types="@testing-library/jest-dom/vitest" />
// The component index (/components/): each component new or updated in the newest minor line shows the
// word as a Tag beside its name, every other one shows none, the intro names the window and links its newest
// release on /changelog/, and axe reports no violation. The labels are the build's (virtual:brickyard/recent-labels),
// pinned here to recentLabel over the shipped CHANGELOG.md and index.json.
import fs from 'node:fs'
import path from 'node:path'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import latest from 'virtual:brickyard/latest-release'
import recent from 'virtual:brickyard/recent-labels'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { changelogReleases, datedReleases, recentLabel, recentWindow } from '../../../../scripts/changelog.mjs'
import { PREVIEWS } from '../previews'
import { WORDS } from '../words'
import { ComponentIndex, families } from './ComponentIndex'

const ROOT = path.resolve(import.meta.dirname, '../../../..')
const RELEASES = changelogReleases(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'))
const WINDOW = recentWindow(RELEASES, index.components)
const WORD = { new: 'New', updated: 'Updated' } as const

function renderIndex() {
  return render(
    <BrickyardProvider>
      <ComponentIndex previews={PREVIEWS} />
    </BrickyardProvider>,
  )
}

describe('the component index labels', () => {
  it("carries recentLabel's answer for every component, and only the labelled ones", () => {
    const expected = Object.fromEntries(index.components.flatMap((c) => {
      const label = recentLabel(WINDOW, c)
      return label ? [[c.name, label]] : []
    }))
    expect(recent.labels).toEqual(expected)
    expect(Object.keys(recent.labels).length).toBeGreaterThan(0)
    expect(Object.keys(recent.labels).length).toBeLessThan(index.components.length)
  })

  it('shows the word as a Tag beside the name of each labelled component, and none beside any other', () => {
    renderIndex()
    const tiles = screen.getAllByTestId('components.tile')
    expect(tiles).toHaveLength(index.components.length)
    for (const tile of tiles) {
      const link = within(tile).getByTestId('components.tile.link')
      const name = (link.textContent ?? '').replace(' component', '')
      const label = recent.labels[name]
      const tag = within(tile).queryByTestId('components.tile.recent')
      expect(tag?.textContent, name).toBe(label ? WORD[label] : undefined)
      expect(link).toHaveAttribute('href', `/components/${name.toLowerCase()}/`)
    }
  })

  it('names the newest release in the intro, whichever release last changed a component', () => {
    renderIndex()
    expect(latest.version).toBe(datedReleases(RELEASES)[0]?.version)
    expect(screen.getByTestId('components.version')).toHaveTextContent(`${index.components.length} components in Brickyard ${latest.version}.`)
  })

  it("names the window in the intro and links that line's newest release on the changelog", () => {
    renderIndex()
    const intro = screen.getByTestId('components.recent')
    expect(intro).toHaveTextContent(`marked New or Updated last changed in ${WINDOW?.line.replace('.x', '') ?? ''}.`)
    const link = within(intro).getByRole('link')
    expect(link).toHaveAttribute('href', recent.href)
    expect(recent.href).toMatch(new RegExp(`^/changelog/#${(WINDOW?.releases[0]?.version ?? 'x').replace(/\./g, '')}-`))
  })

  it('has no axe violations', async () => {
    const { container } = renderIndex()
    await expectNoAxeViolations(container)
  }, 60_000)
})

describe('the component index', () => {
  it('has a few words for every component, and for nothing else', () => {
    expect(Object.keys(WORDS).sort()).toEqual(index.components.map((c) => c.name).sort())
    // two lines of a tile on a phone
    for (const [name, words] of Object.entries(WORDS)) expect(words.length, name).toBeLessThanOrEqual(52)
  })

  it('has a place in its order for every family', () => {
    const names = index.components.map((c) => c.family)
    expect(families([...names, 'Later']).at(-1)).toBe('Later')
    expect(families(names)).toEqual(['Actions', 'Form controls', 'Content', 'Navigation', 'Overlays', 'Feedback', 'Labels', 'Layout', 'Widgets', 'Foundations'])
  })

  it('keeps every picture out of the tab order and unread', () => {
    renderIndex()
    for (const tile of screen.getAllByTestId('components.tile')) {
      const picture = tile.firstElementChild
      expect(picture).toHaveAttribute('inert')
      expect(picture).toHaveAttribute('aria-hidden', 'true')
      expect(picture?.childElementCount).toBeGreaterThan(0)
    }
  })

  it('filters by name, family and words, hiding tiles and never removing one', async () => {
    const user = userEvent.setup()
    renderIndex()
    const all = screen.getAllByTestId('components.tile').length
    await user.type(screen.getByRole('searchbox', { name: 'Filter components' }), 'dashboard')
    const visible = () => screen.getAllByTestId('components.tile').filter((t) => !t.hidden).map((t) => within(t).getByTestId('components.tile.link').textContent)
    expect(visible()).toEqual(['Widget component', 'WidgetGrid component'])
    expect(screen.getAllByTestId('components.tile')).toHaveLength(all)
    expect(screen.getByTestId('components.count')).toHaveTextContent(`2 of ${all} components`)
    expect(within(screen.getByRole('navigation', { name: 'Families' })).getAllByRole('link').map((a) => a.textContent)).toEqual(['Widgets'])
    await user.type(screen.getByRole('searchbox', { name: 'Filter components' }), 'zz')
    expect(visible()).toEqual([])
    expect(screen.getByTestId('components.none')).toHaveTextContent('No component matches “dashboardzz”.')
    expect(screen.queryByRole('navigation', { name: 'Families' })).toBeNull()
  })

  /** What the filter leaves, in the page's order: each name with its words. */
  async function filterBy(text: string) {
    const user = userEvent.setup()
    renderIndex()
    await user.type(screen.getByRole('searchbox', { name: 'Filter components' }), text)
    return screen.getAllByTestId('components.tile').filter((t) => !t.hidden && !t.closest('section')?.hidden).map((t) => [within(t).getByTestId('components.tile.link').textContent?.replace(' component', ''), t.querySelector('p:last-child')?.textContent])
  }

  it('finds a component by another name, and says which', async () => {
    expect(await filterBy('modal')).toEqual([['Dialog', `Also called “modal”. ${WORDS.Dialog ?? ''}`]])
  })

  it('puts a match by name before the others, and keeps every picture', async () => {
    const found = await filterBy('tab')
    expect(found.map(([name]) => name).slice(0, 3).sort()).toEqual(['DataTable', 'Table', 'Tabs'])
    expect(found.map(([name]) => name)).toContain('AppNav')
    for (const tile of screen.getAllByTestId('components.tile')) expect(tile.querySelector('[inert]')?.childElementCount).toBeGreaterThan(0)
  })

  it('says what there is no component for, with what does its job', async () => {
    expect((await filterBy('chart')).map(([name]) => name)).toEqual(['Meter'])
    const answer = screen.getByTestId('components.absent')
    expect(answer).toHaveTextContent('Brickyard has no charts')
    expect(within(answer).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/components/meter/'])
  })

  it('says it plainly where nothing does the job', async () => {
    expect(await filterBy('carousel')).toEqual([])
    const none = screen.getByTestId('components.none')
    await waitFor(() => expect(within(none).getByRole('status')).toHaveTextContent('Brickyard has no carousel.'))
    expect(none).toHaveTextContent('A component is added when an app needs it. How to ask for one')
    expect(within(none).getByRole('link', { name: 'How to ask for one' })).toHaveAttribute('href', '/docs/contributing/')
  })
})

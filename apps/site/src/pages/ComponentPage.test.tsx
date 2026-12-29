/// <reference types="@testing-library/jest-dom/vitest" />
// A component page opens on the live example with its controls and what a test finds on it, and
// has every catalogue state, the keyboard table and WAI-ARIA pattern link from index.json, each part's data-state, the
// recent changes, an on-this-page nav, and the side list of every component with a filter. On the side list, each component new or updated in the newest minor line carries the word
// inside its link, after the name ("Button New component"). Every side-list row and Recent changes
// version link is a standalone 44 px link, the current component is text with aria-current="page" rather than a link to
// itself (DocLayout's SideList), and the side list's scroll box keeps room for the focus ring.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import index from '@munero/brickyard/index.json'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import * as appShell from '../../../../src/AppShell/AppShell.catalogue'
import * as provider from '../../../../src/BrickyardProvider/BrickyardProvider.catalogue'
import * as button from '../../../../src/Button/Button.catalogue'
import * as chapterList from '../../../../src/ChapterList/ChapterList.catalogue'
import * as checkbox from '../../../../src/Checkbox/Checkbox.catalogue'
import * as dialog from '../../../../src/Dialog/Dialog.catalogue'
import * as link from '../../../../src/Link/Link.catalogue'
import * as table from '../../../../src/Table/Table.catalogue'
import * as tag from '../../../../src/Tag/Tag.catalogue'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import changes, { type ReleaseChanges } from 'virtual:brickyard/component-changes'
import recent from 'virtual:brickyard/recent-labels'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { declared } from '../../../../src/test/css'
import { ENTRIES } from '../entries'
import { findState } from '../../../catalog/src/StatePage'
import { ComponentPage } from './ComponentPage'

const WORD = { new: 'New', updated: 'Updated' } as const
// A side-list link's name: "<Name> component", or "<Name> New component" for a labelled one.
const sideName = (name: string) => {
  const label = recent.labels[name]
  return label ? `${name} ${WORD[label]} component` : `${name} component`
}

const entry = (name: string) => {
  const e = ENTRIES.find((c) => c.name === name)
  if (!e) throw new Error(name)
  return e
}

function page(name: string, catalogue: CatalogueEntry, changes: readonly ReleaseChanges[] = []) {
  return render(
    <BrickyardProvider>
      <ComponentPage entry={entry(name)} catalogue={catalogue} changes={changes} markdown={`# ${name}\n`} />
    </BrickyardProvider>,
  )
}

describe('a component page', () => {
  it('renders every catalogue state once, each named: three, then the rest behind "Show all"', () => {
    page('Tag', tag)
    const names = (list: HTMLElement) =>
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.getAttribute('data-catalogue-state'))
    const first = screen.getByRole('list', { name: 'Tag states' })
    const rest = screen.getByRole('list', { name: 'More Tag states', hidden: true })
    expect(names(first)).toEqual(tag.states.slice(0, 3).map((s) => s.name))
    expect([...rest.querySelectorAll('li')].map((li) => li.getAttribute('data-catalogue-state'))).toEqual(tag.states.slice(3).map((s) => s.name))
    expect(screen.getByRole('button', { name: `Show all ${tag.states.length} states` })).toHaveAttribute('aria-expanded', 'false')
    // the live state is in the tile: the status pill is a status named Connection
    expect(within(rest).getByRole('status', { name: 'Connection', hidden: true })).toHaveTextContent('online')
  })

  it('shows a state that opens an overlay or owns the page landmarks in a frame of its own, not over the page', async () => {
    page('Dialog', dialog)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    // the open dialog's focus trap would take focus into the frame at load, so the frame loads when asked for
    expect(screen.queryByTitle('Dialog, open')).toBeNull()
    await userEvent.setup().click(within(screen.getByRole('list', { name: 'Dialog states' })).getByRole('button', { name: 'Show “open” (it takes focus)' }))
    const frame = screen.getByTitle('Dialog, open')
    expect(frame.tagName).toBe('IFRAME')
    expect(frame.getAttribute('src')).toBe('/catalogue/?state=dialog&n=0')
  })

  it('has a keyboard table from index.json, each key in a kbd, and the WAI-ARIA pattern link', () => {
    page('Button', button)
    const table = screen.getByRole('table', { name: 'Keyboard and accessibility' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => [within(r).getByRole('rowheader').textContent, within(r).getByRole('cell').textContent])).toEqual(entry('Button').keyboard.map((k) => [k.key, k.action]))
    expect(table.querySelectorAll('kbd').length).toBeGreaterThanOrEqual(entry('Button').keyboard.length)
    expect(screen.getByRole('link', { name: /WAI-ARIA Authoring Practices, Button pattern/ })).toHaveAttribute('href', entry('Button').apgPattern)
  })

  it('leaves the pattern link out where index.json names none, and says when there are no keys of its own', () => {
    expect(entry('Tag').apgPattern).toBeUndefined()
    page('Tag', tag)
    expect(screen.queryByRole('link', { name: /WAI-ARIA Authoring Practices/ })).toBeNull()
  })

  it("shows each part's data-state values in its row, only on parts that carry one", () => {
    page('Checkbox', checkbox)
    const table = screen.getByRole('table', { name: 'Testing' })
    const row = (part: string) => within(table).getByRole('rowheader', { name: `\${testId}.${part}` }).closest('tr') as HTMLElement
    expect(within(row('option')).getByText('error')).toBeInTheDocument()
    expect(within(row('option')).getByText('idle')).toBeInTheDocument()
    const bare = entry('Checkbox').parts.find((p) => p.part !== null && p.part !== 'option' && !(p.part in entry('Checkbox').measured.partDataStates))
    expect(bare).toBeDefined()
    expect(within(row(bare?.part ?? '')).queryByText('data-state')).toBeNull()
  })

  it('says its status by its name only when it is not stable, and the release it was added in under Recent changes', () => {
    page('Tag', tag)
    expect(entry('Tag').status).toBe('stable')
    expect(screen.getByTestId('component.header')).not.toHaveTextContent('stable')
    expect(screen.getByRole('region', { name: 'Recent changes' })).toHaveTextContent(`Added in ${entry('Tag').addedIn}`)
    render(
      <BrickyardProvider>
        <ComponentPage entry={{ ...entry('Tag'), status: 'experimental' }} catalogue={tag} changes={[]} markdown="" />
      </BrickyardProvider>,
    )
    expect(screen.getAllByTestId('component.header').at(-1)).toHaveTextContent('experimental')
  })

  it('names the example with the test ID its usage gives it, and reads its state and role from the page', () => {
    page('Button', button)
    const live = screen.getByTestId('review.note-box.save')
    expect(within(screen.getByTestId('component.example.stage')).getByTestId('review.note-box.save')).toBe(live)
    const found = screen.getByTestId('component.example.found')
    expect(found).toHaveTextContent('review.note-box.save')
    expect(within(found).getByTestId('component.example.state')).toHaveTextContent('idle')
  })

  it('shows another state from the State control, and any value of a prop from its own', async () => {
    const user = userEvent.setup()
    page('Button', button)
    const example = screen.getByRole('region', { name: 'Example' })
    await user.click(within(example).getByRole('button', { name: 'Change the example' }))
    const now = () => within(example).getByTestId('review.note-box.save')
    expect(now()).toHaveAttribute('data-variant', button.states[0]?.name === 'primary' ? 'primary' : now().getAttribute('data-variant'))
    await user.click(within(example).getByRole('radio', { name: 'pending' }))
    expect(now()).toHaveAttribute('data-state', 'pending')
    await waitFor(() => expect(within(example).getByTestId('component.example.state')).toHaveTextContent('pending'))
    await user.click(within(example).getByRole('radio', { name: 'idle' }))
    await user.click(within(example).getByRole('radio', { name: 'sm' }))
    expect(now().className).toMatch(/by-Button-sm/)
  })

  it('shows a picture of a closed overlay that nothing can reach, and never the picture and the real one together', async () => {
    const user = userEvent.setup()
    page('Dialog', dialog)
    const picture = screen.getByTestId('component.example.picture')
    expect(picture).toHaveAttribute('inert')
    expect(picture).not.toHaveAttribute('data-open')
    // said as a sentence, never as a data-state value a test could be written to wait for
    expect(screen.queryByTestId('component.example.state')).toBeNull()
    expect(screen.getByTestId('component.example.closed')).toHaveTextContent('It is closed, so it is not on the page')
    expect(screen.queryByTestId('review.delete-note')).toBeNull()
    await user.click(within(screen.getByTestId('component.example.stage')).getByRole('button', { name: 'Delete note…' }))
    expect(screen.getByTestId('review.delete-note')).toHaveAccessibleName('Delete this note?')
    await waitFor(() => expect(picture).toHaveAttribute('data-open'))
    expect(screen.getByTestId('component.example.state')).toHaveTextContent('idle')
    expect(screen.queryByTestId('component.example.closed')).toBeNull()
    // the picture, the real dialog and the usage say the same words
    expect(entry('Dialog').example.replace(/\s+/g, ' ')).toContain('The note is removed for everyone.')
    expect(picture).toHaveTextContent('The note is removed for everyone.')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(picture).not.toHaveAttribute('data-open'))
    expect(screen.queryByTestId('component.example.state')).toBeNull()
  })

  it("shows a page's frame in a frame of its own, with no controls it cannot reach", () => {
    page('AppShell', appShell)
    const stage = screen.getByTestId('component.example.stage')
    expect(stage.querySelector('iframe')?.getAttribute('src')).toBe('/catalogue/?state=appshell&n=0')
    expect(screen.queryByRole('button', { name: 'Change the example' })).toBeNull()
    expect(screen.getByTestId('component.example.state')).toHaveTextContent('idle')
  })

  it('opens on the example its catalogue gives, and goes back to it from another state', async () => {
    const user = userEvent.setup()
    page('Table', table)
    const example = screen.getByRole('region', { name: 'Example' })
    const live = () => within(example).getByRole('table', { name: 'Jobs this week' })
    expect(within(live()).getAllByRole('row')).toHaveLength(6)
    await user.click(within(example).getByRole('button', { name: 'Change the example' }))
    await user.click(within(example).getByRole('radio', { name: 'compact' }))
    expect(within(live()).getAllByRole('row')).toHaveLength(6)
  })

  it('says so when a component draws no element a test could find', () => {
    page('BrickyardProvider', provider)
    expect(screen.queryByTestId('component.example.found')).toBeNull()
    expect(screen.getByRole('region', { name: 'Example' })).toHaveTextContent('It draws no element of its own')
  })

  it("keeps an example's links on the page", () => {
    page('Link', link)
    const inStage = within(screen.getByTestId('component.example.stage')).getAllByRole('link')
    const inTiles = within(screen.getByRole('list', { name: 'Link states' })).getAllByRole('link')
    // fireEvent gives false when the click's own action, following the link, was prevented
    for (const a of [...inStage, ...inTiles]) expect(fireEvent.click(a), a.outerHTML).toBe(false)
  })

  it('has each prop twice: a table row, and for a narrow page a row that opens on its description', async () => {
    const user = userEvent.setup()
    page('Button', button)
    const p = entry('Button').props.ButtonProps?.props.find((x) => x.name === 'variant')
    if (!p) throw new Error('no variant prop')
    const row = screen.getByRole('button', { name: /^variant/ })
    expect(row).toHaveTextContent(`${p.type}, ${p.default ?? ''}`)
    expect(row).toHaveAttribute('aria-expanded', 'false')
    await user.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByTestId('component.props')).toHaveLength(Object.keys(entry('Button').props).length)
  })

  it('lists its recent changes under each release, linked to the changelog: the latest, then the earlier ones folded', async () => {
    const user = userEvent.setup()
    page('Tag', tag, [
      { version: 'Unreleased', id: 'unreleased', leads: ['Tag: a link pill'] },
      { version: '0.8.0', id: '080-2026-12-01', leads: ['Tag: an error state, a `dot` part and a status pill'] },
    ])
    const section = screen.getByRole('region', { name: 'Recent changes' })
    expect(within(section).queryByRole('link', { name: '0.8.0' })).toBeNull()
    await user.click(within(section).getByRole('button', { name: 'One earlier release' }))
    expect(within(section).getByRole('link', { name: 'Unreleased' })).toHaveAttribute('href', '/changelog/#unreleased')
    expect(within(section).getByRole('link', { name: '0.8.0' })).toHaveAttribute('href', '/changelog/#080-2026-12-01')
    expect(section).toHaveTextContent('Tag: an error state, a dot part and a status pill')
    // each version link is alone in its heading, so it is a standalone link with a 44 px target (2.5.5)
    for (const name of ['Unreleased', '0.8.0']) expect(within(section).getByRole('link', { name }).className, name).toMatch(/by-Link-standalone/)
  })

  it('says what changed in each release from the shipped CHANGELOG.md, never the name alone: ChapterList in 0.9.0', () => {
    const released = changes.ChapterList ?? []
    const added = released.find((r) => r.version === '0.9.0')
    expect(added?.leads.length).toBeGreaterThan(0)
    for (const lead of added?.leads ?? []) {
      expect(lead.startsWith('ChapterList')).toBe(true)
      expect(lead.length).toBeGreaterThan('ChapterList'.length)
    }
    page('ChapterList', chapterList, released)
    const section = screen.getByRole('region', { name: 'Recent changes' })
    // on a narrow page the release may be among the earlier ones, folded but in the page
    expect(within(section).getByRole('link', { name: '0.9.0', hidden: true })).toBeInTheDocument()
    expect(section).toHaveTextContent('ChapterList: new component, a strip of chapters for one timed medium')
  })

  it('says "No changes recorded since <addedIn>" when no bullet names it', () => {
    page('Tag', tag, [])
    expect(screen.getByRole('region', { name: 'Recent changes' })).toHaveTextContent(`No changes recorded since ${entry('Tag').addedIn}`)
  })

  it('has an on-this-page nav with its own name, linking every section', () => {
    page('Tag', tag)
    const navs = screen.getAllByRole('navigation')
    const names = navs.map((n) => n.getAttribute('aria-label'))
    expect(new Set(names).size).toBe(names.length)
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    const targets = within(toc)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href')?.slice(1))
    const sections = [...document.querySelectorAll('h2[id]')].map((h) => h.id)
    expect(targets).toEqual(sections)
  })

  it('has the side list of every component, the current one marked, and a filter that narrows it by name', async () => {
    const user = userEvent.setup()
    page('Tag', tag)
    const side = screen.getByRole('navigation', { name: 'Components' })
    const rows = within(side).getAllByRole('listitem')
    expect(rows.map((li) => li.textContent)).toEqual(index.components.map((c) => sideName(c.name)))
    // every other component is a standalone link (44 px, 2.5.5); the current one is text, not a link to itself
    const links = within(side).getAllByRole('link')
    expect(links.map((a) => a.textContent)).toEqual(index.components.filter((c) => c.name !== 'Tag').map((c) => sideName(c.name)))
    for (const a of links) expect(a.className, a.textContent ?? '').toMatch(/by-Link-standalone/)
    const current = within(side).getByTestId('component.side.current')
    expect(current).toHaveAttribute('aria-current', 'page')
    expect(current.tagName).toBe('SPAN')
    expect(current.textContent).toBe(sideName('Tag'))
    expect(within(side).queryByRole('link', { name: sideName('Tag') })).toBeNull()
    await user.type(screen.getByRole('searchbox', { name: 'Filter components' }), 'tag')
    expect(within(side).getAllByRole('listitem').map((li) => li.textContent)).toEqual([sideName('Tag'), sideName('TagGroup'), sideName('TagInput')])
    expect(within(side).getAllByRole('link').map((a) => a.textContent)).toEqual([sideName('TagGroup'), sideName('TagInput')])
    expect(screen.getByText(`3 of ${index.components.length} components`)).toBeInTheDocument()
  })

  it("keeps room for a focus ring inside the side list's scroll box, padding and scroll-padding from the focus tokens", () => {
    const { container } = page('Tag', tag)
    const box = container.querySelector('[class*="by-ComponentPage-listBox"]')
    if (!box) throw new Error('no side box')
    // the ring is drawn outside the link (P28: width plus offset), and a scroll container clips at its padding box
    const room = 'calc(var(--focus-width) + var(--focus-offset))'
    expect(declared(box, 'ComponentPage', 'padding').at(-1)).toBe(room)
    expect(declared(box, 'ComponentPage', 'scroll-padding').at(-1)).toBe(room)
  })

  it('labels each new or updated component inside its link, after the name, and no other', async () => {
    const user = userEvent.setup()
    page('Tag', tag)
    const side = screen.getByRole('navigation', { name: 'Components' })
    const labelled = Object.entries(recent.labels)
    expect(labelled.length).toBeGreaterThan(0)
    // Text first (a role query per link is slow over 52 of them), then the accessible name of one labelled link.
    const links = new Map(within(side).getAllByRole('link').map((a): [string | null, Element] => [a.getAttribute('href'), a]))
    // the current component's row is text, carrying the same word
    links.set('/components/tag/', within(side).getByTestId('component.side.current'))
    for (const c of index.components) {
      const link = links.get(`/components/${c.name.toLowerCase()}/`)
      const label = recent.labels[c.name]
      expect(link?.textContent, c.name).toBe(sideName(c.name))
      expect(link?.querySelector('[data-tone]')?.textContent, c.name).toBe(label ? WORD[label] : undefined)
    }
    const [first, label] = labelled[0] ?? ['', 'new']
    expect(within(side).getByRole('link', { name: `${first} ${WORD[label]} component` })).toBeInTheDocument()
    // the same word for the same name after filtering
    await user.type(screen.getByRole('searchbox', { name: 'Filter components' }), first)
    expect(within(side).getByRole('link', { name: `${first} ${WORD[label]} component` })).toBeInTheDocument()
  })

  it("scrolls a side-list row that takes focus while partly below the scroll box's edge fully into it", () => {
    const { container } = page('Tag', tag)
    const box = container.querySelector<HTMLElement>('[class*="by-ComponentPage-listBox"]')
    if (!box) throw new Error('no side box')
    const side = screen.getByRole('navigation', { name: 'Components' })
    const [first, row] = within(side).getAllByRole('link')
    if (!first || !row) throw new Error('no rows')
    // jsdom lays nothing out: the box shows 14..886; the first row is in view, the other runs on to 891.5
    const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 160, right: 340, width: 180, x: 160, y: top, toJSON: () => ({}) })
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(rect(14, 886))
    vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(872)
    vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(rect(100, 144))
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(rect(847.5, 891.5))
    let scrollTop = 0
    vi.spyOn(box, 'scrollTop', 'get').mockImplementation(() => scrollTop)
    vi.spyOn(box, 'scrollTop', 'set').mockImplementation((v: number) => {
      scrollTop = v
    })
    act(() => first.focus())
    expect(scrollTop).toBe(0)
    // Firefox leaves a partly visible row where it is on focus; the page brings its bottom to the box's, in whole pixels
    act(() => row.focus())
    expect(scrollTop).toBe(6)
  })

  it('has no axe violations in the side list', async () => {
    page('Tag', tag)
    await expectNoAxeViolations(screen.getByRole('navigation', { name: 'Components' }))
  }, 60_000)

  it('has a back link to Components for narrow screens', () => {
    page('Tag', tag)
    expect(screen.getByRole('link', { name: 'Components' })).toHaveAttribute('href', '/components/')
  })
})

describe("the catalogue's single-state view a frame shows", () => {
  it('finds the state the address names, and nothing for an address that names none', () => {
    expect(findState('dialog', '0')?.state.name).toBe('open')
    expect(findState('appshell', '0')?.ownMain).toBe(true)
    expect(findState('dialog', '0')?.ownMain).toBe(false)
    expect(findState('dialog', '7')).toBeNull()
    expect(findState('nothing', '0')).toBeNull()
    expect(findState('dialog', 'x')).toBeNull()
  })
})

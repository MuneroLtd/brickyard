// The site's search and the bar's actions, rendered in the real page tree (SiteApp, the shell).
// Search opens a Drawer from the bar's Search button or the "/" key, takes focus to the field, lists results as links
// with a polite count, says so politely when nothing matches, and gives focus back on Esc. The "/" key can be turned
// off (WCAG 2.1.4). The Theme panel changes the look and keeps it. The index is fetched from /search.json, as the
// build writes it (stubbed here with the real index).
import '@testing-library/jest-dom/vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupUser } from '@munero/brickyard/test-kit'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { matchRoute } from '../routes'
import { SiteApp } from '../SiteApp'
import { siteSearchIndex } from './build'
import { resetSearchIndex } from './load'
import type { SearchEntry } from './search'

let entries: SearchEntry[] = []
const fetchMock = vi.fn<(url: string) => Promise<Response>>()

beforeAll(async () => {
  entries = await siteSearchIndex()
  // The Drawer's and the Theme panel's code load on first opening (SiteActions): load them once here, so no case waits
  // on their transform.
  await import('./SearchDrawer')
  await import('../ThemeChoices')
})

beforeEach(() => {
  window.localStorage.clear()
  resetSearchIndex()
  fetchMock.mockReset()
  fetchMock.mockImplementation((url) => Promise.resolve(url === '/search.json' ? new Response(JSON.stringify(entries), { status: 200 }) : new Response('', { status: 404 })))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderSite() {
  return render(
    <SiteApp route={matchRoute('/start/')}>
      <h1>Get started</h1>
      <label>
        Notes <input type="text" />
      </label>
    </SiteApp>,
  )
}

const searchButton = () => screen.getAllByRole('button', { name: /^Search/ }).find((b) => !b.closest('[hidden]'))
const dialog = () => screen.findByRole('dialog', { name: 'Search' })

describe('opening search', () => {
  it('opens from the bar’s Search button, with the field focused, and fetches the index once', async () => {
    const user = setupUser()
    renderSite()
    // Nothing is fetched until search opens, though the Drawer's code loads and mounts it closed once the page is idle.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(fetchMock).not.toHaveBeenCalled()
    const open = searchButton()
    expect(open).toBeDefined()
    // The "/" hint is on the button, and in its name.
    expect(open).toHaveAccessibleName('Search, /')
    await user.click(open as HTMLElement)
    const d = await dialog()
    const field = within(d).getByRole('searchbox', { name: 'Search the site' })
    await waitFor(() => expect(field).toHaveFocus())
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/search.json')
  })

  it('opens with "/" from the page, but not while typing in a field', async () => {
    const user = setupUser()
    renderSite()
    await user.click(screen.getByRole('textbox', { name: 'Notes' }))
    await user.keyboard('/')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('/')
    await user.click(screen.getByRole('heading', { level: 1 }))
    await user.keyboard('/')
    const d = await dialog()
    await waitFor(() => expect(within(d).getByRole('searchbox')).toHaveFocus())
    expect(within(d).getByRole('searchbox')).toHaveValue('')
  })

  it('closes on Esc and gives focus back to the Search button', async () => {
    const user = setupUser()
    renderSite()
    const open = searchButton() as HTMLElement
    await user.click(open)
    const d = await dialog()
    // Focus left the button for the field, so its coming back is the Drawer's doing.
    await waitFor(() => expect(within(d).getByRole('searchbox')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(open).toHaveFocus())
  })
})

describe('searching', () => {
  async function openAndType(query: string) {
    const user = setupUser()
    renderSite()
    await user.click(searchButton() as HTMLElement)
    const d = await dialog()
    const field = within(d).getByRole('searchbox', { name: 'Search the site' })
    await waitFor(() => expect(field).toHaveFocus())
    await user.keyboard(query)
    return { user, d, field }
  }

  it('before a query, says what to type and that "/" opens it', async () => {
    const user = setupUser()
    renderSite()
    await user.click(searchButton() as HTMLElement)
    const d = await dialog()
    expect(d).toHaveTextContent('Type a component name such as Button, or a word such as focus.')
    expect(d).toHaveTextContent('Press / on any page to open search.')
  })

  it('"tag" lists Tag first as a link to its page, with the count said politely', async () => {
    const { d } = await openAndType('tag')
    const list = await within(d).findByRole('list', { name: 'Results' })
    const links = within(list).getAllByRole('link')
    expect(links[0]).toHaveAttribute('href', '/components/tag/')
    expect(links[0]).toHaveAccessibleName(/^Tag/)
    const status = within(d).getAllByRole('status').find((s) => /results? for/.test(s.textContent ?? ''))
    expect(status).toHaveTextContent(`${links.length} results for “tag”`)
    await expectNoAxeViolations(d)
  })

  it('"focus" finds the Principles heading on focus states', async () => {
    const { d } = await openAndType('focus')
    const list = await within(d).findByRole('list', { name: 'Results' })
    expect(within(list).getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('/docs/principles/#119-focus-states-that-look-designed')
  })

  it('the keyboard reaches the results from the field: Tab goes to the first result', async () => {
    const { user, d } = await openAndType('tag')
    const list = await within(d).findByRole('list', { name: 'Results' })
    // The field's clear button is left out of the tab order (React Aria's SearchField; Esc clears), so Tab goes on.
    await user.tab()
    expect(within(list).getAllByRole('link')[0]).toHaveFocus()
  })

  it('no match: says so politely, and points at every component', async () => {
    const { d } = await openAndType('xylophone')
    expect(await within(d).findByTestId('site.search.none')).toHaveTextContent('No results for “xylophone”.')
    // Said politely: EmptyState's status region carries the sentence.
    await waitFor(() => expect(within(d).getAllByRole('status').map((s) => s.textContent)).toContain('No results for “xylophone”.'))
    expect(within(d).getByRole('link', { name: 'See every component' })).toHaveAttribute('href', '/components/')
    expect(within(d).queryByRole('list', { name: 'Results' })).toBeNull()
  })

  it('finds a component by another name and says which; says what there is no component for', async () => {
    const { user, d } = await openAndType('modal')
    const list = await within(d).findByRole('list', { name: 'Results' })
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent(/^Dialog.*Also called “modal”\./)
    await user.clear(within(d).getByRole('searchbox'))
    await user.type(within(d).getByRole('searchbox'), 'charts')
    expect(await within(d).findByTestId('site.search.absent')).toHaveTextContent('Brickyard has no charts.')
    expect(within(d).getByRole('link', { name: 'Meter' })).toHaveAttribute('href', '/components/meter/')
    await user.clear(within(d).getByRole('searchbox'))
    await user.type(within(d).getByRole('searchbox'), 'carousel')
    await waitFor(() => expect(within(d).getByTestId('site.search.none')).toHaveTextContent('Brickyard has no carousel.'))
  })

  it('an index that does not load: says so, and Try again fetches it again', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 500 })))
    const { user, d } = await openAndType('tag')
    const retry = await within(d).findByRole('button', { name: 'Try again' })
    expect(within(d).getByRole('alert')).toHaveTextContent('Search could not be loaded.')
    fetchMock.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(entries), { status: 200 })))
    await user.click(retry)
    expect(await within(d).findByRole('list', { name: 'Results' })).toBeInTheDocument()
  })
})

describe('turning the "/" key off (WCAG 2.1.4)', () => {
  it('a switch in search turns it off; "/" then does nothing, on this page and the next', async () => {
    const user = setupUser()
    const { unmount } = renderSite()
    await user.click(searchButton() as HTMLElement)
    const d = await dialog()
    const toggle = within(d).getByRole('switch', { name: 'Open search with the / key' })
    expect(toggle).toBeChecked()
    await user.click(toggle)
    expect(toggle).not.toBeChecked()
    expect(d).not.toHaveTextContent('Press / on any page')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('heading', { level: 1 }))
    await user.keyboard('/')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(searchButton()).toHaveAccessibleName('Search')
    unmount()
    renderSite()
    await act(async () => undefined)
    await user.click(screen.getByRole('heading', { level: 1 }))
    await user.keyboard('/')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('the Theme panel', () => {
  it('changes the colour scheme at once and keeps it for the next page', async () => {
    const user = setupUser()
    const { unmount } = renderSite()
    const theme = screen.getAllByRole('button', { name: 'Theme' }).find((b) => !b.closest('[hidden]'))
    await user.click(theme as HTMLElement)
    const panel = await screen.findByRole('dialog', { name: 'Theme' })
    await user.click(await within(panel).findByRole('radio', { name: 'Dark' }))
    await waitFor(() => expect(document.querySelector('[data-theme="dark"]')).not.toBeNull())
    unmount()
    renderSite()
    await waitFor(() => expect(document.querySelector('[data-theme="dark"]')).not.toBeNull())
  })
})

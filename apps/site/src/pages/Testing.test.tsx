/// <reference types="@testing-library/jest-dom/vitest" />
// Testing (/testing/): the live form shows each part's own data-state as it changes, through the button's pending state,
// and says when the test beside it passes; the test IDs the page lists are the ones its field renders; the page passes
// axe and the copy check.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../../../../src/test/a11y'
import { matchRoute } from '../routes'
import { SiteApp } from '../SiteApp'
import { asWideWindow } from '../test/wide-window'

// The site shell fetches the search Drawer when the page goes idle (SiteActions): loaded here first, so that fetch never
// resolves after this file's environment has closed.
await import('../search/SearchDrawer')

asWideWindow()

let main: HTMLElement
let container: HTMLElement
beforeEach(async () => {
  const route = matchRoute('/testing/')
  const page = await route.load()
  container = render(<SiteApp route={route}>{page}</SiteApp>).container
  main = screen.getByRole('main')
})

const states = () => screen.getAllByTestId('testing.live.state').map((e) => e.textContent)

describe('Testing', () => {
  it('names Playwright before the first section, and marks its place in the navigation', () => {
    const heading = within(main).getByRole('heading', { level: 2, name: 'Wait for a state' })
    const named = within(main).getAllByText(/Playwright/)[0]
    expect(named?.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    for (const link of screen.getAllByRole('link', { name: 'Docs', current: 'page' })) expect(link).toHaveAttribute('href', '/docs/')
  })

  it('shows the button pending, then the status at success and the test passing', async () => {
    const user = userEvent.setup()
    expect(states()).toEqual(['idle', 'idle', 'empty'])
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    await waitFor(() => expect(states()).toEqual(['idle', 'pending', 'empty']))
    expect(screen.getByTestId('note.add.save')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('testing.live.said')).toHaveTextContent('the test waits')
    await waitFor(() => expect(states()).toEqual(['idle', 'idle', 'success']), { timeout: 4000 })
    expect(screen.getByTestId('testing.live.said')).toHaveTextContent('the test passes')
  })

  it('lists the test IDs its field renders', () => {
    const rendered = [...main.querySelectorAll('[data-testid^="orders.card.ref"]')].map((e) => e.getAttribute('data-testid') ?? '')
    const rows = within(screen.getByRole('region', { name: 'Find an element' })).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]?.textContent)).toEqual(rendered)
  })

  it('has no axe violations', async () => {
    await expectNoAxeViolations(container)
  }, 60_000)
})

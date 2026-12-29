import { useState } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { expectNoAxeViolations } from '../test/a11y'
import { declared, styleRules } from '../test/css'
import { onPageWithKeys } from '../test/keys'
import { AppNav, type AppNavItem } from './AppNav'

const icon = <svg viewBox="0 0 24 24" />
const ITEMS: readonly AppNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', href: '/', icon },
  { id: 'review', label: 'Review', href: '/review', icon },
  { id: 'brand', label: 'Brand kit', href: '/brand', icon },
]
const MANY: readonly AppNavItem[] = [
  ...ITEMS,
  { id: 'stats', label: 'Stats', href: '/stats', icon },
  { id: 'settings', label: 'Settings', href: '/settings', icon },
  { id: 'system', label: 'System', href: '/system', icon },
]
const DETAILED: readonly AppNavItem[] = [
  ...ITEMS,
  { id: 'stats', label: 'Stats', href: '/stats', icon },
  { id: 'settings', label: 'Settings', href: '/settings', icon, detail: 'Accounts, storage and data' },
  { id: 'system', label: 'System', href: '/system', icon, detail: 'Weekly summaries and exports' },
]

/** The current-item bar: AppNav's own ::before rules whose element part matches `el`, with what they declare. */
function startEdgeBars(el: Element) {
  return styleRules()
    .filter((r) => r.selectorText.includes('by-AppNav-'))
    .flatMap((r) =>
      r.selectorText
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.endsWith('::before') && el.matches(s.slice(0, -'::before'.length)))
        .map(() => ({ inset: r.style.getPropertyValue('inset-inline-start'), width: r.style.getPropertyValue('width'), background: r.style.getPropertyValue('background') })),
    )
}

describe('AppNav', () => {
  it('one named nav of links keyed by id; the current one is aria-current=page; passes axe', async () => {
    render(<AppNav items={ITEMS} currentId="review" testId="app.nav" />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Dashboard', 'Review', 'Brand kit'])
    expect(screen.getByRole('link', { name: 'Review' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    expect(screen.getAllByTestId('app.nav.item').map((i) => i.getAttribute('data-key'))).toEqual(['dashboard', 'review', 'brand'])
    expect(screen.queryByTestId('app.nav.more')).toBeNull()
    await expectNoAxeViolations()
  })

  it('routes through the provider', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <AppNav items={ITEMS} />
      </BrickyardProvider>,
    )
    await user.click(screen.getByRole('link', { name: 'Brand kit' }))
    expect(navigate).toHaveBeenCalledWith('/brand', undefined)
  })

  it('more than five items: a More tab opens a sheet with the rest; picking one closes it', async () => {
    const user = setupUser()
    render(<AppNav items={MANY} currentId="system" testId="app.nav" />)
    const more = screen.getByTestId('app.nav.more')
    expect(more).toHaveAccessibleName('More, includes the current page')
    expect(more).toHaveAttribute('data-current', 'true')
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    expect(within(sheet).getAllByRole('link').map((l) => l.textContent)).toEqual(['Settings', 'System'])
    expect(screen.getAllByTestId('app.nav.more-item').map((l) => l.getAttribute('data-key'))).toEqual(['settings', 'system'])
    expect(within(sheet).getByRole('link', { name: 'System' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(sheet).getByRole('link', { name: 'Settings' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('controlled More sheet: isMoreOpen opens it and aria-expanded follows; Esc asks onMoreOpenChange(false) and the sheet stays until the app closes it', async () => {
    const user = setupUser()
    const onMoreOpenChange = vi.fn()
    const { rerender } = render(
      <AppNav
        items={MANY}
        testId="app.nav"
        isMoreOpen
        onMoreOpenChange={onMoreOpenChange}
      />,
    )
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    expect(screen.getByTestId('app.nav.more')).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    expect(onMoreOpenChange).toHaveBeenCalledWith(false)
    expect(sheet).toBeInTheDocument()
    rerender(
      <AppNav
        items={MANY}
        testId="app.nav"
        isMoreOpen={false}
        onMoreOpenChange={onMoreOpenChange}
      />,
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByTestId('app.nav.more')).toHaveAttribute('aria-expanded', 'false')
  })

  it('controlled by app state: More asks onMoreOpenChange(true); Esc closes it and focus returns to More; picking a link asks to close', async () => {
    const user = setupUser()
    const changes: boolean[] = []
    function App() {
      const [open, setOpen] = useState(false)
      const onChange = (next: boolean) => {
        changes.push(next)
        setOpen(next)
      }
      return (
        <AppNav
          items={MANY}
          testId="app.nav"
          isMoreOpen={open}
          onMoreOpenChange={onChange}
        />
      )
    }
    render(<App />)
    const more = screen.getByTestId('app.nav.more')
    await user.click(more)
    await screen.findByRole('dialog', { name: 'More' })
    expect(more).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(more).toHaveFocus())
    await user.click(more)
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    await user.click(within(sheet).getByRole('link', { name: 'Settings' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(changes).toEqual([true, false, true, false])
    await expectNoAxeViolations()
  })

  it('exactly five items: no More tab', () => {
    render(<AppNav items={MANY.slice(0, 5)} testId="app.nav" />)
    expect(screen.queryByTestId('app.nav.more')).toBeNull()
  })

  it('Esc closes the More sheet and focus returns to More', async () => {
    const user = setupUser()
    render(<AppNav items={MANY} testId="app.nav" />)
    const more = screen.getByTestId('app.nav.more')
    await user.click(more)
    await screen.findByRole('dialog', { name: 'More' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(more).toHaveFocus())
  })

  it('by keyboard: Enter on a link goes to its page; Enter or Space on More opens the sheet with focus inside it', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <AppNav items={MANY} testId="app.nav" />
      </BrickyardProvider>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/', undefined)
    const more = screen.getByTestId('app.nav.more')
    more.focus()
    await user.keyboard('{Enter}')
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    await waitFor(() => expect(sheet).toContainElement(document.activeElement as HTMLElement))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(more).toHaveFocus())
    await user.keyboard(' ')
    const again = await screen.findByRole('dialog', { name: 'More' })
    await waitFor(() => expect(again).toContainElement(document.activeElement as HTMLElement))
  })

  it('tab bar labels use the xs size token (12 px or more in every theme: scripts/component-css.test.mjs)', () => {
    render(<AppNav items={ITEMS} currentId="review" layout="tabbar" testId="app.nav" />)
    expect(declared(screen.getByRole('link', { name: 'Dashboard' }), 'AppNav', 'font').at(-1)).toMatch(/var\(--font-size-xs\)/)
  })

  it('a sheet link with a detail: its name is the label, its description the detail (part more-item-detail); passes axe', async () => {
    const user = setupUser()
    render(<AppNav items={DETAILED} currentId="system" testId="app.nav" />)
    await user.click(screen.getByTestId('app.nav.more'))
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    const settings = within(sheet).getByRole('link', { name: 'Settings' })
    expect(settings).toHaveAccessibleDescription('Accounts, storage and data')
    expect(within(sheet).getByRole('link', { name: 'System' })).toHaveAccessibleDescription('Weekly summaries and exports')
    const details = screen.getAllByTestId('app.nav.more-item-detail')
    expect(details.map((d) => d.textContent)).toEqual(['Accounts, storage and data', 'Weekly summaries and exports'])
    expect(settings).toContainElement(details[0] ?? null)
    await expectNoAxeViolations()
  })

  it('a sheet link without a detail has no description; the detail shows in the sheet only, never in the rail or tab bar', async () => {
    const user = setupUser()
    render(<AppNav items={[...DETAILED.slice(0, 5), { id: 'help', label: 'Help', href: '/help', icon }]} testId="app.nav" />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    // The rail's copy of a sheet item (hidden in the tab bar) carries no detail.
    const railSettings = within(nav).getByRole('link', { name: 'Settings' })
    expect(railSettings).not.toHaveAttribute('aria-describedby')
    expect(railSettings.textContent).toBe('Settings')
    await user.click(screen.getByTestId('app.nav.more'))
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    expect(within(sheet).getByRole('link', { name: 'Help' })).not.toHaveAttribute('aria-describedby')
    expect(screen.getAllByTestId('app.nav.more-item-detail')).toHaveLength(1)
  })

  it('the bar itself is no tab stop, in any layout: Firefox would make a scrolling rail one', () => {
    for (const layout of ['rail', 'tabbar', 'auto'] as const) {
      const { unmount } = render(<AppNav items={MANY} currentId="system" layout={layout} testId="app.nav" />)
      expect(screen.getByTestId('app.nav')).toHaveAttribute('tabindex', '-1')
      unmount()
    }
  })

  it('the current item has a start-edge bar in the sheet and the rail, not colour alone', async () => {
    const user = setupUser()
    render(<AppNav items={MANY} currentId="system" layout="rail" testId="app.nav" />)
    const railCurrent = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'System' })
    const railOther = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Stats' })
    expect(startEdgeBars(railCurrent)).toContainEqual({ inset: '0', width: 'var(--border-width-3)', background: 'var(--accent)' })
    expect(startEdgeBars(railOther)).toEqual([])
    cleanup()
    render(<AppNav items={MANY} currentId="system" layout="tabbar" testId="app.nav" />)
    await user.click(screen.getByTestId('app.nav.more'))
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    expect(startEdgeBars(within(sheet).getByRole('link', { name: 'System' }))).toContainEqual({ inset: '0', width: 'var(--border-width-3)', background: 'var(--accent)' })
    expect(startEdgeBars(within(sheet).getByRole('link', { name: 'Settings' }))).toEqual([])
  })

  it('railSize: wide by default, compact on request (data-rail-size); the compact rail is the theme\'s compact width with items stacked icon over label', () => {
    const { rerender } = render(<AppNav items={ITEMS} currentId="review" layout="rail" testId="app.nav" />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toHaveAttribute('data-rail-size', 'wide')
    expect(declared(nav, 'AppNav', 'width')).not.toContain('var(--size-rail-compact)')
    rerender(<AppNav items={ITEMS} currentId="review" layout="rail" railSize="compact" testId="app.nav" />)
    expect(nav).toHaveAttribute('data-rail-size', 'compact')
    expect(declared(nav, 'AppNav', 'width').at(-1)).toBe('var(--size-rail-compact)')
    const link = screen.getByRole('link', { name: 'Review' })
    expect(declared(link, 'AppNav', 'flex-direction').at(-1)).toBe('column')
    expect(declared(link, 'AppNav', 'min-height').at(-1)).toBe('var(--size-nav-item)')
  })

  it('with a KeymapProvider, the More sheet is a modal key layer: the page’s bindings wait while it is open, and Esc closes it, not the page', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const onMute = vi.fn()
    render(onPageWithKeys(<AppNav items={MANY} currentId="system" testId="app.nav" />, { onStop, onMute }))
    const more = screen.getByTestId('app.nav.more')
    await user.click(more)
    await screen.findByRole('dialog', { name: 'More' })
    await user.keyboard('m')
    expect(onMute).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onStop).not.toHaveBeenCalled()
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
  })
})

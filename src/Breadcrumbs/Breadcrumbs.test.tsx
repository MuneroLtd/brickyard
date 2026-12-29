import { render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, ruleWith } from '../test/css'
import { Breadcrumbs } from './Breadcrumbs'

const ITEMS = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'customers', label: 'Customers', href: '/customers' },
  { id: 'orders', label: 'Orders', href: '/orders' },
]

const trail = () => screen.getByRole('navigation', { name: 'Breadcrumbs' })
/** The value of a property, in a narrow container and in a wide one. */
const at = (el: Element, prop: string) => ({
  narrow: cascaded(el, 'Breadcrumbs', prop, (kind) => kind === 'container'),
  wide: cascaded(el, 'Breadcrumbs', prop, () => false),
})
const step = (id: string) => trail().querySelector(`[data-key="${id}"]`) as HTMLElement

describe('Breadcrumbs', () => {
  it('a named landmark around an ordered list: links, then this page; passes axe', async () => {
    render(<Breadcrumbs items={ITEMS} current="Order 1042" testId="order.path" />)
    expect(trail()).toHaveAttribute('data-testid', 'order.path')
    expect(trail()).toHaveAttribute('data-state', 'idle')
    const list = within(trail()).getByRole('list')
    expect(list.tagName).toBe('OL')
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Home', 'Customers', 'Orders', 'Order 1042'])
    expect(within(list).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/', '/customers', '/orders'])
    expect(screen.getAllByTestId('order.path.item')).toHaveLength(3)
    await expectNoAxeViolations()
  })

  it('aria-current is on the last step only, which is not a link and no tab stop', async () => {
    const user = setupUser()
    render(<Breadcrumbs items={ITEMS} current="Order 1042" testId="order.path" />)
    const marked = trail().querySelectorAll('[aria-current]')
    expect(marked).toHaveLength(1)
    expect(marked[0]).toHaveAttribute('aria-current', 'page')
    expect(marked[0]).toBe(screen.getByTestId('order.path.current'))
    expect(screen.queryByRole('link', { name: 'Order 1042' })).toBeNull()
    for (const name of ['Home', 'Customers', 'Orders']) {
      await user.tab()
      expect(screen.getByRole('link', { name })).toHaveFocus()
    }
    await user.tab()
    expect(screen.getByRole('button', { name: 'All levels' })).toHaveFocus()
  })

  it('narrow: only the page above shows, after a back chevron; this page is hidden from view, not from a screen reader', () => {
    render(<Breadcrumbs items={ITEMS} current="Order 1042" testId="order.path" />)
    expect(at(step('home'), 'display')).toEqual({ narrow: 'none', wide: 'flex' })
    expect(at(step('customers'), 'display')).toEqual({ narrow: 'none', wide: 'flex' })
    expect(at(step('orders'), 'display')).toEqual({ narrow: 'flex', wide: 'flex' })
    const [back, separator] = Array.from(step('orders').querySelectorAll('svg'))
    expect(at(back!, 'display')).toEqual({ narrow: 'block', wide: 'none' })
    expect(at(separator!, 'display').narrow).toBe('none')
    const current = screen.getByTestId('order.path.current').parentElement!
    expect(at(current, 'display').narrow).toBe('flex')
    expect(at(current, 'clip-path')).toEqual({ narrow: 'inset(50%)', wide: undefined })
    expect(at(screen.getByTestId('order.path.more').parentElement!, 'display')).toEqual({ narrow: 'block', wide: 'none' })
    expect(ruleWith('by-Breadcrumbs-folds', 'clip-path')?.condition).toBe('(max-width: 30rem)')
  })

  it('narrow: the button brings back every level and keeps focus; Enter and Space', async () => {
    const user = setupUser()
    render(<Breadcrumbs items={ITEMS} current="Order 1042" testId="order.path" />)
    const more = screen.getByTestId('order.path.more')
    expect(more).toHaveAttribute('aria-expanded', 'false')
    more.focus()
    await user.keyboard('{Enter}')
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(more).toHaveFocus()
    expect(trail()).toHaveAttribute('data-expanded', 'true')
    expect(at(step('home'), 'display').narrow).toBe('flex')
    expect(at(screen.getByTestId('order.path.current').parentElement!, 'clip-path').narrow).toBeUndefined()
    await expectNoAxeViolations()
    await user.keyboard(' ')
    expect(trail()).not.toHaveAttribute('data-expanded')
  })

  it('one level has nothing to bring back; the top page keeps its name in view', () => {
    const { rerender } = render(<Breadcrumbs items={ITEMS.slice(2)} current="Order 1042" />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<Breadcrumbs items={[]} current="Home" testId="home.path" />)
    expect(at(screen.getByTestId('home.path.current').parentElement!, 'clip-path').narrow).toBeUndefined()
  })

  it('right to left turns the chevrons, which are decorative', () => {
    render(<Breadcrumbs items={ITEMS} current="Order 1042" />)
    for (const svg of trail().querySelectorAll('ol svg')) expect(svg).toHaveAttribute('aria-hidden', 'true')
    const turn = ruleWith('by-Breadcrumbs-chevron', 'transform')
    expect(turn?.rule.selectorText).toContain(':dir(rtl)')
    expect(turn?.rule.style.getPropertyValue('transform')).toBe('scaleX(-1)')
  })

  it('a link goes through the provider’s router', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Breadcrumbs items={ITEMS} current="Order 1042" />
      </BrickyardProvider>,
    )
    await user.click(screen.getByRole('link', { name: 'Orders' }))
    expect(navigate.mock.calls[0]?.[0]).toBe('/orders')
  })

  it('is whole in the server’s HTML, and its words can be replaced', () => {
    const html = renderToString(<Breadcrumbs items={ITEMS} current="Auftrag 1042" label="Pfad" moreLabel="Alle Ebenen" />)
    expect(html).toContain('href="/orders"')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('aria-label="Pfad"')
    expect(html).toContain('aria-label="Alle Ebenen"')
  })
})

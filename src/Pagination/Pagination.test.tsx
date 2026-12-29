import { render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded } from '../test/css'
import { Pagination, type PaginationProps } from './Pagination'

const HREF = '/orders?page={page}'
const nav = () => screen.getByRole('navigation', { name: 'Pages' })
/** The numbers and gaps, as they are drawn. */
const drawn = () => within(nav()).getByRole('list').textContent
const status = () => screen.getByTestId('orders.pages.status')

/** An app that keeps the page and routes to it without a reload. */
function Routed(props: Partial<PaginationProps>) {
  const [page, setPage] = useState(props.page ?? 1)
  return (
    <BrickyardProvider navigate={(to) => setPage(Number(new URL(to, 'http://x').searchParams.get('page')))}>
      <Pagination pageCount={12} href={HREF} testId="orders.pages" {...props} page={page} />
    </BrickyardProvider>
  )
}

describe('Pagination', () => {
  it('a named landmark of links, each number named "Page 3"; aria-current on one; passes axe', async () => {
    render(<Pagination page={3} pageCount={12} href={HREF} testId="orders.pages" />)
    expect(nav()).toHaveAttribute('data-testid', 'orders.pages')
    expect(nav()).toHaveAttribute('data-state', 'idle')
    expect(screen.getByRole('link', { name: 'Page 4' })).toHaveAttribute('href', '/orders?page=4')
    expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute('href', '/orders?page=2')
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/orders?page=4')
    const marked = nav().querySelectorAll('[aria-current]')
    expect(marked).toHaveLength(1)
    expect(marked[0]).toBe(screen.getByRole('link', { name: 'Page 3' }))
    expect(marked[0]).toHaveAttribute('aria-current', 'page')
    expect(marked[0]).toHaveAttribute('data-key', '3')
    expect(status()).toHaveTextContent('Page 3 of 12')
    await expectNoAxeViolations()
  })

  it.each([
    [1, 7, '1234567'],
    [1, 12, '12345…12'],
    [4, 12, '12345…12'],
    [5, 12, '1…456…12'],
    [8, 12, '1…789…12'],
    [9, 12, '1…89101112'],
    [12, 12, '1…89101112'],
    [2, 2, '12'],
  ])('page %i of %i draws %s: the first, the last and those near, and no gap for one page', (page, pageCount, text) => {
    render(<Pagination page={page} pageCount={pageCount} href={HREF} />)
    expect(drawn()).toBe(text)
  })

  it('a page out of range is brought into it; one page or none draws nothing', () => {
    const { rerender, container } = render(<Pagination page={40} pageCount={12} href={HREF} testId="orders.pages" />)
    expect(status()).toHaveTextContent('Page 12 of 12')
    rerender(<Pagination page={0} pageCount={12} href={HREF} testId="orders.pages" />)
    expect(status()).toHaveTextContent('Page 1 of 12')
    for (const pageCount of [1, 0]) {
      rerender(<Pagination page={1} pageCount={pageCount} href={HREF} />)
      expect(container).toBeEmptyDOMElement()
    }
  })

  it('buttons where a page has no address: it keeps the page itself, tells the app and says the new page', async () => {
    const user = setupUser()
    const onPageChange = vi.fn()
    render(<Pagination defaultPage={2} pageCount={12} onPageChange={onPageChange} testId="orders.pages" />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(status()).toHaveAttribute('role', 'status')
    await user.click(screen.getByRole('button', { name: 'Page 5' }))
    expect(onPageChange).toHaveBeenLastCalledWith(5)
    expect(status()).toHaveTextContent('Page 5 of 12')
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveFocus()
    await user.tab({ shift: true })
    await user.keyboard('{Enter}')
    expect(onPageChange).toHaveBeenLastCalledWith(4)
    await expectNoAxeViolations()
  })

  it('buttons: the page shown cannot be chosen again', async () => {
    const user = setupUser()
    const onPageChange = vi.fn()
    render(<Pagination defaultPage={2} pageCount={5} onPageChange={onPageChange} />)
    const current = screen.getByRole('button', { name: 'Page 2' })
    await user.click(current)
    await user.keyboard('{Enter}')
    expect(onPageChange).not.toHaveBeenCalled()
    expect(current).toHaveFocus()
  })

  it('links are asked for the page they are on, which they cannot keep', () => {
    // @ts-expect-error: `page` goes with `href`.
    render(<Pagination pageCount={5} href={HREF} testId="orders.pages" />)
    expect(status()).toHaveTextContent('Page 1 of 5')
  })

  it('controlled: the page is the app’s to change', async () => {
    const user = setupUser()
    const onPageChange = vi.fn()
    render(<Pagination page={2} pageCount={12} onPageChange={onPageChange} testId="orders.pages" />)
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onPageChange).toHaveBeenCalledWith(3)
    expect(status()).toHaveTextContent('Page 2 of 12')
  })

  it('buttons: pressing on to the last page keeps focus on Next, which then refuses', async () => {
    const user = setupUser()
    const onPageChange = vi.fn()
    render(<Pagination defaultPage={11} pageCount={12} onPageChange={onPageChange} />)
    const next = screen.getByRole('button', { name: 'Next page' })
    next.focus()
    await user.keyboard('{Enter}')
    expect(next).toHaveFocus()
    expect(next).toHaveAttribute('aria-disabled', 'true')
    expect(next).toHaveAttribute('data-state', 'disabled')
    await user.keyboard('{Enter}')
    await user.click(next)
    expect(onPageChange).toHaveBeenCalledTimes(1)
    await expectNoAxeViolations()
  })

  it('links: the ends lead nowhere at the ends, and focus stays on them, both ways', async () => {
    const user = setupUser()
    render(<Routed page={11} />)
    const next = () => screen.getByRole('link', { name: 'Next page' })
    await user.click(next())
    expect(status()).toHaveTextContent('Page 12 of 12')
    expect(next()).toHaveAttribute('aria-disabled', 'true')
    expect(next()).not.toHaveAttribute('href')
    expect(next()).toHaveFocus()
    await expectNoAxeViolations()
    await user.click(screen.getByRole('link', { name: 'Page 11' }))
    expect(next()).toHaveAttribute('href', '/orders?page=12')
    expect(screen.getByRole('link', { name: 'Page 11' })).toHaveFocus()
  })

  it('focus the app moves in the same change stays where the app put it', async () => {
    const user = setupUser()
    render(
      <>
        <h1 tabIndex={-1}>Orders</h1>
        <Pagination defaultPage={1} pageCount={3} onPageChange={() => screen.getByRole('heading').focus()} />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByRole('heading')).toHaveFocus()
  })

  it('narrow: Previous, the count and Next; the numbers go for everyone', () => {
    render(<Pagination page={3} pageCount={12} href={HREF} testId="orders.pages" />)
    const narrow = (kind: string, condition: string) => kind === 'container' && condition.includes('max-width')
    expect(cascaded(within(nav()).getByRole('list'), 'Pagination', 'display', narrow)).toBe('none')
    expect(cascaded(within(nav()).getByRole('list'), 'Pagination', 'display', () => false)).toBe('flex')
    // The order they are read in is the order they stand in.
    const [previous, count, next] = ['previous', 'status', 'next'].map((part) => screen.getByTestId('orders.pages.' + part))
    expect(previous!.compareDocumentPosition(count!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(count!.compareDocumentPosition(next!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('is whole in the server’s HTML; numbers follow the language, and every word can be replaced', async () => {
    const page = (
      <BrickyardProvider locale="de">
        <Pagination
          page={1234}
          pageCount={5000}
          href={HREF}
          label="Seiten"
          words={{ previous: 'Zurück', previousPage: 'Zurück zur vorigen Seite', next: 'Weiter', nextPage: 'Weiter zur nächsten Seite', page: 'Seite {page}', count: 'Seite {page} von {pageCount}' }}
        />
      </BrickyardProvider>
    )
    expect(renderToString(page)).toContain('href="/orders?page=1235"')
    render(page)
    const seiten = screen.getByRole('navigation', { name: 'Seiten' })
    expect(within(seiten).getByRole('status')).toHaveTextContent('Seite 1.234 von 5.000')
    expect(within(seiten).getByRole('link', { name: 'Seite 1.235' })).toHaveTextContent('1.235')
    expect(within(seiten).getByRole('link', { name: 'Weiter zur nächsten Seite' })).toHaveTextContent('Weiter')
    expect(seiten.textContent).not.toMatch(/Page|Next|Previous/)
    await expectNoAxeViolations()
  })

  it('the keyboard: Tab goes through Previous, the numbers and Next; Enter and Space press a button', async () => {
    const user = setupUser()
    const onPageChange = vi.fn()
    render(<Pagination defaultPage={2} pageCount={3} onPageChange={onPageChange} />)
    const names = ['Previous page', 'Page 1', 'Page 2', 'Page 3', 'Next page']
    for (const name of names) {
      await user.tab()
      expect(screen.getByRole('button', { name })).toHaveFocus()
    }
    await user.keyboard('{Enter}')
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    await user.tab({ shift: true })
    await user.tab({ shift: true })
    await user.keyboard(' ')
    expect(onPageChange).toHaveBeenLastCalledWith(2)
  })
})

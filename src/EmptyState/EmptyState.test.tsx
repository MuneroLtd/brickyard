import { createRoot } from 'react-dom/client'
import { render, screen, waitFor } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('empty: the bold sentence, why, and one action; not announced; passes axe', async () => {
    render(
      <EmptyState title="No orders yet." action={<Button variant="primary">Create the first order</Button>} testId="dashboard.orders-empty">
        Orders appear here once a customer places one.
      </EmptyState>,
    )
    expect(screen.getByTestId('dashboard.orders-empty')).toHaveAttribute('data-state', 'empty')
    expect(screen.getByTestId('dashboard.orders-empty.title')).toHaveTextContent('No orders yet.')
    expect(screen.getByTestId('dashboard.orders-empty.action')).toContainElement(screen.getByRole('button', { name: 'Create the first order' }))
    expect(screen.queryByRole('alert')).toBeNull()
    await expectNoAxeViolations()
  })

  it('empty with announce: a polite status region mounts empty and is filled after mount; no alert; passes axe', async () => {
    render(
      <EmptyState title="No results for “atlas”." announce testId="notes.search-empty">
        Try fewer words, or clear the filters.
      </EmptyState>,
    )
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('data-testid', 'notes.search-empty.announce')
    expect(region).toBeEmptyDOMElement()
    await waitFor(() => expect(region).toHaveTextContent('No results for “atlas”.'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByTestId('notes.search-empty')).toHaveAttribute('data-state', 'empty')
    await expectNoAxeViolations()
  })

  it('empty without announce has no live region; the body is a part', () => {
    render(
      <EmptyState title="No orders yet." testId="test.e">
        Orders appear here once a customer places one.
      </EmptyState>,
    )
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByTestId('test.e.announce')).toBeNull()
    expect(screen.getByTestId('test.e.body')).toHaveTextContent('Orders appear here once a customer places one.')
  })

  it('error: the alert region mounts empty and is filled after mount; trace id; Try again', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    render(
      <EmptyState variant="error" title="The orders could not be loaded." traceId="4f2a9c" onRetry={onRetry} testId="test.e">
        The room did not answer. Your notes are safe.
      </EmptyState>,
    )
    const region = screen.getByRole('alert')
    expect(region).toBeEmptyDOMElement()
    await waitFor(() => expect(region).toHaveTextContent('The orders could not be loaded.'))
    expect(screen.getByTestId('test.e')).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('test.e.trace')).toHaveTextContent('4f2a9c')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    await expectNoAxeViolations()
  })

  it('retrying: pending, a second press does nothing, and the alert region does not read "Trying again…"', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    render(<EmptyState variant="error" title="Failed to load." onRetry={onRetry} isRetrying testId="test.e" />)
    expect(screen.getByTestId('test.e')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('test.e.retry')).toHaveAttribute('data-state', 'pending')
    await user.click(screen.getByTestId('test.e.retry'))
    expect(onRetry).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Failed to load.'))
    expect(screen.getByRole('alert')).not.toHaveTextContent('Trying again')
  })

  it('a new attempt empties and refills the region, so the failure is announced again', async () => {
    const { rerender } = render(<EmptyState variant="error" title="Failed." attempt={1} testId="test.e" />)
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Failed.'))
    const region = screen.getByRole('alert')
    rerender(<EmptyState variant="error" title="Failed." attempt={2} testId="test.e" />)
    expect(screen.getByRole('alert')).toBe(region)
    await waitFor(() => expect(region).toHaveTextContent('Failed.'))
  })

  // Outside act, React draws the emptying and the refilling as it does in a page. The stub is a frame that comes at once,
  // before React's next task: the case where both were drawn together and the region never changed.
  it('a new attempt: the region is empty in the page before it is filled, however soon the frame comes', async () => {
    const act = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const before = act.IS_REACT_ACT_ENVIRONMENT
    act.IS_REACT_ACT_ENVIRONMENT = false
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
      queueMicrotask(() => run(0))
      return 1
    })
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    try {
      const fail = (attempt: number) => root.render(<EmptyState variant="error" title="Failed." attempt={attempt} />)
      const region = () => host.querySelector('[role="alert"]')
      fail(1)
      await vi.waitFor(() => expect(region()).toHaveTextContent('Failed.'))
      const said: string[] = []
      const watch = new MutationObserver(() => said.push(region()?.textContent ?? ''))
      watch.observe(region()!, { childList: true, characterData: true, subtree: true })
      for (const attempt of [2, 3, 4]) {
        said.length = 0
        fail(attempt)
        await vi.waitFor(() => expect(said, `attempt ${attempt}`).toEqual(['', 'Failed.']))
      }
      watch.disconnect()
    } finally {
      root.unmount()
      host.remove()
      frames.mockRestore()
      act.IS_REACT_ACT_ENVIRONMENT = before
    }
  })

  it('error carries the alert icon beside its title, empty carries none; the title words are unchanged', () => {
    const { rerender } = render(<EmptyState variant="error" title="The orders could not be loaded." testId="test.e" />)
    const icon = () => screen.getByTestId('test.e.title').querySelector('svg')
    expect(icon()).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('test.e.title')).toHaveTextContent(/^The orders could not be loaded\.$/)
    rerender(<EmptyState title="No orders yet." testId="test.e" />)
    expect(icon()).toBeNull()
  })
})

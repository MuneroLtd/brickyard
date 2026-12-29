import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { LoadFailure } from '../EmptyState'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { LoadMore, type LoadMoreProps } from './LoadMore'

const button = () => screen.getByRole('button', { name: 'Load older' })
const said = () => screen.getByTestId('errors.older.status')

/** A list's foot whose loads end when the test says so. */
function Foot({ onLoad, ...props }: Partial<LoadMoreProps> & { readonly onLoad?: () => void }) {
  return <LoadMore label="Load older" busyText="Loading older errors…" endText="No older errors." onPress={onLoad} testId="errors.older" {...props} />
}

describe('LoadMore', () => {
  it('a button in words, with parts; Enter and Space load; passes axe', async () => {
    const user = setupUser()
    const onLoad = vi.fn()
    render(<Foot onLoad={onLoad} />)
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('errors.older.button')).toBe(button())
    await user.tab()
    expect(button()).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onLoad).toHaveBeenCalledTimes(2)
    await expectNoAxeViolations()
  })

  it('loads only when pressed: never on scroll or on coming into view', () => {
    const observed = vi.fn()
    class Watcher {
      observe = observed
      unobserve = vi.fn()
      disconnect = vi.fn()
      takeRecords = () => []
    }
    vi.stubGlobal('IntersectionObserver', Watcher)
    const onLoad = vi.fn()
    render(<Foot onLoad={onLoad} />)
    fireEvent.scroll(window)
    fireEvent.scroll(document)
    expect(observed).not.toHaveBeenCalled()
    expect(onLoad).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('busy: says what is happening, keeps focus and refuses a second press', async () => {
    const user = setupUser()
    const onLoad = vi.fn()
    const { rerender } = render(<Foot onLoad={onLoad} />)
    await user.click(button())
    rerender(<Foot onLoad={onLoad} isBusy />)
    const busy = screen.getByRole('button', { name: /Loading older errors…/ })
    expect(busy).toHaveFocus()
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'pending')
    await user.keyboard('{Enter}')
    await user.click(busy)
    expect(onLoad).toHaveBeenCalledTimes(1)
    await expectNoAxeViolations()
  })

  it('new rows are announced as a count, politely, and again when the next load brings as many', () => {
    const { rerender } = render(<Foot />)
    expect(said()).toHaveAttribute('role', 'status')
    expect(said()).toBeEmptyDOMElement()
    rerender(<Foot isBusy />)
    rerender(<Foot announcement="20 more loaded." />)
    expect(said()).toHaveTextContent('20 more loaded.')
    // The words go while the next load runs, so the same words are new again when they come back.
    rerender(<Foot isBusy announcement="20 more loaded." />)
    expect(said()).toBeEmptyDOMElement()
    rerender(<Foot announcement="20 more loaded." />)
    expect(said()).toHaveTextContent('20 more loaded.')
  })

  it('failed: what failed stays above the button, which tries again and keeps focus', async () => {
    const user = setupUser()
    const onLoad = vi.fn()
    const failure = <LoadFailure title="The older errors could not be loaded.">Check the connection, then press Load older again.</LoadFailure>
    const { rerender } = render(<Foot onLoad={onLoad} />)
    await user.click(button())
    rerender(<Foot onLoad={onLoad} isBusy />)
    rerender(<Foot onLoad={onLoad} error={failure} announcement="20 more loaded." />)
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('errors.older.error')).toHaveTextContent('The older errors could not be loaded.')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The older errors could not be loaded.'))
    expect(said()).toBeEmptyDOMElement()
    expect(button()).toHaveFocus()
    expect(screen.getByTestId('errors.older.error').compareDocumentPosition(button()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expectNoAxeViolations()
    await user.keyboard('{Enter}')
    expect(onLoad).toHaveBeenCalledTimes(2)
    // It stays while the next try runs, so nothing jumps.
    rerender(<Foot onLoad={onLoad} error={failure} isBusy />)
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('errors.older.error')).toBeInTheDocument()
  })

  it('an error that is false or null is no failure', () => {
    render(<Foot error={false} />)
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'idle')
  })

  it('an error that is an empty text is no failure', () => {
    render(<Foot error="" announcement="20 more loaded." />)
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'idle')
    expect(said()).toHaveTextContent('20 more loaded.')
  })

  it('the last page: the words take the button’s place, and its focus', async () => {
    const user = setupUser()
    const { rerender } = render(<Foot />)
    await user.click(button())
    rerender(<Foot isBusy />)
    rerender(<Foot hasMore={false} announcement="3 more loaded." />)
    const end = screen.getByTestId('errors.older.end')
    expect(screen.queryByRole('button')).toBeNull()
    expect(end).toHaveTextContent('No older errors.')
    expect(end).toHaveFocus()
    expect(said()).toHaveTextContent('3 more loaded.')
    expect(screen.getByTestId('errors.older')).toHaveAttribute('data-state', 'empty')
    await expectNoAxeViolations()
    // It is not a stop of its own.
    act(() => end.blur())
    await user.tab()
    expect(end).not.toHaveFocus()
  })

  it('focus that has moved on stays where it is', async () => {
    const user = setupUser()
    const page = (props: Partial<LoadMoreProps>) => (
      <>
        <Foot {...props} />
        <button type="button">Elsewhere</button>
      </>
    )
    const { rerender } = render(page({}))
    await user.click(button())
    rerender(page({ isBusy: true }))
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    rerender(page({ hasMore: false }))
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('a list that begins complete takes no focus', () => {
    render(<Foot hasMore={false} />)
    expect(document.body).toHaveFocus()
  })

  it('a Try again button of the failure’s own hands its focus to the button once the load works', async () => {
    const user = setupUser()
    function List() {
      const [failed, setFailed] = useState(true)
      return <Foot error={failed && <LoadFailure title="The older errors could not be loaded." onRetry={() => setFailed(false)} />} />
    }
    render(<List />)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(button()).toHaveFocus()
  })

  it('href: a link to the next page, with no script needed', async () => {
    const html = renderToString(<LoadMore label="Load older" href="/errors?before=1042" />)
    expect(html).toContain('href="/errors?before=1042"')
    render(<LoadMore label="Load older" href="/errors?before=1042" testId="errors.older" />)
    expect(screen.getByRole('link', { name: 'Load older' })).toHaveAttribute('href', '/errors?before=1042')
    await expectNoAxeViolations()
  })

  it('has words of its own for busy and finished, which props replace', () => {
    const { rerender } = render(<LoadMore label="Load older" isBusy />)
    expect(screen.getByRole('button')).toHaveTextContent('Loading…')
    rerender(<LoadMore label="Load older" hasMore={false} />)
    expect(screen.getByText('Nothing more to load.')).toBeInTheDocument()
    rerender(<LoadMore label="Ältere laden" isBusy busyText="Wird geladen…" />)
    expect(screen.getByRole('button')).toHaveTextContent('Wird geladen…')
    rerender(<LoadMore label="Ältere laden" hasMore={false} endText="Keine älteren Fehler." />)
    expect(screen.getByText('Keine älteren Fehler.')).toBeInTheDocument()
  })
})

import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Button } from '../Button'
import { Dialog, DialogTrigger } from '../Dialog'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { ActionReview, type ActionReviewChoice, type ActionReviewProps, type ActionReviewStatus } from './ActionReview'

const noop = () => undefined
const BASE: ActionReviewProps = {
  action: 'Delete 14 recordings',
  target: 'Archive / March',
  effects: ['14 recordings are deleted.', 'Links to them stop working.'],
  reversibility: 'permanent',
  onApprove: noop,
  onReject: noop,
  testId: 'files.review',
}

/** A page whose server answers when told to. */
function Live({ answer }: { readonly answer: ActionReviewStatus | 'fails' }) {
  const [status, setStatus] = useState<ActionReviewStatus>('waiting')
  const [choice, setChoice] = useState<ActionReviewChoice>()
  const [error, setError] = useState<string>()
  const send = (next: ActionReviewChoice) => {
    setChoice(next)
    setError(undefined)
  }
  return (
    <>
      <ActionReview {...BASE} status={status} pendingChoice={choice} error={error} onApprove={() => send('approve')} onReject={() => send('reject')} />
      <button
        type="button"
        onClick={() => {
          setChoice(undefined)
          if (answer === 'fails') setError('The server did not answer. Nothing was deleted.')
          else setStatus(answer)
        }}
      >
        Server answers
      </button>
    </>
  )
}

/** The server's answer arrives by itself: the person's focus stays where it is. */
const serverAnswers = () => screen.getByText('Server answers').dispatchEvent(new MouseEvent('click', { bubbles: true }))

describe('ActionReview', () => {
  it('says the action, its target, its effects, whether it can be undone and who asked; passes axe', async () => {
    render(<ActionReview {...BASE} requestedBy="Tidy-up assistant" statusDetail="Expires today at 15:00" />)
    const review = screen.getByRole('group', { name: 'Delete 14 recordings' })
    expect(review).toHaveAttribute('data-testid', 'files.review')
    expect(review).toHaveAttribute('data-state', 'idle')
    expect(review).toHaveAttribute('data-status', 'waiting')
    expect(within(review).getByRole('heading', { level: 3 })).toHaveTextContent('Delete 14 recordings')
    expect(screen.getByTestId('files.review.target')).toHaveTextContent('Archive / March')
    expect(within(screen.getByTestId('files.review.effects')).getAllByRole('listitem').map((li) => li.textContent)).toEqual(BASE.effects)
    expect(screen.getByTestId('files.review.reversibility')).toHaveTextContent('Cannot be undone.')
    expect(screen.getByTestId('files.review.requested-by')).toHaveTextContent('Tidy-up assistant')
    expect(screen.getByTestId('files.review.status-detail')).toHaveTextContent('Expires today at 15:00')
    await expectNoAxeViolations()
  })

  it.each([
    ['undoable', 'Can be undone.'],
    ['permanent', 'Cannot be undone.'],
    ['unknown', 'Not known whether it can be undone.'],
  ] as const)('%s is said in words', (reversibility, words) => {
    render(<ActionReview {...BASE} reversibility={reversibility} />)
    const line = screen.getByTestId('files.review.reversibility')
    expect(line).toHaveTextContent(words)
    expect(line).toHaveAttribute('data-reversibility', reversibility)
  })

  it('no effects is said, never left blank', () => {
    render(<ActionReview {...BASE} effects={[]} />)
    expect(screen.getByTestId('files.review.effects')).toHaveTextContent('No effects were given.')
  })

  it('draws text it is given as text', () => {
    const text = '<img src=x onerror=alert(1)> **Approve**'
    render(<ActionReview {...BASE} action={text} target={text} effects={[text]} requestedBy={text} />)
    expect(screen.getByTestId('files.review.target').textContent).toBe(text)
    expect(document.querySelector('img')).toBeNull()
  })

  it('takes no focus when it appears, on a page or in a dialog', async () => {
    const user = setupUser()
    const { unmount } = render(<ActionReview {...BASE} />)
    expect(document.body).toHaveFocus()
    unmount()
    render(
      <DialogTrigger>
        <Button>Open</Button>
        <Dialog title="Review a request">
          <ActionReview {...BASE} />
        </Dialog>
      </DialogTrigger>,
    )
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog', { name: 'Review a request' })).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('Tab reaches Reject, then Approve; each is described by the action and by whether it can be undone', async () => {
    const user = setupUser()
    const onApprove = vi.fn()
    const onReject = vi.fn()
    const { unmount } = render(<ActionReview {...BASE} onApprove={onApprove} onReject={onReject} />)
    await user.tab()
    const reject = screen.getByRole('button', { name: 'Reject' })
    expect(reject).toHaveFocus()
    expect(reject).toHaveAccessibleDescription('Delete 14 recordings Cannot be undone.')
    await user.tab()
    const approve = screen.getByRole('button', { name: 'Approve' })
    expect(approve).toHaveFocus()
    expect(approve).toHaveAccessibleDescription('Delete 14 recordings Cannot be undone.')
    expect(onApprove).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onApprove).toHaveBeenCalledTimes(1)
    unmount()
    render(<ActionReview {...BASE} onApprove={onApprove} onReject={onReject} />)
    await user.tab()
    await user.keyboard('[Space]')
    expect(onReject).toHaveBeenCalledTimes(1)
  })

  it('the first press is the only one, before the app says that it is sending; it can be tried again once an error comes', async () => {
    const user = setupUser()
    const onApprove = vi.fn()
    const onReject = vi.fn()
    const own = { ...BASE, onApprove, onReject }
    const { rerender } = render(<ActionReview {...own} />)
    await user.dblClick(screen.getByRole('button', { name: 'Approve' }))
    await user.click(screen.getByTestId('files.review.reject'))
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(onReject).not.toHaveBeenCalled()
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('files.review.approve')).toHaveTextContent('Approving…')
    // A render that says nothing new changes nothing.
    rerender(<ActionReview {...own} statusDetail="Expires today at 15:00" />)
    await user.click(screen.getByTestId('files.review.approve'))
    expect(onApprove).toHaveBeenCalledTimes(1)
    rerender(<ActionReview {...own} error="The server did not answer." />)
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(onApprove).toHaveBeenCalledTimes(2)
    rerender(<ActionReview {...own} error="The server did not answer." pendingChoice="approve" />)
    rerender(<ActionReview {...own} error="The server did not answer." />)
    await user.click(screen.getByRole('button', { name: 'Reject' }))
    expect(onReject).toHaveBeenCalledTimes(1)
    // Another action in the same place is another decision.
    rerender(<ActionReview {...own} action="Delete 2 recordings" error="The server did not answer." />)
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(onApprove).toHaveBeenCalledTimes(3)
  })

  it('a handler that returns a promise: it can be pressed again when that ends, though the app says nothing new', async () => {
    const user = setupUser()
    let end: () => void = noop
    const onApprove = vi.fn(async () => new Promise<void>((resolve) => { end = resolve }))
    render(<ActionReview {...BASE} error="The server did not answer." onApprove={onApprove} />)
    await user.dblClick(screen.getByRole('button', { name: 'Approve' }))
    expect(onApprove).toHaveBeenCalledTimes(1)
    await act(async () => end())
    expect(screen.getByRole('alert')).toHaveTextContent('The server did not answer.')
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(onApprove).toHaveBeenCalledTimes(2)
  })

  it('two presses before the page is drawn again are one call, whichever buttons they are on', () => {
    const onApprove = vi.fn()
    const onReject = vi.fn()
    render(<ActionReview {...BASE} onApprove={onApprove} onReject={onReject} />)
    act(() => {
      fireEvent.click(screen.getByTestId('files.review.approve'))
      fireEvent.click(screen.getByTestId('files.review.approve'))
      fireEvent.click(screen.getByTestId('files.review.reject'))
    })
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(onReject).not.toHaveBeenCalled()
  })

  it('a handler that says nothing holds the buttons for five seconds; then the same error is announced again', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const onApprove = vi.fn()
    const { unmount } = render(<ActionReview {...BASE} error="The server did not answer." onApprove={onApprove} />)
    const press = () => fireEvent.click(screen.getByTestId('files.review.approve'))
    press()
    act(() => void vi.advanceTimersByTime(4900))
    press()
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    act(() => void vi.advanceTimersByTime(200))
    expect(screen.getByRole('alert')).toHaveTextContent('The server did not answer.')
    press()
    expect(onApprove).toHaveBeenCalledTimes(2)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a pendingChoice, and a promise, hold the buttons as long as they last', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const pending = () => screen.getByTestId('files.review').getAttribute('data-state') === 'pending'
    const { rerender, unmount } = render(<ActionReview {...BASE} />)
    fireEvent.click(screen.getByTestId('files.review.approve'))
    act(() => void vi.advanceTimersByTime(1000))
    rerender(<ActionReview {...BASE} pendingChoice="approve" />)
    act(() => void vi.advanceTimersByTime(60_000))
    expect(pending()).toBe(true)
    rerender(<ActionReview {...BASE} />)
    expect(pending()).toBe(false)
    unmount()
    let end: () => void = noop
    render(<ActionReview {...BASE} onApprove={async () => new Promise<void>((resolve) => { end = resolve })} />)
    fireEvent.click(screen.getByTestId('files.review.approve'))
    act(() => void vi.advanceTimersByTime(60_000))
    expect(pending()).toBe(true)
    await act(async () => end())
    expect(pending()).toBe(false)
  })

  it('a handler that throws holds nothing', () => {
    const failures = (event: ErrorEvent) => event.preventDefault()
    window.addEventListener('error', failures)
    const complaints = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    onTestFinished(() => {
      window.removeEventListener('error', failures)
      complaints.mockRestore()
    })
    const onApprove = vi.fn(() => {
      throw new Error('no network')
    })
    const onReject = vi.fn()
    render(<ActionReview {...BASE} onApprove={onApprove} onReject={onReject} />)
    fireEvent.click(screen.getByTestId('files.review.approve'))
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'idle')
    fireEvent.click(screen.getByTestId('files.review.reject'))
    expect(onReject).toHaveBeenCalledTimes(1)
  })

  it('a second failure in the same words is announced again: the alert is empty while the choice is sent', () => {
    const { rerender } = render(<ActionReview {...BASE} error="The server did not answer." />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The server did not answer.')
    rerender(<ActionReview {...BASE} error="The server did not answer." pendingChoice="approve" />)
    expect(alert).toBeEmptyDOMElement()
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'pending')
    rerender(<ActionReview {...BASE} error="The server did not answer." />)
    expect(alert).toHaveTextContent('The server did not answer.')
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'error')
  })

  it('no letter approves: a, y and Enter on the page do nothing', async () => {
    const user = setupUser()
    const onApprove = vi.fn()
    render(<ActionReview {...BASE} onApprove={onApprove} />)
    await user.keyboard('ay{Enter} ')
    expect(onApprove).not.toHaveBeenCalled()
  })

  it('while a choice is sent, its button says so and neither can be pressed again', async () => {
    const user = setupUser()
    const onApprove = vi.fn()
    const onReject = vi.fn()
    render(<ActionReview {...BASE} pendingChoice="approve" onApprove={onApprove} onReject={onReject} />)
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'pending')
    await user.click(screen.getByRole('button', { name: /Approving…/ }))
    await user.click(screen.getByRole('button', { name: 'Reject' }))
    expect(onApprove).not.toHaveBeenCalled()
    expect(onReject).not.toHaveBeenCalled()
    await expectNoAxeViolations()
  })

  it.each([
    ['approved', 'Approved'],
    ['rejected', 'Rejected'],
    ['expired', 'Expired'],
  ] as const)('%s: the buttons go, the status region says so, and focus stays in the review', async (answer, words) => {
    const user = setupUser()
    render(<Live answer={answer} />)
    const region = screen.getByTestId('files.review.status')
    expect(region).toHaveAttribute('role', 'status')
    expect(region).toHaveTextContent('Waiting for a decision')
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    serverAnswers()
    const review = screen.getByRole('group', { name: 'Delete 14 recordings' })
    await vi.waitFor(() => expect(review).toHaveAttribute('data-status', answer))
    expect(screen.getByTestId('files.review.status')).toBe(region)
    expect(region).toHaveTextContent(words)
    expect(review).toHaveAttribute('data-state', 'disabled')
    expect(within(review).queryByRole('button')).not.toBeInTheDocument()
    expect(review).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('a decision made elsewhere takes no focus from where the person is', async () => {
    const { rerender } = render(
      <>
        <input aria-label="Message" />
        <ActionReview {...BASE} />
      </>,
    )
    screen.getByRole('textbox', { name: 'Message' }).focus()
    rerender(
      <>
        <input aria-label="Message" />
        <ActionReview {...BASE} status="approved" statusDetail="By Mira Novak, 14:02" />
      </>,
    )
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus()
  })

  it('a failure is announced in the alert region that was there, focus stays on the button, and it can be tried again', async () => {
    const user = setupUser()
    render(<Live answer="fails" />)
    const alert = screen.getByTestId('files.review.error')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert).toBeEmptyDOMElement()
    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')
    serverAnswers()
    await vi.waitFor(() => expect(alert).toHaveTextContent('The server did not answer. Nothing was deleted.'))
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'error')
    const approve = screen.getByRole('button', { name: 'Approve' })
    expect(approve).toHaveFocus()
    await expectNoAxeViolations()
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('files.review')).toHaveAttribute('data-state', 'pending')
    expect(alert).toBeEmptyDOMElement()
  })

  it('the error’s room stays while a choice is sent, though the app clears the error, so the buttons do not move', async () => {
    const user = setupUser()
    const words = 'The server did not answer. Nothing was deleted.'
    render(<Live answer="fails" />)
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(screen.queryByText(words)).toBeNull()
    serverAnswers()
    await screen.findByText(words)
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(screen.getByText(words).parentElement).toHaveAttribute('aria-hidden', 'true')
    serverAnswers()
    await vi.waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(words))
    expect(screen.getAllByText(words)).toHaveLength(1)
  })

  it('every word it says itself can be replaced', () => {
    const words = {
      target: 'Betrifft',
      effects: 'Folgen',
      requestedBy: 'Angefragt von',
      noEffects: 'Keine Folgen angegeben.',
      undoable: 'Kann rückgängig gemacht werden.',
      permanent: 'Endgültig.',
      unknown: 'Unbekannt, ob umkehrbar.',
      approving: 'Wird genehmigt…',
      rejecting: 'Wird abgelehnt…',
      waiting: 'Wartet',
      approved: 'Genehmigt',
      rejected: 'Abgelehnt',
      expired: 'Abgelaufen',
    }
    const own = { ...BASE, action: 'X', target: 'Y', effects: [], requestedBy: 'Z', words, approveLabel: 'Genehmigen', rejectLabel: 'Ablehnen' }
    const { rerender } = render(<ActionReview {...own} />)
    const said = () => screen.getByTestId('files.review').textContent ?? ''
    expect(said()).toBe('XBetrifftYFolgenKeine Folgen angegeben.Angefragt vonZEndgültig.WartetAblehnenGenehmigen')
    rerender(<ActionReview {...own} pendingChoice="approve" />)
    expect(said()).toContain('Wird genehmigt…')
    rerender(<ActionReview {...own} pendingChoice="reject" />)
    expect(said()).toContain('Wird abgelehnt…')
    for (const status of ['approved', 'rejected', 'expired'] as const) {
      rerender(<ActionReview {...own} status={status} />)
      expect(said()).toMatch(new RegExp(`${words[status]}$`))
    }
  })
})

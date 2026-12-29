import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { CopyButton } from './CopyButton'

const TRACE = '7f2a9c1e4b5d6a7f'

/** user-event brings a working clipboard; these replace its writeText, or take the Clipboard API away. */
function clipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText ? { writeText } : undefined })
}

const copied = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())
const refused = vi.fn<(text: string) => Promise<void>>(() => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')))

describe('CopyButton', () => {
  let user: ReturnType<typeof setupUser>
  beforeEach(() => {
    user = setupUser()
    copied.mockClear()
    refused.mockClear()
    clipboard(copied)
  })
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('copies the value, then says so in words in a status region that was there before; passes axe', async () => {
    const onCopy = vi.fn()
    render(<CopyButton value={TRACE} label="Copy trace id" onCopy={onCopy} testId="order.trace.copy" />)
    const root = screen.getByTestId('order.trace.copy')
    const status = screen.getByRole('status')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(status).toBeEmptyDOMElement()
    await expectNoAxeViolations()

    await user.click(screen.getByRole('button', { name: 'Copy trace id' }))
    await waitFor(() => expect(root).toHaveAttribute('data-state', 'success'))
    expect(copied).toHaveBeenCalledExactlyOnceWith(TRACE)
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent(/^Copied$/)
    expect(screen.getByTestId('order.trace.copy.status')).toBe(status)
    // The button keeps its name, so a test or a voice command finds it again.
    expect(screen.getByTestId('order.trace.copy.button')).toHaveAccessibleName('Copy trace id')
    await expectNoAxeViolations()
  })

  it('Enter and Space copy, and focus stays on the button', async () => {
    render(<CopyButton value={TRACE} label="Copy trace id" />)
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    await user.tab()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied'))
    expect(button).toHaveFocus()
    await user.keyboard('[Space]')
    await waitFor(() => expect(copied).toHaveBeenCalledTimes(2))
    expect(button).toHaveFocus()
  })

  it('the result stays while focus does, however long, and goes when focus leaves', async () => {
    render(
      <>
        <CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />
        <button type="button">Next</button>
      </>,
    )
    const root = screen.getByTestId('order.trace.copy')
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    vi.useFakeTimers()
    act(() => button.focus())
    fireEvent.click(button)
    await act(() => vi.advanceTimersByTimeAsync(60 * 60 * 1000))
    expect(root).toHaveAttribute('data-state', 'success')
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    act(() => screen.getByRole('button', { name: 'Next' }).focus())
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('a press elsewhere lands before the words go, so nothing moves under the pointer', async () => {
    render(
      <>
        <CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />
        <button type="button">Next</button>
      </>,
    )
    const root = screen.getByTestId('order.trace.copy')
    const next = screen.getByRole('button', { name: 'Next' })
    await user.click(screen.getByRole('button', { name: 'Copy trace id' }))
    await waitFor(() => expect(root).toHaveAttribute('data-state', 'success'))
    await user.pointer({ target: next, keys: '[MouseLeft>]' })
    expect(next).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    await user.pointer({ target: next, keys: '[/MouseLeft]' })
    await waitFor(() => expect(root).toHaveAttribute('data-state', 'idle'))
  })

  it('the result stays when the window loses focus, as it does on the way to paste', async () => {
    render(<CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />)
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    await user.click(button)
    await waitFor(() => expect(screen.getByTestId('order.trace.copy')).toHaveAttribute('data-state', 'success'))
    // A window that loses focus blurs the button and leaves it the document's active element.
    fireEvent.blur(button)
    expect(button).toHaveFocus()
    expect(screen.getByTestId('order.trace.copy')).toHaveAttribute('data-state', 'success')
  })

  it('where a press gives the button no focus, the result goes when the pointer leaves', async () => {
    render(<CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />)
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    const root = screen.getByTestId('order.trace.copy')
    await user.click(button)
    await waitFor(() => expect(root).toHaveAttribute('data-state', 'success'))
    // With focus on the button the pointer may come and go.
    await user.unhover(button)
    expect(root).toHaveAttribute('data-state', 'success')
    act(() => button.blur())
    expect(root).toHaveAttribute('data-state', 'idle')

    // The button takes no focus from a press, as in a browser that gives a pressed button none.
    vi.spyOn(button, 'focus').mockImplementation(() => undefined)
    await user.hover(button)
    fireEvent.click(button)
    await waitFor(() => expect(root).toHaveAttribute('data-state', 'success'))
    expect(button).not.toHaveFocus()
    await user.unhover(button)
    expect(root).toHaveAttribute('data-state', 'idle')
  })

  it.each([
    ['the browser refuses', refused],
    ['there is no Clipboard API (a page served without HTTPS)', undefined],
  ])('when %s, says so and what to do, calls no onCopy and logs nothing', async (_, writeText) => {
    clipboard(writeText)
    const onCopy = vi.fn()
    const logs = (['log', 'warn', 'error', 'info', 'debug'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => undefined))
    render(<CopyButton value={TRACE} label="Copy trace id" onCopy={onCopy} testId="order.trace.copy" />)
    await user.click(screen.getByRole('button', { name: 'Copy trace id' }))
    await waitFor(() => expect(screen.getByTestId('order.trace.copy')).toHaveAttribute('data-state', 'error'))
    expect(screen.getByRole('status')).toHaveTextContent('Not copied. Select the text and copy it.')
    expect(onCopy).not.toHaveBeenCalled()
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled()
      log.mockRestore()
    }
    await expectNoAxeViolations()
  })

  it('copying again renews the message, so it is read again', async () => {
    render(<CopyButton value={TRACE} label="Copy trace id" />)
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    await user.click(button)
    const first = await screen.findByText('Copied')
    await user.click(button)
    await waitFor(() => expect(first).not.toBeInTheDocument())
    expect(screen.getByText('Copied')).toBeInTheDocument()
  })

  it('only the last press counts when an earlier one answers late', async () => {
    const answers: Array<{ readonly ok: () => void; readonly no: () => void }> = []
    clipboard(() => new Promise<void>((ok, no) => answers.push({ ok, no: () => no(new Error('refused')) })))
    render(<CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />)
    const button = screen.getByRole('button', { name: 'Copy trace id' })
    await user.click(button)
    await user.click(button)
    await act(async () => answers[1]?.ok())
    await act(async () => answers[0]?.no())
    expect(screen.getByTestId('order.trace.copy')).toHaveAttribute('data-state', 'success')
  })

  it('every word can be replaced, and showLabel puts the label on the button', async () => {
    render(<CopyButton value={TRACE} label="Trace-ID kopieren" copiedText="Kopiert" failedText="Nicht kopiert." showLabel />)
    const button = screen.getByRole('button', { name: 'Trace-ID kopieren' })
    expect(button).toHaveTextContent('Trace-ID kopieren')
    await user.click(button)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Kopiert'))
    clipboard(refused)
    await user.click(button)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Nicht kopiert.'))
  })

  it('the value is nowhere in the markup, before or after a copy, on the server or in the browser', async () => {
    const ui = <CopyButton value={TRACE} label="Copy trace id" testId="order.trace.copy" />
    expect(renderToString(ui)).not.toContain(TRACE)
    render(ui)
    await user.click(screen.getByRole('button', { name: 'Copy trace id' }))
    await screen.findByText('Copied')
    expect(document.documentElement.outerHTML).not.toContain(TRACE)
    clipboard(refused)
    await user.click(screen.getByRole('button', { name: 'Copy trace id' }))
    await screen.findByText(/Not copied/)
    expect(document.documentElement.outerHTML).not.toContain(TRACE)
  })
})

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Dialog } from '../Dialog'
import { IconButton } from '../IconButton'
import { Link } from '../Link'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { onPageWithKeys } from '../test/keys'
import { Tooltip } from './Tooltip'

const NOTE = 'Runs every night at 02:00.'

function Example({ onPress }: { readonly onPress?: () => void }) {
  return (
    <main>
      <Tooltip trigger={<IconButton label="Export" icon={<svg />} onPress={onPress} />} text={NOTE} testId="reports.export-note" />
      <button type="button">Next</button>
    </main>
  )
}

const tooltip = () => screen.queryByRole('tooltip')

/** Time for the mouse to rest on the button, and for the tooltip to go once it has left. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

describe('Tooltip', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens at once on keyboard focus and stays until focus leaves; passes axe', async () => {
    const user = setupUser()
    render(<Example />)
    expect(tooltip()).toBeNull()
    await user.tab()
    expect(tooltip()).toHaveTextContent(NOTE)
    expect(screen.getByTestId('reports.export-note')).toBe(tooltip())
    expect(tooltip()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
    await user.tab()
    await waitFor(() => expect(tooltip()).toBeNull())
  })

  it('stays as long as focus does', async () => {
    vi.useFakeTimers()
    render(<Example />)
    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => screen.getByRole('button', { name: 'Export' }).focus())
    expect(tooltip()).not.toBeNull()
    await wait(60 * 60 * 1000)
    expect(tooltip()).not.toBeNull()
    act(() => screen.getByRole('button', { name: 'Next' }).focus())
    expect(tooltip()).toBeNull()
    // React Aria opens the next tooltip at once for a short time after one has closed: let that time pass.
    await wait(1000)
  })

  it('opens when the mouse rests on the button, and stays while the pointer is on it or on the tooltip', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = setupUser({ advanceTimers: (ms: number) => vi.advanceTimersByTime(ms) })
    render(<Example />)
    await user.hover(screen.getByRole('button', { name: 'Next' }))
    await user.hover(screen.getByRole('button', { name: 'Export' }))
    expect(tooltip()).toBeNull()
    await wait(600)
    const open = tooltip()
    expect(open).not.toBeNull()
    if (!open) return
    // Over to the tooltip itself, to read it or to select its words.
    await user.hover(open)
    await wait(60 * 60 * 1000)
    expect(tooltip()).toBe(open)
    await user.hover(screen.getByRole('button', { name: 'Next' }))
    await wait(1000)
    expect(tooltip()).toBeNull()
  })

  it('a scroll does not close it (Tab scrolls the page to its button), and it follows a button that moves in a scrolling box', async () => {
    const user = setupUser()
    render(<Example />)
    const button = screen.getByRole('button', { name: 'Export' })
    await user.tab()
    fireEvent.scroll(document)
    expect(tooltip()).not.toBeNull()
    expect(tooltip()?.style.translate).toBe('0px 0px')
    // The box around the button has scrolled by 40 px, the page has not.
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -40, 44, 44))
    fireEvent.scroll(screen.getByRole('main'))
    expect(tooltip()?.style.translate).toBe('0px -40px')
    // React Aria places it anew when the window changes size.
    fireEvent(window, new Event('resize'))
    expect(tooltip()?.style.translate).toBe('')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(tooltip()).toBeNull())
  })

  it('Escape closes it and leaves focus where it is', async () => {
    const user = setupUser()
    render(<Example />)
    await user.tab()
    expect(tooltip()).not.toBeNull()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(tooltip()).toBeNull())
    expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus()
  })

  it('Escape closes the tooltip alone: the page’s Escape and the dialog around it wait for the next one', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const { unmount } = render(onPageWithKeys(<Example />, { onStop, onMute: vi.fn() }))
    await user.tab()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(tooltip()).toBeNull())
    expect(onStop).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onStop).toHaveBeenCalledTimes(1)
    unmount()

    const onOpenChange = vi.fn()
    render(
      <Dialog title="Export" isOpen onOpenChange={onOpenChange}>
        <Example />
      </Dialog>,
    )
    await user.tab()
    await waitFor(() => expect(tooltip()).not.toBeNull())
    // The dialog makes the page behind it inert, and not the note, which the pointer must reach.
    expect(tooltip()?.closest('[inert], [aria-hidden="true"]')).toBeNull()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(tooltip()).toBeNull())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('the button keeps its name; the text is its description, open or closed', async () => {
    const user = setupUser()
    render(<Example />)
    const button = screen.getByRole('button', { name: 'Export' })
    expect(button).toHaveAccessibleDescription(NOTE)
    await user.tab()
    expect(button).toHaveAccessibleName('Export')
    expect(button).toHaveAccessibleDescription(NOTE)
    expect(button.getAttribute('aria-describedby')).toBe(tooltip()?.id)
  })

  it('touch: the first tap runs the button and opens nothing, and the text is still its description', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(<Example onPress={onPress} />)
    const button = screen.getByRole('button', { name: 'Export' })
    await user.pointer([{ keys: '[TouchA]', target: button }])
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(tooltip()).toBeNull()
    expect(button).toHaveAccessibleDescription(NOTE)
  })

  it('a press does not close it', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(<Example onPress={onPress} />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(tooltip()).not.toBeNull()
  })

  it('is read beside a description the trigger has already, on a link too', async () => {
    const user = setupUser()
    render(
      <>
        <Tooltip trigger={<Button disabledReason="Waits for Finance to approve.">Publish</Button>} text="Readers get a mail." />
        <Tooltip trigger={<Link href="#prices">Prices</Link>} text="Opens the price list." />
      </>,
    )
    const publish = screen.getByRole('button', { name: 'Publish' })
    expect(publish).toHaveAccessibleDescription('Readers get a mail. Waits for Finance to approve.')
    await user.tab()
    expect(publish).toHaveAccessibleDescription('Readers get a mail. Waits for Finance to approve.')
    await user.tab()
    await waitFor(() => expect(tooltip()).toHaveTextContent('Opens the price list.'))
    expect(screen.getByRole('link', { name: 'Prices' })).toHaveAccessibleDescription('Opens the price list.')
  })

  it('isOpen controls it, defaultOpen starts it open, and onOpenChange reports it', async () => {
    const user = setupUser()
    const onOpenChange = vi.fn()
    const { rerender } = render(<Tooltip trigger={<Button>Export</Button>} text={NOTE} isOpen onOpenChange={onOpenChange} />)
    expect(tooltip()).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(tooltip()).not.toBeNull()
    rerender(<Tooltip trigger={<Button>Export</Button>} text={NOTE} isOpen={false} onOpenChange={onOpenChange} />)
    await waitFor(() => expect(tooltip()).toBeNull())
    render(<Tooltip trigger={<Button>Import</Button>} text="Takes a CSV file." defaultOpen />)
    expect(tooltip()).toHaveTextContent('Takes a CSV file.')
  })

  it('a server page has the button and its description', () => {
    const html = renderToString(<Example />)
    expect(html).toContain('aria-describedby')
    expect(html).toContain(NOTE)
    expect(html).not.toContain('role="tooltip"')
  })
})

import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '../Dialog/Dialog'
import { expectNoAxeViolations } from '../test/a11y'
import { TypedConfirm } from './TypedConfirm'

interface HarnessProps {
  readonly onConfirm: () => void
  readonly onCancel?: () => void
  readonly pending?: boolean
}

function Harness({ onConfirm, onCancel = () => undefined, pending = false }: HarnessProps) {
  return (
    <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={pending} onConfirm={onConfirm} onCancel={onCancel} testId="data.purge">
      <p>Every record before 1 March is deleted.</p>
    </TypedConfirm>
  )
}

function PendingHarness({ onConfirm }: { readonly onConfirm: () => void }) {
  const [pending, setPending] = useState(false)
  return (
    <Harness
      pending={pending}
      onConfirm={() => {
        setPending(true)
        onConfirm()
      }}
    />
  )
}

describe('TypedConfirm', () => {
  it('starts in the box, the action aria-disabled with its reason as description; passes axe', async () => {
    render(<Harness onConfirm={vi.fn()} />)
    const box = screen.getByRole('textbox', { name: 'Type PURGE to confirm' })
    expect(box).toHaveFocus()
    expect(box).toHaveAccessibleDescription('Exactly as shown, in capitals.')
    expect(box).toHaveAttribute('autocomplete', 'off')
    const action = screen.getByRole('button', { name: 'Purge records' })
    expect(action).toHaveAttribute('aria-disabled', 'true')
    expect(action).toHaveAccessibleDescription('Enabled once the box says PURGE.')
    expect(action).toHaveAttribute('data-state', 'disabled')
    expect(screen.getByTestId('data.purge')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it("the reason is the action's disabledReason: part confirm.reason, a line under the actions after both buttons", () => {
    render(<Harness onConfirm={vi.fn()} />)
    const reason = screen.getByTestId('data.purge.confirm.reason')
    expect(reason).toHaveTextContent('Enabled once the box says PURGE.')
    const action = screen.getByTestId('data.purge.confirm')
    expect(action.getAttribute('aria-describedby')?.split(' ')).toEqual([reason.id])
    for (const button of [screen.getByTestId('data.purge.cancel'), action]) {
      expect(button.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('a refused press is answered by the box (invalid, the alert, focus), not by a second "Not yet:" on the reason', async () => {
    const user = setupUser()
    render(<Harness onConfirm={vi.fn()} />)
    await user.type(screen.getByRole('textbox'), 'PU')
    await user.click(screen.getByRole('button', { name: 'Purge records' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Type PURGE exactly, in capitals.')
    expect(screen.getByTestId('data.purge.confirm.reason')).toHaveTextContent('Enabled once the box says PURGE.')
    expect(screen.getByTestId('data.purge.confirm.reason')).not.toHaveTextContent('Not yet:')
    expect(screen.getByRole('textbox')).toHaveFocus()
  })

  it('refuses a press or Enter before the word is typed exactly, saying what to type', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    const box = screen.getByRole('textbox', { name: 'Type PURGE to confirm' })
    await user.type(box, 'PUR')
    await user.click(screen.getByRole('button', { name: 'Purge records' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveAccessibleDescription('Type PURGE exactly, in capitals. Exactly as shown, in capitals.')
    expect(box).toHaveValue('PUR')
    expect(box).toHaveFocus()
    expect(screen.getByTestId('data.purge')).toHaveAttribute('data-state', 'error')
    expect(screen.getByRole('alert')).toHaveTextContent('Type PURGE exactly, in capitals.')
    expect(screen.getByTestId('data.purge.input')).toBe(box)
    await user.type(box, 'G')
    expect(box).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('data.purge')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('data.purge.error')).toBeEmptyDOMElement()
    await user.clear(box)
    await user.type(box, 'purge{Enter}')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('enables the action once the box says the word, and confirms once', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await user.type(screen.getByRole('textbox'), 'PURGE')
    const action = screen.getByTestId('data.purge.confirm')
    expect(action).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('data.purge')).toHaveAttribute('data-state', 'idle')
    await user.click(action)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('confirms with Enter in the box once the word is there', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await user.type(screen.getByRole('textbox'), 'PURGE{Enter}')
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('pending: says so, keeps the box read-only and takes no second press', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(<PendingHarness onConfirm={onConfirm} />)
    const box = screen.getByRole('textbox')
    await user.type(box, 'PURGE')
    await user.click(screen.getByRole('button', { name: 'Purge records' }))
    await user.click(screen.getByRole('button', { name: 'Purging…' }))
    await user.type(box, '{Enter}')
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(box).toHaveAttribute('readonly')
    expect(screen.getByTestId('data.purge')).toHaveAttribute('data-state', 'pending')
  })

  it('cancels with Cancel', async () => {
    const user = setupUser()
    const onCancel = vi.fn()
    render(<Harness onConfirm={vi.fn()} onCancel={onCancel} />)
    await user.click(screen.getByTestId('data.purge.cancel'))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('initialFocus="cancel" starts on Cancel, the least destructive action; passes axe', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={onConfirm} onCancel={vi.fn()} initialFocus="cancel" testId="data.purge">
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>,
    )
    expect(screen.getByTestId('data.purge.cancel')).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Type PURGE to confirm' })).not.toHaveFocus()
    await expectNoAxeViolations()
    await user.type(screen.getByRole('textbox'), 'PURGE{Enter}')
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('initialFocus="cancel" in an open Dialog starts on Cancel', () => {
    render(
      <Dialog title="Purge old records?" isOpen onOpenChange={vi.fn()}>
        <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={vi.fn()} onCancel={vi.fn()} initialFocus="cancel" testId="data.purge">
          <p>Every record before 1 March is deleted.</p>
        </TypedConfirm>
      </Dialog>,
    )
    expect(screen.getByTestId('data.purge.cancel')).toHaveFocus()
  })

  it('initialFocus="input" (the default) in an open Dialog starts in the box', () => {
    render(
      <Dialog title="Purge old records?" isOpen onOpenChange={vi.fn()}>
        <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={vi.fn()} onCancel={vi.fn()} initialFocus="input" testId="data.purge">
          <p>Every record before 1 March is deleted.</p>
        </TypedConfirm>
      </Dialog>,
    )
    expect(screen.getByRole('textbox', { name: 'Type PURGE to confirm' })).toHaveFocus()
  })

  it('initialFocus="none" (the body in a page, outside a dialog) takes no focus on mount; passes axe', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={onConfirm} onCancel={vi.fn()} initialFocus="none" testId="data.purge">
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>,
    )
    expect(document.body).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Type PURGE to confirm' })).not.toHaveFocus()
    expect(screen.getByTestId('data.purge.cancel')).not.toHaveFocus()
    await expectNoAxeViolations()
    await user.type(screen.getByRole('textbox'), 'PURGE{Enter}')
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('defaultValue fills the box; the action waits until it says the word', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={onConfirm} onCancel={vi.fn()} defaultValue="PUR" testId="data.purge">
        x
      </TypedConfirm>,
    )
    const box = screen.getByRole('textbox', { name: 'Type PURGE to confirm' })
    expect(box).toHaveValue('PUR')
    expect(screen.getByTestId('data.purge.confirm')).toHaveAttribute('aria-disabled', 'true')
    await user.type(box, 'GE')
    expect(screen.getByTestId('data.purge.confirm')).not.toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('data.purge.confirm'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('defaultValue equal to the word enables the action at once', async () => {
    const user = setupUser()
    const onConfirm = vi.fn()
    render(
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={onConfirm} onCancel={vi.fn()} defaultValue="PURGE" testId="data.purge">
        x
      </TypedConfirm>,
    )
    expect(screen.getByRole('textbox')).toHaveValue('PURGE')
    const action = screen.getByTestId('data.purge.confirm')
    expect(action).not.toHaveAttribute('aria-disabled', 'true')
    expect(action).not.toHaveAccessibleDescription('Enabled once the box says PURGE.')
    await user.click(action)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('a lower-case word gets help without "capitals"', () => {
    render(<TypedConfirm word="delete" actionLabel="Delete" pendingLabel="Deleting…" pending={false} onConfirm={vi.fn()} onCancel={vi.fn()}>x</TypedConfirm>)
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Exactly as shown.')
  })
})

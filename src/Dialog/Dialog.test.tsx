import { render, screen, waitFor } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from './Dialog'
import { holdExitAnimations } from '../test/animations'
import { onPageWithKeys } from '../test/keys'

function Confirm({ onDelete }: { readonly onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onPress={() => setOpen(true)}>Delete note…</Button>
      <Dialog title="Delete this note?" role="alertdialog" describedBy="consequence" isOpen={open} onOpenChange={setOpen} testId="review.delete-note">
        <DialogBody>
          <p id="consequence">The note and its box are removed for everyone. This cannot be undone.</p>
        </DialogBody>
        <DialogActions testId="review.delete-note.actions">
          <Button onPress={() => setOpen(false)}>Keep it</Button>
          <Button
            variant="danger"
            onPress={() => {
              onDelete()
              setOpen(false)
            }}
          >
            Delete note
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('opens as a named alertdialog described by its consequence, with test IDs; passes axe', async () => {
    const user = setupUser()
    render(<Confirm onDelete={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Delete note…' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this note?' })
    expect(dialog).toHaveAccessibleDescription('The note and its box are removed for everyone. This cannot be undone.')
    expect(dialog).toHaveAttribute('data-testid', 'review.delete-note')
    expect(dialog).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('review.delete-note.title')).toHaveTextContent('Delete this note?')
    await expectNoAxeViolations()
  })

  it('contains focus, closes on Esc and returns focus to the opener', async () => {
    const user = setupUser()
    render(<Confirm onDelete={vi.fn()} />)
    const opener = screen.getByRole('button', { name: 'Delete note…' })
    await user.click(opener)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.contains(document.activeElement)).toBe(true)
    await user.tab()
    await user.tab()
    await user.tab()
    expect(dialog.contains(document.activeElement)).toBe(true)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('Tab from the last control wraps to the first, and Shift + Tab from the first wraps to the last', async () => {
    const user = setupUser()
    render(<Confirm onDelete={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Delete note…' }))
    await screen.findByRole('alertdialog')
    const keep = screen.getByRole('button', { name: 'Keep it' })
    const remove = screen.getByRole('button', { name: 'Delete note' })
    remove.focus()
    await user.tab()
    expect(keep).toHaveFocus()
    await user.tab({ shift: true })
    expect(remove).toHaveFocus()
  })

  it('runs the danger action once', async () => {
    const user = setupUser()
    const onDelete = vi.fn()
    render(<Confirm onDelete={onDelete} />)
    await user.click(screen.getByRole('button', { name: 'Delete note…' }))
    await user.click(await screen.findByRole('button', { name: 'Delete note' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('works uncontrolled inside a DialogTrigger, with close passed to its children', async () => {
    const user = setupUser()
    render(
      <DialogTrigger>
        <Button>Rename</Button>
        <Dialog title="Rename project">
          {({ close }) => (
            <DialogActions>
              <Button onPress={close}>Cancel</Button>
            </DialogActions>
          )}
        </Dialog>
      </DialogTrigger>,
    )
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    expect(await screen.findByRole('dialog', { name: 'Rename project' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Enter pressed just after Esc does not confirm from the leaving dialog (regression)', async () => {
    const user = setupUser()
    const onDelete = vi.fn()
    render(<Confirm onDelete={onDelete} />)
    await user.click(screen.getByRole('button', { name: 'Delete note…' }))
    const action = await screen.findByRole('button', { name: 'Delete note' })
    action.focus()
    const release = holdExitAnimations()
    try {
      await user.keyboard('{Escape}')
      expect(screen.getByTestId('review.delete-note')).toHaveAttribute('data-state', 'idle')
      expect(screen.getByTestId('review.delete-note.scrim')).toHaveAttribute('inert')
      await user.keyboard('{Enter}')
      expect(onDelete).not.toHaveBeenCalled()
    } finally {
      release()
    }
  })

  it('a press on the scrim does not close it by default; closesOnScrim allows it', async () => {
    const user = setupUser()
    const { rerender } = render(
      <Dialog title="Rename" isOpen onOpenChange={() => undefined} testId="test.d">
        <DialogBody>x</DialogBody>
      </Dialog>,
    )
    await user.click(screen.getByTestId('test.d.scrim'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    const onOpenChange = vi.fn()
    rerender(
      <Dialog title="Rename" isOpen onOpenChange={onOpenChange} closesOnScrim testId="test.d">
        <DialogBody>x</DialogBody>
      </Dialog>,
    )
    await user.click(screen.getByTestId('test.d.scrim'))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('a closing dialog opened from a DialogTrigger takes nothing either: Enter just after Esc does not press its action (regression)', async () => {
    const user = setupUser()
    const onRename = vi.fn()
    render(
      <DialogTrigger>
        <Button>Rename</Button>
        <Dialog title="Rename project" testId="project.rename">
          {({ close }) => (
            <DialogActions>
              <Button
                variant="primary"
                onPress={() => {
                  onRename()
                  close()
                }}
              >
                Rename it
              </Button>
            </DialogActions>
          )}
        </Dialog>
      </DialogTrigger>,
    )
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    const action = await screen.findByRole('button', { name: 'Rename it' })
    action.focus()
    const release = holdExitAnimations()
    try {
      await user.keyboard('{Escape}')
      expect(screen.getByTestId('project.rename')).toHaveAttribute('data-state', 'idle')
      expect(screen.getByTestId('project.rename.scrim')).toHaveAttribute('inert')
      await user.keyboard('{Enter}')
      expect(onRename).not.toHaveBeenCalled()
    } finally {
      release()
    }
  })

  it('with a KeymapProvider it is a modal key layer: the page’s bindings wait while it is open, and Esc closes it, not the page', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const onMute = vi.fn()
    render(onPageWithKeys(<Confirm onDelete={vi.fn()} />, { onStop, onMute }))
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
    const opener = screen.getByRole('button', { name: 'Delete note…' })
    await user.click(opener)
    await screen.findByRole('alertdialog')
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(onStop).not.toHaveBeenCalled()
    await waitFor(() => expect(opener).toHaveFocus())
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(2)
  })
})

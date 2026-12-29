import { render, screen, waitFor } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { holdExitAnimations } from '../test/animations'
import { onPageWithKeys } from '../test/keys'
import { Drawer, DrawerTrigger } from './Drawer'

function Detail({ busy = false }: { readonly busy?: boolean }) {
  return (
    <DrawerTrigger>
      <Button>Open note 4</Button>
      <Drawer title="Note 4" isBusy={busy} testId="review.note-detail" actions={<Button variant="primary">Resolve</Button>}>
        <p>The sign is cut off at 00:41.</p>
      </Drawer>
    </DrawerTrigger>
  )
}

describe('Drawer', () => {
  it('opens a dialog named by its title, with Close, body and actions parts', async () => {
    const user = setupUser()
    render(<Detail />)
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    const drawer = await screen.findByRole('dialog', { name: 'Note 4' })
    expect(drawer).toHaveAttribute('data-testid', 'review.note-detail')
    expect(drawer).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('review.note-detail.close')).toHaveAccessibleName('Close')
    expect(screen.getByTestId('review.note-detail.body')).toHaveTextContent('cut off')
    expect(screen.getByTestId('review.note-detail.actions')).toContainElement(screen.getByRole('button', { name: 'Resolve' }))
    await expectNoAxeViolations()
  })

  it('closes with Close and with Esc, returning focus to the opener', async () => {
    const user = setupUser()
    render(<Detail />)
    const opener = screen.getByRole('button', { name: 'Open note 4' })
    await user.click(opener)
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(opener)
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('Tab from the last control wraps to the first, and Shift + Tab from the first wraps to the last', async () => {
    const user = setupUser()
    render(<Detail />)
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    await screen.findByRole('dialog', { name: 'Note 4' })
    const close = screen.getByRole('button', { name: 'Close' })
    const resolve = screen.getByRole('button', { name: 'Resolve' })
    resolve.focus()
    await user.tab()
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(resolve).toHaveFocus()
  })

  it('loading: the body is aria-busy and data-state=loading', async () => {
    const user = setupUser()
    render(<Detail busy />)
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    expect(await screen.findByTestId('review.note-detail.body')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'loading')
  })

  it('a press on the scrim closes it (it holds detail, not typed work)', async () => {
    const user = setupUser()
    render(<Detail />)
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    await screen.findByRole('dialog')
    await user.click(screen.getByTestId('review.note-detail.scrim'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('a kept-mounted Drawer that closes takes nothing: inert, data-state closed, its focused control blurred, so Enter just after Esc does not press it (regression)', async () => {
    const user = setupUser()
    const onResolve = vi.fn()
    function Controlled() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <Button onPress={() => setOpen(true)}>Open note 4</Button>
          <Drawer
            title="Note 4"
            isOpen={open}
            onOpenChange={setOpen}
            testId="review.note-detail"
            actions={
              <Button
                variant="primary"
                onPress={() => {
                  onResolve()
                  setOpen(false)
                }}
              >
                Resolve
              </Button>
            }
          >
            <p>The sign is cut off at 00:41.</p>
          </Drawer>
        </>
      )
    }
    render(<Controlled />)
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    const action = await screen.findByRole('button', { name: 'Resolve' })
    action.focus()
    const release = holdExitAnimations()
    try {
      await user.keyboard('{Escape}')
      expect(screen.getByTestId('review.note-detail')).toHaveAttribute('data-state', 'idle')
      expect(screen.getByTestId('review.note-detail.scrim')).toHaveAttribute('inert')
      expect(action).not.toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onResolve).not.toHaveBeenCalled()
    } finally {
      release()
    }
  })

  it('opened from a DrawerTrigger, a closing Drawer takes nothing either (regression)', async () => {
    const user = setupUser()
    const onResolve = vi.fn()
    render(
      <DrawerTrigger>
        <Button>Open note 4</Button>
        <Drawer title="Note 4" testId="review.note-detail" actions={<Button variant="primary" onPress={onResolve}>Resolve</Button>}>
          <p>The sign is cut off at 00:41.</p>
        </Drawer>
      </DrawerTrigger>,
    )
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    const action = await screen.findByRole('button', { name: 'Resolve' })
    action.focus()
    const release = holdExitAnimations()
    try {
      await user.keyboard('{Escape}')
      expect(screen.getByTestId('review.note-detail')).toHaveAttribute('data-state', 'idle')
      expect(screen.getByTestId('review.note-detail.scrim')).toHaveAttribute('inert')
      await user.keyboard('{Enter}')
      expect(onResolve).not.toHaveBeenCalled()
    } finally {
      release()
    }
  })

  it('with a KeymapProvider it is a modal key layer: the page’s bindings wait while it is open, and Esc closes it, not the page', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const onMute = vi.fn()
    render(onPageWithKeys(<Detail />, { onStop, onMute }))
    await user.click(screen.getByRole('button', { name: 'Open note 4' }))
    await screen.findByRole('dialog', { name: 'Note 4' })
    await user.keyboard('m')
    expect(onMute).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onStop).not.toHaveBeenCalled()
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
  })
})

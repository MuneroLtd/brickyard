import { render, screen, waitFor } from '@testing-library/react'
import { setupUser } from '../test-kit'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { Drawer, DrawerTrigger } from '../Drawer'
import { declared } from '../test/css'
import { onPageWithKeys } from '../test/keys'
import { Popover, PopoverSection } from './Popover'

describe('Popover', () => {
  it('the trigger opens a dialog named by its title; Esc closes and returns focus; passes axe', async () => {
    const user = setupUser()
    render(
      <Popover trigger={<Button>Account</Button>} title="Signed in as Sam" testId="top.account">
        <Button variant="quiet">Sign out</Button>
      </Popover>,
    )
    const trigger = screen.getByRole('button', { name: 'Account' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Signed in as Sam' })
    expect(screen.getByTestId('top.account.dialog')).toBe(dialog)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expectNoAxeViolations()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('label names it when there is no title; children may close it', async () => {
    const user = setupUser()
    render(
      <Popover trigger={<Button>Theme</Button>} label="Theme">
        {({ close }) => <Button onPress={close}>Done</Button>}
      </Popover>,
    )
    await user.click(screen.getByRole('button', { name: 'Theme' }))
    expect(await screen.findByRole('dialog', { name: 'Theme' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('open on a page, every part sits in a landmark or the dialog: the panel around the dialog carries no name of its own (axe region)', async () => {
    const user = setupUser()
    render(
      <main>
        <Popover trigger={<Button>Account</Button>} title="Signed in as Sam" testId="top.account">
          <Button variant="quiet">Sign out</Button>
        </Popover>
      </main>,
    )
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await screen.findByRole('dialog', { name: 'Signed in as Sam' })
    // The dialog is named by its title; the panel holding it is not a dialog, so it takes no name (a name on a
    // generic element is not allowed, and axe then counts the panel as content outside any landmark).
    const panel = screen.getByTestId('top.account')
    expect(panel).not.toHaveAttribute('role')
    expect(panel).not.toHaveAttribute('aria-labelledby')
    expect(panel).not.toHaveAttribute('aria-label')
    const result = await axe.run(document.body, { runOnly: { type: 'rule', values: ['region'] } })
    expect(result.violations.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target.join(' ')))).toEqual([])
  })

  it('starts open with defaultOpen, and still closes on Esc', async () => {
    const user = setupUser()
    render(
      <Popover
        trigger={<Button>Account</Button>}
        title="Signed in as Sam"
        defaultOpen
      >
        <Button variant="quiet">Sign out</Button>
      </Popover>,
    )
    expect(await screen.findByRole('dialog', { name: 'Signed in as Sam' })).toBeInTheDocument()
    // The open popover hides the page from assistive tech, so the trigger is found among hidden elements.
    expect(screen.getByRole('button', { name: 'Account', hidden: true })).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('PopoverSection: groups of its content, each ruled off from the next, with test IDs; passes axe', async () => {
    const user = setupUser()
    render(
      <Popover trigger={<Button>Account</Button>} title="Account" testId="top.account">
        <PopoverSection testId="top.account.who">
          <p>Signed in as Sam</p>
        </PopoverSection>
        <PopoverSection testId="top.account.out">
          <Button variant="quiet">Sign out</Button>
        </PopoverSection>
      </Popover>,
    )
    await user.click(screen.getByRole('button', { name: 'Account' }))
    const dialog = await screen.findByRole('dialog', { name: 'Account' })
    const who = screen.getByTestId('top.account.who')
    const out = screen.getByTestId('top.account.out')
    expect(dialog).toContainElement(who)
    expect(who).toHaveTextContent('Signed in as Sam')
    expect(out).toContainElement(screen.getByRole('button', { name: 'Sign out' }))
    // A rule between groups: the first has its edge, the last none.
    expect(declared(who, 'Popover', 'border-block-end').at(-1)).toMatch(/var\(--border-width-1\) solid var\(--border\)/)
    expect(declared(out, 'Popover', 'border-block-end').at(-1)).toBe('0')
    await expectNoAxeViolations()
  })

  describe('with a KeymapProvider', () => {
    function Account() {
      return (
        <Popover trigger={<Button>Account</Button>} title="Account">
          <PopoverSection>
            <p>Signed in as Sam</p>
          </PopoverSection>
          <PopoverSection>
            <Button variant="quiet">Sign out</Button>
          </PopoverSection>
        </Popover>
      )
    }

    it('closes on Esc and gives focus back to its trigger, without the page’s own Esc binding firing', async () => {
      const user = setupUser()
      const onStop = vi.fn()
      render(onPageWithKeys(<Account />, { onStop, onMute: vi.fn() }))
      const trigger = screen.getByRole('button', { name: 'Account' })
      await user.click(trigger)
      await screen.findByRole('dialog', { name: 'Account' })
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(trigger).toHaveFocus())
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(onStop).not.toHaveBeenCalled()
    })

    it('holds the page’s bindings while it is open (the page behind is hidden from assistive tech), and gives them back once it closes', async () => {
      const user = setupUser()
      const onMute = vi.fn()
      render(onPageWithKeys(<Account />, { onStop: vi.fn(), onMute }))
      await user.click(screen.getByRole('button', { name: 'Account' }))
      await screen.findByRole('dialog', { name: 'Account' })
      await user.keyboard('m')
      expect(onMute).not.toHaveBeenCalled()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await user.keyboard('m')
      expect(onMute).toHaveBeenCalledTimes(1)
    })

    it('inside a Drawer, Esc closes the innermost overlay only, then the Drawer; never the page', async () => {
      const user = setupUser()
      const onStop = vi.fn()
      const onMute = vi.fn()
      render(
        onPageWithKeys(
          <DrawerTrigger>
            <Button>Open note 4</Button>
            <Drawer title="Note 4">
              <Popover trigger={<Button>More actions</Button>} title="More actions">
                <Button variant="quiet">Copy link</Button>
              </Popover>
            </Drawer>
          </DrawerTrigger>,
          { onStop, onMute },
        ),
      )
      await user.click(screen.getByRole('button', { name: 'Open note 4' }))
      await screen.findByRole('dialog', { name: 'Note 4' })
      await user.click(screen.getByRole('button', { name: 'More actions' }))
      await screen.findByRole('dialog', { name: 'More actions' })
      await user.keyboard('m')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'More actions' })).toBeNull())
      expect(screen.getByRole('dialog', { name: 'Note 4' })).toBeInTheDocument()
      await user.keyboard('m')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Note 4' })).toBeNull())
      expect(onStop).not.toHaveBeenCalled()
      expect(onMute).not.toHaveBeenCalled()
    })
  })
})

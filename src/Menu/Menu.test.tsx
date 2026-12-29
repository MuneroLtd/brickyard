import { render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { Dialog } from '../Dialog'
import { IconButton } from '../IconButton'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded } from '../test/css'
import { onPageWithKeys } from '../test/keys'
import { Menu, type MenuItem, type MenuSection } from './Menu'

const ITEMS = [
  { id: 'rename', label: 'Rename' },
  { id: 'move', label: 'Move to a folder', description: 'Its link stays the same.' },
  { id: 'publish', label: 'Publish', disabledReason: 'Waits for Finance to approve.' },
  { id: 'history', label: 'Open its history', href: '#history' },
  { id: 'delete', label: 'Delete note', tone: 'danger' },
] as const satisfies readonly MenuItem[]

const SECTIONS = [
  { id: 'note', title: 'This note', items: [ITEMS[0], ITEMS[1]] },
  { id: 'risky', title: 'Cannot be undone', items: [ITEMS[4]] },
] as const satisfies readonly MenuSection[]

const item = (name: string) => screen.getByRole('menuitem', { name })

describe('Menu', () => {
  it('its button opens a menu named by the button, with test IDs and states on every part; passes axe', async () => {
    const user = setupUser()
    render(
      <main>
        <Menu trigger={<Button>Note actions</Button>} items={ITEMS} testId="notes.actions" />
      </main>,
    )
    const trigger = screen.getByRole('button', { name: 'Note actions' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'true')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    const menu = await screen.findByRole('menu', { name: 'Note actions' })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('notes.actions')).toContainElement(menu)
    expect(screen.getByTestId('notes.actions')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('notes.actions.menu')).toBe(menu)
    expect(screen.getAllByTestId('notes.actions.item').map((i) => [i.dataset.key, i.dataset.state])).toEqual([
      ['rename', 'idle'],
      ['move', 'idle'],
      ['publish', 'disabled'],
      ['history', 'idle'],
      ['delete', 'idle'],
    ])
    expect(item('Move to a folder')).toHaveAccessibleDescription('Its link stays the same.')
    await expectNoAxeViolations()
  })

  it('arrows move and wrap, Home and End go to the ends, a letter goes to the item it starts', async () => {
    const user = setupUser()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} />)
    await user.tab()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(item('Rename')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    expect(item('Move to a folder')).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(item('Delete note')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(item('Rename')).toHaveFocus()
    await user.keyboard('{End}')
    expect(item('Delete note')).toHaveFocus()
    await user.keyboard('o')
    expect(item('Open its history')).toHaveFocus()
  })

  it.each([
    ['Enter', '{Enter}', 'Rename'],
    ['Space', '[Space]', 'Rename'],
    ['ArrowDown', '{ArrowDown}', 'Rename'],
    ['ArrowUp', '{ArrowUp}', 'Delete note'],
  ])('%s on the button opens it, on its first or last item', async (_, key, first) => {
    const user = setupUser()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} />)
    await user.tab()
    await user.keyboard(key)
    await waitFor(() => expect(item(first)).toHaveFocus())
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', '[Space]'],
  ])('%s on an item runs it, closes the menu and gives focus back to the button', async (_, key) => {
    const user = setupUser()
    const onAction = vi.fn()
    const onOpenChange = vi.fn()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} onAction={onAction} onOpenChange={onOpenChange} />)
    await user.tab()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(item('Rename')).toHaveFocus())
    await user.keyboard('{ArrowDown}' + key)
    expect(onAction).toHaveBeenCalledExactlyOnceWith('move')
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Note actions' })).toHaveFocus())
  })

  it('Escape closes it, runs nothing and gives focus back to the button', async () => {
    const user = setupUser()
    const onAction = vi.fn()
    const onOpenChange = vi.fn()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} onAction={onAction} onOpenChange={onOpenChange} />)
    await user.click(screen.getByRole('button', { name: 'Note actions' }))
    await screen.findByRole('menu')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Note actions' })).toHaveFocus())
    expect(onAction).not.toHaveBeenCalled()
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
  })

  it('an item that cannot act keeps its place in the arrow order, gives its reason, and refuses the press', async () => {
    const user = setupUser()
    const onAction = vi.fn()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} onAction={onAction} testId="notes.actions" />)
    await user.tab()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(item('Rename')).toHaveFocus())
    await user.keyboard('p')
    const publish = item('Publish')
    expect(publish).toHaveFocus()
    expect(publish).toHaveAttribute('aria-disabled', 'true')
    expect(publish).toHaveAccessibleDescription('Waits for Finance to approve.')
    expect(within(publish).getByText('Waits for Finance to approve.')).toBeVisible()
    await user.keyboard('{Enter}')
    await user.keyboard('[Space]')
    await user.click(publish)
    expect(onAction).not.toHaveBeenCalled()
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('an item with href is a link, and one that cannot be followed yet has no address', async () => {
    const user = setupUser()
    const onAction = vi.fn()
    render(<Menu trigger={<Button>Note actions</Button>} items={[ITEMS[3], { id: 'site', label: 'Open the site', href: '#site', disabledReason: 'Nothing is published yet.' }]} onAction={onAction} />)
    await user.click(screen.getByRole('button', { name: 'Note actions' }))
    await screen.findByRole('menu')
    expect(item('Open its history')).toHaveAttribute('href', '#history')
    expect(item('Open the site')).not.toHaveAttribute('href')
    expect(item('Open the site')).toHaveAttribute('aria-disabled', 'true')
    await user.click(item('Open its history'))
    expect(onAction).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('danger is told by the words; the colour only repeats them', async () => {
    const user = setupUser()
    render(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} />)
    await user.click(screen.getByRole('button', { name: 'Note actions' }))
    await screen.findByRole('menu')
    expect(item('Delete note')).toHaveAttribute('data-tone', 'danger')
    expect(cascaded(item('Delete note'), 'Menu', 'color', () => false)).toBe('var(--danger)')
    expect(item('Rename')).not.toHaveAttribute('data-tone')
  })

  it('sections are groups named by their titles; passes axe', async () => {
    const user = setupUser()
    render(
      <main>
        <Menu trigger={<IconButton icon={<svg />} label="Note actions" />} sections={SECTIONS} testId="notes.actions" />
      </main>,
    )
    await user.click(screen.getByRole('button', { name: 'Note actions' }))
    await screen.findByRole('menu', { name: 'Note actions' })
    expect(within(screen.getByRole('group', { name: 'This note' })).getAllByRole('menuitem')).toHaveLength(2)
    expect(within(screen.getByRole('group', { name: 'Cannot be undone' })).getByRole('menuitem')).toHaveAccessibleName('Delete note')
    expect(screen.getAllByTestId('notes.actions.section').map((s) => s.dataset.key)).toEqual(['note', 'risky'])
    await expectNoAxeViolations()
  })

  it('label names the menu in place of the button’s name', async () => {
    render(<Menu trigger={<Button>More</Button>} label="Actions for note 4" items={ITEMS} defaultOpen />)
    expect(await screen.findByRole('menu', { name: 'Actions for note 4' })).toBeInTheDocument()
  })

  it('isOpen controls it', async () => {
    const user = setupUser()
    const onOpenChange = vi.fn()
    const menu = (isOpen: boolean) => <Menu trigger={<Button>Note actions</Button>} items={ITEMS} isOpen={isOpen} onOpenChange={onOpenChange} />
    const { rerender } = render(menu(true))
    await screen.findByRole('menu')
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    rerender(menu(false))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('an action that opens a dialog gets focus back on the menu’s button when the dialog closes', async () => {
    function Page() {
      const [isAsking, setIsAsking] = useState(false)
      return (
        <>
          <Menu trigger={<Button>Note actions</Button>} items={ITEMS} onAction={(id) => setIsAsking(id === 'delete')} />
          <Dialog title="Delete this note?" isOpen={isAsking} onOpenChange={setIsAsking}>
            <Button>Keep it</Button>
          </Dialog>
        </>
      )
    }
    const user = setupUser()
    render(<Page />)
    await user.tab()
    await user.keyboard('{ArrowUp}')
    await waitFor(() => expect(item('Delete note')).toHaveFocus())
    await user.keyboard('{Enter}')
    await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Note actions' })).toHaveFocus())
  })

  it('with a KeymapProvider, the page’s keys wait while it is open, a letter moves in the menu, and Escape closes the menu only', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const onMute = vi.fn()
    render(onPageWithKeys(<Menu trigger={<Button>Note actions</Button>} items={ITEMS} />, { onStop, onMute }))
    await user.click(screen.getByRole('button', { name: 'Note actions' }))
    await screen.findByRole('menu')
    await user.keyboard('m')
    expect(item('Move to a folder')).toHaveFocus()
    expect(onMute).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(onStop).not.toHaveBeenCalled()
    await user.keyboard('m')
    expect(onMute).toHaveBeenCalledTimes(1)
  })
})

import { act, render, screen, within } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { DiffView } from '../DiffView'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { type Change, type ChangeDecision, ChangeSet, type ChangeSetProps } from './ChangeSet'

const change = (id: string, over: Partial<Change> = {}): Change => ({
  id,
  revision: '1',
  title: `Change ${id}`,
  target: `Target ${id}`,
  effects: [`Effect of ${id}.`],
  reversibility: 'undoable',
  risk: { level: 'standard' },
  ...over,
})
const HIGH = { level: 'high', reason: 'Money leaves the account.' } as const
const noop = () => undefined
const BASE = { label: 'Price changes', ifOneFails: 'stops', onSend: noop, testId: 'shop.changes' } as const
const set = (changes: readonly Change[], props: Partial<ChangeSetProps> = {}) => <ChangeSet {...(BASE as Omit<ChangeSetProps, 'changes'>)} {...(props as object)} changes={changes} />

const root = () => screen.getByTestId('shop.changes')
const row = (id: string) => {
  const found = root().querySelector<HTMLElement>(`li[data-key="${id}"]`)
  if (!found) throw new Error(`no change ${id}`)
  return found
}
const button = (id: string) => within(row(id)).getByRole('button', { name: `Change ${id}` })
const send = () => screen.getByTestId('shop.changes.send')
const said = () => screen.getByTestId('shop.changes.announced')
const failure = () => screen.getByTestId('shop.changes.announced-failure')
const choose = async (user: ReturnType<typeof setupUser>, id: string, name: 'Approve' | 'Reject' | 'Not decided') => {
  if (button(id).getAttribute('aria-expanded') !== 'true') await user.click(button(id))
  await user.click(within(row(id)).getByRole('radio', { name }))
}

describe('ChangeSet: what it shows', () => {
  it('counts the changes, names each one with its risk and where it stands; passes axe at rest and open', async () => {
    const user = setupUser()
    render(set([change('a'), change('b', { risk: HIGH, reversibility: 'permanent' }), change('c', { risk: { level: 'unknown' }, reversibility: 'unknown', effects: [] })]))
    expect(screen.getByRole('group', { name: 'Price changes' })).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('shop.changes.summary')).toHaveTextContent('3 changes, 3 not opened')
    expect(row('b')).toHaveTextContent('High risk')
    expect(row('c')).toHaveTextContent('Risk not known')
    expect(row('a')).toHaveTextContent('Not opened')
    await expectNoAxeViolations(root())
    for (const id of ['a', 'b', 'c']) await user.click(button(id))
    expect(row('b')).toHaveTextContent('High risk: Money leaves the account.')
    expect(row('b')).toHaveTextContent('Cannot be undone.')
    expect(row('c')).toHaveTextContent('No effects were given.')
    expect(row('a')).toHaveTextContent('Target a')
    await expectNoAxeViolations(root())
  })

  it('puts nothing of a change in the page before it is opened', async () => {
    const user = setupUser()
    render(set([change('a', { details: <p>Everything about it</p> })]))
    expect(root()).not.toHaveTextContent('Everything about it')
    expect(root()).not.toHaveTextContent('Effect of a.')
    await user.click(button('a'))
    expect(root()).toHaveTextContent('Everything about it')
  })

  it('says who asks, with its kind in a frame that a name cannot draw', async () => {
    const user = setupUser()
    render(set([change('a', { requestedBy: { kind: 'agent', name: 'Mira, Person', onBehalfOf: 'Jo' } })]))
    await user.click(button('a'))
    expect(screen.getByTestId('shop.changes.requested-by')).toHaveTextContent('Mira, Person, Agent for Jo')
  })

  it('has an empty state with nothing to send', async () => {
    render(set([]))
    expect(root()).toHaveAttribute('data-state', 'empty')
    expect(root()).toHaveTextContent('No changes to review.')
    expect(screen.queryByRole('button')).toBeNull()
    await expectNoAxeViolations(root())
  })

  it('offers nothing for all of them when there is one', () => {
    render(set([change('a')]))
    expect(screen.getByTestId('shop.changes.summary')).toHaveTextContent('1 change, 1 not opened')
    expect(screen.queryByTestId('shop.changes.approve-all')).toBeNull()
    expect(screen.queryByTestId('shop.changes.reject-all')).toBeNull()
  })

  it('draws hostile and very long text as text', async () => {
    const user = setupUser()
    const nasty = '<img src=x onerror=alert(1)>{count} $& ' + 'x'.repeat(3000)
    render(set([{ ...change('a'), title: nasty, target: nasty, effects: [nasty], risk: { level: 'high', reason: nasty }, requestedBy: { kind: 'human', name: nasty } }, change('b')]))
    await user.click(screen.getAllByRole('button')[0]!)
    await user.click(screen.getByRole('radio', { name: 'Approve' }))
    expect(root().querySelector('img')).toBeNull()
    expect(screen.getByTestId('shop.changes.target').textContent).toBe(nasty)
    expect(screen.getByTestId('shop.changes.to-send')).toHaveTextContent('<img src=x onerror=alert(1)>{count} $&')
  })

  it('takes other words', () => {
    render(set([change('a')], { words: { change: 'Une modification', notOpened: 'Non ouverte', send: 'Envoyer' } }))
    expect(root()).toHaveTextContent('Une modification')
    expect(row('a')).toHaveTextContent('Non ouverte')
    expect(send()).toHaveTextContent('Envoyer')
  })

  it('draws on a server, with its live regions there and empty', () => {
    const html = renderToString(set([change('a'), change('b')]))
    expect(html).toContain('Change a')
    expect(html).toContain('role="status"')
    expect(html).not.toContain('Effect of a.')
  })

  it('needs a name', () => {
    vi.spyOn(console, 'error').mockImplementation(noop)
    expect(() => render(set([change('a')], { label: undefined } as unknown as Partial<ChangeSetProps>))).toThrow('name it with a label')
    vi.mocked(console.error).mockRestore()
  })

  it('refuses two changes with one id', () => {
    vi.spyOn(console, 'error').mockImplementation(noop)
    expect(() => render(set([change('a'), change('a')]))).toThrow('two changes have the id "a"')
    vi.mocked(console.error).mockRestore()
  })
})

describe('ChangeSet: choosing and sending', () => {
  it('sends nothing until Send is pressed, then the marks in the order of the list, once', async () => {
    const user = setupUser()
    const onSend = vi.fn<(decisions: readonly ChangeDecision[]) => Promise<unknown>>(() => new Promise(noop))
    render(set([change('a', { revision: '7' }), change('b'), change('c')], { onSend }))
    await choose(user, 'b', 'Reject')
    await choose(user, 'a', 'Approve')
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    expect(row('a')).toHaveTextContent('To approve')
    expect(onSend).not.toHaveBeenCalled()
    expect(screen.getByTestId('shop.changes.tally')).toHaveTextContent('1 to approve, 1 to reject, 1 not decided')
    expect(root()).toHaveTextContent('If one fails, the rest are not run.')
    expect(within(screen.getByTestId('shop.changes.to-send')).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Change a'])
    await user.dblClick(send())
    await user.click(send())
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend).toHaveBeenCalledWith([
      { id: 'a', revision: '7', choice: 'approve' },
      { id: 'b', revision: '1', choice: 'reject' },
    ])
    expect(root()).toHaveAttribute('data-state', 'pending')
    expect(send()).toHaveTextContent('Sending…')
    // Nothing can be changed while it is on its way.
    await user.click(within(row('a')).getByRole('radio', { name: 'Reject' }))
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
  })

  it('says why Send does nothing with no mark', async () => {
    const user = setupUser()
    const onSend = vi.fn()
    render(set([change('a')], { onSend }))
    expect(send()).toHaveAccessibleDescription('Mark a change first.')
    await user.click(send())
    expect(onSend).not.toHaveBeenCalled()
  })

  it('describes the choice with the risk and with whether it can be undone', async () => {
    const user = setupUser()
    render(set([change('a', { risk: HIGH, reversibility: 'permanent' })]))
    await user.click(button('a'))
    expect(screen.getByRole('radiogroup', { name: 'Your decision' })).toHaveAccessibleDescription('High risk: Money leaves the account. Cannot be undone.')
  })

  it('keeps the marks when the send fails, says why, and can send again', async () => {
    const user = setupUser()
    const onSend = vi.fn()
    const { rerender } = render(set([change('a')], { onSend }))
    await choose(user, 'a', 'Approve')
    await user.click(send())
    rerender(set([change('a')], { onSend, error: 'The server did not answer.' }))
    expect(screen.getByTestId('shop.changes.error')).toHaveAttribute('role', 'alert')
    expect(screen.getByTestId('shop.changes.error')).toHaveTextContent('The server did not answer.')
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    await user.click(send())
    expect(onSend).toHaveBeenCalledTimes(2)
  })

  it('will not send a change whose need is not approved, and takes the person to it', async () => {
    const user = setupUser()
    const onSend = vi.fn()
    render(set([change('a'), change('b', { dependsOn: ['a'] })], { onSend }))
    await choose(user, 'b', 'Approve')
    expect(row('b')).toHaveTextContent('Needs a change that is not approved')
    expect(send()).toHaveAccessibleDescription(/Change b.* needs a change that is not approved\./)
    await user.click(send())
    expect(onSend).not.toHaveBeenCalled()
    expect(button('b')).toHaveFocus()
    await user.click(within(row('b')).getByRole('button', { name: /^Open it: .*Change a/ }))
    expect(button('a')).toHaveFocus()
    expect(button('a')).toHaveAttribute('aria-expanded', 'true')
    await choose(user, 'a', 'Approve')
    await user.click(send())
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('says when a need is not in the list', async () => {
    const user = setupUser()
    render(set([change('a', { dependsOn: ['gone'] })]))
    await choose(user, 'a', 'Approve')
    expect(screen.getByTestId('shop.changes.needs')).toHaveTextContent('A change that is not in this list')
    expect(send()).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('ChangeSet: approve all covers only what was opened and may go together', () => {
  const MIXED = [change('a'), change('b'), change('c', { risk: HIGH }), change('d', { reversibility: 'permanent' }), change('e', { dependsOn: ['c'] })]

  it('says how many it covers and what it leaves out, by reason, and only marks', async () => {
    const user = setupUser()
    const onSend = vi.fn()
    render(set(MIXED, { onSend }))
    const all = screen.getByTestId('shop.changes.approve-all')
    expect(all).toHaveAttribute('aria-disabled', 'true')
    expect(all).toHaveAccessibleDescription(/Nothing you have opened can be approved together/)
    for (const id of ['a', 'c', 'd', 'e']) await user.click(button(id))
    expect(all).toHaveTextContent('Approve the 1 you have opened')
    expect(all).toHaveAccessibleDescription('Left out: 1 not opened, 1 high risk, 1 that cannot be undone, 1 waiting for another change.')
    await user.click(all)
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    for (const id of ['b', 'c', 'd', 'e']) expect(row(id)).toHaveAttribute('data-choice', 'undecided')
    expect(said()).toHaveTextContent('1 marked to approve, 4 left out.')
    expect(onSend).not.toHaveBeenCalled()
  })

  it('never covers a change that is shown only in part, until the rest is shown', async () => {
    const user = setupUser()
    const long = Array.from({ length: 2000 }, (_, i) => `line ${i}`).join('\n')
    render(set([change('a', { details: <DiffView label="File" before="" after={long} /> }), change('b', { isDetailsPartial: true }), change('c')]))
    await user.click(button('a'))
    await user.click(button('b'))
    expect(within(row('a')).getByTestId('shop.changes.partial')).toHaveTextContent('Only a part of this change is shown.')
    expect(screen.getByTestId('shop.changes.approve-all')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('shop.changes.approve-all')).toHaveAccessibleDescription(/2 shown only in part/)
  })

  it('rejects all, saying how many were not opened, and keeps the marks that were made with care', async () => {
    const user = setupUser()
    render(set([change('a'), change('b'), change('c')]))
    expect(screen.getByTestId('shop.changes.reject-all')).toHaveTextContent('Reject all 3, 3 not opened')
    await choose(user, 'a', 'Approve')
    expect(screen.getByTestId('shop.changes.reject-all')).toHaveTextContent('Reject the other 2, 2 not opened')
    await user.click(screen.getByTestId('shop.changes.reject-all'))
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    expect(row('b')).toHaveAttribute('data-choice', 'reject')
    expect(said()).toHaveTextContent('2 marked to reject.')
    // The button has gone: focus is on what it did.
    expect(screen.getByTestId('shop.changes.tally')).toHaveFocus()
    await user.click(screen.getByTestId('shop.changes.clear'))
    expect(row('a')).toHaveAttribute('data-choice', 'undecided')
    expect(screen.getByTestId('shop.changes.tally')).toHaveFocus()
  })
})

describe('ChangeSet: news from the server', () => {
  it('a new revision takes the mark away; what is being read stays until the new one is asked for', async () => {
    const user = setupUser()
    const old = [change('a', { effects: ['9 prices go up.'] }), change('b')]
    const { rerender } = render(set(old))
    await choose(user, 'a', 'Approve')
    rerender(set([change('a', { revision: '2', effects: ['900 prices go up.'] }), change('b')]))
    expect(row('a')).toHaveAttribute('data-choice', 'undecided')
    expect(row('a')).toHaveAttribute('data-opened', 'false')
    expect(row('a')).toHaveTextContent('Changed since you opened it')
    expect(row('a')).toHaveTextContent('9 prices go up.')
    expect(row('a')).not.toHaveTextContent('900 prices')
    expect(within(row('a')).queryByRole('radio')).toBeNull()
    expect(said()).toHaveTextContent(/^\u2068?Change a\u2069? changed since you opened it\.$/)
    // Focus was on a radio that has gone.
    expect(button('a')).toHaveFocus()
    await user.click(within(row('a')).getByRole('button', { name: 'Show the new version' }))
    expect(row('a')).toHaveTextContent('900 prices go up.')
    expect(row('a')).toHaveAttribute('data-opened', 'true')
    expect(within(row('a')).getByRole('radio', { name: 'Not decided' })).toBeChecked()
    expect(button('a')).toHaveFocus()
  })

  it('a new revision of a change that is closed must be opened again', async () => {
    const user = setupUser()
    const { rerender } = render(set([change('a'), change('b')]))
    await user.click(button('a'))
    await user.click(button('a'))
    expect(screen.getByTestId('shop.changes.approve-all')).toHaveTextContent('Approve the 1 you have opened')
    rerender(set([change('a', { revision: '2' }), change('b')]))
    expect(row('a')).toHaveAttribute('data-opened', 'false')
    expect(screen.getByTestId('shop.changes.approve-all')).toHaveAttribute('aria-disabled', 'true')
  })

  it('a failure halfway says what was applied, at once for the failure and politely for the whole', async () => {
    const user = setupUser()
    const onRetry = vi.fn(() => new Promise(noop))
    const list = [change('a'), change('b'), change('c')]
    const { rerender } = render(set(list, { onRetry }))
    rerender(set([change('a', { status: 'applied' }), change('b', { status: 'applying' }), change('c', { status: 'approved' })], { onRetry }))
    expect(root()).toHaveAttribute('data-state', 'pending')
    expect(said()).toBeEmptyDOMElement()
    rerender(set([change('a', { status: 'applied' }), change('b', { status: 'failed', statusDetail: 'The printer did not answer.' }), change('c', { status: 'skipped' })], { onRetry }))
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('shop.changes.result')).toHaveTextContent('1 applied, 1 failed, 1 not run')
    expect(said()).toHaveTextContent('1 applied, 1 failed, 1 not run')
    expect(failure()).toHaveTextContent(/^Failed: \u2068?Change b\u2069?$/)
    expect(row('b')).toHaveTextContent('The printer did not answer.')
    const again = within(row('b')).getByRole('button', { name: /^Try again: .*Change b/ })
    await user.dblClick(again)
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onRetry).toHaveBeenCalledWith(['b'])
    // It worked: the button goes, and focus stays with the change.
    rerender(set([change('a', { status: 'applied' }), change('b', { status: 'applied' }), change('c', { status: 'skipped' })], { onRetry }))
    expect(button('b')).toHaveFocus()
    expect(failure()).toBeEmptyDOMElement()
  })

  it('answers that come out of order never bring a mark back', async () => {
    const user = setupUser()
    const { rerender } = render(set([change('a'), change('b')]))
    await choose(user, 'a', 'Approve')
    rerender(set([change('a', { status: 'applied' }), change('b')]))
    rerender(set([change('a', { status: 'applying' }), change('b')]))
    rerender(set([change('a'), change('b')]))
    expect(row('a')).toHaveAttribute('data-choice', 'undecided')
  })

  it('another change’s news does not let Send be pressed twice', async () => {
    const user = setupUser()
    const onSend = vi.fn(() => new Promise(noop))
    const { rerender } = render(set([change('a'), change('b')], { onSend }))
    await choose(user, 'a', 'Approve')
    await user.click(send())
    rerender(set([change('a'), change('b', { status: 'applied' })], { onSend }))
    await user.click(send())
    expect(onSend).toHaveBeenCalledTimes(1)
    rerender(set([change('a', { status: 'applying' }), change('b', { status: 'applied' })], { onSend }))
    expect(screen.queryByTestId('shop.changes.send')).toBeNull()
  })

  it('focus goes to the next change when the one it was in is removed, then to the one before, then to the count', async () => {
    const user = setupUser()
    const { rerender } = render(set([change('a'), change('b'), change('c')]))
    await user.click(button('b'))
    rerender(set([change('a'), change('c')]))
    expect(button('c')).toHaveFocus()
    rerender(set([change('a')]))
    expect(button('a')).toHaveFocus()
    rerender(set([]))
    expect(screen.getByTestId('shop.changes.summary')).toHaveFocus()
  })

  it('leaves focus alone when it is elsewhere', () => {
    const { rerender } = render(set([change('a'), change('b')]))
    rerender(set([change('b')]))
    expect(document.body).toHaveFocus()
  })

  it('focus goes to the result when everything is decided', async () => {
    const user = setupUser()
    function Live() {
      const [changes, setChanges] = useState([change('a'), change('b')])
      return set(changes, { onSend: async (all) => setChanges(changes.map((c) => ({ ...c, status: all.find((d) => d.id === c.id)?.choice === 'approve' ? 'applied' : 'rejected' }))) })
    }
    render(<Live />)
    await choose(user, 'a', 'Approve')
    await choose(user, 'b', 'Reject')
    await user.click(send())
    expect(screen.getByTestId('shop.changes.result')).toHaveFocus()
    expect(screen.getByTestId('shop.changes.result')).toHaveTextContent('1 applied, 1 rejected')
    expect(root()).toHaveAttribute('data-state', 'success')
  })

  it('says how many were added', () => {
    const { rerender } = render(set([change('a')]))
    rerender(set([change('a'), change('b'), change('c')]))
    expect(said()).toHaveTextContent('2 changes were added.')
  })
})

describe('ChangeSet: by keyboard alone', () => {
  it('Space opens a change, and every arrow key chooses', async () => {
    const user = setupUser()
    render(set([change('a'), change('b')]))
    await user.tab()
    await user.keyboard(' ')
    expect(button('a')).toHaveAttribute('aria-expanded', 'true')
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(row('a')).toHaveAttribute('data-choice', 'reject')
    await user.keyboard('{ArrowDown}')
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    await user.keyboard('{ArrowUp}')
    expect(row('a')).toHaveAttribute('data-choice', 'reject')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowLeft}')
    expect(row('a')).toHaveAttribute('data-choice', 'reject')
  })

  it('goes from one change to the next: open, choose, next, and send', async () => {
    const user = setupUser()
    const onSend = vi.fn()
    render(set([change('a'), change('b')], { onSend }))
    await user.tab()
    expect(button('a')).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(row('a')).toHaveAttribute('data-choice', 'approve')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Open next: Change b' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('b')).toHaveFocus()
    expect(button('b')).toHaveAttribute('aria-expanded', 'true')
    // The one that was decided is closed behind the person.
    expect(button('a')).toHaveAttribute('aria-expanded', 'false')
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(row('b')).toHaveAttribute('data-choice', 'reject')
    act(() => send().focus())
    await user.keyboard('{Enter}')
    expect(onSend).toHaveBeenCalledTimes(1)
  })
})

describe('ChangeSet: a thousand changes', () => {
  const MANY = Array.from({ length: 1000 }, (_, i) => change(`c${i}`, i > 0 ? { dependsOn: [`c${i - 1}`] } : {}))

  it('draws fifty, then fifty more, with focus on the first new one', async () => {
    const user = setupUser()
    render(set(MANY))
    expect(root().querySelectorAll('li[data-key]')).toHaveLength(50)
    expect(screen.getByTestId('shop.changes.foot')).toHaveTextContent('50 of 1,000 shown')
    await user.click(screen.getByTestId('shop.changes.more'))
    expect(root().querySelectorAll('li[data-key]')).toHaveLength(100)
    expect(button('c50')).toHaveFocus()
  })

  it('says how many there are in all when only some are loaded, and draws the app’s own foot', () => {
    const more: ReactNode = <button type="button">Load more</button>
    render(set(MANY.slice(0, 20), { total: 1000, foot: more }))
    expect(screen.getByTestId('shop.changes.summary')).toHaveTextContent('1,000 changes')
    expect(screen.getByRole('button', { name: 'Load more' })).toBeInTheDocument()
  })

  it('lists ten of the titles that will be approved, then the rest', async () => {
    const user = setupUser()
    render(set(Array.from({ length: 12 }, (_, i) => change(`c${i}`))))
    for (let i = 0; i < 12; i += 1) await user.click(button(`c${i}`))
    await user.click(screen.getByTestId('shop.changes.approve-all'))
    const list = screen.getByTestId('shop.changes.to-send')
    expect(within(list).getAllByRole('listitem')).toHaveLength(10)
    await user.click(within(list).getByRole('button', { name: 'Show 2 more' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(12)
  })
})

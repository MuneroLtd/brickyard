import { act, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { LoadFailure } from '../EmptyState'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { type ActivityEvent, ActivityTrail, type ActivityTrailProps } from './ActivityTrail'

const event = (id: string, over: Partial<ActivityEvent> = {}): ActivityEvent => ({
  id,
  at: '2026-12-26T14:02:00Z',
  actor: { kind: 'human', name: 'Mira Novak' },
  action: `Did ${id}`,
  target: `Target ${id}`,
  ...over,
})
const BASE = { label: 'Activity', timeZone: 'Europe/London', testId: 'shop.activity' } as const
const trail = (events: readonly ActivityEvent[], props: Partial<ActivityTrailProps> = {}) => (
  <BrickyardProvider locale="en-GB">
    <ActivityTrail {...(BASE as Omit<ActivityTrailProps, 'events'>)} {...(props as object)} events={events} />
  </BrickyardProvider>
)

const root = () => screen.getByTestId('shop.activity')
const entry = (id: string) => {
  const found = root().querySelector<HTMLElement>(`li[data-key="${id}"]`)
  if (!found) throw new Error(`no entry ${id}`)
  return found
}
const undo = (id: string) => within(entry(id)).getByRole('button')
const headings = () => screen.queryAllByRole('heading').map((h) => h.textContent)
const said = () => screen.getByTestId('shop.activity.announced')
const failure = () => screen.getByTestId('shop.activity.announced-failure')
const plain = (el: HTMLElement) => (el.textContent ?? '').replace(/[\u2068\u2069]/g, '')
const AVAILABLE = { undo: { status: 'available' } } as const
const never = () => new Promise(() => undefined)

describe('ActivityTrail: what it shows', () => {
  it('says who, of what kind and for whom, what, to what, and when; passes axe', async () => {
    render(
      trail(
        [
          event('a', { actor: { kind: 'agent', name: 'Mira', onBehalfOf: 'Jo Bell' }, ...AVAILABLE }),
          event('b', { actor: { kind: 'system', name: 'Nightly import' } }),
          event('c', { details: <p>From 4.00 to 4.16</p> }),
        ],
        { onUndo: () => undefined },
      ),
    )
    expect(screen.getByRole('group', { name: 'Activity' })).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('shop.activity.zone')).toHaveTextContent('Times are in London time (Europe/London).')
    expect(entry('a')).toHaveTextContent('Did aTarget aMira, Agent for Jo Bell, 14:02 GMT')
    expect(entry('a')).toHaveAttribute('data-actor', 'agent')
    expect(entry('b')).toHaveTextContent('Nightly import, System')
    expect(entry('c')).toHaveTextContent('Mira Novak, Person')
    expect(entry('c')).toHaveTextContent('From 4.00 to 4.16')
    expect(entry('a').querySelector('time')).toHaveAttribute('datetime', '2026-12-26T14:02:00Z')
    await expectNoAxeViolations(root())
  })

  it('has no button on an entry that cannot be undone, nor without onUndo', () => {
    const { rerender } = render(trail([event('a'), event('b', AVAILABLE)], { onUndo: () => undefined }))
    expect(within(entry('a')).queryByRole('button')).toBeNull()
    expect(undo('b')).toHaveTextContent('Undo')
    rerender(trail([event('b', AVAILABLE)]))
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('names Undo by its word and the action, and describes it by the target and the time', () => {
    render(trail([event('a', AVAILABLE)], { onUndo: () => undefined }))
    expect(undo('a').getAttribute('aria-label')).toBe('Undo: \u2068Did a\u2069')
    expect(undo('a')).toHaveAccessibleDescription('Target a 14:02 GMT')
  })

  it('is empty, loading or failed in words', async () => {
    const { rerender } = render(trail([], { emptyText: 'Nothing matches these filters.', filters: <button type="button">Agents only</button> }))
    expect(root()).toHaveAttribute('data-state', 'empty')
    expect(screen.getByTestId('shop.activity.empty')).toHaveTextContent('Nothing matches these filters.')
    expect(screen.getByRole('button', { name: 'Agents only' })).toBeInTheDocument()
    await expectNoAxeViolations(root())
    rerender(trail([], { isBusy: true }))
    expect(root()).toHaveAttribute('data-state', 'loading')
    expect(root()).toHaveTextContent('Loading…')
    rerender(trail([], { error: <LoadFailure title="The activity could not be loaded." /> }))
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('shop.activity.error')).toHaveTextContent('The activity could not be loaded.')
    // A refresh that fails leaves what is there.
    rerender(trail([event('a')], { error: <LoadFailure title="Not refreshed." /> }))
    expect(entry('a')).toBeInTheDocument()
    expect(root()).toHaveTextContent('Not refreshed.')
  })

  it('draws hostile and very long text as text', () => {
    const nasty = '<img src=x onerror=alert(1)>{name} $& ' + 'x'.repeat(3000)
    render(trail([event('a', { action: nasty, target: nasty, actor: { kind: 'agent', name: nasty, onBehalfOf: nasty }, undo: { status: 'failed', reason: nasty } })], { onUndo: () => undefined }))
    expect(root().querySelector('img')).toBeNull()
    expect(screen.getByTestId('shop.activity.target').textContent).toBe(nasty)
    expect(screen.getByTestId('shop.activity.undo-error').textContent).toContain(nasty)
  })

  it('shows a time that cannot be read as it came', () => {
    render(trail([event('a', { at: 'yesterday' })]))
    expect(screen.getByTestId('shop.activity.time')).toHaveTextContent('yesterday')
  })

  it('takes other words', () => {
    render(trail([event('a', AVAILABLE)], { words: { undo: 'Annuler', human: 'Personne' }, onUndo: () => undefined }))
    expect(undo('a')).toHaveTextContent('Annuler')
    expect(entry('a')).toHaveTextContent('Personne')
  })

  it('draws on a server, with its live regions there and empty', () => {
    const html = renderToString(trail([event('a')]))
    expect(html).toContain('26 December 2026')
    expect(html).toContain('role="status"')
  })

  it('draws a thousand entries', () => {
    render(trail(Array.from({ length: 1000 }, (_, i) => event(`e${i}`))))
    expect(root().querySelectorAll('li')).toHaveLength(1000)
    expect(headings()).toHaveLength(1)
  })
})

describe('ActivityTrail: days and runs', () => {
  it('cuts days in the named zone, across the night the clocks go forward', () => {
    // 29 March 2026: London goes from GMT to BST at 01:00 UTC.
    const events = [event('a', { at: '2026-03-29T23:30:00Z' }), event('b', { at: '2026-03-29T22:30:00Z' }), event('c', { at: '2026-03-29T00:30:00Z' }), event('d', { at: '2026-03-28T23:30:00Z' })]
    const { rerender } = render(trail(events))
    expect(headings()).toEqual(['30 March 2026', '29 March 2026', '28 March 2026'])
    expect(entry('a')).toHaveTextContent('00:30 BST')
    expect(entry('b')).toHaveTextContent('23:30 BST')
    expect(entry('c')).toHaveTextContent('00:30 GMT')
    rerender(trail(events, { timeZone: 'UTC' }))
    expect(headings()).toEqual(['29 March 2026', '28 March 2026'])
  })

  it('tells the two 01:30s apart on the night the clocks go back', () => {
    // 25 October 2026: London goes from BST to GMT at 01:00 UTC, so 01:30 comes twice.
    render(trail([event('a', { at: '2026-10-25T01:30:00Z' }), event('b', { at: '2026-10-25T00:30:00Z' }), event('c', { at: '2026-10-24T23:30:00Z' }), event('d', { at: '2026-10-24T22:30:00Z' })]))
    expect(headings()).toEqual(['25 October 2026', '24 October 2026'])
    expect(screen.getAllByTestId('shop.activity.time').map((t) => t.textContent)).toEqual(['01:30 GMT', '01:30 BST', '00:30 BST', '23:30 BST'])
  })

  it('groups the entries of one run that are next to each other', () => {
    const batch = { id: 'r1', label: 'Import the March orders' }
    render(trail([event('a', { batch }), event('b', { batch }), event('c'), event('d', { batch })], { groupBy: 'batch', headingLevel: 2 }))
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Import the March orders', 'Import the March orders'])
    expect(screen.getAllByTestId('shop.activity.group')).toHaveLength(3)
    // With no day above it, a time says its day.
    expect(entry('a')).toHaveTextContent('26 December 2026 at 14:02 GMT')
  })
})

describe('ActivityTrail: undo', () => {
  it('asks once for a double press, says it is on its way, and does not say it is done', async () => {
    const user = setupUser()
    const onUndo = vi.fn(never)
    render(trail([event('a', AVAILABLE), event('b', AVAILABLE)], { onUndo }))
    await user.dblClick(undo('a'))
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(onUndo).toHaveBeenCalledWith('a')
    expect(entry('a')).toHaveAttribute('data-undo', 'pending')
    expect(undo('a')).toHaveTextContent('Undoing…')
    expect(entry('a')).not.toHaveTextContent('Undone')
    // Another entry's undo does not wait for it.
    await user.click(undo('b'))
    expect(onUndo).toHaveBeenLastCalledWith('b')
  })

  it('a failed undo says the change is still in place, at once, and keeps focus on the button', async () => {
    const user = setupUser()
    const onUndo = vi.fn()
    const { rerender } = render(trail([event('a', AVAILABLE)], { onUndo }))
    await user.click(undo('a'))
    rerender(trail([event('a', { undo: { status: 'pending' } })], { onUndo }))
    rerender(trail([event('a', { undo: { status: 'failed', reason: 'Two prices have changed since.', canRetry: true } })], { onUndo }))
    expect(screen.getByTestId('shop.activity.undo-error')).toHaveTextContent('Not undone. Two prices have changed since. The change is still in place.')
    expect(failure()).toHaveAttribute('role', 'alert')
    expect(failure()).toHaveTextContent('Not undone. Two prices have changed since. The change is still in place.')
    expect(root()).toHaveAttribute('data-state', 'idle')
    expect(undo('a')).toHaveFocus()
    await expectNoAxeViolations(root())
    await user.click(undo('a'))
    expect(onUndo).toHaveBeenCalledTimes(2)
  })

  it('one that cannot be tried again has no button, and focus stays with the entry', async () => {
    const user = setupUser()
    const { rerender } = render(trail([event('a', AVAILABLE)], { onUndo: never }))
    await user.click(undo('a'))
    rerender(trail([event('a', { undo: { status: 'failed', reason: 'It is too old.' } })], { onUndo: never }))
    expect(within(entry('a')).queryByRole('button')).toBeNull()
    expect(entry('a')).toHaveFocus()
  })

  it('undone: the entry stays, says who and when, and takes focus; it is announced politely', async () => {
    const user = setupUser()
    const { rerender } = render(trail([event('a', AVAILABLE)], { onUndo: never }))
    await user.click(undo('a'))
    const undone = { by: { kind: 'human', name: 'Mira Novak' }, at: '2026-12-26T14:10:00Z' } as const
    rerender(trail([event('u', { action: 'Undid a' }), event('a', { undone })], { onUndo: never }))
    expect(entry('a')).toHaveAttribute('data-undo', 'undone')
    expect(screen.getByTestId('shop.activity.undone')).toHaveTextContent('Undone by Mira Novak, Person, 26 December 2026 at 14:10 GMT')
    expect(entry('a')).toHaveFocus()
    expect(plain(said())).toBe('Undone: Did a')
  })

  it('answers that come out of order: undone wins over a late failure', () => {
    const undone = { by: { kind: 'human', name: 'Mira Novak' }, at: '2026-12-26T14:10:00Z' } as const
    const { rerender } = render(trail([event('a', { undo: { status: 'pending' } })], { onUndo: never }))
    rerender(trail([event('a', { undone, undo: { status: 'pending' } })], { onUndo: never }))
    rerender(trail([event('a', { undone, undo: { status: 'failed', reason: 'Too late.' } })], { onUndo: never }))
    expect(screen.queryByTestId('shop.activity.undo-error')).toBeNull()
    expect(failure()).toBeEmptyDOMElement()
    expect(within(entry('a')).queryByRole('button')).toBeNull()
  })

  it('focus goes to the next entry when a filter takes the one it was in, then to the words of an empty trail', async () => {
    const { rerender } = render(trail([event('a', AVAILABLE), event('b', AVAILABLE), event('c')], { onUndo: never }))
    act(() => undo('b').focus())
    rerender(trail([event('a', AVAILABLE), event('c')], { onUndo: never }))
    expect(entry('c')).toHaveFocus()
    rerender(trail([], { onUndo: never }))
    expect(screen.getByTestId('shop.activity.empty')).toHaveFocus()
  })

  it('new entries are not announced and take no focus', () => {
    const { rerender } = render(trail([event('a')]))
    rerender(trail([event('b'), event('a')]))
    expect(said()).toBeEmptyDOMElement()
    expect(document.body).toHaveFocus()
  })

  it('by keyboard alone: Tab goes from Undo to Undo, Enter asks', async () => {
    const user = setupUser()
    const onUndo = vi.fn(never)
    render(trail([event('a', AVAILABLE), event('b'), event('c', AVAILABLE)], { onUndo }))
    await user.tab()
    expect(undo('a')).toHaveFocus()
    await user.tab()
    expect(undo('c')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onUndo).toHaveBeenCalledWith('c')
  })

  it('Space asks too', async () => {
    const user = setupUser()
    const onUndo = vi.fn(never)
    render(trail([event('a', AVAILABLE)], { onUndo }))
    await user.tab()
    await user.keyboard(' ')
    expect(onUndo).toHaveBeenCalledWith('a')
  })
})

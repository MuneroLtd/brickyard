import { render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { AccessGrant, type AccessGrantProps, type AccessPermission } from './AccessGrant'

const READ: AccessPermission = { id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } }
const REFUND: AccessPermission = { id: 'refund', label: 'Refund orders', target: 'Orders under £50', risk: { level: 'high', reason: 'Money leaves the account.' } }
const EXPORT: AccessPermission = { id: 'export', label: 'Export customers', target: 'The customer list', risk: { level: 'unknown' }, description: 'As a file.' }
const noop = () => undefined
const never = () => new Promise(() => undefined)
const BASE: AccessGrantProps = {
  requestedBy: { kind: 'agent', name: 'Refund helper', onBehalfOf: 'Mira Novak' },
  permissions: [READ, REFUND, EXPORT],
  periods: [{ id: 'open', label: 'Until I remove it', isOpenEnded: true }, { id: 'hour', label: 'For 1 hour' }],
  timeZone: 'Europe/London',
  revokeEffect: 'It stops within a minute. Changes it has made stay.',
  onGrant: noop,
  onDeny: noop,
  onRevoke: noop,
  testId: 'orders.access',
}
const ask = (props: Partial<AccessGrantProps> = {}) => (
  <BrickyardProvider locale="en-GB">
    <AccessGrant {...BASE} {...props} />
  </BrickyardProvider>
)
const root = () => screen.getByTestId('orders.access')
const box = (name: string | RegExp) => screen.getByRole('checkbox', { name })
const grant = () => screen.getByTestId('orders.access.grant')
const said = () => screen.getByTestId('orders.access.announced')

describe('AccessGrant: what it shows', () => {
  it('says who asks and why, what for, and until when; nothing is chosen; passes axe', async () => {
    render(ask({ reason: 'To refund the late parcels' }))
    expect(screen.getByRole('group', { name: 'Refund helper asks for access' })).toBe(root())
    expect(root()).toHaveAttribute('data-status', 'waiting')
    expect(screen.getByTestId('orders.access.requested-by')).toHaveTextContent('Refund helper, Agent for Mira Novak')
    expect(screen.getByTestId('orders.access.reason')).toHaveTextContent('To refund the late parcels')
    for (const checkbox of screen.getAllByRole('checkbox')) expect(checkbox).not.toBeChecked()
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
    expect(box('Read orders')).toHaveAccessibleDescription(/On: All orders/)
    await expectNoAxeViolations(root())
  })

  it('draws a period with no end last, and says that it has none', () => {
    render(ask())
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['hour', 'open'])
    expect(screen.getByRole('radio', { name: 'Until I remove it' })).toHaveAccessibleDescription('It has no end date.')
  })

  it('tells a high risk, and one that is not known, in words in the name, with the reason in full', async () => {
    const user = setupUser()
    render(ask())
    expect(box('Refund orders, High risk')).toHaveAccessibleDescription(/Money leaves the account\./)
    expect(box('Export customers, Risk not known')).toHaveAccessibleDescription(/Nobody has said how risky this is\./)
    expect(screen.queryByTestId('orders.access.high-risk-count')).toBeNull()
    await user.click(box(/^Refund/))
    await user.click(box(/^Export/))
    expect(screen.getByTestId('orders.access.high-risk-count')).toHaveTextContent('Includes 1 high-risk permission. Includes 1 permission with a risk not known.')
    expect(grant()).toHaveAccessibleDescription(/^Includes 1 high-risk permission\./)
    await expectNoAxeViolations(root())
  })

  it('draws hostile and very long text as text', () => {
    const nasty = '<img src=x onerror=alert(1)>{target} $& ' + 'x'.repeat(3000)
    render(ask({ requestedBy: { kind: 'agent', name: nasty }, reason: nasty, permissions: [{ id: 'a', label: nasty, target: nasty, description: nasty, risk: { level: 'high', reason: nasty } }], statusDetail: nasty }))
    expect(root().querySelector('img')).toBeNull()
    expect(screen.getByRole('heading').textContent).toBe(`${nasty} asks for access`)
    expect(screen.getByTestId('orders.access.reason').textContent).toBe(nasty)
  })

  it('takes other words', () => {
    render(ask({ words: { grant: 'Accorder', highRisk: 'Risque élevé' } }))
    expect(grant()).toHaveTextContent('Accorder')
    expect(box('Refund orders, Risque élevé')).toBeInTheDocument()
  })

  it('draws on a server with nothing chosen', () => {
    const html = renderToString(ask())
    expect(html).toContain('Read orders')
    expect(html).not.toContain('checked=""')
    expect(html).toContain('role="status"')
  })

  it('draws a thousand permissions, and none', () => {
    const { rerender } = render(ask({ permissions: [] }))
    expect(screen.queryByRole('checkbox')).toBeNull()
    rerender(ask({ permissions: Array.from({ length: 1000 }, (_, i) => ({ ...READ, id: `p${i}`, label: `Read ${i}` })) }))
    expect(root().querySelectorAll('input[type="checkbox"]')).toHaveLength(1000)
  }, 60_000) // a thousand checkboxes take jsdom seconds, more on a busy machine
})

describe('AccessGrant: granting', () => {
  it('refuses Grant with nothing chosen, says what is missing, and focuses the first open question', async () => {
    const user = setupUser()
    const onGrant = vi.fn()
    render(ask({ onGrant }))
    await user.click(grant())
    expect(onGrant).not.toHaveBeenCalled()
    expect(root()).toHaveTextContent('Tick at least one permission.')
    expect(root()).toHaveTextContent('Choose until when.')
    expect(box('Read orders')).toHaveFocus()
    await expectNoAxeViolations(root())
    await user.click(box('Read orders'))
    expect(root()).not.toHaveTextContent('Tick at least one permission.')
    await user.click(grant())
    expect(onGrant).not.toHaveBeenCalled()
    expect(within(screen.getByTestId('orders.access.period')).getByRole('radio', { name: 'For 1 hour' })).toHaveFocus()
  })

  it('by keyboard alone: ticks, chooses, and grants once for two presses, in the order shown', async () => {
    const user = setupUser()
    const onGrant = vi.fn(never)
    render(ask({ onGrant }))
    await user.tab()
    await user.tab()
    await user.keyboard(' ')
    await user.tab({ shift: true })
    await user.keyboard(' ')
    await user.tab()
    await user.tab()
    await user.tab()
    await user.keyboard(' ')
    await user.tab()
    expect(screen.getByTestId('orders.access.deny')).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}{Enter}')
    expect(onGrant).toHaveBeenCalledTimes(1)
    expect(onGrant).toHaveBeenCalledWith({ permissions: ['read', 'refund'], period: 'hour' })
    expect(root()).toHaveAttribute('data-state', 'pending')
    // Nothing can be changed while it is on its way.
    await user.click(box('Read orders'))
    expect(box('Read orders')).toBeChecked()
  })

  it('by keyboard alone: every arrow key chooses a period, and Space presses a button', async () => {
    const user = setupUser()
    const onDeny = vi.fn(never)
    render(ask({ onDeny }))
    const period = (name: string) => screen.getByRole('radio', { name })
    for (let i = 0; i < 4; i += 1) await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(period('Until I remove it')).toBeChecked()
    await user.keyboard('{ArrowUp}')
    expect(period('For 1 hour')).toBeChecked()
    await user.keyboard('{ArrowRight}')
    expect(period('Until I remove it')).toBeChecked()
    await user.keyboard('{ArrowLeft}')
    expect(period('For 1 hour')).toBeChecked()
    await user.tab()
    expect(screen.getByTestId('orders.access.deny')).toHaveFocus()
    await user.keyboard(' ')
    expect(onDeny).toHaveBeenCalledTimes(1)
  })

  it('a grant that was not taken keeps the choices, says why at once, and can be tried again', async () => {
    const user = setupUser()
    const onGrant = vi.fn()
    const { rerender } = render(ask({ onGrant }))
    await user.click(box('Read orders'))
    await user.click(screen.getByRole('radio', { name: 'For 1 hour' }))
    await user.click(grant())
    rerender(ask({ onGrant, error: { choice: 'grant', reason: 'The server did not answer.' } }))
    expect(screen.getByTestId('orders.access.error')).toHaveAttribute('role', 'alert')
    expect(screen.getByTestId('orders.access.error')).toHaveTextContent('Not granted. The server did not answer.')
    expect(box('Read orders')).toBeChecked()
    expect(grant()).toHaveFocus()
    await user.click(grant())
    expect(onGrant).toHaveBeenCalledTimes(2)
  })

  it('a tick goes when the permission it was for changes', async () => {
    const user = setupUser()
    const { rerender } = render(ask())
    await user.click(box('Read orders'))
    rerender(ask({ permissions: [{ ...READ, target: 'All orders and customers' }, REFUND] }))
    expect(box('Read orders')).not.toBeChecked()
  })

  it('denying needs no choice', async () => {
    const user = setupUser()
    const onDeny = vi.fn(never)
    render(ask({ onDeny }))
    await user.dblClick(screen.getByTestId('orders.access.deny'))
    expect(onDeny).toHaveBeenCalledTimes(1)
  })
})

describe('AccessGrant: granted, and after', () => {
  const GRANTED = { status: 'granted', granted: ['read'], endsAt: '2026-12-26T15:02:00Z' } as const

  it('says what was granted, what was not, and when it ends; focus goes to the grant, not to Revoke', async () => {
    const user = setupUser()
    const { rerender } = render(ask({ onGrant: never }))
    await user.click(box('Read orders'))
    await user.click(screen.getByRole('radio', { name: 'For 1 hour' }))
    await user.click(grant())
    rerender(ask(GRANTED))
    expect(root()).toHaveFocus()
    const lists = within(screen.getByTestId('orders.access.granted')).getAllByRole('list')
    expect(lists[0]).toHaveTextContent('Read orders')
    expect(lists[0]).not.toHaveTextContent('Refund')
    expect(lists[1]).toHaveTextContent('Refund orders')
    expect(screen.getByTestId('orders.access.ends')).toHaveTextContent('Ends 26 December 2026 at 15:02 GMT')
    expect(said()).toHaveTextContent('Granted. Ends 26 December 2026 at 15:02 GMT')
    expect(root()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations(root())
  })

  it('never guesses the end, nor what was granted', () => {
    const { rerender } = render(ask({ status: 'granted', granted: ['read'], endsAt: null }))
    expect(screen.getByTestId('orders.access.ends')).toHaveTextContent('Has no end date')
    rerender(ask({ status: 'granted' }))
    expect(screen.getByTestId('orders.access.ends')).toHaveTextContent('Not known when it ends')
    expect(root()).toHaveTextContent('It was not said which permissions were granted.')
  })

  it('an end that has passed is not Expired until the app says so', () => {
    const { rerender } = render(ask({ ...GRANTED, endsAt: '2001-01-01T00:00:00Z' }))
    expect(screen.getByTestId('orders.access.status')).toHaveTextContent(/^Granted$/)
    expect(screen.getByTestId('orders.access.revoke')).toBeInTheDocument()
    rerender(ask({ ...GRANTED, status: 'expired' }))
    expect(screen.getByTestId('orders.access.status')).toHaveTextContent('Expired')
    expect(root()).toHaveAttribute('data-state', 'disabled')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('revokes on one press, with what it does beside it; a failure says that it still has access', async () => {
    const user = setupUser()
    const onRevoke = vi.fn()
    const { rerender } = render(ask({ ...GRANTED, onRevoke }))
    const revoke = screen.getByTestId('orders.access.revoke')
    expect(revoke).toHaveAccessibleDescription('It stops within a minute. Changes it has made stay.')
    await user.dblClick(revoke)
    expect(onRevoke).toHaveBeenCalledTimes(1)
    rerender(ask({ ...GRANTED, onRevoke, error: { choice: 'revoke', reason: 'The server did not answer.' } }))
    expect(screen.getByTestId('orders.access.error')).toHaveTextContent('Not revoked. It still has access. The server did not answer.')
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(revoke).toHaveFocus()
    rerender(ask({ ...GRANTED, status: 'revoked' }))
    expect(root()).toHaveFocus()
    expect(said()).toHaveTextContent('Revoked')
  })

  it('waiting again starts with nothing chosen', async () => {
    const user = setupUser()
    const { rerender } = render(ask())
    await user.click(box('Read orders'))
    rerender(ask({ status: 'denied' }))
    rerender(ask())
    expect(box('Read orders')).not.toBeChecked()
  })

  it('another requester in the same place starts with nothing chosen, and Grant sends nothing', async () => {
    const user = setupUser()
    const onGrant = vi.fn()
    const { rerender } = render(ask({ onGrant }))
    await user.click(box('Read orders'))
    await user.click(screen.getByRole('radio', { name: 'For 1 hour' }))
    rerender(ask({ onGrant, requestedBy: { kind: 'agent', name: 'Export helper' } }))
    expect(box('Read orders')).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'For 1 hour' })).not.toBeChecked()
    await user.click(grant())
    expect(onGrant).not.toHaveBeenCalled()
  })

  it('a period whose words change under the same id is no longer chosen', async () => {
    const user = setupUser()
    const onGrant = vi.fn()
    const { rerender } = render(ask({ onGrant }))
    await user.click(box('Read orders'))
    await user.click(screen.getByRole('radio', { name: 'For 1 hour' }))
    rerender(ask({ onGrant, periods: [{ id: 'hour', label: 'Until I remove it', isOpenEnded: true }] }))
    expect(box('Read orders')).toBeChecked()
    expect(screen.getByRole('radio')).not.toBeChecked()
    await user.click(grant())
    expect(onGrant).not.toHaveBeenCalled()
  })
})

import { act, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import type { RunStatus } from '../internal/oversight'
import { StepList } from '../StepList'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { RunView, type RunViewProps } from './RunView'

const NAME = 'Import the March orders'
const noop = () => undefined
const never = () => new Promise(() => undefined)
const run = (props: Partial<RunViewProps> = {}) => (
  <BrickyardProvider locale="en-GB">
    <RunView name={NAME} status="running" timeZone="Europe/London" testId="orders.run" {...props} />
  </BrickyardProvider>
)
const root = () => screen.getByTestId('orders.run')
const status = () => screen.getByTestId('orders.run.status')
const said = () => (screen.getByTestId('orders.run.announced').textContent ?? '').replace(/[\u2068\u2069]/g, '')
const failure = () => (screen.getByTestId('orders.run.announced-failure').textContent ?? '').replace(/[\u2068\u2069]/g, '')
const names = () => screen.queryAllByRole('button').map((b) => b.textContent)
const ALL = { onPause: noop, onResume: noop, onStop: noop, onRetry: noop }

describe('RunView: what it shows', () => {
  it('is named by the run and says where it stands, who started it, when, and the cost; passes axe', async () => {
    render(run({ ...ALL, statusDetail: 'Row 1,042 of 2,480', startedBy: { kind: 'agent', name: 'Import helper', onBehalfOf: 'Mira Novak' }, startedAt: '2026-12-26T14:02:00Z', cost: '£0.42', costLimit: '£2.00' }))
    expect(screen.getByRole('group', { name: NAME })).toBe(root())
    expect(screen.getByRole('heading', { level: 3, name: NAME })).toBeInTheDocument()
    expect(status()).toHaveTextContent('Running')
    expect(screen.getByTestId('orders.run.status-detail')).toHaveTextContent('Row 1,042 of 2,480')
    const facts = screen.getByTestId('orders.run.facts')
    expect(facts).toHaveTextContent('Started byImport helper, Agent for Mira Novak')
    expect(facts).toHaveTextContent('Started at26 December 2026 at 14:02 GMT')
    expect(facts).toHaveTextContent('Cost so far£0.42')
    expect(facts).toHaveTextContent('Limit£2.00')
    expect(facts).not.toHaveTextContent('Took')
    await expectNoAxeViolations(root())
  })

  it.each<[RunStatus, string, string, string[]]>([
    ['queued', 'pending', 'Queued', ['Stop']],
    ['running', 'pending', 'Running', ['Pause', 'Stop']],
    ['waiting', 'idle', 'Waiting for you', ['Stop']],
    ['pausing', 'pending', 'Pausing…', ['Pausing…', 'Stop']],
    ['paused', 'idle', 'Paused', ['Resume', 'Stop']],
    ['stopping', 'pending', 'Stopping…', []],
    ['stopped', 'idle', 'Stopped', ['Try again']],
    ['done', 'success', 'Done', []],
    ['failed', 'error', 'Failed', ['Try again']],
  ])('%s: its state, its word and its controls', async (now, state, word, controls) => {
    render(run({ ...ALL, status: now }))
    expect(root()).toHaveAttribute('data-status', now)
    expect(root()).toHaveAttribute('data-state', state)
    expect(status()).toHaveTextContent(word)
    expect(names()).toEqual(controls)
    // Nothing is announced for how things are when the page opens.
    expect(said()).toBe('')
    expect(failure()).toBe('')
    await expectNoAxeViolations(root())
  })

  it('has no control without its handler', () => {
    render(run())
    expect(names()).toEqual([])
  })

  it('says how long it took once it has ended, in its two largest units', () => {
    const at = { startedAt: '2026-12-26T14:02:00Z', endedAt: '2026-12-26T14:06:12Z' }
    const { rerender } = render(run({ ...at, status: 'done', cost: '£0.42' }))
    expect(screen.getByTestId('orders.run.facts')).toHaveTextContent(/Took4 mins? 12 secs?/)
    expect(screen.getByTestId('orders.run.facts')).toHaveTextContent('Cost£0.42')
    rerender(run({ startedAt: at.startedAt, endedAt: '2026-12-26T17:02:09Z', status: 'done' }))
    expect(screen.getByTestId('orders.run.facts')).toHaveTextContent(/Took3 hrs?$/)
    rerender(run({ startedAt: at.startedAt, endedAt: 'soon', status: 'done' }))
    expect(screen.getByTestId('orders.run.facts')).not.toHaveTextContent('Took')
  })

  it('draws hostile and very long text as text', () => {
    const nasty = '<img src=x onerror=alert(1)>{name} $& ' + 'x'.repeat(3000)
    render(run({ name: nasty, statusDetail: nasty, cost: nasty, startedAt: nasty, error: { choice: 'stop', reason: nasty }, onStop: noop }))
    expect(root().querySelector('img')).toBeNull()
    expect(screen.getByRole('heading').textContent).toBe(nasty)
    expect(screen.getByTestId('orders.run.error').textContent).toContain(nasty)
  })

  it('takes other words', () => {
    render(run({ status: 'paused', onStop: noop, words: { paused: 'En pause', stop: 'Arrêter' } }))
    expect(status()).toHaveTextContent('En pause')
    expect(names()).toEqual(['Arrêter'])
  })

  it('draws on a server, with its live regions there and empty', () => {
    const html = renderToString(run({ status: 'failed', ...ALL }))
    expect(html).toContain('Try again')
    expect(html).toContain('role="status"')
    expect(html).not.toContain('Import the March orders\u2069: Failed')
  })
})

describe('RunView: stopping is not stopped', () => {
  it('asks once for a double press, and with no answer goes on saying that it asks, never Stopped', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = setupUser({ advanceTimers: vi.advanceTimersByTime })
      const onStop = vi.fn(never)
      render(run({ onStop }))
      await user.dblClick(screen.getByTestId('orders.run.stop'))
      expect(onStop).toHaveBeenCalledTimes(1)
      expect(names()).toEqual(['Asking it to stop…'])
      act(() => vi.advanceTimersByTime(600_000))
      expect(names()).toEqual(['Asking it to stop…'])
      expect(status()).toHaveTextContent('Running')
      expect(root()).not.toHaveTextContent('Stopped')
    } finally {
      vi.useRealTimers()
    }
  })

  it('stopping, with no more news, goes on saying Stopping', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(run({ onStop: noop }))
      rerender(run({ onStop: noop, status: 'stopping' }))
      act(() => vi.advanceTimersByTime(3_600_000))
      expect(status()).toHaveTextContent('Stopping…')
      expect(screen.getByTestId('orders.run.status-detail')).toHaveTextContent('Work in progress may still finish.')
      expect(said()).toBe(`${NAME}: Stopping…`)
      expect(root()).not.toHaveTextContent('Stopped')
    } finally {
      vi.useRealTimers()
    }
  })

  it('a stop that was not taken says at once that it still runs, and can be pressed again', async () => {
    const user = setupUser()
    const onStop = vi.fn()
    const { rerender } = render(run({ onStop }))
    await user.click(screen.getByTestId('orders.run.stop'))
    rerender(run({ onStop, error: { choice: 'stop', reason: 'The server did not answer.' } }))
    const alert = screen.getByTestId('orders.run.error')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert).toHaveTextContent('Not stopped. It is still running. The server did not answer.')
    expect(screen.getByTestId('orders.run.stop')).toHaveFocus()
    await user.click(screen.getByTestId('orders.run.stop'))
    expect(onStop).toHaveBeenCalledTimes(2)
  })

  it('a pause that never answers does not hold Stop, and its failure does not let Stop go', async () => {
    const user = setupUser()
    const onStop = vi.fn(never)
    const props = { onPause: never, onStop }
    const { rerender } = render(run(props))
    await user.click(screen.getByTestId('orders.run.pause'))
    expect(names()).toEqual(['Asking it to pause…', 'Stop'])
    await user.click(screen.getByTestId('orders.run.stop'))
    expect(onStop).toHaveBeenCalledTimes(1)
    rerender(run({ ...props, error: { choice: 'pause', reason: 'Too late.' } }))
    expect(screen.getByTestId('orders.run.error')).toHaveTextContent('Not paused. It is still running. Too late.')
    expect(names()).toEqual(['Pause', 'Asking it to stop…'])
  })

  it('shows what your app says is on its way', () => {
    render(run({ ...ALL, pending: ['stop', 'pause'] }))
    expect(names()).toEqual(['Asking it to pause…', 'Asking it to stop…'])
  })

  it('done while it was being stopped: it says Done', async () => {
    const { rerender } = render(run({ onStop: noop, status: 'stopping' }))
    rerender(run({ onStop: noop, status: 'done' }))
    expect(status()).toHaveTextContent('Done')
    expect(said()).toBe(`${NAME}: Done`)
  })
})

describe('RunView: focus and news', () => {
  it('Pause and Resume are one button, so focus stays on it', async () => {
    const user = setupUser()
    const { rerender } = render(run(ALL))
    await user.tab()
    expect(screen.getByTestId('orders.run.pause')).toHaveFocus()
    await user.keyboard('{Enter}')
    rerender(run({ ...ALL, status: 'pausing' }))
    expect(screen.getByTestId('orders.run.pause')).toHaveFocus()
    rerender(run({ ...ALL, status: 'paused' }))
    expect(screen.getByTestId('orders.run.resume')).toHaveFocus()
    expect(said()).toBe(`${NAME}: Paused`)
    rerender(run({ ...ALL, status: 'running' }))
    expect(screen.getByTestId('orders.run.pause')).toHaveFocus()
    expect(said()).toBe(`${NAME}: Running`)
  })

  it('Space presses the focused button', async () => {
    const user = setupUser()
    const onPause = vi.fn()
    render(run({ ...ALL, onPause }))
    await user.tab()
    await user.keyboard(' ')
    expect(onPause).toHaveBeenCalledTimes(1)
  })

  it('stopped: focus goes to the run, never to Try again', async () => {
    const user = setupUser()
    const { rerender } = render(run(ALL))
    await user.click(screen.getByTestId('orders.run.stop'))
    rerender(run({ ...ALL, status: 'stopping' }))
    expect(root()).toHaveFocus()
    rerender(run({ ...ALL, status: 'stopped', statusDetail: '1,042 orders were imported. They are kept.' }))
    expect(root()).toHaveFocus()
    expect(said()).toBe(`${NAME}: Stopped (1,042 orders were imported. They are kept.)`)
    await user.click(screen.getByTestId('orders.run.retry'))
    rerender(run({ ...ALL, status: 'queued' }))
    expect(root()).toHaveFocus()
  })

  it('leaves focus alone when it is elsewhere', () => {
    const { rerender } = render(run(ALL))
    rerender(run({ ...ALL, status: 'stopped' }))
    expect(document.body).toHaveFocus()
  })

  it('a failure is said at once, and only the newest news is kept', () => {
    const { rerender } = render(run())
    rerender(run({ status: 'waiting' }))
    expect(said()).toBe(`${NAME}: Waiting for you`)
    rerender(run({ status: 'failed', statusDetail: 'The file could not be read.' }))
    expect(failure()).toBe(`${NAME}: Failed (The file could not be read.)`)
    expect(said()).toBe('')
  })

  it('steps, cost and details are not announced', () => {
    const steps = (current: number) => <StepList label="Steps" steps={['a', 'b', 'c'].map((id, i) => ({ id, name: `Step ${id}`, status: i < current ? 'done' : i === current ? 'current' : 'next' }))} />
    const { rerender } = render(run({ children: steps(0), cost: '£0.10' }))
    rerender(run({ children: steps(1), cost: '£0.20', statusDetail: 'Row 900' }))
    rerender(run({ children: steps(2), cost: '£0.30', statusDetail: 'Row 1,000' }))
    expect(said()).toBe('')
    expect(failure()).toBe('')
    // Its content is in no live region.
    const body = screen.getByTestId('orders.run.body')
    expect(body.closest('[aria-live],[role=status],[role=alert],[role=log]')).toBeNull()
    expect(within(body).queryByRole('status')).toBeNull()
    expect(within(body).queryByRole('log')).toBeNull()
  })
})

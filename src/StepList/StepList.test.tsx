import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import themeCss from '../styles/theme-munero.css?raw'
import { setupUser } from '../test-kit'
import { declared } from '../test/css'
import { expectNoAxeViolations } from '../test/a11y'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { type Step, StepList } from './StepList'

// What a summaryText sentence is handed about a step.
interface SummaryStep {
  readonly number: number
  readonly name: string
  readonly word: string
}

// A run of six steps (an order import), app-neutral and invented. `kind` gives each state its name.
const upload: Step = { id: 'upload', name: 'Upload the file', status: 'done', meta: <p>Took 4 s</p> }
const columns: Step = { id: 'columns', name: 'Check the columns', status: 'done', meta: <p>12 columns, all recognised</p> }
const images: Step = { id: 'images', name: 'Check the product images', status: 'done', meta: <p>48 images read</p> }
const running: Step = { id: 'import', name: 'Import 2,480 orders', status: 'current', stateText: 'Running', meta: <p>Orders imported: 42%</p> }
const stock: Step = { id: 'stock', name: 'Recalculate stock levels', status: 'next', meta: <p>About 1 min</p> }
const send: Step = { id: 'send', name: 'Send the summary to the warehouse team', status: 'next' }

function run(kind: 'running' | 'stopped' | 'failed-running' | 'all-done' | 'not-started' | 'waiting'): readonly Step[] {
  switch (kind) {
    case 'stopped':
      return [upload, columns, images, { id: 'import', name: 'Import 2,480 orders', status: 'failed', meta: <p>Stopped at 62%: 14 rows have a date the importer cannot read.</p> }, stock, send]
    case 'failed-running':
      return [upload, columns, { ...images, status: 'failed', meta: <p>3 images could not be read.</p> }, running, stock, send]
    case 'all-done':
      return [upload, columns, images, { ...running, status: 'done', stateText: undefined }, { ...stock, status: 'done' }, { ...send, status: 'done' }]
    case 'not-started':
      return [upload, columns, images, running, stock, send].map((s) => ({ ...s, status: 'next' as const, stateText: undefined }))
    case 'waiting':
      return [
        upload,
        columns,
        images,
        {
          id: 'review',
          name: 'Review the new customers',
          status: 'current',
          stateText: 'Waiting for QA',
          meta: <a href="#review">Review the new customers</a>,
        },
        stock,
        send,
      ]
    default:
      return [upload, columns, images, running, stock, send]
  }
}

const steps = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="import.steps.step"]'))
const step = (key: string) => {
  const found = document.querySelector(`[data-testid="import.steps.step"][data-key="${key}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`no step ${key}`)
  return found
}
const current = () => Array.from(document.querySelectorAll('[aria-current]'))

describe('StepList structure', () => {
  it('a div root holding the summary, then an ol with role="list" named by label, one li step per step', async () => {
    render(<StepList steps={run('running')} label="Steps of the order import" testId="import.steps" />)
    const root = screen.getByTestId('import.steps')
    expect(root.tagName).toBe('DIV')
    const summary = screen.getByTestId('import.steps.summary')
    expect(summary.tagName).toBe('P')
    expect(root.firstElementChild).toBe(summary)
    const list = screen.getByRole('list', { name: 'Steps of the order import' })
    expect(list.tagName).toBe('OL')
    // The explicit role: Safari drops the list role from a list with no bullets (MDN list-style-type).
    expect(list).toHaveAttribute('role', 'list')
    expect(list.parentElement).toBe(root)
    expect(summary.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(6)
    expect(items).toEqual(steps())
    expect(items.map((li) => li.tagName)).toEqual(Array(6).fill('LI'))
    expect(items.map((li) => li.getAttribute('data-key'))).toEqual(['upload', 'columns', 'images', 'import', 'stock', 'send'])
    expect(items.map((li) => li.getAttribute('data-status'))).toEqual(['done', 'done', 'done', 'current', 'next', 'next'])
    // Parts on the scheme: a state word on every step, a meta part only where a step has meta.
    expect(screen.getAllByTestId('import.steps.step.state')).toHaveLength(6)
    expect(screen.getAllByTestId('import.steps.step.meta')).toHaveLength(5)
    expect(within(step('send')).queryByTestId('import.steps.step.meta')).toBeNull()
    await expectNoAxeViolations()
  })

  it('each step reads name, state word, meta, with the pauses in the DOM', () => {
    render(<StepList steps={run('running')} label="Steps" testId="import.steps" />)
    expect(step('import').textContent).toBe('Import 2,480 orders, Running, Orders imported: 42%')
    expect(step('upload').textContent).toBe('Upload the file, Done, Took 4 s')
    // No meta: no trailing pause.
    expect(step('send').textContent).toBe('Send the summary to the warehouse team, Not started')
  })

  it('the default words by status, and a step’s stateText replacing its word, as written', () => {
    render(<StepList steps={run('failed-running')} label="Steps" testId="import.steps" />)
    const words = screen.getAllByTestId('import.steps.step.state').map((w) => w.textContent)
    expect(words).toEqual(['Done', 'Done', 'Failed', 'Running', 'Not started', 'Not started'])
    const { unmount } = render(<StepList steps={[{ id: 'a', name: 'Fetch', status: 'current' }]} label="Steps" testId="other.steps" />)
    expect(screen.getByTestId('other.steps.step.state')).toHaveTextContent(/^In progress$/)
    unmount()
  })
})

describe('StepList aria-current: at most one', () => {
  it('on the current step while a run goes on', () => {
    render(<StepList steps={run('running')} label="Steps" testId="import.steps" />)
    expect(current()).toEqual([step('import')])
    expect(step('import')).toHaveAttribute('aria-current', 'step')
  })

  it('on the current step, not the failed one, when a later step runs after a failure', () => {
    render(<StepList steps={run('failed-running')} label="Steps" testId="import.steps" />)
    expect(current()).toEqual([step('import')])
    expect(step('images')).not.toHaveAttribute('aria-current')
  })

  it('on the failed step where a stopped run ended', () => {
    render(<StepList steps={run('stopped')} label="Steps" testId="import.steps" />)
    expect(current()).toEqual([step('import')])
    expect(step('import')).toHaveAttribute('data-status', 'failed')
    expect(step('import')).toHaveAttribute('aria-current', 'step')
  })

  it('on none when every step is done, or none has started', () => {
    const { unmount } = render(<StepList steps={run('all-done')} label="Steps" testId="import.steps" />)
    expect(steps()).toHaveLength(6)
    expect(current()).toEqual([])
    unmount()
    render(<StepList steps={run('not-started')} label="Steps" testId="import.steps" />)
    expect(steps()).toHaveLength(6)
    expect(current()).toEqual([])
  })
})

describe('StepList summary', () => {
  const summary = () => screen.getByTestId('import.steps.summary')

  it('names the current step, its number of the total and its state word', () => {
    render(<StepList steps={run('running')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('Step 4 of 6: Import 2,480 orders, Running.')
    expect(summary()).not.toHaveAttribute('data-failed')
  })

  it('adds a second sentence for an earlier failed step and takes the danger edge', () => {
    render(<StepList steps={run('failed-running')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('Step 4 of 6: Import 2,480 orders, Running. Step 3 failed: Check the product images.')
    expect(summary()).toHaveAttribute('data-failed')
  })

  it('says where a stopped run ended, that every step is done, or that none has started', () => {
    const { unmount } = render(<StepList steps={run('stopped')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('Stopped at step 4 of 6: Import 2,480 orders, Failed.')
    expect(summary()).toHaveAttribute('data-failed')
    unmount()
    const done = render(<StepList steps={run('all-done')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('All 6 steps done.')
    done.unmount()
    render(<StepList steps={run('not-started')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('6 steps, none started yet.')
  })

  it('keeps the step’s own word as written, never re-cased', () => {
    render(<StepList steps={run('waiting')} label="Steps" testId="import.steps" />)
    expect(summary().textContent).toBe('Step 4 of 6: Review the new customers, Waiting for QA.')
  })

  it('takes its sentences from summaryText, the English defaults kept for the rest', () => {
    const { unmount } = render(
      <StepList
        steps={run('failed-running')}
        label="Steps"
        summaryText={{
          current: (s: SummaryStep, total: number) => `Now ${s.number}/${total} — ${s.name} (${s.word})`,
          failed: (s: SummaryStep) => `Failed earlier: ${s.number} ${s.name}`,
        }}
        testId="import.steps"
      />,
    )
    expect(summary().textContent).toBe('Now 4/6 — Import 2,480 orders (Running) Failed earlier: 3 Check the product images')
    unmount()
    render(<StepList steps={run('stopped')} label="Steps" summaryText={{ current: () => 'unused' }} testId="import.steps" />)
    expect(summary().textContent).toBe('Stopped at step 4 of 6: Import 2,480 orders, Failed.')
  })
})

describe('StepList: a person stopped the run', () => {
  const stopped: readonly Step[] = [upload, columns, { id: 'import', name: 'Import 2,480 orders', status: 'stopped', meta: '1,042 orders are kept.' }, stock]

  it('says Stopped in words, on the step and once in the summary, and is no failure', async () => {
    render(<StepList steps={stopped} label="Steps" testId="import.steps" />)
    expect(step('import').textContent).toBe('Import 2,480 orders, Stopped, 1,042 orders are kept.')
    expect(step('import')).toHaveAttribute('data-status', 'stopped')
    expect(current()).toEqual([step('import')])
    const summary = screen.getByTestId('import.steps.summary')
    expect(summary.textContent).toBe('Stopped at step 3 of 4: Import 2,480 orders.')
    expect(summary).not.toHaveAttribute('data-failed')
    expect(screen.getByTestId('import.steps')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('its own word is said in both, and an earlier failure is still a failure', () => {
    render(<StepList steps={[upload, { ...images, status: 'failed' }, { id: 'import', name: 'Import 2,480 orders', status: 'stopped', stateText: 'Cut off' }]} label="Steps" testId="import.steps" />)
    const summary = screen.getByTestId('import.steps.summary')
    expect(summary.textContent).toBe('Stopped at step 3 of 3: Import 2,480 orders, Cut off. Step 2 failed: Check the product images.')
    expect(summary).toHaveAttribute('data-failed')
    expect(screen.getByTestId('import.steps')).toHaveAttribute('data-state', 'error')
  })

  it('its marker is a shape of its own, a square with an edge, so it is told without colour', () => {
    render(<StepList steps={stopped} label="Steps" testId="import.steps" />)
    const marker = step('import').firstElementChild
    if (!(marker instanceof HTMLElement)) throw new Error('no marker')
    expect(declared(marker, 'StepList', 'border')).toContain('var(--border-width-2) solid var(--ink)')
    expect(marker.querySelector('svg')).toBeNull()
  })
})

describe('StepList with no steps', () => {
  it('empty: a div root with the empty words, never an empty ol', async () => {
    render(<StepList steps={[]} label="Steps" emptyText="No steps for this import yet." testId="import.steps" />)
    const root = screen.getByTestId('import.steps')
    expect(root.tagName).toBe('DIV')
    expect(root).toHaveAttribute('data-state', 'empty')
    expect(screen.getByTestId('import.steps.empty')).toHaveTextContent('No steps for this import yet.')
    expect(root.querySelector('ol')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByTestId('import.steps.summary')).toBeNull()
    await expectNoAxeViolations()
  })

  it('busy: a div root, aria-busy, the loading words, skeleton rows hidden from assistive tech', async () => {
    render(<StepList steps={[]} label="Steps" isBusy loadingText="Loading the import’s steps…" testId="import.steps" />)
    const root = screen.getByTestId('import.steps')
    expect(root.tagName).toBe('DIV')
    expect(root).toHaveAttribute('data-state', 'loading')
    expect(root).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('import.steps.loading')).toHaveTextContent('Loading the import’s steps…')
    expect(screen.queryByTestId('import.steps.empty')).toBeNull()
    expect(root.querySelector('ol')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    await expectNoAxeViolations()
  })

  it('default words for empty and busy', () => {
    const { unmount } = render(<StepList steps={[]} label="Steps" testId="import.steps" />)
    expect(screen.getByTestId('import.steps.empty')).toHaveTextContent('No steps yet.')
    unmount()
    render(<StepList steps={[]} label="Steps" isBusy testId="import.steps" />)
    expect(screen.getByTestId('import.steps.loading')).toHaveTextContent('Loading the steps…')
  })
})

describe('StepList root data-state: P7’s one precedence through dataStateFrom', () => {
  const state = () => screen.getByTestId('import.steps').getAttribute('data-state')

  it.each([
    ['running', 'pending'],
    ['failed-running', 'pending'],
    ['waiting', 'pending'],
    ['stopped', 'error'],
    ['all-done', 'success'],
    ['not-started', 'idle'],
  ] as const)('%s → %s', (kind, expected) => {
    render(<StepList steps={run(kind)} label="Steps" testId="import.steps" />)
    expect(state()).toBe(expected)
    expect(screen.getByTestId('import.steps')).not.toHaveAttribute('aria-busy')
  })

  it('isBusy with steps keeps them, sets aria-busy, and a current step still wins the root (pending)', () => {
    const { unmount } = render(<StepList steps={run('running')} label="Steps" isBusy testId="import.steps" />)
    expect(screen.getByTestId('import.steps')).toHaveAttribute('aria-busy', 'true')
    expect(state()).toBe('pending')
    expect(steps()).toHaveLength(6)
    unmount()
    render(<StepList steps={run('stopped')} label="Steps" isBusy testId="import.steps" />)
    expect(screen.getByTestId('import.steps')).toHaveAttribute('aria-busy', 'true')
    expect(state()).toBe('loading')
  })
})

describe('StepList look the tests can read', () => {
  it('the step name takes a rem type size, so it grows with the reader’s default font size', () => {
    render(<StepList steps={run('running')} label="Steps" testId="import.steps" />)
    const state = within(step('import')).getByTestId('import.steps.step.state')
    const name = state.parentElement?.firstElementChild
    if (!(name instanceof HTMLElement)) throw new Error('no name')
    expect(name.textContent).toBe('Import 2,480 orders')
    const sizes = declared(name, 'StepList', 'font-size')
    expect(sizes).toEqual(['var(--font-size-base)'])
    // The token is a rem value in the theme (not the px of --type-body the name would inherit).
    expect(themeCss).toMatch(/--font-size-base:\s*[\d.]+rem;/)
  })

  it('a link on its own line in a step’s meta gets the 44 px target', async () => {
    render(<StepList steps={run('waiting')} label="Steps" testId="import.steps" />)
    const link = within(step('review')).getByRole('link', { name: 'Review the new customers' })
    expect(link.parentElement).toBe(within(step('review')).getByTestId('import.steps.step.meta'))
    expect(declared(link, 'StepList', 'min-height')).toEqual(['var(--size-target)'])
    await expectNoAxeViolations()
  })

  it('axe is clean on a stopped run and on a failure with a later step running', async () => {
    const { unmount } = render(<StepList steps={run('stopped')} label="Steps" testId="import.steps" />)
    await expectNoAxeViolations()
    unmount()
    render(<StepList steps={run('failed-running')} label="Steps" testId="import.steps" />)
    await expectNoAxeViolations()
  })

  it('a failed load: says what failed in place of the empty words, offers retry, and waits in place while it retries; passes axe', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    const show = (busy: boolean) => (<StepList steps={[]} isBusy={busy} error={<LoadFailure title="The notes could not be loaded." onRetry={onRetry}>The server did not answer.</LoadFailure>} testId="test.l" />)
    const { rerender } = render(show(false))
    const root = screen.getByTestId('test.l')
    expect(root).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('test.l.error.title')).toHaveTextContent('The notes could not be loaded.')
    expect(screen.getByTestId('test.l.error.body')).toHaveTextContent('The server did not answer.')
    expect(screen.queryByTestId('test.l.empty')).toBeNull()
    const retry = screen.getByTestId('test.l.error.retry')
    await user.click(retry)
    expect(onRetry).toHaveBeenCalledTimes(1)
    rerender(show(true))
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId('test.l.error.retry')).toBe(retry)
    expect(retry).toHaveFocus()
    expect(retry).toHaveAttribute('data-pending')
    await expectNoAxeViolations()
  })

  it('a failed refresh keeps what is on screen, in the same elements, with the failure before it', () => {
    const show = (failed: boolean) => (<StepList steps={[{ id: 'a', name: 'Import', status: 'next' }]} error={failed ? <LoadFailure title="The notes could not be refreshed." /> : undefined} testId="test.l" />)
    const { rerender } = render(show(false))
    const kept = screen.getByRole('listitem')
    rerender(show(true))
    expect(screen.getByRole('listitem')).toBe(kept)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'error')
    const failure = screen.getByTestId('test.l.error')
    expect(failure.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

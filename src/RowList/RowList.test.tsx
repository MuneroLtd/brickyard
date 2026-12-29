import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Button } from '../Button'
import { Tag } from '../Tag'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Row, RowList, type RowTone } from './RowList'

describe('RowList', () => {
  it('a labelled list of rows keyed by id, each kind marked; passes axe', async () => {
    render(
      <RowList label="Notes" testId="review.notes">
        <Row id="n1" title="Sign cut off" meta="00:41 · open" actions={<Button variant="quiet" size="sm">Resolve</Button>} testId="review.notes.row" />
        <Row id="n2" href="/notes/n2" title="Logo too small" meta="01:10" testId="review.notes.row" />
        <Row id="n3" time="14:02 UTC" testId="review.notes.row">
          Render finished.
        </Row>
        <Row id="n4" testId="review.notes.row">
          Plain row
        </Row>
      </RowList>,
    )
    const list = screen.getByRole('list', { name: 'Notes' })
    expect(list).toHaveAttribute('data-state', 'idle')
    const rows = within(list).getAllByTestId('review.notes.row')
    expect(rows.map((r) => [r.getAttribute('data-key'), r.getAttribute('data-kind')])).toEqual([
      ['n1', 'named'],
      ['n2', 'link'],
      ['n3', 'note'],
      ['n4', 'plain'],
    ])
    expect(screen.getByRole('link', { name: /Logo too small/ })).toHaveAttribute('href', '/notes/n2')
    expect(screen.getByTestId('review.notes.row.actions')).toContainElement(screen.getByRole('button', { name: 'Resolve' }))
    await expectNoAxeViolations()
  })

  it('a link row is one link with no other focusable inside, even if actions are passed', () => {
    render(
      <RowList>
        <Row id="a" href="/a" title="A" actions={<Button>Hidden</Button>} />
      </RowList>,
    )
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('end: a status on a link row sits inside the link, so it is read with the name and the row stays one target', () => {
    render(
      <RowList label="Orders">
        <Row id="o1" href="/orders/o1" title="Order 1042" meta="3 items" end={<span>shipped</span>} testId="orders.row" />
        <Row id="o2" title="Order 1043" end={<span>paid</span>} testId="orders.plain" />
      </RowList>,
    )
    const link = screen.getByRole('link')
    expect(link).toHaveAccessibleName(/Order 1042.*shipped/)
    expect(within(link).getByTestId('orders.row.end')).toHaveTextContent('shipped')
    expect(screen.getByTestId('orders.plain.end')).toHaveTextContent('paid')
  })

  it('selected: aria-current on a link row, said in ARIA and not on data-state', () => {
    render(
      <RowList>
        <Row id="a" href="/a" title="A" isSelected testId="test.r" />
      </RowList>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('test.r')).toHaveAttribute('data-state', 'idle')
  })

  it('tone="danger": data-state error and data-tone danger on named, link and note rows; neutral rows idle; no aria-invalid; axe clean', async () => {
    const { container } = render(
      <RowList label="Exports" testId="jobs.exports">
        <Row id="x1" title="Payroll export" meta="14:02" tone="danger" end={<Tag tone="danger">failed</Tag>} actions={<Button variant="quiet" size="sm">Retry</Button>} testId="exports.row" />
        <Row id="x2" href="/exports/x2" title="Invoices export" meta="13:40" tone="danger" end={<Tag tone="danger">failed</Tag>} testId="exports.row" />
        <Row id="x3" time="12:00 UTC" tone="danger" testId="exports.row">
          Failed: the archive was not written.
        </Row>
        <Row id="x4" title="Ledger export" meta="11:15" testId="exports.row" />
        <Row id="x5" title="Stock export" tone="neutral" testId="exports.row" />
      </RowList>,
    )
    const rows = screen.getAllByTestId('exports.row')
    expect(rows.map((r) => [r.getAttribute('data-kind'), r.getAttribute('data-state'), r.getAttribute('data-tone')])).toEqual([
      ['named', 'error', 'danger'],
      ['link', 'error', 'danger'],
      ['note', 'error', 'danger'],
      ['named', 'idle', 'neutral'],
      ['named', 'idle', 'neutral'],
    ])
    // A listitem cannot carry aria-invalid (form roles only): the word is in the Tag or the text, never only the colour.
    expect(container.querySelector('[aria-invalid]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('tone="danger": the danger Tag in end is unchanged and read with the link row\'s name', () => {
    render(
      <RowList label="Exports">
        <Row id="x2" href="/exports/x2" title="Invoices export" meta="13:40" tone="danger" end={<Tag tone="danger" testId="exports.status">failed</Tag>} testId="exports.row" />
      </RowList>,
    )
    expect(screen.getByRole('link')).toHaveAccessibleName(/^Invoices export.*failed/)
    expect(within(screen.getByTestId('exports.row.end')).getByTestId('exports.status')).toHaveTextContent('failed')
  })

  it('selected and danger: a link row keeps aria-current on its link and data-state error; a non-link row keeps aria-current on the li', () => {
    render(
      <RowList label="Imports">
        <Row id="i1" href="/imports/i1" title="Customers import" tone="danger" isSelected testId="imports.link" />
        <Row id="i2" title="Suppliers import" tone="danger" isSelected testId="imports.named" />
      </RowList>,
    )
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('imports.link')).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('imports.link')).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('imports.named')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('imports.named')).toHaveAttribute('data-state', 'error')
  })

  it('tone="danger" draws a 3 px danger border on the inline start and a danger-soft tint; a neutral row neither', () => {
    render(
      <RowList>
        <Row id="d" title="Failed" tone="danger" testId="test.d" />
        <Row id="n" title="Fine" testId="test.n" />
      </RowList>,
    )
    const danger = screen.getByTestId('test.d')
    expect(declared(danger, 'RowList', 'border-inline-start')).toEqual(['var(--border-width-3) solid var(--danger)'])
    expect(declared(danger, 'RowList', 'background')).toContain('var(--danger-soft)')
    expect(declared(screen.getByTestId('test.n'), 'RowList', 'border-inline-start')).toEqual([])
    expect(declared(screen.getByTestId('test.n'), 'RowList', 'background')).toEqual([])
  })

  it('selected: a bar on the start edge and a tint, with no outline, which belongs to focus; Highlight in forced colours', () => {
    render(
      <RowList>
        <Row id="s" title="Current" isSelected testId="test.s" />
        <Row id="l" href="/l" title="Current link" isSelected testId="test.l" />
      </RowList>,
    )
    for (const id of ['test.s', 'test.l']) {
      const row = screen.getByTestId(id)
      expect(declared(row, 'RowList', 'border-inline-start')).toEqual(['var(--border-width-3) solid var(--selected)'])
      expect(declared(row, 'RowList', 'border-inline-start-color')).toEqual(['var(--system-selected, Highlight)'])
      expect(declared(row, 'RowList', 'background')).toContain('var(--selected-soft)')
      expect(declared(row, 'RowList', 'outline')).toEqual([])
      expect(declared(row, 'RowList', 'box-shadow')).toEqual([])
    }
  })

  it('RowTone is a closed set: neutral or danger', () => {
    const tones: RowTone[] = ['neutral', 'danger']
    render(
      <RowList>
        {/* @ts-expect-error -- warning is not a row tone */}
        <Row id="a" title="A" tone="warning" />
      </RowList>,
    )
    expect(tones).toHaveLength(2)
  })

  it('start: a part before the title and meta, inside the link on a link row, which is still named by its words', async () => {
    render(
      <RowList label="Projects">
        <Row id="p1" href="/p/p1" start={<span aria-hidden="true">HL</span>} title="Harbour Lane" meta="12 open tasks" testId="projects.row" />
        <Row id="p2" start={<span aria-hidden="true">M</span>} title="Mira" meta="Owner" actions={<Button variant="quiet" size="sm">Message</Button>} testId="projects.person" />
        <Row id="p3" title="No mark" testId="projects.plain" />
      </RowList>,
    )
    const link = screen.getByRole('link')
    const start = screen.getByTestId('projects.row.start')
    expect(link).toContainElement(start)
    expect(link).toHaveAccessibleName(/^Harbour Lane\s*12 open tasks/)
    expect(start.compareDocumentPosition(screen.getByText('Harbour Lane')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const named = screen.getByTestId('projects.person.start')
    expect(named.compareDocumentPosition(screen.getByText('Owner')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByTestId('projects.plain.start')).toBeNull()
    expect(declared(start, 'RowList', 'align-self')).toEqual(['center'])
    expect(declared(start, 'RowList', 'flex-shrink')).toEqual(['0'])
    // The mark and the text are one flex item of the wrapping row, in a box that does not wrap, so a narrow row can
    // only wrap `end` below them, never the text below the mark. A row with no start keeps its text a direct item.
    for (const id of ['projects.row', 'projects.person']) {
      const mark = screen.getByTestId(id + '.start')
      const lead = mark.parentElement!
      expect(lead.querySelector('[class*="by-RowList-main"]'), id).not.toBeNull()
      expect(lead.parentElement!.className, id).toMatch(/by-RowList-(row|rowLink)/)
      expect(declared(lead, 'RowList', 'display'), id).toEqual(['flex'])
      expect(declared(lead, 'RowList', 'flex-wrap'), id).toEqual([])
      expect(declared(lead, 'RowList', 'flex'), id).toEqual(['1 1 var(--row-main-basis, 12rem)'])
      expect(declared(lead, 'RowList', 'min-width'), id).toEqual(['0'])
    }
    const plainMain = screen.getByTestId('projects.plain').querySelector('[class*="by-RowList-main"]')!
    expect(plainMain.parentElement).toBe(screen.getByTestId('projects.plain'))
    await expectNoAxeViolations()
  })

  it('empty: says so in words; data-state=empty', () => {
    render(<RowList emptyText="No notes on this preview yet." testId="test.l" />)
    expect(screen.getByTestId('test.l.empty')).toHaveTextContent('No notes on this preview yet.')
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'empty')
  })

  it('loading: aria-busy and data-state=loading, no empty text', () => {
    render(<RowList isBusy testId="test.l" />)
    expect(screen.getByTestId('test.l')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'loading')
    expect(screen.queryByTestId('test.l.empty')).toBeNull()
  })

  it('a link row is named by everything it shows, title first, so a speech user can say any of it (WCAG 2.5.3)', async () => {
    render(
      <RowList label="Errors">
        <Row id="e41" href="/errors/e41" title="ExportTimeout" meta="trace 4bf92f35" time="14:02 UTC" end={<span>open</span>} testId="errors.row">
          The export worker stopped answering.
        </Row>
      </RowList>,
    )
    const link = screen.getByRole('link')
    expect(link).toHaveAccessibleName(/^ExportTimeout.*trace 4bf92f35.*The export worker stopped answering\..*14:02 UTC.*open$/)
    expect(link).not.toHaveAttribute('aria-labelledby')
    await expectNoAxeViolations()
  })

  it('labelledBy: a heading outside the list names it (a Card heading)', () => {
    render(
      <>
        <h2 id="saved.searches-heading">Saved searches</h2>
        <RowList
          labelledBy="saved.searches-heading"
        >
          <Row id="b1" title="Spring launch" />
        </RowList>
      </>,
    )
    expect(screen.getByRole('list', { name: 'Saved searches' })).toHaveAttribute('aria-labelledby', 'saved.searches-heading')
  })

  it('loading with no rows yet says so in words, as a paragraph, with the root aria-busy', () => {
    render(
      <RowList
        isBusy
        loadingText="Loading saved searches…"
        testId="test.l"
      />,
    )
    const words = screen.getByTestId('test.l.loading')
    expect(words.tagName).toBe('P')
    expect(words).toHaveTextContent('Loading saved searches…')
    expect(screen.getByTestId('test.l')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'loading')
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('loading words default to "Loading…"; a busy list that has rows keeps them and shows no words', () => {
    const { rerender } = render(<RowList isBusy testId="test.l" />)
    expect(screen.getByTestId('test.l.loading')).toHaveTextContent('Loading…')
    rerender(
      <RowList isBusy testId="test.l">
        <Row id="a" title="A" />
      </RowList>,
    )
    expect(screen.queryByTestId('test.l.loading')).toBeNull()
    expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('empty: the words are a paragraph, not a one-item list', async () => {
    render(<RowList label="Saved searches" emptyText="No saved searches yet." testId="test.l" />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.getByTestId('test.l.empty').tagName).toBe('P')
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'empty')
    await expectNoAxeViolations()
  })

  it('a selected non-link row is aria-current', () => {
    render(
      <RowList>
        <Row id="a" title="A" isSelected testId="test.r" />
      </RowList>,
    )
    expect(screen.getByTestId('test.r')).toHaveAttribute('aria-current', 'true')
  })

  it('lineClamp on a link row: the text under the meta line is held to that many lines, every word still in the DOM and in the link name', async () => {
    const message = 'The upstream refused the connection after three retries, so the export was stopped and nothing was written to the archive.'
    render(
      <RowList label="Errors">
        <Row
          id="e1"
          href="/errors/e1"
          title="ConnectionError"
          meta="14:02 UTC"
          lineClamp={3}
          testId="log.errors.row"
        >
          {message}
        </Row>
      </RowList>,
    )
    const text = screen.getByTestId('log.errors.row.text')
    expect(text).toHaveAttribute('data-line-clamp', '3')
    expect(text).toHaveTextContent(message)
    expect(screen.getByRole('link')).toHaveAccessibleName(new RegExp(message))
    // The clamp is CSS on the text part: a box of lines that hides what is past the last one (jsdom drops
    // -webkit-box-orient; scripts/component-css.test.mjs checks that one in the source).
    expect(declared(text, 'RowList', 'display')).toContain('-webkit-box')
    expect(declared(text, 'RowList', 'overflow')).toEqual(['hidden'])
    expect(declared(text, 'RowList', '-webkit-line-clamp')).toEqual(['3'])
    await expectNoAxeViolations()
  })

  it('lineClamp: each step from 1 to 4 lines sets its own count', () => {
    for (const lines of [1, 2, 3, 4] as const) {
      const { unmount } = render(
        <RowList>
          <Row
            id="a"
            href="/a"
            title="A"
            lineClamp={lines}
            testId="test.r"
          >
            Some text
          </Row>
        </RowList>,
      )
      expect(declared(screen.getByTestId('test.r.text'), 'RowList', '-webkit-line-clamp')).toEqual([String(lines)])
      unmount()
    }
  })

  it('lineClamp is a closed set of steps: 5 lines does not type-check', () => {
    render(
      <RowList>
        <Row
          id="a"
          href="/a"
          title="A"
          // @ts-expect-error -- 5 is not one of the steps (1 | 2 | 3 | 4)
          lineClamp={5}
        >
          Some text
        </Row>
      </RowList>,
    )
    expect(screen.getByRole('link')).toBeInTheDocument()
  })

  it('lineClamp is for link rows only: a row without href shows all of its text, since nothing would lead to the rest', () => {
    render(
      <RowList>
        <Row
          id="a"
          title="A"
          lineClamp={2}
          testId="test.r"
        >
          Some text
        </Row>
      </RowList>,
    )
    const text = screen.getByTestId('test.r.text')
    expect(text).not.toHaveAttribute('data-line-clamp')
    expect(declared(text, 'RowList', '-webkit-line-clamp')).toEqual([])
    expect(declared(text, 'RowList', 'overflow')).toEqual([])
  })

  it('without lineClamp a link row shows all of its text', () => {
    render(
      <RowList>
        <Row id="a" href="/a" title="A" testId="test.r">
          Some text
        </Row>
      </RowList>,
    )
    const text = screen.getByTestId('test.r.text')
    expect(text).not.toHaveAttribute('data-line-clamp')
    expect(declared(text, 'RowList', '-webkit-line-clamp')).toEqual([])
  })

  it('Enter on a focused link row goes to its page', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <RowList label="Orders" testId="orders.list">
          <Row id="o1" href="/orders/o1" title="Order 1042" meta="3 items" testId="orders.row" />
        </RowList>
      </BrickyardProvider>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: /^Order 1042/ })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/orders/o1', undefined)
  })

  it('a failed load: says what failed in place of the empty words, offers retry, and waits in place while it retries; passes axe', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    const show = (busy: boolean) => (<RowList label="Notes" isBusy={busy} error={<LoadFailure title="The notes could not be loaded." onRetry={onRetry}>The server did not answer.</LoadFailure>} testId="test.l" />)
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
    const show = (failed: boolean) => (<RowList label="Notes" error={failed ? <LoadFailure title="The notes could not be refreshed." /> : undefined} testId="test.l"><Row id="a" title="A" /></RowList>)
    const { rerender } = render(show(false))
    const kept = screen.getByRole('listitem')
    rerender(show(true))
    expect(screen.getByRole('listitem')).toBe(kept)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'error')
    const failure = screen.getByTestId('test.l.error')
    expect(failure.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a refresh keeps the rows and draws the working bar over them; an empty list and rows at rest have none', () => {
    const { rerender } = render(<RowList isBusy testId="test.l"><Row id="a" title="A" /></RowList>)
    expect(screen.getByRole('list')).toHaveAttribute('data-refreshing')
    rerender(<RowList testId="test.l"><Row id="a" title="A" /></RowList>)
    expect(screen.getByRole('list')).not.toHaveAttribute('data-refreshing')
    rerender(<RowList isBusy testId="test.l" />)
    expect(screen.getByTestId('test.l')).not.toHaveAttribute('data-refreshing')
  })
})

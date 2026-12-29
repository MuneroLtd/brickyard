import { act, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import { I18nProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { Tree, type TreeItem, type TreeProps } from './Tree'

const ITEMS: readonly TreeItem[] = [
  {
    id: 'designs',
    label: 'Designs',
    children: [
      { id: 'covers', label: 'Covers', children: [{ id: 'spring', label: 'Spring.pdf' }] },
      { id: 'poster', label: 'Poster.pdf' },
    ],
  },
  { id: 'invoices', label: 'Invoices', hasChildren: true },
  { id: 'notes', label: 'Notes.txt' },
]
const Files = (props: Partial<TreeProps>) => <Tree label="Files" items={ITEMS} testId="test.files" {...props} />
const row = (name: string) => screen.getByRole('row', { name })
const rows = () => screen.getAllByRole('row').map((r) => r.getAttribute('data-key'))
const focus = (name: string) => act(() => row(name).focus())

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Tree', () => {
  it('a named tree whose rows say their level, place and whether they are open; passes axe', async () => {
    render(<Files defaultExpandedKeys={['designs']} />)
    const tree = screen.getByRole('treegrid', { name: 'Files' })
    expect(tree).toHaveAttribute('data-testid', 'test.files')
    expect(tree).toHaveAttribute('data-state', 'idle')
    expect(rows()).toEqual(['designs', 'covers', 'poster', 'invoices', 'notes'])
    for (const [name, level, place, of, open] of [
      ['Designs', '1', '1', '3', 'true'],
      ['Covers', '2', '1', '2', 'false'],
      ['Poster.pdf', '2', '2', '2', null],
      ['Invoices', '1', '2', '3', 'false'],
      ['Notes.txt', '1', '3', '3', null],
    ] as const) {
      expect(row(name)).toHaveAttribute('aria-level', level)
      expect(row(name)).toHaveAttribute('aria-posinset', place)
      expect(row(name)).toHaveAttribute('aria-setsize', of)
      expect(row(name).getAttribute('aria-expanded')).toBe(open)
    }
    await expectNoAxeViolations()
  })

  it('is named by a heading instead; one of the two is asked for', () => {
    const { unmount } = render(
      <>
        <h2 id="files-heading">Shared files</h2>
        <Tree labelledBy="files-heading" items={ITEMS} />
      </>,
    )
    expect(screen.getByRole('treegrid', { name: 'Shared files' })).toBeInTheDocument()
    unmount()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Tree items={ITEMS} />)).toThrow(/label or labelledBy/)
  })

  it('the keyboard: Down and Up move, Right opens then goes in, Left goes to the parent then closes, Home and End go to the ends', async () => {
    const user = setupUser()
    render(<Files />)
    await user.tab()
    expect(row('Designs')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(row('Designs')).toHaveAttribute('aria-expanded', 'true')
    expect(row('Designs')).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowDown}')
    expect(row('Spring.pdf')).toHaveFocus()
    expect(row('Spring.pdf')).toHaveAttribute('aria-level', '3')
    await user.keyboard('{ArrowLeft}')
    expect(row('Covers')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(row('Covers')).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{ArrowUp}')
    expect(row('Designs')).toHaveFocus()
    await user.keyboard('{End}')
    expect(row('Notes.txt')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(row('Designs')).toHaveFocus()
    await user.keyboard('n')
    expect(row('Notes.txt')).toHaveFocus()
  })

  it('right to left, Left opens and Right closes', async () => {
    const user = setupUser()
    render(
      <I18nProvider locale="ar">
        <Files />
      </I18nProvider>,
    )
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(row('Designs')).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{ArrowLeft}')
    expect(row('Designs')).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowRight}')
    expect(row('Designs')).toHaveAttribute('aria-expanded', 'false')
  })

  it('a press on a branch opens it, by its row and by its button; a press on a leaf acts', async () => {
    const user = setupUser()
    const onAction = vi.fn()
    const onExpandedChange = vi.fn()
    render(<Files onAction={onAction} onExpandedChange={onExpandedChange} />)
    await user.click(screen.getByText('Designs'))
    expect(onExpandedChange).toHaveBeenLastCalledWith(['designs'])
    await user.click(within(row('Designs')).getByRole('button'))
    expect(onExpandedChange).toHaveBeenLastCalledWith([])
    expect(onAction).not.toHaveBeenCalled()
    await user.click(screen.getByText('Notes.txt'))
    expect(onAction).toHaveBeenCalledExactlyOnceWith('notes')
    focus('Notes.txt')
    await user.keyboard('{Enter}')
    expect(onAction).toHaveBeenCalledTimes(2)
    // Space chooses, and there is nothing to choose here.
    await user.keyboard(' ')
    focus('Designs')
    await user.keyboard(' ')
    expect(onAction).toHaveBeenCalledTimes(2)
    expect(row('Designs')).toHaveAttribute('aria-expanded', 'false')
  })

  it('controlled: it draws the branches it is told are open', async () => {
    const user = setupUser()
    const onExpandedChange = vi.fn()
    render(<Files expandedKeys={['designs']} onExpandedChange={onExpandedChange} />)
    focus('Designs')
    await user.keyboard('{ArrowLeft}')
    expect(onExpandedChange).toHaveBeenCalledWith([])
    expect(rows()).toContain('covers')
  })

  describe('selection', () => {
    it('one item at a time, by a press or by Space; the chosen one stays chosen', async () => {
      const user = setupUser()
      const onSelectionChange = vi.fn()
      render(<Files selectionMode="single" defaultSelectedKey="notes" onSelectionChange={onSelectionChange} />)
      expect(row('Notes.txt')).toHaveAttribute('aria-selected', 'true')
      await user.click(screen.getByText('Designs'))
      expect(onSelectionChange).toHaveBeenLastCalledWith('designs')
      expect(row('Designs')).toHaveAttribute('aria-expanded', 'false')
      expect(row('Notes.txt')).toHaveAttribute('aria-selected', 'false')
      await user.keyboard('{End} ')
      expect(onSelectionChange).toHaveBeenLastCalledWith('notes')
      await user.keyboard(' ')
      expect(row('Notes.txt')).toHaveAttribute('aria-selected', 'true')
    })

    it('an item with a reason is reached, says why and is not chosen', async () => {
      const user = setupUser()
      const onSelectionChange = vi.fn()
      render(<Files selectionMode="single" onSelectionChange={onSelectionChange} items={[{ id: 'archive', label: 'Archive', disabledReason: 'Only an owner can use it.' }]} />)
      await user.tab()
      expect(row('Archive')).toHaveFocus()
      expect(row('Archive')).toHaveAttribute('aria-disabled', 'true')
      expect(row('Archive')).toHaveTextContent('Only an owner can use it.')
      await user.keyboard(' ')
      await user.click(screen.getByText('Archive'))
      expect(onSelectionChange).not.toHaveBeenCalled()
    })
  })

  it('an item with an address is a link', () => {
    render(<Files items={[{ id: 'notes', label: 'Notes.txt', href: '/files/notes' }]} />)
    expect(row('Notes.txt')).toHaveAttribute('data-href', '/files/notes')
  })

  it('an address that runs a script is no link; web, mail, phone and relative ones are', () => {
    // Letters with a tab or a space in front, as a browser would still run it.
    const hrefs = ['javascript:alert(1)', ' JaVaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x', '/a', 'b?c=d:e', '#f', 'https://example.com', 'mailto:a@example.com', 'tel:123']
    render(<Files items={hrefs.map((href, i) => ({ id: String(i), label: 'Item ' + String(i), href }))} />)
    expect(screen.getAllByRole('row').map((r) => r.getAttribute('data-href'))).toEqual([null, null, null, null, null, ...hrefs.slice(5)])
  })

  describe('a branch that loads', () => {
    /** Answers when it is told to, as a server would. */
    function Loading({ log }: { readonly log: string[] }) {
      const [invoices, setInvoices] = useState<TreeItem>({ id: 'invoices', label: 'Invoices', hasChildren: true })
      return (
        <>
          <Files
            items={[invoices]}
            onLoad={(id) => {
              log.push(id)
              setInvoices({ id: 'invoices', label: 'Invoices', hasChildren: true })
            }}
          />
          <button type="button" onClick={() => setInvoices((i) => ({ ...i, loadError: 'The folder could not be loaded.' }))}>
            fail
          </button>
          <button type="button" onClick={() => setInvoices((i) => ({ ...i, children: [{ id: 'march', label: 'March.pdf' }] }))}>
            answer
          </button>
        </>
      )
    }

    it('asks once when it opens, says it is loading, says what failed, and tries again; focus is never lost', async () => {
      const user = setupUser()
      const log: string[] = []
      render(<Loading log={log} />)
      const press = (name: string) => act(() => screen.getByText(name).click())
      const status = screen.getByTestId('test.files.status')
      expect(status).toBeEmptyDOMElement()

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(log).toEqual(['invoices'])
      expect(status).toHaveTextContent('Invoices: Loading…')
      expect(screen.getByTestId('test.files.branch-loading')).toHaveAttribute('aria-level', '2')
      await user.keyboard('{ArrowDown}')

      press('fail')
      expect(status).toHaveTextContent('Invoices: The folder could not be loaded.')
      const failed = screen.getByTestId('test.files.branch-error')
      expect(failed).toHaveFocus()
      expect(failed).toHaveAccessibleName(/The folder could not be loaded\. Try again/)
      await user.keyboard('{Enter}')
      expect(log).toEqual(['invoices', 'invoices'])
      expect(screen.getByTestId('test.files.branch-loading')).toHaveFocus()

      press('answer')
      expect(rows()).toEqual(['invoices', 'march'])
      expect(status).toBeEmptyDOMElement()
      await waitFor(() => expect(row('Invoices')).toHaveFocus())
    })

    it('where one item is chosen, its rows of words cannot be, and Try again still tries again', async () => {
      const user = setupUser()
      const onLoad = vi.fn()
      const onSelectionChange = vi.fn()
      const items: readonly TreeItem[] = [
        { id: 'failed', label: 'Failed', hasChildren: true, loadError: 'It could not be loaded.' },
        { id: 'waiting', label: 'Waiting', hasChildren: true },
        { id: 'bare', label: 'Bare', children: [] },
      ]
      render(<Files items={items} selectionMode="single" defaultSelectedKey="bare" defaultExpandedKeys={['failed', 'waiting', 'bare']} onLoad={onLoad} onSelectionChange={onSelectionChange} />)
      onLoad.mockClear()
      for (const part of ['branch-error', 'branch-loading', 'branch-empty']) {
        const words = screen.getByTestId('test.files.' + part)
        await user.click(words)
        act(() => words.focus())
        await user.keyboard('{Enter}')
        // Space is for choosing only.
        await user.keyboard(' ')
        expect(words).not.toHaveAttribute('aria-selected', 'true')
      }
      expect(onSelectionChange).not.toHaveBeenCalled()
      expect(onLoad.mock.calls).toEqual([['failed'], ['failed']])
    })

    it('each row of words says which branch it is in', () => {
      const items: readonly TreeItem[] = [
        { id: 'failed', label: 'Failed', hasChildren: true, loadError: 'It could not be loaded.' },
        { id: 'waiting', label: 'Waiting', hasChildren: true },
        { id: 'bare', label: 'Bare', children: [] },
      ]
      render(<Files items={items} defaultExpandedKeys={['failed', 'waiting', 'bare']} />)
      const branchOf = (part: string) => screen.getByTestId('test.files.' + part).getAttribute('data-branch')
      expect(['branch-error', 'branch-loading', 'branch-empty'].map(branchOf)).toEqual(['failed', 'waiting', 'bare'])
      expect(row('Bare')).not.toHaveAttribute('data-branch')
    })

    it('asks for a branch that is open from the start, or that the app opens, once each', () => {
      const onLoad = vi.fn()
      const { unmount } = render(<Files defaultExpandedKeys={['invoices']} onLoad={onLoad} />)
      expect(onLoad).toHaveBeenCalledExactlyOnceWith('invoices')
      unmount()
      onLoad.mockClear()
      const { rerender } = render(<Files expandedKeys={[]} onLoad={onLoad} />)
      expect(onLoad).not.toHaveBeenCalled()
      rerender(<Files expandedKeys={['invoices']} onLoad={onLoad} />)
      rerender(<Files expandedKeys={['invoices']} onLoad={onLoad} />)
      expect(onLoad).toHaveBeenCalledExactlyOnceWith('invoices')
    })

    it('closed and opened again while it loads, it is not asked for twice; emptied again later, it is', async () => {
      const user = setupUser()
      const onLoad = vi.fn()
      const { rerender } = render(<Files onLoad={onLoad} />)
      act(() => row('Invoices').focus())
      await user.keyboard('{ArrowRight}{ArrowLeft}{ArrowRight}')
      expect(onLoad).toHaveBeenCalledExactlyOnceWith('invoices')
      rerender(<Files items={[{ id: 'invoices', label: 'Invoices', children: [] }]} onLoad={onLoad} />)
      rerender(<Files onLoad={onLoad} />)
      expect(onLoad).toHaveBeenCalledTimes(2)
    })

    it('an item whose id looks like a row of words is an item like any other', () => {
      render(<Files items={[{ id: 'a', label: 'A', children: [] }, { id: 'a.note', label: 'Other' }]} defaultExpandedKeys={['a']} />)
      expect(screen.getAllByRole('row').map((r) => r.textContent)).toEqual(['A', 'Nothing here', 'Other'])
    })

    it('a branch with no items says so, and a loaded branch asks for nothing', async () => {
      const user = setupUser()
      const onLoad = vi.fn()
      render(<Files items={[{ id: 'posters', label: 'Posters', children: [] }]} onLoad={onLoad} />)
      await user.click(screen.getByText('Posters'))
      expect(screen.getByTestId('test.files.branch-empty')).toHaveTextContent('Nothing here')
      expect(onLoad).not.toHaveBeenCalled()
    })
  })

  it('empty, loading and failed: the words, and the state', () => {
    const { rerender } = render(<Files items={[]} emptyText="No files yet." />)
    const tree = screen.getByTestId('test.files')
    expect(tree).toHaveAttribute('data-state', 'empty')
    expect(screen.getByTestId('test.files.empty')).toHaveTextContent('No files yet.')
    rerender(<Files items={[]} isBusy />)
    expect(tree).toHaveAttribute('data-state', 'loading')
    expect(tree).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.files.loading')).toHaveTextContent('Loading…')
    rerender(<Files error={<p>The files could not be refreshed.</p>} />)
    expect(tree).toHaveAttribute('data-state', 'error')
    expect(screen.getByText('The files could not be refreshed.')).toBeInTheDocument()
    expect(rows()).toHaveLength(3)
  })

  it('its words can be replaced', () => {
    render(<Files defaultExpandedKeys={['invoices']} words={{ loading: 'Wird geladen…' }} />)
    expect(screen.getByTestId('test.files.branch-loading')).toHaveTextContent('Wird geladen…')
  })

  it('is drawn on the server, open branches and all', () => {
    const html = renderToString(<Files defaultExpandedKeys={['designs']} />)
    expect(html).toContain('Poster.pdf')
    expect(html).not.toContain('Spring.pdf')
  })
})

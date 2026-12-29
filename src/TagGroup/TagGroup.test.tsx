import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, type ConditionCheck } from '../test/css'
import { TagGroup, type TagGroupItem } from './TagGroup'

const FILTERS: readonly TagGroupItem[] = [
  { id: 'status:open', label: 'Status: open' },
  { id: 'project:atlas', label: 'Project: Atlas' },
  { id: 'author:sam', label: 'Author: Sam' },
]

function Filters({ onRemove }: { readonly onRemove?: (ids: readonly string[]) => void }) {
  const [items, setItems] = useState(FILTERS)
  return (
    <TagGroup
      label="Active filters"
      items={items}
      testId="notes.filters"
      onRemove={(ids) => {
        onRemove?.(ids)
        setItems((cur) => cur.filter((i) => !ids.includes(i.id)))
      }}
    />
  )
}

function FiltersWithFilterButton({ emptyText }: { readonly emptyText?: string | null }) {
  const [items, setItems] = useState(FILTERS.slice(0, 2))
  const filterButton = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" ref={filterButton}>
        Filter
      </button>
      <TagGroup
        label="Active filters"
        items={items}
        testId="notes.filters"
        focusWhenEmpty={filterButton}
        {...(emptyText === undefined ? {} : { emptyText })}
        onRemove={(ids) => setItems((cur) => cur.filter((i) => !ids.includes(i.id)))}
      />
    </>
  )
}

describe('TagGroup', () => {
  it('a labelled grid of tags keyed by id, each with a named remove button; passes axe', async () => {
    render(<Filters />)
    expect(screen.getByRole('grid', { name: 'Active filters' })).toBeInTheDocument()
    expect(screen.getAllByTestId('notes.filters.tag').map((t) => t.getAttribute('data-key'))).toEqual(['status:open', 'project:atlas', 'author:sam'])
    expect(screen.getByRole('button', { name: 'Remove Project: Atlas' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('removes with its button and reports the id', async () => {
    const user = setupUser()
    const onRemove = vi.fn()
    render(<Filters onRemove={onRemove} />)
    await user.click(screen.getByRole('button', { name: 'Remove Project: Atlas' }))
    expect(onRemove).toHaveBeenCalledWith(['project:atlas'])
    expect(screen.queryByText('Project: Atlas')).toBeNull()
  })

  it('keyboard: arrow to a tag, Delete removes it, focus moves to a remaining tag', async () => {
    const user = setupUser()
    render(<Filters />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{Delete}')
    expect(screen.queryByText('Project: Atlas')).toBeNull()
    expect(document.activeElement?.closest('[data-testid="notes.filters.tag"]')).toHaveAttribute('data-key', 'author:sam')
  })

  it('keyboard: End and Home move to the ends, Arrow Left moves back, Backspace removes like Delete', async () => {
    const user = setupUser()
    const onRemove = vi.fn()
    render(<Filters onRemove={onRemove} />)
    const focusedKey = () => document.activeElement?.closest('[data-testid="notes.filters.tag"]')?.getAttribute('data-key')
    await user.tab()
    expect(focusedKey()).toBe('status:open')
    await user.keyboard('{End}')
    expect(focusedKey()).toBe('author:sam')
    await user.keyboard('{Home}')
    expect(focusedKey()).toBe('status:open')
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{ArrowLeft}')
    expect(focusedKey()).toBe('project:atlas')
    await user.keyboard('{Backspace}')
    expect(onRemove).toHaveBeenCalledWith(['project:atlas'])
    expect(screen.queryByText('Project: Atlas')).toBeNull()
    expect(focusedKey()).toBe('author:sam')
  })

  it('focusWhenEmpty: removing a tag that is not the last keeps focus in the group; removing the last focuses the given control', async () => {
    const user = setupUser()
    render(<FiltersWithFilterButton />)
    await user.click(screen.getByRole('button', { name: 'Remove Status: open' }))
    expect(screen.getByRole('button', { name: 'Filter' })).not.toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Remove Project: Atlas' }))
    expect(screen.getByTestId('notes.filters')).toHaveAttribute('data-state', 'empty')
    expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus()
  })

  it('focusWhenEmpty: Delete on the last tag from the keyboard focuses the given control too', async () => {
    const user = setupUser()
    render(<FiltersWithFilterButton />)
    await user.tab()
    await user.tab()
    await user.keyboard('{Delete}')
    await user.keyboard('{Delete}')
    expect(screen.queryByRole('row')).toBeNull()
    expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus()
  })

  it('emptyText={null}: an empty group renders nothing, and focus still moves to the given control', async () => {
    const user = setupUser()
    render(<FiltersWithFilterButton emptyText={null} />)
    expect(screen.getByRole('grid', { name: 'Active filters' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove Status: open' }))
    await user.click(screen.getByRole('button', { name: 'Remove Project: Atlas' }))
    expect(screen.queryByTestId('notes.filters')).toBeNull()
    expect(screen.queryByRole('grid')).toBeNull()
    expect(screen.queryByText('No filters.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('each remove part carries its tag id as data-key', () => {
    render(<Filters />)
    expect(screen.getAllByTestId('notes.filters.remove').map((b) => b.getAttribute('data-key'))).toEqual(['status:open', 'project:atlas', 'author:sam'])
  })

  it('static (no onRemove): no remove buttons; empty says so; data-state', () => {
    const { rerender } = render(<TagGroup label="Tags" items={FILTERS} testId="test.g" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByTestId('test.g')).toHaveAttribute('data-state', 'idle')
    rerender(<TagGroup label="Tags" items={[]} emptyText="No tags yet." testId="test.g" />)
    expect(screen.getByText('No tags yet.')).toBeInTheDocument()
    expect(screen.getByTestId('test.g')).toHaveAttribute('data-state', 'empty')
  })

  // WCAG 2.5.5 (P27): every tag is a grid row with a roving tabIndex that a press focuses, so a static tag is a pointer
  // target too. Technique C44 on the row's own box: min-block-size and min-inline-size of --size-target (44 px).
  it('every tag, static or removable, declares a 44 x 44 minimum box (min-block-size and min-inline-size of --size-target)', () => {
    // No @media rule may decide the size: hover and forced-colors are both off here.
    const none: ConditionCheck = () => false
    render(
      <>
        <TagGroup label="Static" items={[{ id: 'ux', label: 'UX' }]} testId="test.static" />
        <TagGroup label="Removable" items={[{ id: 'ux', label: 'UX' }]} onRemove={() => undefined} testId="test.removable" />
      </>,
    )
    for (const id of ['test.static.tag', 'test.removable.tag']) {
      const tag = screen.getByTestId(id)
      expect(cascaded(tag, 'TagGroup', 'min-block-size', none), id).toBe('var(--size-target)')
      expect(cascaded(tag, 'TagGroup', 'min-inline-size', none), id).toBe('var(--size-target)')
      // A physical min-height would fight the logical one in the cascade: none is left.
      expect(cascaded(tag, 'TagGroup', 'min-height', none), id).toBeUndefined()
    }
  })
})

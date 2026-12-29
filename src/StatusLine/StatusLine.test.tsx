import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { StatusLine } from './StatusLine'

describe('StatusLine', () => {
  it('is always present as a status region, visually hidden while empty', async () => {
    render(<StatusLine testId="review.note-box.status" />)
    const region = screen.getByRole('status')
    expect(region).toBeEmptyDOMElement()
    expect(region).toHaveAttribute('data-state', 'empty')
    expect(region).toHaveClass('by-StatusLine-empty')
    await expectNoAxeViolations()
  })

  it('shows the message, data-state=success, with a message part', () => {
    render(<StatusLine message="Note saved." testId="review.note-box.status" />)
    expect(screen.getByRole('status')).toHaveTextContent('Note saved.')
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'success')
    expect(screen.getByTestId('review.note-box.status.message')).toHaveTextContent('Note saved.')
  })

  it('a new messageKey replaces the child, so the same words are read again', () => {
    const { rerender } = render(<StatusLine message="Note saved." messageKey={1} />)
    const first = screen.getByText('Note saved.')
    rerender(<StatusLine message="Note saved." messageKey={2} />)
    expect(screen.getByText('Note saved.')).not.toBe(first)
  })

  it('the same region stays in the page as messages come and go (screen readers keep listening)', () => {
    const { rerender } = render(<StatusLine message="Saved." testId="test.s" />)
    const region = screen.getByRole('status')
    rerender(<StatusLine message={null} testId="test.s" />)
    expect(screen.getByRole('status')).toBe(region)
    expect(region).toHaveAttribute('data-state', 'empty')
    rerender(<StatusLine message="Saved again." messageKey={2} testId="test.s" />)
    expect(screen.getByRole('status')).toBe(region)
  })

  it('neutral tone shows no check', () => {
    render(<StatusLine message="Copied." tone="neutral" testId="test.s" />)
    expect(screen.getByTestId('test.s').querySelector('svg')).toBeNull()
  })
})

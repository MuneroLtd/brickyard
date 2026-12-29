import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Notice } from './Notice'

describe('Notice', () => {
  it('banner, danger, announced: an alert with its bold first line, body, actions and test IDs', async () => {
    render(
      <Notice variant="banner" tone="danger" announce title="The room is offline since 14:02." actions={<Button>Try again</Button>} testId="dashboard.sync-banner">
        Notes are kept on this device and sent when it is back.
      </Notice>,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The room is offline since 14:02.')
    expect(alert).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('dashboard.sync-banner.title')).toHaveTextContent('offline')
    expect(screen.getByTestId('dashboard.sync-banner.body')).toHaveTextContent('sent when it is back')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('warning and info are not announced unless asked; announce makes them status', () => {
    const { rerender } = render(<Notice tone="warning" title="Uploads paused" />)
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    rerender(<Notice tone="info" title="Uploads resumed" announce />)
    expect(screen.getByRole('status')).toHaveTextContent('Uploads resumed')
  })

  it('danger is not an alert unless announced (a list of row failures must not interrupt on mount)', () => {
    render(<Notice tone="danger" title="Deleting cannot be undone." testId="test.x" />)
    expect(screen.getByText('Deleting cannot be undone.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByTestId('test.x')).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('test.x')).toHaveAttribute('data-tone', 'danger')
  })

  it.each(['banner', 'box', 'inline'] as const)('variant %s has its class', (variant) => {
    render(<Notice variant={variant}>Text</Notice>)
    expect(screen.getByText('Text').closest('[data-tone]')).toHaveClass(`by-Notice-${variant}`)
  })

  it('inline is a paragraph', () => {
    render(<Notice variant="inline">Times are UTC.</Notice>)
    expect(screen.getByText('Times are UTC.').closest('p')).not.toBeNull()
  })

  it.each(['banner', 'box'] as const)('%s: the body is a block, so paragraphs and lists inside it are valid HTML', async (variant) => {
    render(
      <Notice variant={variant} tone="warning" title="Uploads paused since 14:02." testId="test.n">
        <p>Files you add are kept on this device.</p>
        <p>They are sent when uploads resume.</p>
        <ul>
          <li>Drafts still save.</li>
        </ul>
      </Notice>,
    )
    const body = screen.getByTestId('test.n.body')
    expect(body.tagName).toBe('DIV')
    // No block (p, ul, div) sits inside phrasing content (a span or b) anywhere in the notice.
    for (const block of screen.getByTestId('test.n').querySelectorAll('p, ul, div')) expect(block.parentElement?.closest('span, b')).toBeNull()
    await expectNoAxeViolations()
  })

  it.each(['banner', 'box'] as const)('%s: the paragraphs and lists of the body lose their own margins and sit the paragraph gap apart; a list keeps its indent', (variant) => {
    render(
      <Notice variant={variant} title="Two paragraphs" testId="test.n">
        <p>One.</p>
        <p>Two.</p>
        <ul>
          <li>Three.</li>
        </ul>
      </Notice>,
    )
    const [first, second] = screen.getByTestId('test.n.body').querySelectorAll('p')
    const list = screen.getByTestId('test.n.body').querySelector('ul')!
    expect(declared(first!, 'Notice', 'margin').at(-1)).toMatch(/^0(px)?$/)
    expect(declared(first!, 'Notice', 'margin-top')).not.toContain('var(--space-paragraph)')
    expect(declared(second!, 'Notice', 'margin-top').at(-1)).toBe('var(--space-paragraph)')
    expect(declared(list, 'Notice', 'margin-top').at(-1)).toBe('var(--space-paragraph)')
    expect(declared(list, 'Notice', 'padding-inline-start').at(-1)).toBe('1.4em')
  })

  it('box: its corners are never rounder than a card\'s, so a box of several lines is not drawn as a pill that cuts into its text', () => {
    render(
      <Notice title="Exports run overnight." testId="test.n">
        <p>One.</p>
        <p>Two.</p>
      </Notice>,
    )
    expect(declared(screen.getByTestId('test.n'), 'Notice', 'border-radius').at(-1)).toBe('min(var(--radius-control), var(--radius-card))')
  })

  it('inline: the body stays phrasing content inside its paragraph', () => {
    render(
      <Notice variant="inline" title="Note:" testId="test.n">
        Times are UTC.
      </Notice>,
    )
    expect(screen.getByTestId('test.n.body').tagName).toBe('SPAN')
    expect(screen.getByTestId('test.n').tagName).toBe('P')
  })

  it('showIcon adds a decorative icon; neutral has none', () => {
    const { rerender } = render(<Notice tone="success" showIcon title="Saved" testId="test.n" />)
    expect(screen.getByTestId('test.n').querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('test.n')).toHaveAttribute('data-state', 'idle')
    rerender(<Notice tone="neutral" showIcon title="Saved" testId="test.n" />)
    expect(screen.getByTestId('test.n').querySelector('svg')).toBeNull()
  })
})

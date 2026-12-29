import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Progress } from './Progress'

describe('Progress', () => {
  it('a progressbar named by its label with its value in words; passes axe', async () => {
    render(<Progress label="Exporting the report" value={42} valueText="120 of 286 pages" testId="export.progress" />)
    const bar = screen.getByRole('progressbar', { name: 'Exporting the report' })
    expect(bar).toHaveAttribute('aria-valuenow', '42')
    expect(bar).toHaveAttribute('aria-valuetext', '42%: 120 of 286 pages')
    expect(screen.getByTestId('export.progress.value')).toHaveTextContent('42 % · 120 of 286 pages')
    expect(screen.getByTestId('export.progress')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('export.progress')).toHaveAttribute('data-status', 'running')
    await expectNoAxeViolations()
  })

  it('indeterminate has no value and says it is working', () => {
    render(<Progress label="Exporting" testId="test.p" />)
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
    expect(screen.getByTestId('test.p.value')).toHaveTextContent('Working…')
  })

  it.each([
    ['done', 'success'],
    ['stopped', 'error'],
  ] as const)('status %s is data-status, and data-state %s', (status, state) => {
    render(<Progress label="Purge" value={60} status={status} testId="test.p" />)
    expect(screen.getByTestId('test.p')).toHaveAttribute('data-status', status)
    expect(screen.getByTestId('test.p')).toHaveAttribute('data-state', state)
  })

  it('done and stopped are said in words', () => {
    const { rerender } = render(<Progress label="Purge" value={60} status="stopped" valueText="the disk is full" testId="test.p" />)
    expect(screen.getByTestId('test.p.value')).toHaveTextContent('Stopped · 60 % · the disk is full')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Stopped at 60%: the disk is full')
    rerender(<Progress label="Purge" value={100} status="done" testId="test.p" />)
    expect(screen.getByTestId('test.p.value')).toHaveTextContent('Done · 100 %')
  })

  it.each([
    [{ value: 100, status: 'done' }, 'Done, 100%'],
    [{ value: 100, status: 'done', valueText: '286 of 286 pages' }, 'Done, 100%: 286 of 286 pages'],
    [{ value: 62, status: 'stopped' }, 'Stopped at 62%'],
    [{ value: 62, status: 'stopped', valueText: 'the disk is full' }, 'Stopped at 62%: the disk is full'],
    [{ value: 31, minValue: 0, maxValue: 200 }, '16%'],
  ] as const)('aria-valuetext keeps the value: %o reads %j', (props, text) => {
    render(<Progress label="Purge" {...props} testId="test.p" />)
    expect(screen.getByRole('progressbar', { name: 'Purge' })).toHaveAttribute('aria-valuetext', text)
  })

  it('the label and the fill are parts; the fill is drawn as far as the value has got', () => {
    render(<Progress label="Purging 868 records" value={62} testId="data.purge.progress" />)
    expect(screen.getByTestId('data.purge.progress.label')).toHaveTextContent('Purging 868 records')
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Purging 868 records')
    expect(screen.getByTestId('data.purge.progress.fill')).toHaveStyle({ transform: 'scaleX(0.62)' })
  })

  it('indeterminate has a label part and no fill part', () => {
    render(<Progress label="Preparing" testId="test.p" />)
    expect(screen.getByTestId('test.p.label')).toHaveTextContent('Preparing')
    expect(screen.queryByTestId('test.p.fill')).toBeNull()
  })
})

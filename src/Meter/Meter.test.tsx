import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Meter } from './Meter'

describe('Meter', () => {
  it('a meter named by its label, value in words beside it; passes axe', async () => {
    render(<Meter label="Storage used" value={18.2} maxValue={40} valueText="18.2 of 40 GB" testId="system.storage" />)
    const meter = screen.getByRole('meter', { name: 'Storage used' })
    expect(meter).toHaveAttribute('aria-valuetext', '18.2 of 40 GB')
    expect(screen.getByTestId('system.storage.value')).toHaveTextContent('18.2 of 40 GB')
    expect(screen.getByTestId('system.storage')).toHaveAttribute('data-tone', 'info')
    await expectNoAxeViolations()
  })

  it('thresholds set the tone', () => {
    const { rerender } = render(<Meter label="Duty" value={70} thresholds={{ warning: 60, danger: 90 }} testId="test.m" />)
    expect(screen.getByTestId('test.m')).toHaveAttribute('data-tone', 'warning')
    rerender(<Meter label="Duty" value={95} thresholds={{ warning: 60, danger: 90 }} testId="test.m" />)
    expect(screen.getByTestId('test.m')).toHaveAttribute('data-tone', 'danger')
  })

  it('unknown is said in words; data-state=empty', () => {
    render(<Meter label="Level" value={null} testId="test.m" />)
    expect(screen.getByTestId('test.m.value')).toHaveTextContent('Unknown')
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', 'Unknown')
    expect(screen.getByTestId('test.m')).toHaveAttribute('data-state', 'empty')
  })

  it('label and fill are parts; the fill is drawn to the level', () => {
    render(<Meter label="Quota used" value={25} testId="test.m" />)
    expect(screen.getByTestId('test.m.label')).toHaveTextContent('Quota used')
    expect(screen.getByTestId('test.m.fill')).toHaveStyle({ transform: 'scaleX(0.25)' })
  })

  it('an unknown level has no fill part (no bar to read)', () => {
    render(<Meter label="Level" value={null} testId="test.m" />)
    expect(screen.getByTestId('test.m.label')).toHaveTextContent('Level')
    expect(screen.queryByTestId('test.m.fill')).toBeNull()
  })

  it('the fill eases to a new level by default; instant moves it with no transition, for a level that updates many times a second', () => {
    const { rerender } = render(<Meter label="Audio level" value={40} testId="test.m" />)
    expect(declared(screen.getByTestId('test.m.fill'), 'Meter', 'transition').at(-1)).toBe('transform var(--motion-state)')
    rerender(
      <Meter
        label="Audio level"
        value={40}
        instant
        testId="test.m"
      />,
    )
    expect(screen.getByTestId('test.m')).toHaveAttribute('data-instant', 'true')
    expect(declared(screen.getByTestId('test.m.fill'), 'Meter', 'transition').at(-1)).toBe('none')
  })

  it('the level is in words, not colour alone', () => {
    render(<Meter label="Storage" value={39} maxValue={40} valueText="39 of 40 GB" thresholds={{ warning: 30, danger: 38, dangerText: 'full' }} testId="test.m" />)
    expect(screen.getByTestId('test.m.value')).toHaveTextContent('39 of 40 GB, full')
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', '39 of 40 GB, full')
  })
})

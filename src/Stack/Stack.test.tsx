import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import gapCss from '../internal/gap.module.css?raw'
import { Stack } from './Stack'

describe('Stack', () => {
  it('a column with a gap step from the space scale; default gap 4, stretch', async () => {
    render(
      <Stack testId="page.body">
        <p>One</p>
        <p>Two</p>
      </Stack>,
    )
    const s = screen.getByTestId('page.body')
    expect(s).toHaveAttribute('data-gap', '4')
    expect(s).toHaveAttribute('data-align', 'stretch')
    await expectNoAxeViolations()
  })

  it('as a list keeps list semantics; as a section takes a name', async () => {
    render(
      <>
        <Stack as="ul" gap="2" label="Orders" testId="test.l">
          <li>001</li>
          <li>002</li>
        </Stack>
        <Stack as="section" gap="section" label="Numbers">
          <p>12</p>
        </Stack>
      </>,
    )
    expect(screen.getByRole('list', { name: 'Orders' })).toHaveAttribute('data-gap', '2')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('region', { name: 'Numbers' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('the gap is the only space between children: a paragraph drops its own margin', () => {
    render(
      <Stack>
        <p>One</p>
      </Stack>,
    )
    expect(gapCss).toContain('.gap > :where(p) {')
    expect(screen.getByText('One').matches('.by-gap-gap > p')).toBe(true)
  })
})

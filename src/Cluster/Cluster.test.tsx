import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { Cluster } from './Cluster'

describe('Cluster', () => {
  it('a wrapping row with gap, justify and align as attributes', async () => {
    render(
      <Cluster gap="3" justify="between" testId="review.actions">
        <Button>Box a note</Button>
        <Button variant="primary">Approve</Button>
      </Cluster>,
    )
    const c = screen.getByTestId('review.actions')
    expect(c).toHaveAttribute('data-gap', '3')
    expect(c).toHaveAttribute('data-justify', 'between')
    expect(c).not.toHaveAttribute('data-nowrap')
    expect(screen.getAllByRole('button')).toHaveLength(2)
    await expectNoAxeViolations()
  })

  it('as a nav landmark with a name; noWrap for a scrolling toolbar', async () => {
    render(
      <Cluster as="nav" label="Sections" noWrap>
        <a href="#a">A</a>
        <a href="#b">B</a>
      </Cluster>,
    )
    expect(screen.getByRole('navigation', { name: 'Sections' })).toHaveAttribute('data-nowrap', 'true')
    await expectNoAxeViolations()
  })
})

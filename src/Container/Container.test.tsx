import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Container } from './Container'

describe('Container', () => {
  it('page width with gutters by default', async () => {
    render(<Container testId="test.c"><p>Body</p></Container>)
    expect(screen.getByTestId('test.c')).toHaveAttribute('data-width', 'page')
    expect(screen.getByTestId('test.c')).toHaveAttribute('data-gutters', 'true')
    await expectNoAxeViolations()
  })

  it('text width without gutters, as an article', () => {
    render(<Container width="text" gutters={false} as="article" testId="test.c"><p>Body</p></Container>)
    expect(screen.getByRole('article')).toHaveAttribute('data-width', 'text')
    expect(screen.getByTestId('test.c')).not.toHaveAttribute('data-gutters')
  })

  it('never wider than its parent: the max width is capped at 100%, less the gutters (a Stack would let wide content push it out)', () => {
    render(
      <>
        <Container width="text" gutters={false} testId="test.bare"><p>Body</p></Container>
        <Container testId="test.gutters"><p>Body</p></Container>
      </>,
    )
    expect(declared(screen.getByTestId('test.bare'), 'Container', 'max-width').at(-1)).toBe('min(var(--_max, 100%), 100%)')
    expect(declared(screen.getByTestId('test.gutters'), 'Container', 'max-width').at(-1)).toBe('min(var(--_max, 100%), 100% - 2 * var(--space-gutter))')
  })
})

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Kbd } from './Kbd'

describe('Kbd', () => {
  it('one key is a kbd element', async () => {
    render(
      <p>
        Press <Kbd keys="/" testId="help.search-key" /> to search.
      </p>,
    )
    const key = screen.getByTestId('help.search-key')
    expect(key.tagName).toBe('KBD')
    expect(key).toHaveTextContent('/')
    expect(key).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('a combination nests kbd elements joined by +', () => {
    render(<Kbd keys={['Ctrl', 'K']} testId="test.k" />)
    const combo = screen.getByTestId('test.k')
    expect(combo.querySelectorAll('kbd')).toHaveLength(2)
    expect(combo).toHaveTextContent('Ctrl+K')
  })
})

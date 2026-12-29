import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Widget } from './Widget'

describe('Widget', () => {
  it('a retry that fails again is announced again, and Try again keeps the focus', async () => {
    const show = (isRetrying: boolean) => <Widget title="Orders" state="error" error={{ title: 'The orders could not be loaded.', onRetry: () => undefined, isRetrying }} testId="test.w" />
    const { rerender } = render(show(false))
    const region = screen.getByRole('alert')
    await waitFor(() => expect(region).toHaveTextContent('The orders could not be loaded.'))
    const retry = screen.getByTestId('test.w.error.retry')
    retry.focus()
    rerender(show(true))
    expect(region).toHaveTextContent('The orders could not be loaded.')
    rerender(show(false))
    expect(region).toBeEmptyDOMElement()
    await waitFor(() => expect(region).toHaveTextContent('The orders could not be loaded.'))
    expect(screen.getByRole('alert')).toBe(region)
    expect(retry).toHaveFocus()
    await expectNoAxeViolations()
  })
})

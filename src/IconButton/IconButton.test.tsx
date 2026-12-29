import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { CloseIcon } from '../internal/icons'
import { expectNoAxeViolations } from '../test/a11y'
import { IconButton } from './IconButton'

describe('IconButton', () => {
  it('is named by its label; the icon is hidden from assistive tech', async () => {
    render(<IconButton label="Close" icon={<CloseIcon />} testId="drawer.close" />)
    const button = screen.getByRole('button', { name: 'Close' })
    expect(button).toHaveAttribute('data-testid', 'drawer.close')
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull()
    await expectNoAxeViolations()
  })

  it('runs its action from keyboard and pointer; pending refuses a second press', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    const { rerender } = render(<IconButton label="Zoom in" icon={<CloseIcon />} onPress={onPress} />)
    await user.click(screen.getByRole('button'))
    await user.keyboard(' ')
    expect(onPress).toHaveBeenCalledTimes(2)
    await user.keyboard('{Enter}')
    expect(onPress).toHaveBeenCalledTimes(3)
    rerender(<IconButton label="Zoom in" icon={<CloseIcon />} onPress={onPress} isPending />)
    await user.click(screen.getByRole('button'))
    expect(onPress).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByRole('button').querySelector('.by-Button-waiting')).not.toBeNull()
    expect(screen.getByRole('button').querySelectorAll('svg')).toHaveLength(1)
  })

  it('with href renders a named link', () => {
    render(<IconButton label="Back to list" icon={<CloseIcon />} href="/list" />)
    expect(screen.getByRole('link', { name: 'Back to list' })).toHaveAttribute('href', '/list')
  })

  it('hides any icon from assistive tech, even one without aria-hidden', () => {
    render(<IconButton label="Play" icon={<svg data-icon="play" />} testId="test.p" />)
    expect(screen.getByTestId('test.p').querySelector('[data-icon="play"]')?.parentElement).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('test.p')).toHaveAttribute('data-state', 'idle')
  })

  it('the icon is the part ${testId}.icon, on the button and on the link', () => {
    render(
      <>
        <IconButton label="Close" icon={<svg data-icon="close" />} testId="panel.close" />
        <IconButton label="Back to list" icon={<svg data-icon="back" />} href="/list" testId="panel.back" />
      </>,
    )
    const icon = screen.getByTestId('panel.close.icon')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon.querySelector('[data-icon="close"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Close' })).toContainElement(icon)
    const linkIcon = screen.getByTestId('panel.back.icon')
    expect(linkIcon).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('link', { name: 'Back to list' })).toContainElement(linkIcon)
  })

  it('disabled: exposed, data-state=disabled, ignores presses', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(<IconButton label="Play" icon={<CloseIcon />} isDisabled onPress={onPress} testId="test.p" />)
    expect(screen.getByRole('button')).toBeDisabled()
    expect(screen.getByTestId('test.p')).toHaveAttribute('data-state', 'disabled')
    await user.click(screen.getByRole('button'))
    expect(onPress).not.toHaveBeenCalled()
  })
})

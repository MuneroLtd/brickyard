import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { expectNoAxeViolations } from '../test/a11y'
import { states } from './Link.catalogue'
import { Link } from './Link'

describe('Link', () => {
  it('is a link named by its words, inline by default', async () => {
    render(
      <p>
        See <Link href="/timeline?track=2" testId="now.track-link">track 2 on the timeline</Link>.
      </p>,
    )
    const link = screen.getByRole('link', { name: 'track 2 on the timeline' })
    expect(link).toHaveClass('by-Link-inline')
    expect(link).toHaveAttribute('data-testid', 'now.track-link')
    await expectNoAxeViolations()
  })

  it('back: its chevron is decorative, the name is the words', () => {
    render(
      <Link variant="back" href="/more">
        More
      </Link>,
    )
    expect(screen.getByRole('link')).toHaveAccessibleName('More')
    expect(screen.getByRole('link')).toHaveClass('by-Link-back')
  })

  it('routes client-side through the provider', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Link href="/review/3">Open review 3</Link>
      </BrickyardProvider>,
    )
    await user.click(screen.getByRole('link'))
    expect(navigate).toHaveBeenCalledWith('/review/3', undefined)
  })

  it('download links carry the download attribute', () => {
    render(
      <Link href="/brand/logo.svg" download="logo.svg" variant="standalone">
        Download the logo (SVG)
      </Link>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('download', 'logo.svg')
  })

  it('disabled: data-state=disabled, aria-disabled, and no navigation', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Link href="/x" isDisabled testId="test.l">
          Archived
        </Link>
      </BrickyardProvider>,
    )
    const link = screen.getByTestId('test.l')
    expect(link).toHaveAttribute('data-state', 'disabled')
    expect(link).toHaveAttribute('aria-disabled', 'true')
    await user.click(link)
    expect(navigate).not.toHaveBeenCalled()
  })

  it('Enter on a focused link navigates; data-state=idle', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Link href="/y" testId="test.l">
          Go to Y
        </Link>
      </BrickyardProvider>,
    )
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'idle')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/y', undefined)
  })

  it('catalogue: the disabled example sits on its own line, so it is the standalone variant with a 44 px target', () => {
    // A disabled Link renders span[role=link]; alone on its line it is not inside a sentence, so the inline
    // exemption from 2.5.5 does not apply (the inline example measured 47x22).
    const disabled = states.find((s) => s.name === 'disabled')
    expect(disabled).toBeDefined()
    render(<>{disabled?.render({ testId: 'catalogue.link' })}</>)
    const link = screen.getByTestId('catalogue.link')
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveClass('by-Link-standalone')
    expect(link).not.toHaveClass('by-Link-inline')
  })
})

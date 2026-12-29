import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Switch } from './Switch'


describe('Switch', () => {
  it("a switch named by what is on; Space toggles; the root says idle and React Aria says on; passes axe", async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(
      <Switch onChange={onChange} description="At 07:00 UTC." testId="settings.summary">
        Send me a summary each morning
      </Switch>,
    )
    const sw = screen.getByRole('switch', { name: 'Send me a summary each morning' })
    expect(sw).toHaveAccessibleDescription('At 07:00 UTC.')
    expect(screen.getByTestId('settings.summary')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('settings.summary.control')).not.toHaveAttribute('data-selected')
    expect(screen.getByTestId('settings.summary').querySelectorAll('[data-state]')).toHaveLength(0)
    await user.tab()
    await user.keyboard(' ')
    expect(sw).toBeChecked()
    expect(onChange).toHaveBeenCalledWith(true)
    expect(screen.getByTestId('settings.summary.control')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByTestId('settings.summary')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('pending: no second press by pointer or keyboard; "Saving…" in the status region it is described by', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(
      <Switch isPending onChange={onChange} testId="test.s">
        Decoder on
      </Switch>,
    )
    await user.click(screen.getByText('Decoder on'))
    await user.keyboard(' ')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('test.s')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByRole('status')).toHaveTextContent('Saving…')
    expect(screen.getByRole('switch')).toHaveAccessibleDescription(/Saving…/)
  })

  it('failed: the caller puts it back and passes the reason, announced from the always-present alert region', async () => {
    const user = setupUser()
    function Decoder() {
      const [on, setOn] = useState(false)
      const [error, setError] = useState<string | undefined>()
      return (
        <Switch
          isSelected={on}
          errorMessage={error}
          testId="test.s"
          onChange={(next) => {
            setOn(next)
            // the request fails: back to the old state, with the reason
            setOn(!next)
            setError('Could not turn the export on: the server is busy.')
          }}
        >
          Decoder on
        </Switch>
      )
    }
    render(<Decoder />)
    const region = screen.getByTestId('test.s.error')
    expect(region).toHaveAttribute('role', 'alert')
    expect(region).toBeEmptyDOMElement()
    expect(region).toBeVisible()
    await user.click(screen.getByText('Decoder on'))
    expect(screen.getByRole('switch')).not.toBeChecked()
    expect(screen.getByRole('alert')).toHaveTextContent('the server is busy')
    expect(screen.getByRole('switch')).toHaveAccessibleDescription(/the server is busy/)
    expect(screen.getByTestId('test.s')).toHaveAttribute('data-state', 'error')
  })

  it('disabled shows and describes its reason', () => {
    render(
      <Switch isDisabled disabledReason="Connect a storage account first." testId="test.s">
        Decoder on
      </Switch>,
    )
    expect(screen.getByRole('switch')).toBeDisabled()
    expect(screen.getByRole('switch')).toHaveAccessibleDescription('Connect a storage account first.')
    expect(screen.getByTestId('test.s')).toHaveAttribute('data-state', 'disabled')
  })

  it('the disabled reason is a part under the root', () => {
    render(
      <Switch isDisabled disabledReason="Connect a storage account first." testId="settings.backup">
        Back up nightly
      </Switch>,
    )
    const reason = screen.getByTestId('settings.backup.reason')
    expect(reason).toHaveTextContent('Connect a storage account first.')
    expect(screen.getByTestId('settings.backup')).toContainElement(reason)
  })

  it('no reason part while enabled, even with a reason given', () => {
    render(
      <Switch disabledReason="Connect a storage account first." testId="settings.backup">
        Back up nightly
      </Switch>,
    )
    expect(screen.queryByTestId('settings.backup.reason')).toBeNull()
  })

  it('read-only is drawn as read-only and marked; pending is not', () => {
    const { rerender } = render(<Switch isReadOnly defaultSelected testId="test.s">Back up nightly</Switch>)
    const root = screen.getByTestId('test.s')
    expect(root).toHaveAttribute('data-readonly')
    expect(root.querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    expect(screen.getByRole('switch')).toHaveAccessibleName('Back up nightly')
    rerender(<Switch isPending defaultSelected testId="test.s">Back up nightly</Switch>)
    expect(root).not.toHaveAttribute('data-readonly')
    expect(root.querySelector('[data-read-only-mark]')).toBeNull()
  })
})

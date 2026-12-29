// A press that lands on the native input of a Checkbox, a RadioGroup option or a Switch (pressInput.module.css), which is
// where a press on the mark and a test that finds the control by its role land; the words are the label's. jsdom lays nothing out, so where the input
// lies is measured in a browser (tests/visual/press-by-role.spec.ts, input-target.spec.ts).
import { fireEvent, render, screen, within } from '@testing-library/react'
import { type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox, CheckboxGroup } from '../Checkbox'
import { Link } from '../Link'
import { RadioGroup } from '../RadioGroup'
import { Switch } from '../Switch'
import { declared } from '../test/css'
import { setupUser } from '../test-kit'

type OnChange = (value: unknown) => void
interface Extra {
  readonly isDisabled?: boolean
  readonly isReadOnly?: boolean
}

const OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const CONTROLS: readonly (readonly [string, 'switch' | 'checkbox' | 'radio', (onChange: OnChange, extra?: Extra) => ReactElement])[] = [
  ['Switch', 'switch', (onChange, extra) => <Switch onChange={onChange} {...extra}>Dark</Switch>],
  ['Checkbox', 'checkbox', (onChange, extra) => <Checkbox onChange={onChange} {...extra}>Dark</Checkbox>],
  ['CheckboxGroup', 'checkbox', (onChange, extra) => <CheckboxGroup label="Theme" options={OPTIONS} onChange={onChange} {...extra} />],
  ['RadioGroup list', 'radio', (onChange, extra) => <RadioGroup label="Theme" options={OPTIONS} onChange={onChange} {...extra} />],
  ['RadioGroup segmented', 'radio', (onChange, extra) => <RadioGroup label="Theme" variant="segmented" options={OPTIONS} onChange={onChange} {...extra} />],
]

/** A pointer press as Safari makes it: it moves no focus by itself. */
function pressWithoutFocus(el: HTMLElement) {
  fireEvent.pointerDown(el, { button: 0, pointerId: 1, pointerType: 'mouse' })
  fireEvent.mouseDown(el, { button: 0 })
  fireEvent.pointerUp(el, { button: 0, pointerId: 1, pointerType: 'mouse' })
  fireEvent.mouseUp(el, { button: 0 })
  fireEvent.click(el, { button: 0, detail: 1 })
}

describe.each(CONTROLS)('%s: a press on the native input', (_name, role, control) => {
  const input = () => screen.getByRole(role, { name: 'Dark' })

  it('changes it once', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(control(onChange))
    await user.click(input())
    expect(input()).toBeChecked()
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('focuses it, in a browser that does not focus a pressed input too', () => {
    const onChange = vi.fn()
    render(control(onChange))
    pressWithoutFocus(input())
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(input()).toHaveFocus()
  })

  it.each([{ isDisabled: true }, { isReadOnly: true }])('and one on its words change nothing with %o', async (locked) => {
    const user = setupUser()
    const onChange = vi.fn()
    render(control(onChange, locked))
    if ('isDisabled' in locked) await user.click(input())
    await user.click(screen.getByText('Dark'))
    expect(input()).not.toBeChecked()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('lands on the input: its hidden wrapper has no box, and the input is unseen, with the cursor of the label; not while read-only', () => {
    const { rerender } = render(control(vi.fn()))
    const wrapper = input().parentElement as HTMLElement
    expect(wrapper.parentElement?.tagName).toBe('LABEL')
    expect(declared(wrapper, 'pressInput', 'display')).toEqual(['contents'])
    expect(declared(input(), 'pressInput', 'position')).toEqual(['absolute'])
    expect(declared(input(), 'pressInput', 'opacity')).toEqual(['0'])
    expect(declared(input(), 'pressInput', 'cursor')).toEqual(['inherit'])
    expect(declared(input(), 'pressInput', 'pointer-events')).toEqual([])
    rerender(control(vi.fn(), { isReadOnly: true }))
    expect(declared(input(), 'pressInput', 'pointer-events')).toEqual(['none'])
  })
})

describe('a press on the native input', () => {
  it('a pending Switch does not change', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Switch isPending onChange={onChange}>Uploads</Switch>)
    expect(declared(screen.getByRole('switch'), 'pressInput', 'pointer-events')).toEqual(['none'])
    await user.click(screen.getByText('Uploads'))
    expect(screen.getByRole('switch')).not.toBeChecked()
    expect(onChange).not.toHaveBeenCalled()
  })

  it("a caller's onPress hears one press on the input or on the words, and none while pending or read-only", async () => {
    const user = setupUser()
    const onPress = vi.fn()
    const { rerender } = render(<Switch onPress={onPress}>Uploads</Switch>)
    await user.click(screen.getByRole('switch'))
    expect(onPress).toHaveBeenCalledTimes(1)
    await user.click(screen.getByText('Uploads'))
    expect(onPress).toHaveBeenCalledTimes(2)
    rerender(<Switch isPending onPress={onPress}>Uploads</Switch>)
    await user.click(screen.getByText('Uploads'))
    rerender(<Switch isReadOnly onPress={onPress}>Uploads</Switch>)
    await user.click(screen.getByText('Uploads'))
    expect(onPress).toHaveBeenCalledTimes(2)
  })

  it('the form it is in submits the pressed value', async () => {
    const user = setupUser()
    render(
      <form data-testid="f">
        <Switch name="uploads" value="on">Uploads</Switch>
        <Checkbox name="terms" value="yes">Terms</Checkbox>
        <RadioGroup name="theme" label="Theme" options={OPTIONS} />
      </form>,
    )
    await user.click(screen.getByRole('switch'))
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(Object.fromEntries(new FormData(screen.getByTestId<HTMLFormElement>('f')))).toEqual({ uploads: 'on', terms: 'yes', theme: 'dark' })
  })

  it('the words are over the input, and a link among them takes its own press and leaves the control as it was', () => {
    const onPress = vi.fn()
    render(
      <Checkbox>
        I agree to the <Link href="#terms" onPress={onPress}>terms</Link>
      </Checkbox>,
    )
    const box = screen.getByRole('checkbox')
    const label = box.closest('label') as HTMLElement
    const link = within(label).getByRole('link', { name: 'terms' })
    expect(declared(link.parentElement as HTMLElement, 'pressInput', 'position')).toEqual(['relative'])
    expect(declared(label.querySelector('[aria-hidden="true"]') as Element, 'pressInput', 'pointer-events')).toEqual(['none'])
    // Not user-event: it presses the control for a link inside its label, which no browser does.
    pressWithoutFocus(link)
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(box).not.toBeChecked()
  })
})

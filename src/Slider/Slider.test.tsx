import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Slider } from './Slider'

/** A −60 to 0 dB slider whose caller owns the value, as an app's control row does. */
function Threshold({ onChange, onChangeEnd }: { readonly onChange: (value: number) => void; readonly onChangeEnd?: (value: number) => void }) {
  const [value, setValue] = useState(-52)
  return (
    <Slider
      label="Threshold"
      unit="dB"
      minValue={-60}
      maxValue={0}
      value={value}
      testId="listen.threshold"
      onChange={(next: number) => {
        onChange(next)
        setValue(next)
      }}
      onChangeEnd={onChangeEnd}
    />
  )
}

function output(testId = 'listen.threshold'): HTMLOutputElement {
  const found = screen.getByTestId(testId + '.value')
  if (!(found instanceof HTMLOutputElement)) throw new Error('the value is not an <output>')
  return found
}

describe('Slider', () => {
  it('a slider named by its visible label; the value with its unit and a typographic minus is an output tied to it that describes it; passes axe', async () => {
    render(<Threshold onChange={vi.fn()} />)
    const slider = screen.getByRole('slider', { name: 'Threshold' })
    // React Aria's thumb is a native range input: its range and value are min, max and value.
    expect(slider).toHaveAttribute('type', 'range')
    expect(slider).toHaveAttribute('min', '-60')
    expect(slider).toHaveAttribute('max', '0')
    expect(slider).toHaveValue('-52')
    expect(screen.getByTestId('listen.threshold.label').tagName).toBe('LABEL')
    expect(output()).toHaveTextContent('−52 dB')
    expect(output().textContent).not.toContain('-')
    expect(output().htmlFor.value.split(' ')).toContain(slider.id)
    // The thumb's own value text is the number (Intl has no unit for dB); the output describes it, so the unit is heard.
    expect(slider).toHaveAttribute('aria-valuetext', '-52')
    expect(slider).toHaveAccessibleDescription('−52 dB')
    await expectNoAxeViolations()
  })

  it('the arrows, Home and End move it a step at a time; onChange follows each step and onChangeEnd fires once per key press', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    render(<Threshold onChange={onChange} onChangeEnd={onChangeEnd} />)
    await user.tab()
    const slider = screen.getByRole('slider', { name: 'Threshold' })
    expect(slider).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(slider).toHaveValue('-51')
    expect(output()).toHaveTextContent('−51 dB')
    expect(slider).toHaveAccessibleDescription('−51 dB')
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowDown}{ArrowUp}')
    expect(output()).toHaveTextContent('−53 dB')
    await user.keyboard('{End}')
    expect(output()).toHaveTextContent('0 dB')
    await user.keyboard('{Home}')
    expect(output()).toHaveTextContent('−60 dB')
    expect(onChange.mock.calls.map(([v]) => v as number)).toEqual([-51, -52, -53, -54, -53, 0, -60])
    expect(onChangeEnd.mock.calls.map(([v]) => v as number)).toEqual([-51, -52, -53, -54, -53, 0, -60])
    expect(slider).toHaveAccessibleDescription('−60 dB')
  })

  it('Page Up and Page Down move a tenth of the range, each press one onChangeEnd', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    render(<Threshold onChange={onChange} onChangeEnd={onChangeEnd} />)
    await user.tab()
    await user.keyboard('{PageUp}')
    expect(output()).toHaveTextContent('−46 dB')
    await user.keyboard('{PageDown}{PageDown}')
    expect(output()).toHaveTextContent('−58 dB')
    expect(onChange.mock.calls.map(([v]) => v as number)).toEqual([-46, -52, -58])
    expect(onChangeEnd.mock.calls.map(([v]) => v as number)).toEqual([-46, -52, -58])
  })

  it('fractionDigits: the output and the value text show the same digits', async () => {
    const user = setupUser()
    render(<Slider label="Bandwidth" unit="kHz" minValue={5} maxValue={25} step={0.5} fractionDigits={1} defaultValue={12.5} testId="listen.bandwidth" />)
    const slider = screen.getByRole('slider', { name: 'Bandwidth' })
    expect(output('listen.bandwidth')).toHaveTextContent('12.5 kHz')
    expect(slider).toHaveAttribute('aria-valuetext', '12.5')
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(output('listen.bandwidth')).toHaveTextContent('13.0 kHz')
    expect(slider).toHaveAttribute('aria-valuetext', '13.0')
  })

  it('a value that rounds to zero is written 0, never with a minus; without a unit the value stands alone', () => {
    render(<Slider label="Offset" minValue={-1} maxValue={1} step={0.01} defaultValue={-0.004} fractionDigits={2} testId="test.offset" />)
    expect(output('test.offset')).toHaveTextContent(/^0\.00$/)
    expect(screen.getByRole('slider', { name: 'Offset' })).toHaveAttribute('aria-valuetext', '0.00')
  })

  it('a controlled value set from outside moves the thumb, the fill and the output', () => {
    const { rerender } = render(<Slider label="Gain" unit="dB" minValue={0} maxValue={50} value={30} testId="listen.gain" />)
    expect(output('listen.gain')).toHaveTextContent('30 dB')
    expect(screen.getByTestId('listen.gain.fill')).toHaveStyle({ transform: 'scaleX(0.6)' })
    rerender(<Slider label="Gain" unit="dB" minValue={0} maxValue={50} value={10} testId="listen.gain" />)
    expect(output('listen.gain')).toHaveTextContent('10 dB')
    expect(screen.getByRole('slider', { name: 'Gain' })).toHaveValue('10')
    expect(screen.getByTestId('listen.gain.fill')).toHaveStyle({ transform: 'scaleX(0.2)' })
  })

  it('disabled: exposed as disabled, the keys change nothing, data-state=disabled', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={30} isDisabled onChange={onChange} testId="listen.gain" />)
    const slider = screen.getByRole('slider', { name: 'Gain' })
    expect(slider).toBeDisabled()
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('listen.gain')).toHaveAttribute('data-state', 'disabled')
    // The group root is inactive to AT and axe as well, so the dimmed label and value beside the disabled thumb are an
    // inactive component's text, which WCAG 1.4.3 exempts (aria-disabled on a group covers what it holds).
    const group = screen.getByRole('group', { name: 'Gain' })
    expect(group).toBe(screen.getByTestId('listen.gain'))
    expect(group).toHaveAttribute('aria-disabled', 'true')
    expect(output('listen.gain')).toHaveTextContent('30 dB')
    await expectNoAxeViolations()
  })

  it('names its root and parts by test ID; the root is a group and says idle, and dragging is never a data-state', () => {
    render(<Threshold onChange={vi.fn()} />)
    const root = screen.getByTestId('listen.threshold')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(root).toHaveRole('group')
    expect(root).not.toHaveAttribute('aria-disabled')
    for (const part of ['label', 'track', 'fill', 'thumb', 'value']) expect(screen.getByTestId('listen.threshold.' + part)).toBeInTheDocument()
    expect(root.querySelectorAll('[data-state]')).toHaveLength(0)
  })

  it('a 44 px thumb (the target) and a 44 px track; the knob grows on motion-state while dragged; a visible focus ring', () => {
    render(<Threshold onChange={vi.fn()} />)
    const thumb = screen.getByTestId('listen.threshold.thumb')
    expect(declared(thumb, 'Slider', 'width').at(-1)).toBe('var(--size-target)')
    expect(declared(thumb, 'Slider', 'height').at(-1)).toBe('var(--size-target)')
    expect(declared(thumb, 'Slider', 'top').at(-1)).toBe('50%')
    expect(declared(screen.getByTestId('listen.threshold.track'), 'Slider', 'height').at(-1)).toBe('var(--size-target)')
    expect(declared(output(), 'Slider', 'font').at(-1)).toBe('var(--type-data)')
    thumb.setAttribute('data-dragging', 'true')
    thumb.setAttribute('data-focus-visible', 'true')
    const knob = thumb.querySelector('[data-knob]')
    if (!knob) throw new Error('no knob inside the thumb')
    expect(declared(knob, 'Slider', 'transform').at(-1)).toBe('scale(1.15)')
    expect(declared(knob, 'Slider', 'transition').at(-1)).toBe('transform var(--motion-state)')
    expect(declared(knob, 'Slider', 'outline').at(-1)).toBe('var(--focus-width) solid var(--focus)')
  })

  it('read-only: focusable, said as read-only, still submitted, and neither the keys nor the track move it', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    render(<Slider label="Gain" unit="dB" maxValue={50} defaultValue={30} isReadOnly name="gain" onChange={onChange} onChangeEnd={onChangeEnd} testId="listen.gain" />)
    const slider = screen.getByRole('slider', { name: 'Gain' })
    expect(slider).toHaveAttribute('aria-readonly', 'true')
    expect(slider).toBeEnabled()
    await user.tab()
    expect(slider).toHaveFocus()
    await user.keyboard('{ArrowRight}{End}')
    expect(slider).toHaveValue('30')
    expect(output('listen.gain')).toHaveTextContent('30 dB')
    expect(onChange).not.toHaveBeenCalled()
    expect(onChangeEnd).not.toHaveBeenCalled()
    const root = screen.getByTestId('listen.gain')
    expect(root).toHaveAttribute('data-readonly')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(root.querySelectorAll('[data-read-only-mark]')).toHaveLength(1)
    await expectNoAxeViolations()
  })

  it('an uncontrolled slider keeps the value the person set when it becomes read-only, and moves again after', async () => {
    const user = setupUser()
    const { rerender } = render(<Slider label="Gain" defaultValue={30} testId="listen.gain" />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    rerender(<Slider label="Gain" defaultValue={30} isReadOnly testId="listen.gain" />)
    expect(screen.getByRole('slider')).toHaveValue('31')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('slider')).toHaveValue('31')
    rerender(<Slider label="Gain" defaultValue={30} testId="listen.gain" />)
    expect(screen.getByRole('slider')).not.toHaveAttribute('aria-readonly')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('slider')).toHaveValue('32')
  })
})

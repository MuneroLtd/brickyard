// A press on the mark of a checkbox, a radio or a switch lands on its native input (pressInput.module.css). Safari does not focus
// one that is pressed with a pointer, so the control does, as React Aria does for a press on the label.
import type { PressEvent } from 'react-aria-components'

export const focusOnPress = (onPress?: (e: PressEvent) => void) => (e: PressEvent) => {
  if (e.pointerType !== 'virtual' && e.target instanceof HTMLElement && e.target.tagName === 'INPUT') e.target.focus()
  onPress?.(e)
}

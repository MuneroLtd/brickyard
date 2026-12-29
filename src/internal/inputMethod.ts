// Keys that belong to an input method (Japanese, Chinese, Korean): Enter picks its word and Escape drops it. A field that
// acts on such a key adds, saves or closes what the person is still writing.
//
// `isComposing` does not say so in Safari: WebKit sends the keydown that ends a composition after `compositionend`, so it
// arrives with `isComposing` false, and only the old `keyCode` of 229 marks it (WebKit bug 165004,
// https://bugs.webkit.org/show_bug.cgi?id=165004). MDN's page on keydown gives the same pair of checks.
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

const INPUT_METHOD = 229

/** Whether an input method takes this key, so nothing else should. */
export function isInputMethodKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === INPUT_METHOD
}

/** For `onKeyDownCapture` around a React Aria component, which checks `isComposing` alone: it does not hear such a key. */
export function keepInputMethodKeys(event: ReactKeyboardEvent): void {
  if (isInputMethodKey(event.nativeEvent)) event.stopPropagation()
}

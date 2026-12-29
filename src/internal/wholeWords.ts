// Which words a control keeps whole. Page text may break anywhere (styles/base.css), and that makes the narrowest width
// of a box one letter: a small control beside long text would shrink until "Esc" stood in three lines. So a control
// whose words are all ordinary is never narrower than the longest of them. A longer word (a code, a long compound)
// would be wider than a phone can spare beside anything else, so it still breaks. CSS cannot ask how long a word is.
import { isValidElement, type ReactNode } from 'react'
import styles from './wholeWords.module.css'

/** The longest word kept whole. */
const LONG_WORD = 20

export function hasLongWord(content: ReactNode): boolean {
  if (Array.isArray(content)) return content.some(hasLongWord)
  if (isValidElement<{ readonly children?: ReactNode }>(content)) return hasLongWord(content.props.children)
  return typeof content === 'string' && content.split(/[\s-]+/).some((word) => word.length > LONG_WORD)
}

/** The class that keeps the words of a box whole, unless one of them is too long for that. */
export function wholeWords(...content: readonly ReactNode[]): string | undefined {
  return content.some(hasLongWord) ? undefined : styles.whole
}

// Code: a piece of computer code inside a sentence or a label: a command, a file name, a setting, a value as typed.
// The HTML `code` element (role `code` in HTML-AAM), on the mono face at 0.9em of the text around it (never under
// --font-size-xs) on a raised tint: the same look Prose gives inline code, so a fragment reads the same in an article and in an app's own text. Inline only: a block of
// code is a `pre` in Prose. A long fragment breaks like any long word (the base overflow-wrap) instead of widening
// its line (1.4.10).
import type { ReactNode } from 'react'
import { tid, type TestIdProps } from '../utils'
import styles from './Code.module.css'

export interface CodeProps extends TestIdProps {
  /** The code as it is typed or shown: "npm run dev", "config.yaml", "retry_after". */
  readonly children: ReactNode
}

export function Code({ children, testId }: CodeProps) {
  return (
    <code className={styles.code} data-testid={tid(testId)} data-state="idle">
      {children}
    </code>
  )
}

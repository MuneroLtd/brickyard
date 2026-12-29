// The mark a read-only control carries beside its label: a small closed padlock, in the label's line. It is a shape,
// so it holds where the quiet box does not (a small switch, forced colours, no colour vision). Decorative: the control
// itself says read-only to assistive technology (readonly or aria-readonly), and an svg adds nothing to the label's words.
import styles from './field.module.css'

export function ReadOnlyMark() {
  return (
    <svg className={styles.readOnlyMark} viewBox="0 0 16 16" aria-hidden="true" focusable="false" data-read-only-mark="">
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="3" y="7" width="10" height="7" rx="1" fill="currentColor" />
    </svg>
  )
}

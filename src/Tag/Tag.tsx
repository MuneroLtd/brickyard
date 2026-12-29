'use client'
// Tag: a short fact read at a glance, always in words, in two shapes:
// - chip: square, mono, small: a record's service, class, share, detection, health.
// - pill: round, with a status dot: the state of the whole app in a top bar or a status row.
// Tone colours border, text and tint; the words carry the meaning (P32), so blank words throw outside production.
// Tone danger is data-state="error", as on Notice. `pattern="hatched"` marks a time-sliced share. Only a neutral pill's
// dot may pulse (`pulse`: live activity; a warning, danger or special pill stays still), never under reduced motion or
// in test mode, and paused while the page is hidden. A pill whose words change as news (a connection, a worker count)
// takes `announce` and a `label`: it becomes role="status" named by the label, so a screen reader hears
// "Connection: offline" when the words change (WCAG 4.1.3). A pill with `href` is a link to the place its words
// summarise: the pill keeps its size inside a hit area of the theme's target size (44 px, WCAG 2.5.5), with the focus
// ring drawn round the pill, an underline on hover and a pressed scale. A link is named by its words, so it never
// announces.
import { isValidElement, type ReactNode } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { isDevelopment } from '../internal/dev'
import { usePageShown } from '../internal/pageVisibility'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, tid, type TestIdProps } from '../utils'
import styles from './Tag.module.css'

export type TagShape = 'chip' | 'pill'
export type TagTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'special'
export type TagPattern = 'solid' | 'hatched'

export interface TagProps extends TestIdProps {
  /** The words: short, lower case except proper names ("published", "2 workers online"). Never blank. */
  readonly children: ReactNode
  /** chip: square and mono, labels a record. pill: round with a dot, the state of the whole app. @default chip */
  readonly shape?: TagShape
  /** neutral, info (outlined), success (tinted), warning, danger (data-state="error"), special (a category set apart). @default neutral */
  readonly tone?: TagTone
  /** hatched: a share of time or capacity. chip only. @default solid */
  readonly pattern?: TagPattern
  /** pill only: the status dot (the part `dot`); "hollow" for idle or unknown. @default true for pill */
  readonly dot?: boolean | 'hollow'
  /** pill only, tone neutral only: the dot pulses (live activity). Stops under reduced motion and in test mode, pauses while the page is hidden. @default false */
  readonly pulse?: boolean
  /** pill only, with `label`: role="status", so a change of words is announced (it is news). @default false */
  readonly announce?: boolean
  /** The status pill's name ("Connection"), read before its words. Only with `announce`. */
  readonly label?: string
  /** pill only: the pill is a link to this place (the part `link`, at least the theme's target size), named by its words. Not with `announce`. */
  readonly href?: string
}

/** Whether the words would render no text: nothing, an empty or whitespace-only string, or a list of those. */
function isBlank(words: ReactNode): boolean {
  if (words === null || words === undefined || typeof words === 'boolean') return true
  if (typeof words === 'string') return words.trim() === ''
  if (typeof words === 'number' || typeof words === 'bigint' || isValidElement(words)) return false
  if (Array.isArray(words)) return words.every((w: ReactNode) => isBlank(w))
  return false
}

function check(children: ReactNode, shape: TagShape, tone: TagTone, pulse: boolean, announce: boolean, label: string | undefined, href: string | undefined): void {
  if (isBlank(children)) throw new Error('Tag: give it words ("published", "2 waiting"); a tag is never colour alone (WCAG 1.4.1).')
  if (announce && shape !== 'pill') throw new Error('Tag: announce is a pill\'s (shape="pill"): a chip labels a record and is not news.')
  if (announce && (label === undefined || label.trim() === '')) throw new Error('Tag: announce needs a label, the status region\'s name ("Connection").')
  if (!announce && label !== undefined) throw new Error('Tag: label names a status pill; add announce, or leave label out (a plain tag is named by its words).')
  if (href !== undefined && shape !== 'pill') throw new Error('Tag: href is a pill\'s (shape="pill"): a chip labels a record; link the record itself instead.')
  if (href !== undefined && announce) throw new Error('Tag: href and announce do not mix: a link is named by its words, a status region announces them; leave one out.')
  if (pulse && tone !== 'neutral') throw new Error('Tag: pulse is the neutral dot\'s (live activity); a ' + tone + ' pill stays still, so the alarm is the words, not the motion.')
}

export function Tag({ children, shape = 'chip', tone = 'neutral', pattern = 'solid', dot, pulse = false, announce = false, label, href, testId }: TagProps) {
  if (isDevelopment()) check(children, shape, tone, pulse, announce, label, href)
  const showDot = shape === 'pill' && dot !== false
  const pulsing = showDot && pulse && tone === 'neutral'
  const shown = usePageShown(pulsing)
  const link = shape === 'pill' && href !== undefined
  const status = announce && shape === 'pill' && label !== undefined && !link
  const tag = (
    <span
      className={cx(styles.tag, styles[shape], styles[tone], shape === 'chip' && pattern === 'hatched' && styles.hatched, wholeWords(children))}
      role={status ? 'status' : undefined}
      aria-label={status ? label : undefined}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isInvalid: tone === 'danger' })}
      data-tone={tone}
    >
      {showDot ? <span className={cx(styles.dot, dot === 'hollow' && styles.hollow, pulsing && styles.pulse, pulsing && !shown && styles.paused)} aria-hidden="true" data-testid={tid(testId, 'dot')} /> : null}
      {children}
    </span>
  )
  if (!link) return tag
  return (
    <AriaLink href={href} className={styles.link} data-testid={tid(testId, 'link')}>
      {tag}
    </AriaLink>
  )
}

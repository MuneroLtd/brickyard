// Notice: a message box. Three variants of one structure (the scope is the variant, P3.1), a bold first line and
// the words under it:
// - banner: a condition that changes what the whole screen can show ("Sync paused since 14:02"; the second line says
//   what still works and what happens next).
// - box: a note, a refusal or a row's failure with its reason, inside a panel.
// - inline: a muted one-liner.
// Tone colours the border and tint only; the words carry the meaning (P32). Nothing is announced unless `announce`
// is set (it arrived as news, e.g. a refusal after a press): danger then becomes role="alert", other tones
// role="status". A banner's or box's text is a block, so its body may hold paragraphs and lists (spaced by the
// paragraph gap); an inline notice is one paragraph, so its body is phrasing content. Opt-in, because a page of row failures announced on mount would interrupt (WCAG 2.2.4). For "what
// just happened" news prefer StatusLine, whose region is in the page before the message arrives.
import type { ReactNode } from 'react'
import { AlertIcon, InfoIcon, SuccessIcon } from '../internal/icons'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Notice.module.css'

export type NoticeVariant = 'banner' | 'box' | 'inline'
export type NoticeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface NoticeProps extends TestIdProps {
  /** banner: changes what the whole screen can show. box: inside a panel. inline: a muted one-liner. @default box */
  readonly variant?: NoticeVariant
  /** What kind of message it is. danger also sets data-state="error". @default neutral */
  readonly tone?: NoticeTone
  /** The bold first line: what happened, and since when. */
  readonly title?: ReactNode
  /** What still works, what happens next, or the reason: words, or paragraphs and lists of them (banner and box). */
  readonly children?: ReactNode
  /** Actions under the text (Buttons or Links), e.g. "Try again". */
  readonly actions?: ReactNode
  /** Announce its arrival (it is news): danger becomes role="alert", other tones role="status". @default false */
  readonly announce?: boolean
  /** Show the tone's icon before the title (decorative; adds a second, non-colour cue). @default false */
  readonly showIcon?: boolean
}

const ICON: Record<NoticeTone, typeof InfoIcon | null> = {
  neutral: null,
  info: InfoIcon,
  success: SuccessIcon,
  warning: AlertIcon,
  danger: AlertIcon,
}

function roleOf(tone: NoticeTone, announce: boolean): 'alert' | 'status' | undefined {
  if (!announce) return undefined
  return tone === 'danger' ? 'alert' : 'status'
}

export function Notice({ variant = 'box', tone = 'neutral', title, children, actions, announce = false, showIcon = false, testId }: NoticeProps) {
  const Icon = showIcon ? ICON[tone] : null
  const Tag = variant === 'inline' ? 'p' : 'div'
  // Inside the inline paragraph only phrasing content is valid; a banner or box holds blocks.
  const Block = variant === 'inline' ? 'span' : 'div'
  return (
    <Tag className={cx(styles.notice, styles[variant], styles[tone])} role={roleOf(tone, announce)} data-testid={tid(testId)} data-state={dataStateFrom({ isInvalid: tone === 'danger' })} data-tone={tone}>
      {Icon ? (
        <span className={styles.icon}>
          <Icon size={18} />
        </span>
      ) : null}
      <Block className={styles.text}>
        {title ? <b className={styles.title} data-testid={tid(testId, 'title')}>{title}</b> : null}
        {children ? (
          <Block className={styles.body} data-testid={tid(testId, 'body')}>
            {children}
          </Block>
        ) : null}
        {actions ? <Block className={styles.actions}>{actions}</Block> : null}
      </Block>
    </Tag>
  )
}

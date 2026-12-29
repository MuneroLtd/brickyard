'use client'
// Link: text that goes somewhere: `inline` inside running text, `back` for the sub-page back
// link ("‹ Timeline"), `standalone` for a link on its own line with a 44 px target. Routes through the provider's
// router (RAC RouterProvider). Visited is not styled. Link text says where it goes; never "click here".
import type { ReactNode } from 'react'
import { Link as AriaLink, type LinkProps as AriaLinkProps } from 'react-aria-components'
import { ChevronLeftIcon } from '../internal/icons'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Link.module.css'

export type LinkVariant = 'inline' | 'standalone' | 'back'

export interface LinkProps extends Omit<AriaLinkProps, 'className' | 'style' | 'children'>, TestIdProps {
  /** Words that say where it goes. */
  readonly children: ReactNode
  /** inline: inside text. standalone: on its own line, 44 px tall. back: a sub-page's back link with its chevron. @default inline */
  readonly variant?: LinkVariant
  /** Opens a download instead of navigating (a filename, or true). */
  readonly download?: string | boolean
}

export function Link({ variant = 'inline', children, testId, download, ...props }: LinkProps) {
  return (
    <AriaLink
      {...props}
      {...(download !== undefined ? { download: download === true ? '' : download } : {})}
      className={cx(styles.link, styles[variant], variant === 'inline' && wholeWords(children))}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isDisabled: props.isDisabled })}
    >
      {variant === 'back' ? <ChevronLeftIcon size={16} /> : null}
      {children}
    </AriaLink>
  )
}

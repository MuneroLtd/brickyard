'use client'
// IconButton: a square 44 px button holding only an icon. Its accessible name is
// required by the type (P3.5, P40): `label` becomes aria-label, and the icon is decorative. Same state matrix as
// Button; with `href` it is a link.
import type { ReactNode, Ref } from 'react'
import { Button as AriaButton, type ButtonProps as AriaButtonProps, Link as AriaLink } from 'react-aria-components'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import buttonStyles from '../Button/Button.module.css'
import { WaitingRing } from '../internal/WaitingRing'
import styles from './IconButton.module.css'

export type IconButtonVariant = 'secondary' | 'quiet'

export interface IconButtonProps extends Omit<AriaButtonProps, 'className' | 'style' | 'children' | 'aria-label'>, TestIdProps {
  /** What the button does, read by screen readers: "Close", "Zoom in". Required. */
  readonly label: string
  /** The icon (decorative; marked aria-hidden if it is not already). */
  readonly icon: ReactNode
  /** secondary: outlined. quiet: no border, for toolbars and dense rows. @default secondary */
  readonly variant?: IconButtonVariant
  /** Makes it a link that looks like an icon button: it goes somewhere instead of doing something. */
  readonly href?: string
  /** A ref to the button element. Not set when it is a link. */
  readonly ref?: Ref<HTMLButtonElement>
}

export function IconButton({ label, icon, variant = 'secondary', href, testId, ref, ...props }: IconButtonProps) {
  const className = cx(buttonStyles.button, buttonStyles[variant], styles.icon)
  const glyph = (
    <span className={styles.glyph} aria-hidden="true" data-testid={tid(testId, 'icon')}>
      {props.isPending ? <WaitingRing className={buttonStyles.waiting} /> : icon}
    </span>
  )
  if (href !== undefined) {
    return (
      <AriaLink
        href={href}
        id={props.id}
        aria-label={label}
        aria-describedby={props['aria-describedby']}
        aria-current={props['aria-current']}
        isDisabled={Boolean(props.isDisabled || props.isPending)}
        onPress={props.onPress}
        className={className}
        data-testid={tid(testId)}
        data-state={dataStateFrom({ isPending: props.isPending, isDisabled: props.isDisabled })}
        data-variant={variant}
      >
        {glyph}
      </AriaLink>
    )
  }
  const state = dataStateFrom({ isPending: props.isPending, isDisabled: props.isDisabled })
  return (
    <AriaButton {...props} ref={ref} aria-label={label} className={className} data-testid={tid(testId)} data-state={state} data-variant={variant}>
      {glyph}
    </AriaButton>
  )
}

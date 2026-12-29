'use client'
// Card's client parts: everything that needs the DOM, a context or React Aria.
import { type ComponentProps, createContext, type HTMLAttributes, type ReactNode, useContext, useLayoutEffect, useRef } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { isDevelopment } from '../internal/dev'
import { tid } from '../utils'
import styles from './Card.module.css'

/** Where a CardSection renders: as a part of the card, inside the body (refused in development), or outside a card. */
export interface CardContextValue {
  readonly place: 'sections' | 'body'
  readonly sectionLevel: 3 | 4 | 5
  readonly testId: string | undefined
}

const CardContext = createContext<CardContextValue | undefined>(undefined)

export function CardSlot({ value, children }: { readonly value: CardContextValue; readonly children: ReactNode }) {
  return <CardContext.Provider value={value}>{children}</CardContext.Provider>
}

export function CardLink(props: ComponentProps<typeof AriaLink>) {
  return <AriaLink {...props} />
}

/** What makes a status interactive: a link, a control or anything in the tab order. */
const INTERACTIVE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"]'

export function CardStatus(props: HTMLAttributes<HTMLSpanElement>) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (isDevelopment() && ref.current?.querySelector(INTERACTIVE)) {
      throw new Error('Card: the status is never interactive; put a link or a button in actions, or leave it out.')
    }
  })
  return <span ref={ref} {...props} />
}

export function CardRoot({ as: Tag, ...props }: HTMLAttributes<HTMLElement> & { readonly as: 'section' | 'article' | 'div' }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (isDevelopment() && ref.current?.parentElement?.closest(`.${styles.card}`)) {
      throw new Error('Card: a card never nests in another card; use a heading and a list inside the one card instead.')
    }
  }, [])
  return <Tag ref={ref} {...props} />
}

export interface CardSectionProps {
  /** The stable id of the part (data-key): a field group's key, never an index. */
  readonly id: string
  /** The section's heading, one level below the card's (an h3 in an h2 card). Leave it off for a ruled part with no heading. */
  readonly title?: ReactNode
  /** The section's own test ID, in place of the one it takes from its card (`${testId}.section`). */
  readonly testId?: string
  /** What the section holds. */
  readonly children?: ReactNode
}

/**
 * A ruled part of a Card after its body: always open, headed when it has a title, padded even when the card's body is
 * `padding="none"`. A direct child of the Card (fragments are fine), never a Card itself; a Disclosure section is the
 * card's other kind of part, beside it and never inside it. A div with a heading, never a named section landmark.
 */
export function CardSection({ id, title, testId, children }: CardSectionProps) {
  const card = useContext(CardContext)
  if (card?.place !== 'sections' && isDevelopment()) {
    throw new Error('CardSection: a section is a direct child of a Card (fragments are fine), never inside its body or another component, nor outside a card.')
  }
  const H = `h${card?.sectionLevel ?? 3}` as const
  return (
    <div className={styles.section} data-testid={testId ?? tid(card?.testId, 'section')} data-key={id}>
      {title !== undefined ? <H className={styles.sectionTitle}>{title}</H> : null}
      {children}
    </div>
  )
}

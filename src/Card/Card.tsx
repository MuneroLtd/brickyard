// Card: holds one kind of content. A bold heading,
// an optional mono sub-line on the right with its scope or count, optional actions, then the body. Cards are the only
// bordered objects on a screen and never nest (a card inside a card is refused in development). With `href` the whole
// card is one link (its title is the link and a stretched hit area covers the card), so it must not hold other
// interactive elements. A card is landmark-free unless `region` names it by its heading: a page of named cards would
// bury the few landmarks a screen-reader user jumps between. A `footer` ends the card with a row of actions, and
// CardSection children divide it into ruled parts after the body: header, body, sections, footer, in that order.
// A `status` (a Tag) sits right after the heading and outside it, so the heading, a region and a table named by it keep
// the title alone as their name; on a whole-card link it describes the link. Sub and actions form one end group.
// No "use client" here: Card tells a CardSection from its body by type, and a server component's elements hold their
// types only on the server. What needs the browser is in parts.tsx.
import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode, useId } from 'react'
import { Cluster } from '../Cluster/Cluster'
import { cx, stateAttributes, type TestIdProps, tid } from '../utils'
import styles from './Card.module.css'
import { type CardContextValue, CardLink, CardSlot, CardRoot, CardSection, type CardSectionProps, CardStatus } from './parts'

export type CardPadding = 'md' | 'none'

export interface CardProps extends TestIdProps {
  /** The heading: names the content ("Live timeline"). */
  readonly title?: ReactNode
  /** The heading level, so the page outline stays right. @default 2 */
  readonly headingLevel?: 2 | 3 | 4
  /** The mono sub-line: qualifies the heading ("all projects · newest first", "12 orders"). */
  readonly sub?: ReactNode
  /**
   * A short status right after the heading and outside it (a Tag: "overdue", "linked"), before `sub` and `actions`.
   * Never a button or a link (refused in development). Not part of the heading's name; rendered with href too, where
   * it describes the link (aria-describedby).
   */
  readonly status?: ReactNode
  /** Actions at the end of the header (quiet Buttons, a Link). Not allowed with href. */
  readonly actions?: ReactNode
  /** md: padded body. none: the body runs to the edges (a RowList, Table or media inside). @default md */
  readonly padding?: CardPadding
  /** The element: section (default, a landmark-free region with a heading), article (self-contained), or div. @default section */
  readonly as?: 'section' | 'article' | 'div'
  /**
   * Name the card by its heading (aria-labelledby), so a section becomes a region landmark that a screen reader lists
   * and a test finds with getByRole('region', { name }). For the few cards a person jumps between (a settings
   * section); leave it off for a grid of cards, and for a card whose Table is named by its heading (that table is
   * already a region of the same name). Needs `title`; not with as="div". @default false
   */
  readonly region?: boolean
  /** The heading's id, so a RowList or Table inside is named by the same heading (their `labelledBy`). Needs `title`. */
  readonly headingId?: string
  /** Makes the whole card one link to this place (a picker tile). Needs `title`: the title is the link and its name. */
  readonly href?: string
  /** The content is loading: aria-busy, data-state="loading". Put Skeletons in the body. */
  readonly isBusy?: boolean
  /** Media above the header (an image or thumbnail), full bleed. */
  readonly media?: ReactNode
  /**
   * Ends the card with a row of actions (Buttons; a StatusLine `variant="plain"` first), under a rule, after the body
   * and any CardSections. The row wraps start-aligned while the card is narrower than 30rem of its own width and sits in
   * one end-aligned row at 30rem and wider; a Button with `fullWidth` takes the whole row while narrow and keeps its
   * natural width when wide. Not rendered with href, as `actions` is not. A div, never a contentinfo landmark.
   */
  readonly footer?: ReactNode
  /** The body; CardSection children are taken out of it and drawn after it, in their order. */
  readonly children?: ReactNode
}

interface SplitChildren {
  readonly body: ReactNode[]
  readonly sections: ReactElement<CardSectionProps>[]
}

/** Splits a card's children into its body and its CardSections, looking through fragments, so a mapped list works. */
function splitChildren(children: ReactNode, prefix = ''): SplitChildren {
  const body: ReactNode[] = []
  const sections: ReactElement<CardSectionProps>[] = []
  // A child taken out of a fragment keeps a key unique among the card's children: the fragment's key before its own.
  const rekey = (child: ReactElement): ReactElement => (prefix ? cloneElement(child, { key: prefix + String(child.key) }) : child)
  for (const child of Children.toArray(children)) {
    if (isValidElement<{ readonly children?: ReactNode }>(child) && child.type === Fragment) {
      const inner = splitChildren(child.props.children, prefix + String(child.key) + '/')
      body.push(...inner.body)
      sections.push(...inner.sections)
    } else if (isValidElement<CardSectionProps>(child) && child.type === CardSection) {
      sections.push(prefix ? cloneElement(child, { key: prefix + String(child.key) }) : child)
    } else {
      body.push(isValidElement(child) ? rekey(child) : child)
    }
  }
  return { body, sections }
}

const isEmpty = (node: ReactNode) => node === undefined || node === null || node === false

export function Card({ title, headingLevel = 2, sub, status, actions, padding = 'md', as: Tag = 'section', region = false, headingId, href, isBusy = false, media, footer, testId, children }: CardProps) {
  const H = `h${headingLevel}` as const
  const generatedId = useId()
  const statusId = useId()
  if (href !== undefined && title === undefined) throw new Error('Card: href needs a title; the title is the link and its name.')
  if ((region || headingId !== undefined) && title === undefined) throw new Error('Card: region needs a title, as does headingId; the heading is its name.')
  if (region && Tag === 'div') throw new Error('Card: region names a section or an article; a div cannot be named.')
  const interactive = href !== undefined
  const hasStatus = !isEmpty(status)
  const hasActions = actions !== undefined && !interactive
  const headingIdOut = headingId ?? (region ? generatedId : undefined)
  const { body, sections } = splitChildren(children)
  // With no CardSection the body is the children exactly as passed, as it always was.
  const bodyContent = sections.length > 0 ? (body.length > 0 ? body : undefined) : children
  const sectionLevel = (headingLevel + 1) as CardContextValue['sectionLevel']
  return (
    <CardRoot
      as={Tag}
      className={cx(styles.card, interactive && styles.interactive)}
      aria-labelledby={region ? headingIdOut : undefined}
      data-testid={tid(testId)}
      {...stateAttributes({ isLoading: isBusy })}
    >
      {media ? <div className={styles.media}>{media}</div> : null}
      {title !== undefined || hasStatus || sub !== undefined || actions !== undefined ? (
        <div className={styles.header} data-testid={tid(testId, 'header')}>
          {title !== undefined ? (
            <H id={headingIdOut} className={styles.title} data-testid={tid(testId, 'title')}>
              {interactive ? (
                <CardLink href={href} className={styles.link} aria-describedby={hasStatus ? statusId : undefined} data-testid={tid(testId, 'link')}>
                  {title}
                </CardLink>
              ) : (
                title
              )}
            </H>
          ) : null}
          {hasStatus ? (
            <CardStatus id={statusId} className={styles.status} data-testid={tid(testId, 'status')}>
              {status}
            </CardStatus>
          ) : null}
          {sub !== undefined || hasActions ? (
            <span className={styles.end}>
              {sub !== undefined ? (
                <span className={styles.sub} data-testid={tid(testId, 'sub')}>
                  {sub}
                </span>
              ) : null}
              {hasActions ? (
                <span className={styles.actions} data-testid={tid(testId, 'actions')}>
                  {actions}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
      ) : null}
      {bodyContent !== undefined ? (
        <div className={cx(styles.body, padding === 'none' && styles.flush)} data-testid={tid(testId, 'body')}>
          <CardSlot value={{ place: 'body', sectionLevel, testId }}>{bodyContent}</CardSlot>
        </div>
      ) : null}
      {sections.length > 0 ? <CardSlot value={{ place: 'sections', sectionLevel, testId }}>{sections}</CardSlot> : null}
      {!isEmpty(footer) && !interactive ? (
        <div className={styles.footer} data-testid={tid(testId, 'footer')}>
          <Cluster gap="2">{footer}</Cluster>
        </div>
      ) : null}
    </CardRoot>
  )
}

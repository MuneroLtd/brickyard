// PageHeader: the top of every page: the page's one h1
// (display face), an optional mono sub-line, the page's actions at the end, and on a sub-page the back link.
// On a narrow container (under 30rem) a header with a sub-line puts its actions on their own row under the identity.
// narrowTitle="label": under 37.5rem of the header's container the title takes the label role and wraps in full.
// `entity`: a kind label above the identity, inside the h1 so the heading reads "Project Atlas", and its tags under it
// (a customer, an order, a project).
// size="display": a landing or marketing page's headline in the expressive display-hero role (P82).
import type { ReactNode } from 'react'
import { Link } from '../Link/Link'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './PageHeader.module.css'

export type PageHeaderVariant = 'page' | 'entity'
/** default: for app screens. display: a larger headline for landing and marketing pages. */
export type PageHeaderSize = 'default' | 'display'
/** display: the title keeps the page-title role at every width. label: under 37.5rem of the header's own container the title takes the label role and wraps in full, nothing cut. */
export type PageHeaderNarrowTitle = 'display' | 'label'

export interface PageHeaderProps extends TestIdProps {
  /** The page's h1. One per page. */
  readonly title: ReactNode
  /** page: heading, sub-line, actions. entity: kind label, identity, tags. @default page */
  readonly variant?: PageHeaderVariant
  /** The mono sub-line: qualifies, never repeats, the heading. */
  readonly sub?: ReactNode
  /** entity: what kind of thing this is ("Customer", "Project"), small caps above the identity, inside the h1: the heading reads kind then identity ("Project Atlas"). */
  readonly kind?: string
  /** entity: Tags under the identity. */
  readonly tags?: ReactNode
  /** The page's actions, at the end (one primary at most). */
  readonly actions?: ReactNode
  /** The back link on a sub-page: where it goes and its words ("Timeline"). */
  readonly back?: { readonly href: string; readonly label: string }
  /** display: the h1 in the theme's display-hero role, large and fluid, for a landing or marketing page; default: the page title of a tool screen. @default default */
  readonly size?: PageHeaderSize
  /** For a page whose titles run long: label puts the title in the label role under 37.5rem of the header's own container (a phone, a narrow pane), wrapping in full with nothing cut. The default size only: a size="display" headline keeps its hero role. @default display */
  readonly narrowTitle?: PageHeaderNarrowTitle
}

/**
 * After a client-side navigation, moves focus to the new page's h1 (the PageHeader title), so a screen reader starts
 * at the new page and hears its name, rather than on an unnamed main or the body (WCAG 2.4.3). Returns false when the page has no PageHeader yet (call again once it renders).
 */
export function focusPageTitle(root: ParentNode = document): boolean {
  const h1 = root.querySelector<HTMLElement>('[data-page-title]')
  if (!h1) return false
  h1.focus({ preventScroll: true })
  return true
}

export function PageHeader({ title, variant = 'page', size = 'default', narrowTitle = 'display', sub, kind, tags, actions, back, testId }: PageHeaderProps) {
  return (
    <header className={cx(styles.header, styles[variant], size === 'display' && styles.display, size === 'default' && narrowTitle === 'label' && styles.narrowLabel)} data-testid={tid(testId)} data-state="idle" data-size={size}>
      {back ? (
        <Link variant="back" href={back.href} testId={tid(testId, 'back')}>
          {back.label}
        </Link>
      ) : null}
      <div className={cx(styles.row, sub ? styles.withSub : false)}>
        <div className={styles.identity}>
          <h1 className={styles.title} tabIndex={-1} data-page-title="" data-testid={tid(testId, 'title')}>
            {variant === 'entity' && kind ? (
              <>
                {/* The space keeps the words apart in the heading's name and text ("Project Atlas"); the h1 is a flex
                    column, so it is not drawn. */}
                <span className={styles.kind} data-testid={tid(testId, 'kind')}>
                  {kind}
                </span>{' '}
                <span>{title}</span>
              </>
            ) : (
              title
            )}
          </h1>
          {sub ? (
            <span className={styles.sub} data-testid={tid(testId, 'sub')}>
              {sub}
            </span>
          ) : null}
        </div>
        {actions ? (
          <div className={styles.actions} data-testid={tid(testId, 'actions')}>
            {actions}
          </div>
        ) : null}
      </div>
      {variant === 'entity' && tags ? (
        <div className={styles.tags} data-testid={tid(testId, 'tags')}>
          {tags}
        </div>
      ) : null}
    </header>
  )
}

'use client'
// Breadcrumbs: the pages above this one, each a link, and this page, which is words and never a link (the APG breadcrumb
// pattern: a named navigation landmark around an ordered list, aria-current="page" on the last). The links are ours, so
// the provider's router follows them. React Aria's own Breadcrumbs is not used: it draws this page as a disabled link
// and its list is no landmark.
//
// In a narrow container the trail folds to the page above, with a back chevron, and a button that shows every level:
// nothing is cut off and no level is lost (WCAG 1.4.10). CSS folds it, so a server's page is right before scripts run.
// This page's name is then hidden from view only: the page's heading shows it.
import { useState } from 'react'
import { IconButton } from '../IconButton/IconButton'
import { ChevronLeftIcon, ChevronRightIcon, MoreIcon } from '../internal/icons'
import { Link } from '../Link/Link'
import { cx, type TestIdProps, tid } from '../utils'
import styles from './Breadcrumbs.module.css'

export interface Breadcrumb {
  /** Its stable id, shown as `data-key`. */
  readonly id: string
  /** The page's name, as its own heading says it. */
  readonly label: string
  /** The page's address. */
  readonly href: string
}

export interface BreadcrumbsProps extends TestIdProps {
  /** The pages above this one, the top one first. */
  readonly items: readonly Breadcrumb[]
  /** This page's name. It is the last step and not a link. */
  readonly current: string
  /** The landmark's name. @default Breadcrumbs */
  readonly label?: string
  /** The name of the button that shows every level in a narrow container. @default All levels */
  readonly moreLabel?: string
}

export function Breadcrumbs({ items, current, label = 'Breadcrumbs', moreLabel = 'All levels', testId }: BreadcrumbsProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const last = items.length - 1
  return (
    <nav aria-label={label} className={styles.nav} data-testid={tid(testId)} data-state="idle" data-expanded={isExpanded || undefined}>
      {/* role: Safari drops a list's role once its bullets are gone. */}
      <ol role="list" className={styles.list}>
        {items.map((item, i) => (
          <li key={item.id} className={cx(styles.step, i === last ? styles.parent : styles.above)} data-key={item.id}>
            {i === last ? <ChevronLeftIcon size={16} className={cx(styles.chevron, styles.back)} /> : null}
            <Link variant="standalone" href={item.href} testId={tid(testId, 'item')}>
              {item.label}
            </Link>
            <ChevronRightIcon size={16} className={cx(styles.chevron, styles.separator)} />
          </li>
        ))}
        <li className={cx(styles.step, items.length > 0 && styles.folds)}>
          <span aria-current="page" className={styles.current} data-testid={tid(testId, 'current')}>
            {current}
          </span>
        </li>
      </ol>
      {items.length > 1 ? (
        <span className={styles.more}>
          <IconButton variant="quiet" label={moreLabel} icon={<MoreIcon size={20} />} aria-expanded={isExpanded} onPress={() => setIsExpanded(!isExpanded)} testId={tid(testId, 'more')} />
        </span>
      ) : null}
    </nav>
  )
}

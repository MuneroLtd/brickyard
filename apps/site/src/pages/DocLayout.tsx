// A docs page, the changelog and the accessibility page: the page with its side column (SidePage.tsx). Below 840 px the
// column goes, and the page has its back link to Docs instead (SidePage.module.css).
import type { ReactNode } from 'react'
import { Link } from '@munero/brickyard/Link'
import { Stack } from '@munero/brickyard/Stack'
import styles from './DocLayout.module.css'
import { SidePage } from './SidePage'

export interface SideItem {
  readonly id: string
  readonly label: string
  readonly href: string
  /** A word shown after the label, inside the row (the component list's New or Updated Tag). */
  readonly tag?: ReactNode
  /** A word after the rest, for assistive technology only, so the row's name says what it leads to ("component"). */
  readonly hiddenWord?: string
}

/**
 * A list of pages or places as a navigation landmark of its own: standalone links, 44 px tall from var(--size-target)
 * on the link itself (WCAG 2.5.5, technique C44). The current page is not a link to itself: it is bold text in the ink
 * colour with no underline, as tall as a link, marked aria-current="page" for assistive technology, so the mark is
 * never colour alone (1.4.1) and a link never goes nowhere (GOV.UK's sub-navigation pattern marks it the same way to a
 * screen reader). A row with a tag or a hidden word holds its words in one inline span, so the spaces between the label, its tag and the hidden word
 * stay in the accessible name ("Button New component") rather than vanishing between flex items.
 */
export function SideList({
  label,
  items,
  current,
  isQuiet = false,
  testId,
}: {
  readonly label: string
  readonly items: readonly SideItem[]
  readonly current?: string
  /** Links in muted ink, underlined on hover and focus only, under the list's name: a list beside a page. */
  readonly isQuiet?: boolean
  readonly testId: string
}) {
  return (
    <nav aria-label={label} data-testid={testId} className={isQuiet ? styles.quiet : undefined}>
      {isQuiet ? <p className={styles.quietHeading}>{label}</p> : null}
      <Stack as="ul" gap="none">
        {items.map((item) => {
          const words = !item.tag && !item.hiddenWord ? item.label : (
            <span>
              {item.label}
              {item.tag ? <> {item.tag}</> : null}
              {item.hiddenWord ? (
                <>
                  {' '}
                  <span className="by-visually-hidden">{item.hiddenWord}</span>
                </>
              ) : null}
            </span>
          )
          return (
            <li key={item.id}>
              {item.id === current ? (
                <span className={styles.current} aria-current="page" data-testid={`${testId}.current`}>
                  {words}
                </span>
              ) : (
                <Link variant="standalone" href={item.href} testId={`${testId}.link`}>
                  {words}
                </Link>
              )}
            </li>
          )
        })}
      </Stack>
    </nav>
  )
}

export function DocLayout({ area, side, children }: { readonly area: 'doc' | 'changelog' | 'accessibility'; readonly side: ReactNode; readonly children: ReactNode }) {
  return (
    <SidePage side={side} testId={area === 'doc' ? 'doc.layout' : area === 'changelog' ? 'changelog.layout' : 'accessibility.layout'}>
      <Stack gap="section">{children}</Stack>
    </SidePage>
  )
}

'use client'
// Pagination: the pages of a list the server cuts into numbered pages. Links by default (`href`, a text with {page} in it,
// so a server component can pass it), buttons where a page has no address (`onPageChange`). React Aria has no component
// for it; the controls are its Link and Button, in a named navigation landmark.
//
// - Seven places at most, the first and last page always among them, so Next does not move as the pages change. A gap
//   stands for two pages or more, never for one.
// - In a narrow container it is Previous, "Page 3 of 12" and Next. CSS folds it, so a server's page is right at once.
// - Previous on the first page and Next on the last stay, marked aria-disabled, with their tab stop: a person who pressed
//   Next until the end keeps their place (WCAG 2.4.3). As links they change element there, and focus is handed over.
// - Where focus goes after a change is the app's to say: it keeps its place here unless the app moves it.
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Button as AriaButton, Link as AriaLink, useLocale } from 'react-aria-components'
import { ChevronLeftIcon, ChevronRightIcon } from '../internal/icons'
import { cx, itemIds, type TestIdProps, tid } from '../utils'
import styles from './Pagination.module.css'

/** The words Pagination says itself. {page} and {pageCount} stand for the numbers, written in the reader's language. */
export interface PaginationWords {
  /** On the control for the page before. @default Previous */
  readonly previous: string
  /** Its accessible name, which holds the words shown. @default Previous page */
  readonly previousPage: string
  /** On the control for the page after. @default Next */
  readonly next: string
  /** Its accessible name, which holds the words shown. @default Next page */
  readonly nextPage: string
  /** The accessible name of a number. @default Page {page} */
  readonly page: string
  /** Which page this is, of how many. @default Page {page} of {pageCount} */
  readonly count: string
}

const WORDS: PaginationWords = {
  previous: 'Previous',
  previousPage: 'Previous page',
  next: 'Next',
  nextPage: 'Next page',
  page: 'Page {page}',
  count: 'Page {page} of {pageCount}',
}

export interface PaginationProps extends TestIdProps {
  /** How many pages there are. With one or none there is nothing to choose, and nothing is drawn. */
  readonly pageCount: number
  /** The page shown, from 1. */
  readonly page?: number
  /** The page shown first, when Pagination keeps it itself. @default 1 */
  readonly defaultPage?: number
  /** The address of a page, with {page} where its number goes: "/orders?page={page}". The controls are then links, and `page` is required. */
  readonly href?: string
  /** Called with the page chosen, when there is no `href`. The controls are then buttons. */
  readonly onPageChange?: (page: number) => void
  /** The landmark's name; say which list when a page has two. @default Pages */
  readonly label?: string
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<PaginationWords>
}

/** A link does not change the page here, only the address: the app says which page that is. */
type PageOfLinks = { readonly href?: undefined } | { readonly href: string; readonly page: number }

/** The numbers to show, in order; null is a gap of two pages or more. */
function places(page: number, pageCount: number): readonly (number | null)[] {
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  if (pageCount <= 7) return run(1, pageCount)
  if (page <= 4) return [...run(1, 5), null, pageCount]
  if (page >= pageCount - 3) return [1, null, ...run(pageCount - 4, pageCount)]
  return [1, null, ...run(page - 1, page + 1), null, pageCount]
}

export function Pagination({ pageCount, page, defaultPage = 1, href, onPageChange, label = 'Pages', words, testId }: PaginationProps & PageOfLinks) {
  const { locale } = useLocale()
  const [own, setOwn] = useState(defaultPage)
  const root = useRef<HTMLElement>(null)
  // The end control that has focus. What React removes gets no blur, so this still names it once its element is gone.
  const held = useRef<'previous' | 'next' | null>(null)
  useLayoutEffect(() => {
    const active = document.activeElement
    if (held.current && (active === null || active === document.body)) root.current?.querySelector<HTMLElement>(`[data-end="${held.current}"]`)?.focus()
  })
  if (pageCount <= 1) return null

  const say = { ...WORDS, ...words }
  const current = Math.min(Math.max(page ?? own, 1), pageCount)
  const number = new Intl.NumberFormat(locale)
  const fill = (text: string, n: number) => text.replaceAll('{pageCount}', number.format(pageCount)).replaceAll('{page}', number.format(n))
  const go = (n: number) => {
    setOwn(n)
    onPageChange?.(n)
  }

  /** A link to a page, or a button for it. Without a page it is an end that leads nowhere: named, focusable, refused. */
  const control = (n: number | null, name: string, children: ReactNode, attributes: Readonly<Record<string, string | undefined>>) => {
    if (href === undefined) {
      return (
        <AriaButton {...attributes} aria-label={name} {...(n === null ? { 'aria-disabled': true } : n === current ? {} : { onPress: () => go(n) })}>
          {children}
        </AriaButton>
      )
    }
    return (
      <AriaLink
        {...attributes}
        aria-label={name}
        {...(n === null
          ? // React Aria's Link passes no aria-disabled through: it is set on the span it renders.
            { render: (props) => <span {...props} aria-disabled="true" /> }
          : { href: href.replaceAll('{page}', String(n)) })}
      >
        {children}
      </AriaLink>
    )
  }

  const end = (which: 'previous' | 'next') => {
    const n = which === 'previous' ? current - 1 : current + 1
    const isThere = n >= 1 && n <= pageCount
    return (
      <span
        className={styles[which]}
        onFocus={() => {
          held.current = which
        }}
        onBlur={() => {
          held.current = null
        }}
      >
        {control(
          isThere ? n : null,
          which === 'previous' ? say.previousPage : say.nextPage,
          <>
            {which === 'previous' ? <ChevronLeftIcon size={16} className={styles.chevron} /> : null}
            {say[which]}
            {which === 'next' ? <ChevronRightIcon size={16} className={styles.chevron} /> : null}
          </>,
          { className: cx(styles.control, styles.end), 'data-end': which, 'data-testid': tid(testId, which), 'data-state': isThere ? 'idle' : 'disabled' },
        )}
      </span>
    )
  }

  return (
    <nav ref={root} aria-label={label} className={styles.nav} data-testid={tid(testId)} data-state="idle">
      <div className={styles.row}>
        {end('previous')}
        {/* role: Safari drops a list's role once its bullets are gone. */}
        <ol role="list" className={styles.pages}>
          {places(current, pageCount).map((n, i) =>
            n === null ? (
              <li key={i === 1 ? 'before' : 'after'} aria-hidden="true" className={styles.gap}>
                …
              </li>
            ) : (
              <li key={n}>
                {control(n, fill(say.page, n), number.format(n), {
                  className: styles.control,
                  'aria-current': n === current ? 'page' : undefined,
                  ...itemIds(testId, 'page', String(n)),
                })}
              </li>
            ),
          )}
        </ol>
        <span role="status" className={styles.count} data-testid={tid(testId, 'status')}>
          {fill(say.count, current)}
        </span>
        {end('next')}
      </div>
    </nav>
  )
}

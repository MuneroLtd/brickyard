// The site's search: a Drawer (a side panel from 1000 px, a sheet
// from the bottom below) holding the field "Search the site", a polite count of the results, and the results as link
// rows (name, kind, summary). Before a query it says what to type; with no match it says so politely and points at the
// inventory, which explains most misses. The index is fetched when search first opens (load.ts). The "/" key can be
// turned off here (WCAG 2.1.4), next to the sentence that names it. Loaded on demand by SiteActions.
import { type Ref, useEffect, useState } from 'react'
import { Drawer } from '@munero/brickyard/Drawer'
import { EmptyState } from '@munero/brickyard/EmptyState'
import { Kbd } from '@munero/brickyard/Kbd'
import { Link } from '@munero/brickyard/Link'
import { Notice } from '@munero/brickyard/Notice'
import { Prose } from '@munero/brickyard/Prose'
import { Row, RowList } from '@munero/brickyard/RowList'
import { SearchField } from '@munero/brickyard/SearchField'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Switch } from '@munero/brickyard/Switch'
import { Md } from '../../../copy'
import { absentFor } from '../absent'
import { AbsentAnswer } from '../AbsentAnswer'
import { alsoCalled } from '../find'
import { usePrefs } from '../prefs'
import { loadSearchIndex } from './load'
import { countMessage, type SearchEntry, searchSite } from './search'

type IndexState = { readonly status: 'loading' } | { readonly status: 'failed'; readonly attempt: number } | { readonly status: 'ready'; readonly entries: readonly SearchEntry[] }

export interface SearchDrawerProps {
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** The field, which the opener focuses itself in the same task as the key press (SiteActions). */
  readonly inputRef?: Ref<HTMLInputElement>
  /** Called once the Drawer is in the page (closed or open). */
  readonly onReady?: () => void
}

export default function SearchDrawer({ isOpen, onOpenChange, inputRef, onReady }: SearchDrawerProps) {
  useEffect(() => {
    onReady?.()
  }, [onReady])
  const { searchKey, setSearchKey } = usePrefs()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<IndexState>({ status: 'loading' })
  const [attempts, setAttempts] = useState(0)
  // Each change of the query is a new search, so a search that again finds nothing is said again (EmptyState attempt).
  const [searches, setSearches] = useState(0)

  // The index is fetched when search first opens (the Drawer is mounted closed beforehand, SiteActions), and again on
  // Try again.
  const wanted = isOpen || index.status !== 'loading' || attempts > 0
  useEffect(() => {
    if (!wanted) return undefined
    let live = true
    loadSearchIndex().then(
      (entries) => {
        if (live) setIndex({ status: 'ready', entries })
      },
      () => {
        if (live) setIndex({ status: 'failed', attempt: attempts + 1 })
      },
    )
    return () => {
      live = false
    }
  }, [attempts, wanted])

  const retry = () => {
    setIndex({ status: 'loading' })
    setAttempts((n) => n + 1)
  }

  const q = query.trim()
  const absent = absentFor(q)
  const results = index.status === 'ready' ? searchSite(index.entries, q, absent?.instead.map((c) => c.name)) : []

  let body
  if (index.status === 'failed') {
    body = (
      <EmptyState variant="error" title="Search could not be loaded." onRetry={retry} attempt={index.attempt} testId="site.search.error">
        Check your connection, then try again.
      </EmptyState>
    )
  } else if (!q) {
    body = (
      <Stack gap="4">
        <Prose>
          <p>
            Type a component name such as <code>Button</code>, or a word such as <em>focus</em>.
            {searchKey ? (
              <>
                {' '}
                Press <Kbd keys="/" /> on any page to open search.
              </>
            ) : null}
          </p>
        </Prose>
        <Switch
          isSelected={searchKey}
          onChange={setSearchKey}
          description="Turn it off if the key gets pressed by accident, for example by speech input."
          testId="site.search.key"
        >
          Open search with the / key
        </Switch>
      </Stack>
    )
  } else if (index.status === 'loading') {
    body = null
  } else if (results.length) {
    body = (
      <Stack gap="4">
        {absent ? (
          <Notice announce title={absent.title} testId="site.search.absent">
            <AbsentAnswer absent={absent} />
          </Notice>
        ) : null}
        <RowList label="Results" testId="site.search.results">
          {results.map((r) => (
            <Row key={r.id} id={r.id} title={r.title} meta={r.meta} href={r.href} lineClamp={2} testId="site.search.results.row">
              {r.text ? <Md text={`${alsoCalled(r.also)}${r.text}`} /> : null}
            </Row>
          ))}
        </RowList>
      </Stack>
    )
  } else if (absent) {
    body = (
      <EmptyState announce attempt={searches} title={absent.title} testId="site.search.none">
        <AbsentAnswer absent={absent} />
      </EmptyState>
    )
  } else {
    body = (
      <EmptyState announce attempt={searches} title={`No results for “${q}”.`} testId="site.search.none">
        <Link href="/components/">See every component</Link>
      </EmptyState>
    )
  }

  return (
    <Drawer title="Search" isOpen={isOpen} onOpenChange={onOpenChange} closeLabel="Close search" isBusy={Boolean(q) && index.status === 'loading'} testId="site.search">
      <Stack gap="5">
        <SearchField
          label="Search the site"
          description="Component names, summaries and doc headings."
          value={query}
          onChange={(value) => {
            setQuery(value)
            setSearches((n) => n + 1)
          }}
          autoFocus
          inputRef={inputRef}
          testId="site.search.field"
        />
        <StatusLine message={countMessage(q, results.length)} messageKey={q} tone="neutral" testId="site.search.count" />
        {body}
      </Stack>
    </Drawer>
  )
}

// The bar's actions on every page: Search, which opens the search
// Drawer, and Theme, a panel picking the colour scheme. From 960 px each is a worded button (Search with
// its "/" hint); below, where the bar is short of room, each is an icon button with the same name. "/" opens search
// from anywhere on the page unless the visitor turned the key off (prefs.tsx). The search Drawer's code is loaded once
// the page is idle, and the Theme panel's contents the first time the panel opens; neither is in the page's script.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@munero/brickyard/Button'
import { Cluster } from '@munero/brickyard/Cluster'
import { Icon } from '@munero/brickyard/Icon'
import { IconButton } from '@munero/brickyard/IconButton'
import { Kbd } from '@munero/brickyard/Kbd'
import { useKeyBinding } from '@munero/brickyard/Keymap'
import { Popover } from '@munero/brickyard/Popover'
import { usePrefs } from './prefs'
import styles from './SiteActions.module.css'

const loadSearchDrawer = () => import('./search/SearchDrawer')
const SearchDrawer = lazy(loadSearchDrawer)
const ThemeChoices = lazy(() => import('./ThemeChoices'))

function ThemePanel({ narrow }: { readonly narrow: boolean }) {
  const trigger = narrow ? (
    <IconButton label="Theme" variant="quiet" icon={<Icon name="sun" />} testId="site.theme-narrow" />
  ) : (
    <Button variant="quiet" icon={<Icon name="sun" size="sm" />} testId="site.theme">
      Theme
    </Button>
  )
  return (
    <Popover trigger={trigger} title="Theme" testId={narrow ? 'site.theme-panel-narrow' : 'site.theme-panel'}>
      <Suspense fallback={null}>
        <ThemeChoices />
      </Suspense>
    </Popover>
  )
}

export function SiteActions() {
  const { searchKey } = usePrefs()
  const [isOpen, setOpen] = useState(false)
  // The Drawer is mounted (closed) once its code is in, and stays mounted, so it can animate out when it closes.
  const [mounted, setMounted] = useState(false)
  // Shown as data-search="ready" on the actions once the Drawer is in the page, so a test (or an agent) knows "/" now
  // opens it at once.
  const [ready, setReady] = useState(false)
  // Opened in one synchronous render and the field focused straight after, in the same task as the key press, so the
  // letters typed after "/" land in it: React Aria's own autofocus comes a moment later, and every letter typed before
  // it was lost (tests/visual/site-search.spec.ts, 17/12/26).
  const field = useRef<HTMLInputElement>(null)
  const open = () => {
    flushSync(() => {
      setMounted(true)
      setOpen(true)
    })
    field.current?.focus()
  }
  useKeyBinding('search', open, { enabled: searchKey })
  // The Drawer's code (17 kB) is fetched once the page is idle and the Drawer mounted closed, so opening it is a state
  // change only, with nothing left to load.
  useEffect(() => {
    let live = true
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1))
    idle(() => {
      void loadSearchDrawer().then(() => {
        if (live) setMounted(true)
      })
    })
    return () => {
      live = false
    }
  }, [])
  return (
    <>
      <span className={styles.wide} data-search={ready ? 'ready' : 'loading'}>
        <Cluster gap="2">
          <Button variant="quiet" icon={<Icon name="search" size="sm" />} detail={searchKey ? <Kbd keys="/" /> : undefined} onPress={open} testId="site.search-open">
            Search
          </Button>
          <ThemePanel narrow={false} />
        </Cluster>
      </span>
      <span className={styles.narrow} data-search={ready ? 'ready' : 'loading'}>
        <Cluster gap="2">
          <IconButton label="Search" variant="quiet" icon={<Icon name="search" />} onPress={open} testId="site.search-open-narrow" />
          <ThemePanel narrow />
        </Cluster>
      </span>
      {mounted ? (
        <Suspense fallback={null}>
          <SearchDrawer isOpen={isOpen} onOpenChange={setOpen} inputRef={field} onReady={() => setReady(true)} />
        </Suspense>
      ) : null}
    </>
  )
}

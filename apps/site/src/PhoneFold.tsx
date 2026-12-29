// Content that is folded on a phone and simply there from 600 px: a component page's controls, its further states, its
// accessibility notes and its earlier changes. It is Brickyard's Disclosure, so find in page opens it where the browser
// supports that (hidden="until-found"). From 600 px the Disclosure is open and its head is not shown (PhoneFold.module.css).
//
// The server renders it open, so the page's HTML holds everything and a reader without scripts sees it. Until the page
// is hydrated a phone that runs scripts hides the panel with CSS, so nothing jumps when the Disclosure closes.
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react'
import { Disclosure } from '@munero/brickyard/Disclosure'
import styles from './PhoneFold.module.css'

const WIDE = '(min-width: 600px)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the window is at least 600 px wide: the site's own switch from the tab bar to the rail. */
export function useWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => true,
  )
}

export interface PhoneFoldProps {
  readonly title: string
  readonly className?: string | undefined
  readonly testId: string
  readonly children: ReactNode
}

export function PhoneFold({ title, className, testId, children }: PhoneFoldProps) {
  const wide = useWide()
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return (
    <div className={className ? `${styles.fold} ${className}` : styles.fold} data-ready={ready || undefined}>
      <Disclosure title={title} headingLevel={3} isExpanded={wide || open} onExpandedChange={setOpen} testId={testId}>
        {children}
      </Disclosure>
    </div>
  )
}

'use client'
// Whether the page is shown: false while the document is hidden (another tab, a minimised window, a locked phone), so
// a looping animation can pause rather than run where no one sees it (WCAG 2.2.2). Read through
// useSyncExternalStore, so every subscriber sees the same value in one render; a server render counts as shown.
import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

function noSubscription(): () => void {
  return () => undefined
}

const shown = (): boolean => document.visibilityState !== 'hidden'
const shownOnServer = (): boolean => true

/** True while the page is shown. With `watch` false it listens to nothing and answers true. */
export function usePageShown(watch: boolean): boolean {
  return useSyncExternalStore(watch ? subscribe : noSubscription, watch ? shown : shownOnServer, shownOnServer)
}

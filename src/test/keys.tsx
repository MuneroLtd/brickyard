// A page with two key bindings of its own (Esc stops, M mutes), for the overlay tests: an open overlay is a key layer, so
// the page's bindings wait while it is open and Esc closes the overlay, never the page's own Esc binding.
import type { ReactNode } from 'react'
import { KeymapProvider, useKeyBinding } from '../Keymap'

export const PAGE_BINDINGS = [
  { id: 'stop', key: 'Escape', shift: false, repeat: false, description: 'Stop' },
  { id: 'mute', key: 'm', shift: false, repeat: false, description: 'Mute' },
] as const

function PageKeys({ onStop, onMute }: { readonly onStop: () => void; readonly onMute: () => void }) {
  useKeyBinding('stop', onStop)
  useKeyBinding('mute', onMute)
  return null
}

/** The ui inside a KeymapProvider, beside a page that binds Esc and M to the two handlers. */
export function onPageWithKeys(ui: ReactNode, handlers: { readonly onStop: () => void; readonly onMute: () => void }) {
  return (
    <KeymapProvider bindings={PAGE_BINDINGS}>
      <PageKeys onStop={handlers.onStop} onMute={handlers.onMute} />
      {ui}
    </KeymapProvider>
  )
}

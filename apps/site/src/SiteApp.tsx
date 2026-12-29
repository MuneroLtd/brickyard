// One page of the site: the provider, the shell and the route's page. The server renders it into the page's static
// HTML (render.tsx) and the browser hydrates the same tree (main.tsx), so both must render the same thing first.
import { type ReactNode, useLayoutEffect, useState } from 'react'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { KeymapProvider } from '@munero/brickyard/Keymap'
import { EXAMPLE_THEMES } from '../../example-themes'
import { KEYS } from './keys'
import { DEFAULT_LOOK, type Look, lookFrom, PrefsProvider, readSearchKey, storeLook, storeSearchKey } from './prefs'
import type { Route } from './routes'
import { Shell } from './Shell'

export function SiteApp({ route, children }: { readonly route: Route; readonly children: ReactNode }) {
  // The static HTML is the default look with the key on (the server has no address bar or storage); the visitor's own
  // settings are applied as it hydrates, before anything is drawn again (look-before-paint.ts set the look already).
  const [look, setLookState] = useState<Look>(DEFAULT_LOOK)
  const [searchKey, setSearchKeyState] = useState(true)
  useLayoutEffect(() => {
    setLookState(lookFrom(window.location.search))
    setSearchKeyState(readSearchKey())
  }, [])
  const setLook = (next: Look) => {
    setLookState(next)
    storeLook(next)
  }
  const setSearchKey = (on: boolean) => {
    setSearchKeyState(on)
    storeSearchKey(on)
  }
  return (
    <BrickyardProvider theme={look.brand} themes={EXAMPLE_THEMES} colorScheme={look.scheme}>
      <PrefsProvider value={{ look, setLook, searchKey, setSearchKey }}>
        <KeymapProvider bindings={KEYS}>
          <Shell current={route.nav} isFront={route.frame === 'front'}>{children}</Shell>
        </KeymapProvider>
      </PrefsProvider>
    </BrickyardProvider>
  )
}

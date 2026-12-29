// The browser side of the site: the page for this address, loaded on its own, hydrated over the static HTML the build
// wrote for it (render.tsx). A page with no static HTML (the dev server before its render arrives) is rendered fresh.
import '@munero/brickyard/styles.css'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { matchRoute } from './routes'
import { SiteApp } from './SiteApp'

const root = document.getElementById('root')
if (!root) throw new Error('no #root')
const route = matchRoute(window.location.pathname)
void route.load().then((page) => {
  const tree = (
    <StrictMode>
      <SiteApp route={route}>{page}</SiteApp>
    </StrictMode>
  )
  if (root.firstElementChild) hydrateRoot(root, tree)
  else createRoot(root).render(tree)
})

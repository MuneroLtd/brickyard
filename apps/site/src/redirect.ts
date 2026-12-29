// Old addresses. Until 0.10.0 the whole catalogue was one page at /components/: a view picked by ?page=, a component
// by its #anchor, and switches (test mode, stage width, density) in the query. /components/ is now the component index,
// each component has its own page, and the catalogue (every component live in every state, and its other views) moved
// to /catalogue/ unchanged. A #anchor never reaches the server, so the move happens in the page: /components/'s HTML
// carries redirectScript(), which runs before anything paints and replaces the old address with its new one (so Back
// skips it).

/**
 * Where an old /components/ address now lives, or null when it is already the component index. The catalogue's other
 * views (layout, dashboard, stress, shell, site) and its own switches (test mode, stage width, density, direction,
 * rail size) go to the catalogue with the whole query and anchor; a component anchor goes to that component's page,
 * keeping only the theme and scheme (brand, theme) the new pages read. Self-contained (no imports, nothing from outside
 * the function): redirectScript() inlines its source.
 */
export function oldUrlTarget(search: string, hash: string, slugs: readonly string[]): string | null {
  const q = new URLSearchParams(search)
  const page = q.get('page')
  const anchor = hash.replace(/^#/, '')
  const switches = ['test', 'width', 'density', 'dir', 'rail'].some((k) => q.has(k))
  if (switches || (page !== null && ['layout', 'dashboard', 'stress', 'shell', 'site'].includes(page))) {
    return `/catalogue/${q.toString() ? `?${q.toString()}` : ''}${anchor ? `#${anchor}` : ''}`
  }
  const look = new URLSearchParams()
  for (const k of ['brand', 'theme']) {
    const v = q.get(k)
    if (v !== null) look.set(k, v)
  }
  const keep = look.toString() ? `?${look.toString()}` : ''
  if (anchor && slugs.includes(anchor)) return `/components/${anchor}/${keep}`
  return page === null ? null : `/components/${keep}`
}

/**
 * The inline script for /components/'s HTML: the mapping above, run on the page's own address. By then the browser has
 * asked for the page's fonts and stylesheets, and the new page would wait behind them, so it stops them first.
 */
export function redirectScript(slugs: readonly string[]): string {
  // JSON in a script element: escape "<" so no slug can close the element.
  const list = JSON.stringify(slugs).replace(/</g, '\\u003c')
  return `<script>(function(){var to=(${oldUrlTarget.toString()})(location.search,location.hash,${list});if(to){window.stop();location.replace(to)}})()</script>`
}

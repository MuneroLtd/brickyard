// The visitor's look, set on <html> before the page is first drawn. The pages are static files in the default look, so
// without this a page opened with Dark picked on a light system shows light until its script has run. The site and the
// catalogue (apps/catalog/vite.config.ts) put it first in the head.

/** What lookFrom() in src/prefs.tsx reads, in the same order: the address, then storage. BrickyardProvider sets the
 * same two attributes once it runs, and corrects a theme that does not exist. Written into the page as text, so it uses
 * nothing from outside itself. */
export function lookBeforePaint(): void {
  let stored: { scheme?: unknown } = {}
  try {
    stored = JSON.parse(localStorage.getItem('brickyard-site.look') ?? 'null') ?? {}
  } catch {
    // No storage, or not ours: the address and the default are left.
  }
  const q = new URLSearchParams(location.search)
  const asked = q.get('theme')
  const scheme = asked === 'light' || asked === 'dark' ? asked : stored.scheme
  const root = document.documentElement
  if (scheme === 'light' || scheme === 'dark') root.setAttribute('data-theme', scheme)
  // The one theme an address can ask for beside the default. A name no stylesheet has would draw the page with no theme.
  if (q.get('brand') === 'harbour') root.setAttribute('data-by-theme', 'harbour')
}

/** The Vite plugin that writes it into a page's head. */
export const lookPlugin = () => ({
  name: 'brickyard-look-before-paint',
  transformIndexHtml: () => [{ tag: 'script', children: `(${lookBeforePaint.toString()})()`, injectTo: 'head-prepend' as const }],
})

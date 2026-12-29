// The site's search, simple and client-side: the entries of the index that
// build.ts makes at build time (written to /search.json), and the search over them, which runs in the browser once
// search first opens and fetches that file. No library: about 250 entries, matched by words. Nothing here imports
// index.json or the markdown parser, so neither reaches the browser's bundle.

import { holdsAll, match, titleRank } from '../find'

export interface SearchEntry {
  /** Stable and unique: a result row's key. */
  readonly id: string
  readonly kind: 'component' | 'heading'
  /** The component's name, or the heading's text. */
  readonly title: string
  /** What and where it is: "Component · Labels", "Docs · Principles". */
  readonly meta: string
  /** The component's summary (inline code in backticks), or empty for a heading. */
  readonly text: string
  /** The component's other names (meta.json `aliases`); a heading has none. */
  readonly aliases?: readonly string[]
  /** The page it leads to; a heading's carries the heading's id. */
  readonly href: string
}

/** An entry found, with the other name that matched where the row does not show why it is there. */
export interface SearchResult extends SearchEntry {
  readonly also?: string
}

/**
 * The entries that match every word of the query (find.ts): components before doc headings, by name first, then by
 * another name, then by their sentence, and in index order after that. `first` names components to put among them
 * whatever they match: what does the job of something Brickyard does not have.
 */
export function searchSite(entries: readonly SearchEntry[], query: string, first: readonly string[] = []): SearchResult[] {
  return entries
    .flatMap((entry, order) => {
      if (entry.kind === 'heading') return holdsAll(entry.title, query) ? [{ entry, order, rank: 10 + titleRank(entry.title, query) }] : []
      const found = match({ name: entry.title, aliases: entry.aliases ?? [], shown: entry.text }, query)
      if (!found) return first.includes(entry.title) ? [{ entry, order, rank: 5 }] : []
      return [{ entry: found.also ? { ...entry, also: found.also } : entry, order, rank: found.rank }]
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ entry }) => entry)
}

/** The polite count under the field: "3 results for “tag”". Nothing before a query; no results has its own message. */
export function countMessage(query: string, count: number): string | null {
  const q = query.trim()
  if (!q || count === 0) return null
  return `${count} ${count === 1 ? 'result' : 'results'} for “${q}”`
}

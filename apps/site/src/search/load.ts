// Fetching the search index the build wrote (/search.json, build.ts): once per page, when search first opens, so a
// visitor who never searches never downloads it. A failed fetch is forgotten, so Try again fetches it again.
import type { SearchEntry } from './search'

let pending: Promise<SearchEntry[]> | undefined

const isEntry = (value: unknown): value is SearchEntry => {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return ['id', 'title', 'meta', 'text', 'href'].every((k) => typeof v[k] === 'string') && (v.kind === 'component' || v.kind === 'heading')
}

async function fetchIndex(): Promise<SearchEntry[]> {
  const response = await fetch('/search.json')
  if (!response.ok) throw new Error(`/search.json answered ${response.status}`)
  const body: unknown = await response.json()
  if (!Array.isArray(body) || !body.every(isEntry)) throw new Error('/search.json is not a search index')
  return body
}

export function loadSearchIndex(): Promise<SearchEntry[]> {
  pending ??= fetchIndex().catch((error: unknown) => {
    pending = undefined
    throw error
  })
  return pending
}

/** Forgets the fetched index (tests start each case with none). */
export function resetSearchIndex(): void {
  pending = undefined
}

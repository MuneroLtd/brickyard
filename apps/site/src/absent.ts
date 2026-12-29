// What people look for that Brickyard does not have, and what does that job instead, if anything does. The one list, for
// the filter on /components/ and the site's search. absent.test.ts fails when a component with one of these names is
// added: take its entry out then, and give the component the words as `aliases` in its meta.json.
export interface Absent {
  /** What it is usually called; also found while it is being typed, from four letters. */
  readonly name: string
  /** The other words that mean it, each matched whole. */
  readonly words: readonly string[]
  /** Said first, a full sentence. */
  readonly title: string
  /** The components that do the job, each with what follows its name in a sentence. */
  readonly instead: readonly { readonly name: string; readonly does: string }[]
}

export const ABSENT: readonly Absent[] = [
  { name: 'chart', words: ['graph'], title: 'Brickyard has no charts.', instead: [{ name: 'Meter', does: 'draws one value within its range.' }] },
  { name: 'carousel', words: ['slideshow'], title: 'Brickyard has no carousel.', instead: [] },
]

/** Lower case, without spaces, hyphens or a plural s. */
export const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').replace(/s$/, '')

/** The missing thing a query asks for, if it does. */
export function absentFor(query: string): Absent | undefined {
  const q = bare(query)
  if (q.length < 4) return undefined
  return ABSENT.find((a) => bare(a.name).startsWith(q) || a.words.some((w) => bare(w) === q))
}

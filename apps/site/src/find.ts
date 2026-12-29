// How a component is found by what someone types, for the filter on /components/ and the site's search alike: by its
// name, by the other names people use for it (meta.json `aliases`), or by the words shown with it. Pure text, no data.

/** What a component can be found by. */
export interface Findable {
  readonly name: string
  readonly aliases: readonly string[]
  /** What the reader sees with the name: its sentence, its family. */
  readonly shown: string
}

export interface Match {
  /** How well it matches: 0 to 2 by its name, 3 by another name, 4 by its words. */
  readonly rank: number
  /** The other name that matched, where nothing shown with it says why it is there. */
  readonly also?: string
}

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const joined = (text: string) => wordsOf(text).join('')

/** The text has a word that starts with the term, or is the term without its plural s. */
const holds = (text: string, term: string) => wordsOf(text).some((word) => word.startsWith(term) || `${word}s` === term)

/** Every word of the query starts a word of the text. False for a query with no words. */
export function holdsAll(text: string, query: string): boolean {
  const terms = wordsOf(query)
  return terms.length > 0 && terms.every((term) => holds(text, term))
}

/** How well a title matches: it is the query, starts with it, holds it, or 3 for none of these. Spaces do not count. */
export function titleRank(title: string, query: string): number {
  const [t, q] = [joined(title), joined(query)]
  if (!q) return 3
  if (t === q) return 0
  if (t.startsWith(q)) return 1
  return t.includes(q) ? 2 : 3
}

/** How a component matches the query, or null when it does not. */
export function match({ name, aliases, shown }: Findable, query: string): Match | null {
  const terms = wordsOf(query)
  if (terms.length === 0) return null
  const byName = titleRank(name, query)
  if (byName < 3) return { rank: byName }
  if (!terms.every((term) => joined(name).includes(term) || holds(shown, term) || aliases.some((a) => holds(a, term)))) return null
  const alias = aliases.find((a) => terms.every((term) => holds(a, term)))
  const unseen = terms.filter((term) => !joined(name).includes(term) && !holds(shown, term))
  const also = unseen.length ? (alias ?? aliases.find((a) => unseen.some((term) => holds(a, term)))) : undefined
  return { rank: alias ? 3 : 4, ...(also ? { also } : {}) }
}

/** Why a component is in the list, for the start of its sentence. */
export const alsoCalled = (also: string | undefined) => (also ? `Also called “${also}”. ` : '')

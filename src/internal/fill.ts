// Built-in sentences with places in them: "Open next: {title}". The places are filled in one pass, so a title that holds
// "{count}" or "$&" is only ever text. What a person or an agent wrote is set apart from the words round it (bdi, or the
// marks U+2068 and U+2069 in a name), so a right-to-left title, or one with a mark that turns the text round, cannot
// change how the sentence reads.
import { createElement, Fragment, type ReactNode } from 'react'

const PLACE = /\{(\w+)\}/g

/** Only what was given: a place named toString is not Object's own. */
const valueOf = <T>(values: Readonly<Record<string, T>>, name: string): T | undefined => (Object.hasOwn(values, name) ? values[name] : undefined)

/** A string kept apart from the direction of the text round it. */
export const apart = (text: string): string => `\u2068${text}\u2069`

/** The sentence, with its places filled. A place with no value stays as it is written. */
export const fill = (sentence: string, values: Readonly<Record<string, string>>): string => sentence.replace(PLACE, (place, name: string) => valueOf(values, name) ?? place)

/** The sentence as nodes, with each value in a bdi of its own. */
export function fillNodes(sentence: string, values: Readonly<Record<string, ReactNode>>): ReactNode {
  const parts: ReactNode[] = []
  let done = 0
  for (const place of sentence.matchAll(PLACE)) {
    const value = valueOf(values, place[1] ?? '')
    if (value === undefined) continue
    parts.push(sentence.slice(done, place.index), createElement('bdi', null, value))
    done = place.index + place[0].length
  }
  parts.push(sentence.slice(done))
  return createElement(Fragment, null, ...parts)
}

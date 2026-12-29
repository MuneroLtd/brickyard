// What changed between two lists of lines, or of words. It takes the parts that are plainly the same first (the start, the
// end, then what appears once in both), and finds the fewest changes that turn the rest of one into the other (Myers,
// "An O(ND) Difference Algorithm", 1986). It has a bound on its work: after so many changes it keeps what it has found so
// far and goes on from there. What it calls the same is always the same, but past that bound, or beside an entry that
// appears once in both and has moved, it may not be the shortest answer.

/** Entries `a` to `aEnd` of the first list and `b` to `bEnd` of the second: the same, or one in place of the other. */
export interface Run {
  readonly same: boolean
  readonly a: number
  readonly aEnd: number
  readonly b: number
  readonly bEnd: number
}

/** How many changes are looked for at once in a part where entries repeat: at first, and after so many steps of work. */
const CHANGES = 1000
const FEWER = 50
const WORK = 10_000_000
const NOWHERE = -1
/** How many times what lies between two anchors is searched for anchors again. */
const DEPTH = 30

/** The entries that appear once in both ranges, in the order of both: the longest such chain. Undefined when the ranges have nothing in common. */
function anchors(x: Int32Array, a: number, aEnd: number, y: Int32Array, b: number, bEnd: number): readonly (readonly [number, number])[] | undefined {
  const REPEATED = -1
  const inX = new Map<number, number>()
  for (let i = a; i < aEnd; i += 1) inX.set(x[i]!, inX.has(x[i]!) ? REPEATED : i)
  const inY = new Map<number, number>()
  for (let j = b; j < bEnd; j += 1) inY.set(y[j]!, inY.has(y[j]!) ? REPEATED : j)
  let shared = false
  const pairs: { readonly i: number; readonly j: number; readonly before: number }[] = []
  // The longest rising chain: chain[n] is the pair with the smallest place in y that ends a chain of n + 1.
  const chain: number[] = []
  for (const [id, i] of inX) {
    const j = inY.get(id) ?? REPEATED
    if (inY.has(id)) shared = true
    if (i === REPEATED || j === REPEATED) continue
    let low = 0
    let high = chain.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (pairs[chain[mid]!]!.j < j) low = mid + 1
      else high = mid
    }
    pairs.push({ i, j, before: low === 0 ? -1 : chain[low - 1]! })
    chain[low] = pairs.length - 1
  }
  if (!shared) return undefined
  const found: [number, number][] = []
  for (let at = chain[chain.length - 1] ?? -1; at >= 0; at = pairs[at]!.before) found.push([pairs[at]!.i, pairs[at]!.j])
  return found.reverse()
}

/**
 * The runs that turn `before` into `after`, in order: a run that is the same, then one that is not, and so on. `changes` is
 * how many are looked for at once.
 */
export function compare(before: readonly string[], after: readonly string[], changes = CHANGES): readonly Run[] {
  let work = 0
  const ids = new Map<string, number>()
  const idOf = (text: string): number => {
    const known = ids.get(text)
    if (known !== undefined) return known
    ids.set(text, ids.size)
    return ids.size - 1
  }
  const x = Int32Array.from(before, idOf)
  const y = Int32Array.from(after, idOf)
  const runs: Run[] = []
  const push = (same: boolean, a: number, aEnd: number, b: number, bEnd: number) => {
    if (a === aEnd && b === bEnd) return
    const last = runs[runs.length - 1]
    if (last?.same === same) runs[runs.length - 1] = { ...last, aEnd, bEnd }
    else runs.push({ same, a, aEnd, b, bEnd })
  }

  /**
   * The fewest changes, one more at a time. A diagonal `k` is a place in x less a place in y. `reach` is how far into x the
   * best path gets on each diagonal, NOWHERE where none does, and `steps` keeps it for each number of changes, to walk back by.
   */
  const search = (from: number, aEnd: number, fromY: number, bEnd: number) => {
    let a = from
    let b = fromY
    let most = Math.min(work > WORK ? FEWER : changes, aEnd - a + bEnd - b)
    const steps = new Int32Array(((most + 1) * (most + 2)) / 2)
    const reach = new Int32Array(2 * most + 3)
    const zero = most + 1
    while (a < aEnd && b < bEnd) {
      if (work > WORK) most = Math.min(most, FEWER)
      const wide = aEnd - a
      const high = bEnd - b
      reach.fill(NOWHERE)
      let far = NOWHERE
      let best = { d: 0, k: 0 }
      for (let d = 0, step = 0; d <= most && far < wide + high; d += 1) {
        far = NOWHERE
        let off = 0
        for (let k = -d; k <= d; k += 2, step += 1) {
          // From the diagonals on each side: past one entry of x, or of y.
          const i0 = reach[zero + k - 1]!
          const i1 = reach[zero + k + 1]!
          let i = i0 === NOWHERE || i0 === wide ? NOWHERE : i0 + 1
          if (i1 > i && i1 - k <= high) i = i1
          if (d === 0) i = 0
          if (i !== NOWHERE) while (i < wide && i - k < high && x[a + i] === y[b + i - k]) i += 1
          reach[zero + k] = i
          steps[step] = i
          if (i === NOWHERE) continue
          // The furthest. Of two as far, the one nearer the end of both: what was put in goes by before what stayed.
          const along = i + i - k
          const aside = Math.abs(k - wide + high)
          if (along > far || (along === far && aside < off)) {
            far = along
            off = aside
            best = { d, k }
          }
        }
      }
      work += ((best.d + 1) * (best.d + 2)) / 2
      const stepOf = (d: number, k: number): number => (Math.abs(k) > d ? NOWHERE : steps[(d * (d + 1)) / 2 + (k + d) / 2]!)
      const found: Run[] = []
      let { k } = best
      const end = stepOf(best.d, k)
      for (let { d } = best, i = end; d >= 0; d -= 1) {
        const i0 = stepOf(d - 1, k - 1)
        const i1 = stepOf(d - 1, k + 1)
        const isRemoval = i0 !== NOWHERE && i0 !== wide && !(i1 > i0 + 1 && i1 - k <= high)
        const last = d === 0 ? 0 : isRemoval ? i0 : i1
        const start = d > 0 && isRemoval ? last + 1 : last
        found.push({ same: true, a: a + start, aEnd: a + i, b: b + start - k, bEnd: b + i - k })
        if (d > 0) found.push({ same: false, a: a + last, aEnd: a + start, b: b + start - k - (isRemoval ? 0 : 1), bEnd: b + start - k })
        i = last
        k += isRemoval ? -1 : 1
      }
      for (const r of found.reverse()) push(r.same, r.a, r.aEnd, r.b, r.bEnd)
      a += end
      b += end - best.k
    }
    push(false, a, aEnd, b, bEnd)
  }

  const walk = (from: number, to: number, fromY: number, toY: number, depth: number) => {
    let a = from
    let b = fromY
    while (a < to && b < toY && x[a] === y[b]) {
      a += 1
      b += 1
    }
    let aEnd = to
    let bEnd = toY
    while (aEnd > a && bEnd > b && x[aEnd - 1] === y[bEnd - 1]) {
      aEnd -= 1
      bEnd -= 1
    }
    push(true, from, a, fromY, b)
    const both = a < aEnd && b < bEnd
    const found = both ? anchors(x, a, aEnd, y, b, bEnd) : undefined
    if (found && found.length > 0 && depth < DEPTH) {
      let i = a
      let j = b
      for (const [nextI, nextJ] of found) {
        walk(i, nextI, j, nextJ, depth + 1)
        push(true, nextI, nextI + 1, nextJ, nextJ + 1)
        i = nextI + 1
        j = nextJ + 1
      }
      walk(i, aEnd, j, bEnd, depth + 1)
    } else if (found) search(a, aEnd, b, bEnd)
    else push(false, a, aEnd, b, bEnd)
    push(true, aEnd, to, bEnd, toY)
  }
  walk(0, x.length, 0, y.length, 0)
  return runs
}

/** The lines of a text. The line break at its end closes the last line; it does not start another. */
export function linesOf(text: string): readonly string[] {
  if (text === '') return []
  const lines = text.split(/\r\n|\r|\n/)
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** Lines longer than this, or of more words and signs, are not compared word by word. */
const LONG = 2000
const MANY = 400

export interface Part {
  readonly text: string
  readonly changed: boolean
}
export interface PairOfParts {
  readonly before: readonly Part[]
  readonly after: readonly Part[]
}

/** Words, runs of spaces, and signs. A sign keeps the marks that belong to it, and joined emoji are one. */
const WORDS = /[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s](?:\p{M}|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/gu
const lengthOf = (text: string): number => text.replace(/\s/g, '').length

/** The words of a line. Undefined when there are too many. */
function wordsOf(line: string): readonly string[] | undefined {
  if (line.length > LONG) return undefined
  const words = line.match(WORDS) ?? []
  return words.length > MANY ? undefined : words
}

/** What differs inside two lines, as the parts of each. Undefined when they are too long, or have too little in common to say. */
export function partsOf(before: string, after: string): PairOfParts | undefined {
  const from = wordsOf(before)
  const to = from && wordsOf(after)
  if (!from || !to) return undefined
  const runs = compare(from, to, FEWER)
  const parts = {
    before: runs.filter((r) => r.a < r.aEnd).map((r) => ({ text: from.slice(r.a, r.aEnd).join(''), changed: !r.same })),
    after: runs.filter((r) => r.b < r.bEnd).map((r) => ({ text: to.slice(r.b, r.bEnd).join(''), changed: !r.same })),
  }
  const kept = parts.before.reduce((n, p) => n + (p.changed ? 0 : lengthOf(p.text)), 0)
  return kept * 2 >= Math.max(lengthOf(before), lengthOf(after)) ? parts : undefined
}

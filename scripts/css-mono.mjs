// css-mono.mjs: a rule that sets the mono face also says that its signs are not joined. The mono face draws pairs such as
// != and </ as one sign (OpenType's contextual alternates, `calt`), so code and data would not be shown as they are.
// It has to stand in each rule: `font`, the shorthand, puts font-variant-ligatures back to normal wherever it is used.

/** The declarations of every block in a stylesheet, with the block's own selector and line. */
function* blocksOf(css) {
  // Comments become spaces, so the lines keep their numbers.
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
  const open = [{ selector: '', line: 1, own: [] }]
  let from = 0
  let line = 1
  let start = 1
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    if (c === '{') {
      open.push({ selector: text.slice(from, i).trim().replace(/\s+/g, ' '), line: start, own: [] })
    } else if (c === ';' || c === '}') {
      const said = text.slice(from, i).trim()
      if (said) open.at(-1).own.push(said)
      if (c === '}') yield open.pop()
    }
    if (c === '\n') line += 1
    if (c === '{' || c === ';' || c === '}') {
      from = i + 1
      start = line
    } else if (text.slice(from, i + 1).trim() === '') start = line
  }
}

/** The tokens that carry the mono face, read from the themes: --font-mono, and each type token made from it. */
export function monoTokens(themes) {
  const found = new Set(['--font-mono'])
  for (const css of themes) for (const [, name] of css.matchAll(/(--type-[\w-]+):[^;]*var\(--font-mono\)/g)) found.add(name)
  return found
}

/** The rules that set the mono face and do not go on to say `font-variant-ligatures: no-contextual`. */
export function joinedSigns(css, tokens) {
  const wrong = []
  for (const { selector, line, own } of blocksOf(css)) {
    const setsMono = (said) => /^font(-family)?\s*:/.test(said) && [...said.matchAll(/var\(\s*(--[\w-]+)/g)].some(([, name]) => tokens.has(name))
    const last = own.findLastIndex((said) => /^font\s*:/.test(said) || setsMono(said))
    if (last < 0 || !setsMono(own[last])) continue
    if (!own.slice(last + 1).some((said) => /^font-variant-ligatures\s*:\s*no-contextual$/.test(said))) wrong.push({ selector, line })
  }
  return wrong
}

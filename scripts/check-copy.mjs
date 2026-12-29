// check-copy.mjs [module]: the AI-writing tells in Brickyard's docs and site copy (docs/PRINCIPLES.md 11.2, Copy).
//
//   node scripts/check-copy.mjs [--root <dir>]            the markdown docs: README.md, CHANGELOG.md, docs/**/*.md and
//                                                         src/*/README.md and agent-docs/*.md (never a folder outside those)
//   node scripts/check-copy.mjs [--root <dir>] --built    every built page and stylesheet in apps/site/dist and
//                                                         apps/catalog/dist (run after the site and catalogue builds)
//
// Each finding prints as `file:line rule text` (a warning as `file:line rule warning: text`). Exit 1 on any failing
// rule, or when there is nothing to read; warnings alone exit 0. The rules and their sources are the copy and visual
// tables of docs/PRINCIPLES.md 11.2. C10 is the minimiser sense only, and C18 warns on density only, never failing.
//
// What is never judged, because it is not the page's own prose: code (markdown is parsed with mdast-util-from-markdown,
// so fenced, indented and inline code drop out by the parser; a page is walked through jsdom, skipping script, style,
// template, pre, code, kbd and aria-hidden subtrees), quoted text (straight and curly quotes, blockquotes, q and cite),
// the titles of cited sources (the text of a link to another site), and the component names index.json lists. And what
// is not a tell (Wikipedia, Signs of AI writing, "Ineffective indicators"): an em dash on its own, perfect grammar,
// formal prose, a mixed register and a transition word on its own; a check that flags those punishes good writing.
import fs from 'node:fs'
import path from 'node:path'
import { JSDOM } from 'jsdom'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmTable } from 'micromark-extension-gfm-table'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from './doc-sources.mjs'
import { internalWords, PRIVATE_ADDRESS } from './internal-words.mjs'
import { isMain } from './is-main.mjs'

/** @typedef {{ file: string, line: number, rule: string, level: 'fail' | 'warn', text: string }} Finding */

/** Every rule: its level and what it catches. ROOT is the built-page guard: an empty #root has no copy to judge. */
export const RULES = {
  C1: ['fail', 'inflated significance'],
  C2: ['warn', 'AI vocabulary'],
  C3: ['warn', 'copula avoidance or a marketing verb'],
  C4: ['fail', 'negative parallelism'],
  C5: ['warn', 'rule of three in a heading or lede'],
  C6: ['fail', 'trailing -ing significance'],
  C7: ['fail', 'vague attribution'],
  C8: ['fail', 'marketese'],
  C9: ['warn', 'superlative with no number or link'],
  C10: ['fail', 'minimiser'],
  C11: ['warn', 'throat-clearing opener'],
  C12: ['fail', 'summary that repeats'],
  C13: ['fail', 'chat residue'],
  C14: ['warn', 'stock hedge'],
  C15: ['warn', 'title case heading'],
  C16: ['warn', 'bold-label bullet or heavy bold'],
  C17: ['fail', 'emoji in a heading, list item or button'],
  C18: ['warn', 'spaced em dashes, heavily used'],
  C20: ['fail', 'generic or question heading'],
  C21: ['warn', 'long sentence or paragraph'],
  C22: ['warn', '"we"-led copy'],
  C23: ['fail', 'vague link text (WCAG 2.4.9, F84)'],
  C24: ['fail', 'placeholder or markup residue'],
  C25: ['warn', 'exclamation mark'],
  C26: ['fail', 'a record of who asked, not reference copy'],
  C27: ['fail', 'what the product is not, lacks or leaves out'],
  V1: ['fail', 'sparkle, stars, magic or wand icon'],
  V2: ['fail', 'decorative image larger than 64 px in the hero'],
  V5: ['fail', 'gradient text or glow'],
  V9: ['fail', 'one destination, several primary labels'],
  ROOT: ['fail', 'empty #root'],
}

/**
 * Built pages that are client-rendered shells today, so their #root is empty in the HTML: the catalogue (every page of
 * the site is pre-rendered). A listed page whose #root has content fails, so the list empties itself.
 */
export const CLIENT_RENDERED = ['apps/catalog/dist/index.html']

// Exempt text is replaced, character for character, by this mark: offsets (and so lines) survive, words do not match.
const MASK = '⁣'
const MASK_RUN = new RegExp(`${MASK}+`, 'gu')

// ---------------------------------------------------------------------------------------------------------- patterns

// The words of an instruction, for C10's minimiser sense: "simply wrap", "just add", never "just after Esc".
const INSTRUCTION_VERBS =
  'add|apply|build|call|change|check|choose|click|copy|create|define|delete|disable|do|drag|drop|edit|enable|export|fill|follow|give|go|import|include|install|let|list|make|move|open|paste|pass|pick|place|point|press|put|read|remove|rename|render|replace|run|select|set|start|stop|swap|switch|tap|type|update|use|wrap|write'

/** Rules that look for a phrase anywhere in a unit of prose: [rule, pattern, what to say]. */
const PHRASES = [
  ['C1', /\b(?:stands|serves) as (?:an? |the )?(?:testament|reminder|symbol|beacon|cornerstone|hallmark)\b|\bstands as\b|\btestament to\b|\b(?:pivotal|crucial|vital|key|significant) (?:role|moment)\b|\bunderscor(?:e|es|ed|ing) (?:the|its|their|our|how|that|a|an|why)\b|\bsetting the stage\b/gi, 'say what it does, not what it signifies'],
  ['C4', /\bnot (?:just|only|merely)\b[^.!?]{0,60}?\bbut\b/gi, 'state the claim; do not contrast it with one nobody made'],
  ['C6', /, (?:highlighting|underscoring|emphasi[sz]ing|showcasing|reflecting|ensuring|fostering|cementing|solidifying)\b/gi, 'end the sentence; add the reason as its own clause ("so …")'],
  ['C7', /\b(?:experts|observers|critics|studies|researchers|industry reports?) (?:say|says|agree|argue|show|shows|suggest|suggests)\b/gi, 'name the source and link it'],
  ['C8', /\b(?:world-class|beautiful(?:ly)?|powerful|seamless(?:ly)?|robust|effortless(?:ly)?|blazing(?:ly)?[- ]fast|lightning[- ]fast|cutting-edge|state-of-the-art|best-in-class|best-of-breed|game-?chang(?:er|ing)|revolutionary|unparalleled|unrivall?ed|supercharge[ds]?|leverag(?:e|es|ing)|empower(?:s|ing|ed)?|streamlin(?:e|es|ed|ing)|unleash(?:es|ed)?|stunning|sleek|delightful|next-level)\b/gi, 'say what it does, with a fact'],
  ['C10', new RegExp(`\\b(?:simply|just) (?:${INSTRUCTION_VERBS})\\b|\\b(?:obviously|of course|easy|easily)\\b`, 'gi'), 'what is easy for one reader is not for another; give the step'],
  ['C12', /\b(?:in summary|in conclusion|to sum up|to summari[sz]e)\b|(?:^|[.!?]\s+)Overall,/gi, 'cut the summary; the page already said it'],
  ['C13', /\bcertainly!|\bof course!|\bgreat question\b|\bi hope this helps\b|\bi'?d be happy to\b|\bas an ai\b|\blet me know if\b|\bfeel free to\b|\bhappy coding\b|(?:^|[.!?]\s+)here(?:'|’)?s (?:a|an|the|your)\b|(?:^|[.!?]\s+)here is (?:a|an|the|your)\b/gi, 'write it as content, not as a reply'],
  ['C24', /\[(?:your|insert|add|company|product|placeholder|name)\b[^\]\n]*\]|\blorem ipsum\b|contentReference\[|\boaicite\b|utm_source=(?:chatgpt|openai)|\{\{\s*[\w.]+\s*\}\}|\*\*|\]\((?:https?:|\.{0,2}\/)/gi, 'remove the placeholder or the markup that shows as text'],
  ['C2', /\b(?:delv(?:e|es|ed|ing)|tapestry|showcas(?:e|es|ed|ing)|vibrant|meticulous(?:ly)?|intricate|commendable|realm|multifaceted|holistic|paramount|unwavering|bolster(?:s|ed)?|garner(?:s|ed)?|embark(?:s|ed)?|harness(?:es|ed|ing)?|foster(?:s|ed)?|pivotal|nuanced)\b/gi, 'a word much more frequent in AI-written text; use the plain one'],
  ['C3', /\b(?:serves|functions|operates) as\b|\bboasts?\b/gi, 'say "is" or "has"'],
  ['C4', /\bisn(?:'|’)?t\b[^.!?]{0,40}?\bit(?:'|’)?s\b|\brather than\b/gi, 'check the contrast is with something a reader would think', 'warn'],
  ['C27', /\b(?:no|not|without|never|neither|nor|avoids?)\b[^.!?|]{0,40}?\b(?:Tailwind|Bootstrap|CSS-in-JS|jQuery|utility class(?:es)?|polyfills?|animation library)\b|\b(?:Tailwind|Bootstrap|CSS-in-JS|jQuery|utility classes)\b[^.!?|]{0,20}?\b(?:is|are) not\b|\bmay come later\b|\bdeliberately (?:left out|small|not)\b|\bnot covered:|\bnobody writes\b/gi, 'say what it does; cut the line about what it is not'],
  ['C14', /\bit(?:'|’)?s (?:important|worth) (?:to note|noting|mentioning)\b|\bit is (?:important|worth) (?:to note|noting|mentioning)\b|\bmay potentially\b/gi, 'cut the hedge; state the fact'],
  ['C22', /\bwe(?:'|’)?re (?:excited|thrilled|proud|delighted|happy)\b|\bwe are (?:excited|thrilled|proud|delighted|happy)\b|\bour mission\b/gi, 'tell the reader what they need, not what we feel'],
]

const SPARKLE_TEXT = /[✨\u{1FA84}\u{1F31F}⭐\u{1F4AB}\u{1F387}\u{1F386}]/gu
const SPARKLE_NAME = /(?:^|[\s_-])(?:sparkles?|stars?|magic|wand)(?=$|[\s_-])/i
const EMOJI = /\p{RGI_Emoji}/v
const GENERIC_HEADING = /^(?:introduction|overview|key features|conclusion|challenges|future outlook|faqs?|frequently asked questions)$/i
const VAGUE_LINK = /^(?:learn more|read more|find out more|see more|more|more info|more information|details|click here|here|this|this link|link|continue|continue reading|go)$/i
const OPENER = /^(?:in today(?:'|’)?s\b|whether you(?:'|’)?re\b|whether you\b|when it comes to\b|let(?:'|’)?s (?:dive|explore|take a look)\b|in the (?:world|realm) of\b)/i
const SUPERLATIVE = /\b(?:the (?:most|best|fastest|only)|best|fastest)\b/i
const GLOW = /(?:-webkit-)?background-clip\s*:\s*text\b|text-shadow\s*:(?!\s*none\s*(?:[;!}"']|$))\s*[^;}"'\s][^;}"']*/gi

// Proper nouns a heading may capitalise (C15); component names come from index.json.
const PROPER = new Set(
  'Brickyard Munero React Aria TypeScript JavaScript Node Vite Vitest Playwright ESLint GitHub Forgejo Apple Google Microsoft Material Carbon Radix Chromium WebKit Firefox Safari Chrome Figma Storybook Tailwind Markdown Testing Library Jest Unicode Lighthouse Base UI Ark Mantine Chakra Spectrum Adobe English Windows Linux Android Atlassian Shopify Polaris GOV.UK NN/g Mailchimp Wikipedia I'.split(' '),
)
const STOP = new Set('the and that this with from into your have will when what which their there they them then than also each every only more most some such about after before over under were been being does done just like make made very much many other these those while where would could should'.split(' '))

// ---------------------------------------------------------------------------------------------------------- C26
//
// C26 reads what the site publishes as a reader sees it, quotes and code included: a quoted ruling is still on the page.
// Published copy states each rule, decision and change on its own evidence (GOV.UK writing guidelines, "Meet user
// needs": publish only what the user needs; "Change notes": say what changed). Who asked for what, and when, stays in
// the tracker. External citations are untouched: none of these forms is a citation. docs/PRINCIPLES.md 11.2, C26.

/** [what it is, pattern]: each form that reads as a record of who asked for what, not reference copy. The names of people,
 * products and hosts are not here: they come from a list kept outside the repository (scripts/internal-words.mjs). */
export const INTERNAL_FORMS = [
  ['a sign-off', /\bsigned[- ]off\b|\bsign-off (?:by|from|at)\b|(?:'s|’s) sign-off\b/gi],
  ['an approval as the reason', /\bapproved (?:by|on)\b|\bapproved \d/gi],
  ['a session as the source', /\b(?:Brickyard|consumer|app|project) lead\b/g],
  ['a tracker id', /\bbrickyard-[a-z0-9]{2,5}(?:\.\d+)*\b|\bop#\d+/g],
  ['a plan id', /\b(?:TASK|TC|GATE|SPRINT)-\d/g],
  ['a path into the plan or the agent workspace', /(?<![\w./-])(?:\.claude|plan)\//g],
  ['a private address', PRIVATE_ADDRESS],
  ['a decision date as attribution', /\b[Rr]esearched (?:on )?\d{4}-\d{2}-\d{2}|\([A-Z][\w ]*?, \d{4}-\d{2}-\d{2}[;:)]|\([0-3]\d\/[01]\d\/\d{2,4}\)|, [0-3]\d\/[01]\d\/\d{2}\b/g],
]

/** The forms and, where the environment gives the list, the internal words. */
export const allForms = (env = process.env) => [...INTERNAL_FORMS, ...(internalWords(env)?.words ?? [])]

const FORMS = allForms()

/** A page's own scripts are not read by anyone: blanked, with their line breaks kept so a line number stays true. */
const withoutScripts = (html) => html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_, open, body, close) => open + body.replace(/[^\n]/g, ' ') + close)

/**
 * C26 over published text, line by line; of a page, all but its scripts.
 * @param {string} text
 * @param {{ file: string, forms?: readonly (readonly [string, RegExp])[] }} options
 * @returns {Finding[]}
 */
export function checkInternal(text, { file, forms = FORMS }) {
  /** @type {Finding[]} */
  const findings = []
  ;(file.endsWith('.html') ? withoutScripts(text) : text).split('\n').forEach((line, i) => {
    for (const [what, pattern] of forms) {
      for (const m of line.matchAll(pattern)) {
        const at = m.index ?? 0
        const context = line.slice(Math.max(0, at - 30), at + m[0].length + 30).replace(/\s+/g, ' ').trim()
        findings.push({ file, line: i + 1, rule: 'C26', level: 'fail', text: `${RULES.C26[1]}: ${what}, "${m[0]}" in "…${context}…" (state the rule, decision or change on its evidence)` })
      }
    }
  })
  return findings
}

/**
 * The repository files the site or the package publishes: the README (the package's front page), the docs and the
 * changelog (scripts/doc-sources.mjs), llms.txt, index.json (served at /components/index.json), and each component's
 * README and meta.json (a component page and its twin render them).
 * @returns {{ file: string }[]}  file: absolute
 */
export function publishedFiles(root) {
  const docs = [{ file: 'README.md' }, ...GUIDE_SOURCES, ...DOC_SOURCES, CHANGELOG_SOURCE, { file: 'llms.txt' }, { file: 'index.json' }].map((d) => ({ file: path.join(root, d.file) }))
  const src = path.join(root, 'src')
  const components = fs.existsSync(src)
    ? fs
        .readdirSync(src, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .flatMap((e) => ['README.md', 'meta.json'].map((f) => ({ file: path.join(src, e.name, f) })))
        .sort((a, b) => a.file.localeCompare(b.file, 'en'))
    : []
  return [...docs, ...components].filter((d) => fs.existsSync(d.file))
}

/** The built files C26 reads: every page, markdown twin, llms.txt, search.json and sitemap the sites serve, not their scripts. */
export function builtTextFiles(root) {
  const dists = ['apps/site/dist', 'apps/catalog/dist'].map((d) => path.join(root, d))
  return dists
    .flatMap((d) => ['.html', '.md', '.txt', '.json', '.xml'].flatMap((ext) => walk(d, ext)))
    .filter((f) => !f.split(path.sep).includes('assets'))
    .sort()
}

// ---------------------------------------------------------------------------------------------------------- the units

/**
 * A unit of prose: a heading, a paragraph, a list item's paragraph, a table cell or a button's label, with what its
 * reader sees (`text`, exempt spans masked) and where each piece sits (`segments`), so a match maps back to its line.
 * @typedef {{ kind: 'heading' | 'paragraph' | 'listItem' | 'cell' | 'button', depth: number, text: string,
 *   segments: { offset: number, line: number, text: string }[], hasLink: boolean, lede: boolean, sectionStart: boolean,
 *   inAlert: boolean, boldLabel: boolean }} Unit
 */

/** @returns {Unit} */
function newUnit(kind, depth = 0) {
  return { kind, depth, text: '', segments: [], hasLink: false, lede: false, sectionStart: false, inAlert: false, boldLabel: false }
}

function push(unit, text, line) {
  unit.segments.push({ offset: unit.text.length, line, text })
  unit.text += text
}

function lineAt(unit, offset) {
  let seg = unit.segments[0]
  for (const s of unit.segments) {
    if (s.offset > offset) break
    seg = s
  }
  if (seg === undefined) return 1
  const before = seg.text.slice(0, Math.max(0, offset - seg.offset))
  return seg.line + (before.match(/\n/g)?.length ?? 0)
}

const maskSpan = (s) => s.replace(/[^\n]/g, MASK)

/** Quoted text and component names, masked in place. */
function maskExempt(text, names) {
  let out = text
    .replace(/"[^"]{1,400}"/g, maskSpan)
    .replace(/“[^”]{1,400}”/g, maskSpan)
    .replace(/(^|[\s([—-])‘[^’\n]{1,400}’(?=$|[\s).,;:!?\]—-])/g, (m, lead) => lead + maskSpan(m.slice(lead.length)))
    .replace(/(^|[\s([—-])'(?=[^\s'])[^'\n]{0,400}?[^\s']'(?=$|[\s).,;:!?\]—-])/g, (m, lead) => lead + maskSpan(m.slice(lead.length)))
  if (names.length > 0) {
    const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
    out = out.replace(new RegExp(`(?<![\\w-])(?:${escaped.join('|')})(?![\\w-])`, 'g'), maskSpan)
  }
  return out
}

/** Sentences of a unit with their offsets. A sentence ends at . ! or ? before a space and a capital, digit or quote. */
function sentences(text) {
  const out = []
  const re = /[.!?]+(?=\s+[\p{Lu}\p{N}"“'(⁣])/gu
  let start = 0
  for (const m of text.matchAll(re)) {
    const end = m.index + m[0].length
    out.push({ start, text: text.slice(start, end) })
    start = end
  }
  if (text.slice(start).trim() !== '') out.push({ start, text: text.slice(start) })
  return out
    .map((s) => {
      const lead = s.text.length - s.text.trimStart().length
      return { start: s.start + lead, text: s.text.trim() }
    })
    .filter((s) => s.text !== '')
}

/** Words a reader reads: masked runs (code, quotes, names) count as one word each. */
function words(text) {
  return text.replace(MASK_RUN, ' x ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
}

// ---------------------------------------------------------------------------------------------------------- the rules

/**
 * The rules over a page's units. Page-level rules (C12's repeated lede, C16's bold density, C18's dash density) read
 * the whole list.
 * @param {Unit[]} units
 * @param {{ file: string, strongCount: number }} page
 * @returns {Finding[]}
 */
function judge(units, page) {
  /** @type {Finding[]} */
  const findings = []
  const add = (rule, unit, offset, detail, level = RULES[rule][0]) => {
    findings.push({ file: page.file, line: unit ? lineAt(unit, offset) : 1, rule, level, text: `${RULES[rule][1]}: ${detail}` })
  }
  const snippet = (s) => s.replace(MASK_RUN, '…').replace(/\s+/g, ' ').trim().slice(0, 80)

  for (const unit of units) {
    const text = unit.text
    for (const [rule, pattern, advice, level] of PHRASES) {
      for (const m of text.matchAll(pattern)) {
        // A sentence-start pattern matches the end of the sentence before: report where the phrase itself starts.
        const phrase = m[0].replace(/^[.!?\s]+/, '')
        add(rule, unit, m.index + m[0].length - phrase.length, `"${snippet(phrase)}" (${advice})`, level)
      }
    }
    for (const m of text.matchAll(SPARKLE_TEXT)) add('V1', unit, m.index, `"${m[0]}" says nothing on its own; name the action`)
    for (const m of text.matchAll(/!(?=\s|$)/g)) {
      add('C25', unit, m.index, unit.inAlert ? 'an exclamation mark in an alert or error' : 'use exclamation marks sparingly', unit.inAlert ? 'fail' : 'warn')
    }

    const sents = sentences(text)
    for (const s of sents) {
      if (SUPERLATIVE.test(s.text) && !/\d/.test(s.text) && !unit.hasLink) add('C9', unit, s.start, `"${snippet(s.text)}" (back it with a number or a link)`)
      const n = words(s.text).length
      if (n > 25) add('C21', unit, s.start, `a ${n}-word sentence (split it under 25)`)
    }
    if (unit.kind === 'paragraph' && sents.length > 5) add('C21', unit, 0, `a ${sents.length}-sentence paragraph (at most 5)`)
    if (unit.sectionStart && sents[0] && OPENER.test(sents[0].text)) add('C11', unit, sents[0].start, `"${snippet(sents[0].text)}" (start with the point)`)

    const plain = text.replace(MASK_RUN, ' ').trim()
    if (unit.kind === 'heading' || unit.kind === 'listItem' || unit.kind === 'button') {
      const m = EMOJI.exec(text)
      if (m) add('C17', unit, m.index, `"${m[0]}" in a ${unit.kind === 'listItem' ? 'list item' : unit.kind}`)
    }
    if (unit.kind === 'heading') {
      const bare = plain.replace(/[\s.:;,]+$/, '')
      if (GENERIC_HEADING.test(bare)) add('C20', unit, 0, `"${bare}" (say what the section holds)`)
      else if (/\?\s*$/.test(plain)) add('C20', unit, 0, `"${snippet(plain)}" is a question (state the answer)`)
      const caps = titleCaseWords(text)
      if (caps.length >= 2) add('C15', unit, 0, `"${snippet(text)}" capitalises ${caps.join(', ')} (sentence case)`)
    }
    if (unit.kind === 'heading' || unit.lede) {
      const m = /\b[\p{L}-]+, [\p{L}-]+,? and [\p{L}-]+\b/u.exec(text)
      if (m) add('C5', unit, m.index, `"${m[0]}" (drop one: is anything lost?)`)
    }
    if (unit.boldLabel) add('C16', unit, 0, 'a bullet led by a bold label; write the sentence')
  }

  // C12 (warn): the lede repeated by the paragraph after it.
  const ledeAt = units.findIndex((u) => u.lede)
  const next = ledeAt >= 0 ? units[ledeAt + 1] : undefined
  if (ledeAt >= 0 && next && next.kind === 'paragraph') {
    const a = contentWords(units[ledeAt].text)
    const b = contentWords(next.text)
    const shared = [...a].filter((w) => b.has(w)).length
    const smaller = Math.min(a.size, b.size)
    if (smaller >= 4 && shared / smaller > 0.5) add('C12', next, 0, `the paragraph repeats the lede (${shared} of ${smaller} content words)`, 'warn')
  }

  const total = units.reduce((n, u) => n + words(u.text).length, 0)
  // C16 (warn): more than 3 bold runs per 100 words.
  if (total > 0 && page.strongCount * 100 > total * 3) add('C16', units[0], 0, `${page.strongCount} bold runs in ${total} words (bold is not emphasis)`)
  // C18 (warn, never a failure): spaced em dashes above 1 per 150 words, on a page long enough to measure a density
  // (150 words or more) and never for one dash: an em dash on its own is not a tell.
  const dashes = []
  for (const u of units) for (const m of u.text.matchAll(/\s—\s/g)) dashes.push([u, m.index + 1])
  if (total >= 150 && dashes.length >= 2 && dashes.length * 150 > total) {
    const [u, at] = dashes[0]
    add('C18', u, at, `${dashes.length} spaced em dashes in ${total} words (above 1 per 150)`)
  }
  return findings
}

function titleCaseWords(text) {
  const tokens = text.split(/\s+/).filter((t) => t !== '')
  const out = []
  let first = true
  for (const raw of tokens) {
    const token = raw.replace(/^[("'“‘[]+|[)"'”’\].,;:!?]+$/g, '')
    if (token === '' || token.includes(MASK) || !/\p{L}/u.test(token)) continue
    if (first) {
      first = false
      if (/[:.·]$/.test(raw)) first = true
      continue
    }
    if (/^\p{Lu}\p{Ll}/u.test(token) && !PROPER.has(token) && !/\d/.test(token)) out.push(token)
    if (/[:.·?!]$/.test(raw) || raw === '·' || raw === '—') first = true
  }
  return out
}

function contentWords(text) {
  return new Set(
    text
      .toLowerCase()
      .replace(MASK_RUN, ' ')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 4 && !STOP.has(w)),
  )
}

// ---------------------------------------------------------------------------------------------------------- markdown

const isExternal = (href) => /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(href) || /^(?:mailto|tel):/i.test(href)

/** Plain text of an mdast node, with an image's alt: a link's accessible name. */
function mdName(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value
  if (node.type === 'image') return node.alt ?? ''
  return (node.children ?? []).map(mdName).join('')
}

/**
 * The markdown pass: every tell in one markdown document.
 * @param {string} source
 * @param {{ file: string, names: string[] }} options
 * @returns {Finding[]}
 */
export function checkMarkdown(source, { file, names }) {
  const tree = fromMarkdown(source, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] })
  /** @type {Unit[]} */
  const units = []
  /** @type {Finding[]} */
  const links = []
  let strongCount = 0
  let sawH1 = false
  let ledeTaken = false
  let sectionOpen = true

  const linkFinding = (name, line) => {
    if (isVague(name)) links.push({ file, line, rule: 'C23', level: 'fail', text: `${RULES.C23[1]}: "${name.trim()}" (say where the link goes)` })
  }

  /** Inline content into a unit. */
  const inline = (node, unit) => {
    const line = node.position?.start.line ?? 1
    switch (node.type) {
      case 'text':
        push(unit, node.value, line)
        return
      case 'inlineCode':
      case 'image':
      case 'imageReference':
      case 'footnoteReference':
        push(unit, MASK, line)
        return
      case 'break':
        push(unit, '\n', line)
        return
      case 'html':
        push(unit, MASK, line)
        for (const f of htmlLinkFindings(node.value, file, line)) links.push(f)
        return
      case 'link':
      case 'linkReference': {
        unit.hasLink = true
        linkFinding(mdName(node), line)
        // A link to another site is a cited source: its text is that source's title, not this page's prose.
        if (node.type === 'link' && isExternal(node.url)) {
          push(unit, MASK, line)
          return
        }
        for (const child of node.children ?? []) inline(child, unit)
        return
      }
      case 'strong':
        strongCount += 1
        for (const child of node.children ?? []) inline(child, unit)
        return
      default:
        for (const child of node.children ?? []) inline(child, unit)
    }
  }

  const unitOf = (node, kind, depth = 0) => {
    const unit = newUnit(kind, depth)
    for (const child of node.children ?? []) inline(child, unit)
    unit.text = maskExempt(unit.text, names)
    return unit
  }

  const block = (node, context) => {
    switch (node.type) {
      case 'heading': {
        units.push(unitOf(node, 'heading', node.depth))
        if (node.depth === 1) sawH1 = true
        else if (sawH1) ledeTaken = true
        sectionOpen = true
        return
      }
      case 'paragraph': {
        const unit = unitOf(node, context.startsWith('listItem') ? 'listItem' : 'paragraph')
        if (sectionOpen) unit.sectionStart = true
        sectionOpen = false
        if (sawH1 && !ledeTaken && unit.kind === 'paragraph') {
          unit.lede = true
          ledeTaken = true
        }
        if (context === 'listItem-first') {
          const [lead, after] = node.children ?? []
          const label = lead?.type === 'strong' ? mdName(lead).trim() : ''
          if (label.endsWith(':') || (label !== '' && after?.type === 'text' && /^\s*:/.test(after.value))) unit.boldLabel = true
        }
        units.push(unit)
        return
      }
      case 'list':
        for (const item of node.children ?? []) block(item, 'list')
        return
      case 'listItem':
        ;(node.children ?? []).forEach((child, i) => block(child, i === 0 && child.type === 'paragraph' ? 'listItem-first' : 'listItem'))
        return
      case 'table':
        for (const row of node.children ?? []) for (const cell of row.children ?? []) units.push(unitOf(cell, 'cell'))
        return
      case 'html':
        for (const f of htmlLinkFindings(node.value, file, node.position?.start.line ?? 1)) links.push(f)
        return
      // A blockquote is quoted text; code is code: neither is judged.
      case 'blockquote':
      case 'code':
        return
      default:
        for (const child of node.children ?? []) block(child, context)
    }
  }
  for (const child of tree.children) block(child, 'root')
  return sortFindings([...judge(units, { file, strongCount }), ...links])
}

/** C23 for links written as raw HTML inside markdown. */
function htmlLinkFindings(fragment, file, line) {
  if (!/<a[\s>]/i.test(fragment)) return []
  const { document } = new JSDOM(`<!doctype html><body>${fragment}</body>`).window
  return [...document.querySelectorAll('a[href]')].flatMap((a) => {
    const name = accessibleName(a, document)
    return isVague(name) ? [{ file, line, rule: 'C23', level: 'fail', text: `${RULES.C23[1]}: "${name}" (say where the link goes)` }] : []
  })
}

// ---------------------------------------------------------------------------------------------------------- HTML

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'PRE', 'CODE', 'KBD', 'NOSCRIPT'])
const QUOTE = new Set(['Q', 'BLOCKQUOTE', 'CITE'])
const INLINE = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'BR', 'DATA', 'DFN', 'EM', 'I', 'IMG', 'INS', 'DEL', 'MARK', 'S', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'U', 'VAR', 'WBR', 'SVG', 'LABEL', 'OUTPUT', 'METER', 'PROGRESS'])

const hidden = (el) => el.closest('[aria-hidden="true"], [hidden]') !== null
const skipped = (el) => {
  for (let e = el; e; e = e.parentElement) if (SKIP.has(e.tagName.toUpperCase())) return true
  return false
}
const isVague = (name) => {
  const bare = name.replace(/\s+/g, ' ').trim().replace(/[.:!?…]+$/, '')
  return VAGUE_LINK.test(bare) || /\bclick here\b/i.test(bare)
}

/** A link's accessible name, as the accessible-name algorithm gives it for the cases a page uses. */
function accessibleName(el, document) {
  const labelledby = el.getAttribute('aria-labelledby')
  if (labelledby) {
    const text = labelledby
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
    if (text) return text
  }
  const label = el.getAttribute('aria-label')?.trim()
  if (label) return label
  const parts = []
  const walk = (node) => {
    if (node.nodeType === 3) parts.push(node.textContent ?? '')
    if (node.nodeType !== 1) return
    if (node.getAttribute('aria-hidden') === 'true' || node.hasAttribute('hidden')) return
    if (node.tagName.toUpperCase() === 'IMG') parts.push(` ${node.getAttribute('alt') ?? ''} `)
    for (const child of node.childNodes) walk(child)
  }
  for (const child of el.childNodes) walk(child)
  const text = parts.join('').replace(/\s+/g, ' ').trim()
  return text || (el.getAttribute('title') ?? '').trim()
}

function size(el) {
  const num = (v) => {
    const m = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/.exec(v ?? '')
    return m ? Number(m[1]) : null
  }
  const style = el.getAttribute('style') ?? ''
  const fromStyle = (prop) => num(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i').exec(style)?.[1])
  const dims = [num(el.getAttribute('width')), num(el.getAttribute('height')), fromStyle('width'), fromStyle('height')]
  const viewBox = el.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (viewBox?.length === 4) dims.push(viewBox[2], viewBox[3])
  const known = dims.filter((d) => d !== null && Number.isFinite(d))
  return known.length > 0 ? Math.max(...known) : null
}

/**
 * The HTML pass: every tell in one page, plus V1, V2, V5 and V9 from its markup, and the empty-#root guard.
 * @param {string} html
 * @param {{ file: string, names: string[], clientRendered: boolean }} options  clientRendered: the page is on CLIENT_RENDERED
 * @returns {Finding[]}
 */
export function checkHtml(html, { file, names, clientRendered }) {
  const dom = new JSDOM(html, { includeNodeLocations: true })
  const { document } = dom.window
  const lineOf = (node) => {
    try {
      return dom.nodeLocation(node)?.startLine ?? 1
    } catch {
      return 1
    }
  }
  /** @type {Finding[]} */
  const findings = []
  const fail = (rule, node, detail) => findings.push({ file, line: lineOf(node), rule, level: 'fail', text: `${RULES[rule][1]}: ${detail}` })

  const root = document.getElementById('root')
  if (root) {
    const empty = root.children.length === 0 && (root.textContent ?? '').trim() === ''
    if (empty && !clientRendered) fail('ROOT', root, 'the page ships no copy to read (pre-render it, or name it in CLIENT_RENDERED while it is a client-rendered shell)')
    if (!empty && clientRendered) fail('ROOT', root, 'this page now has content: take it off CLIENT_RENDERED in scripts/check-copy.mjs')
  }

  // Units: text grouped by its nearest block ancestor, in document order.
  /** @type {Map<Element, Unit>} */
  const byBlock = new Map()
  /** @type {Unit[]} */
  const units = []
  const blockOf = (el) => {
    let e = el
    while (e && INLINE.has(e.tagName.toUpperCase()) && !(e.tagName.toUpperCase() === 'A' && e.hasAttribute('data-variant'))) e = e.parentElement
    return e ?? document.body
  }
  const kindOf = (el) => {
    const tag = el.tagName.toUpperCase()
    if (/^H[1-6]$/.test(tag)) return 'heading'
    if (tag === 'LI' || tag === 'DT' || tag === 'DD') return 'listItem'
    if (tag === 'BUTTON' || el.getAttribute('role') === 'button' || (tag === 'A' && el.hasAttribute('data-variant')) || tag === 'SUMMARY') return 'button'
    if (tag === 'TD' || tag === 'TH') return 'cell'
    return 'paragraph'
  }
  const walker = document.createTreeWalker(document.documentElement, 4)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (!parent || (node.textContent ?? '') === '') continue
    if (skipped(parent) || hidden(parent)) continue
    const block = blockOf(parent)
    let unit = byBlock.get(block)
    if (!unit) {
      const kind = kindOf(block)
      unit = newUnit(kind, kind === 'heading' ? Number(block.tagName.slice(1)) : 0)
      unit.inAlert = block.closest('[role="alert"], [aria-live="assertive"]') !== null
      byBlock.set(block, unit)
      units.push(unit)
    }
    const quoted = parent.closest('q, blockquote, cite') !== null
    const anchor = parent.closest('a[href]')
    if (anchor) unit.hasLink = true
    const cited = anchor !== null && isExternal(anchor.getAttribute('href') ?? '') && !anchor.hasAttribute('data-variant')
    push(unit, quoted || cited ? maskSpan(node.textContent ?? '') : (node.textContent ?? ''), lineOf(node))
  }
  for (const meta of document.querySelectorAll('meta[name="description"][content]')) {
    const unit = newUnit('paragraph')
    push(unit, meta.getAttribute('content') ?? '', lineOf(meta))
    units.push(unit)
  }
  for (const unit of units) unit.text = maskExempt(unit.text, names)
  let sawH1 = false
  let sectionOpen = true
  for (const unit of units) {
    if (unit.kind === 'heading') {
      if (unit.depth === 1) sawH1 = true
      sectionOpen = true
      continue
    }
    if (unit.kind !== 'paragraph') continue
    if (unit.text.trim() === '') continue
    if (sectionOpen) unit.sectionStart = true
    sectionOpen = false
    if (sawH1 && !units.some((u) => u.lede)) {
      const h2 = units.findIndex((u) => u.kind === 'heading' && u.depth >= 2)
      if (h2 === -1 || units.indexOf(unit) < h2) unit.lede = true
    }
  }
  const prose = units.filter((u) => u.text.trim() !== '')
  const strongCount = [...document.querySelectorAll('strong, b')].filter((el) => !skipped(el) && !hidden(el)).length
  findings.push(...judge(prose, { file, strongCount }))

  // C23: every exposed link's accessible name.
  for (const a of document.querySelectorAll('a[href], [role="link"]')) {
    if (hidden(a) || skipped(a)) continue
    const name = accessibleName(a, document)
    if (isVague(name)) fail('C23', a, `"${name}" (say where the link goes)`)
  }

  // V1: an icon named for sparkle, stars, magic or a wand.
  for (const el of document.querySelectorAll('[data-name], [data-icon], [name], [class]')) {
    if (el.tagName.toUpperCase() === 'META' || el.tagName.toUpperCase() === 'INPUT') continue
    const named = ['data-name', 'data-icon', 'name', 'class'].map((a) => el.getAttribute(a) ?? '').find((v) => SPARKLE_NAME.test(v))
    if (named !== undefined) fail('V1', el, `"${named.trim()}" (label the action instead)`)
  }

  // V2: a decorative image larger than 64 px before the first h2 (the hero). An image of unknown size counts as large.
  const firstH2 = document.querySelector('h2')
  for (const el of document.querySelectorAll('img, svg')) {
    if (el.parentElement?.closest('svg')) continue
    if (firstH2 && !(el.compareDocumentPosition(firstH2) & 4)) continue
    const tag = el.tagName.toUpperCase()
    const decorative =
      hidden(el) || (tag === 'IMG' && el.getAttribute('alt') === '') || ['presentation', 'none'].includes(el.getAttribute('role') ?? '')
    if (!decorative) continue
    const px = size(el)
    if (px === null || px > 64) fail('V2', el, `a decorative ${tag.toLowerCase()} of ${px === null ? 'unknown size' : `${px} px`} in the hero (show something real, or nothing)`)
  }

  // V5: gradient text or glow in inline styles and style elements.
  for (const el of document.querySelectorAll('[style]')) for (const m of (el.getAttribute('style') ?? '').matchAll(GLOW)) fail('V5', el, `"${m[0].trim()}"`)
  for (const style of document.querySelectorAll('style')) {
    for (const f of checkCss(style.textContent ?? '', { file })) findings.push({ ...f, line: lineOf(style) + f.line - 1 })
  }

  // V9: one destination behind primary links with different labels.
  /** @type {Map<string, Map<string, Element>>} */
  const primaries = new Map()
  for (const a of document.querySelectorAll('a[href][data-variant="primary"]')) {
    const href = a.getAttribute('href') ?? ''
    const labels = primaries.get(href) ?? new Map()
    const name = accessibleName(a, document).toLowerCase()
    if (!labels.has(name)) labels.set(name, a)
    primaries.set(href, labels)
  }
  for (const [href, labels] of primaries) {
    if (labels.size > 1) fail('V9', [...labels.values()][1], `${labels.size} primary labels for ${href}: ${[...labels.keys()].map((l) => `"${l}"`).join(', ')} (one action, one label)`)
  }
  return sortFindings(findings)
}

/**
 * V5 over a stylesheet: gradient text (background-clip: text) or a glow (text-shadow other than none).
 * @param {string} css
 * @param {{ file: string }} options
 * @returns {Finding[]}
 */
export function checkCss(css, { file }) {
  const findings = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
  for (const m of clean.matchAll(GLOW)) {
    const line = 1 + (clean.slice(0, m.index).match(/\n/g)?.length ?? 0)
    findings.push({ file, line, rule: 'V5', level: 'fail', text: `${RULES.V5[1]}: "${m[0].trim()}" (one contrast measurement cannot hold across it)` })
  }
  return findings
}

function sortFindings(findings) {
  return findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule, 'en', { numeric: true }))
}

// ---------------------------------------------------------------------------------------------------------- files

/** The component names index.json lists: exempt from every rule (a heading may say "Card" or "Stack"). */
export function componentNames(root) {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))
  return (index.components ?? []).map((c) => c.name).filter((n) => typeof n === 'string' && n !== '')
}

function walk(dir, ext) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), ext) : e.name.endsWith(ext) ? [path.join(dir, e.name)] : []))
    .sort()
}

/** The markdown the docs pass reads: README.md, CHANGELOG.md, docs/**\/*.md, agent-docs/*.md and src/*\/README.md. */
export function docFiles(root) {
  const top = ['README.md', 'CHANGELOG.md'].map((f) => path.join(root, f)).filter((f) => fs.existsSync(f))
  const src = path.join(root, 'src')
  const readmes = fs.existsSync(src)
    ? fs
        .readdirSync(src, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => path.join(src, e.name, 'README.md'))
        .filter((f) => fs.existsSync(f))
        .sort()
    : []
  return [...top, ...walk(path.join(root, 'docs'), '.md'), ...walk(path.join(root, 'agent-docs'), '.md'), ...readmes]
}

/** The built pages and stylesheets the built pass reads. */
export function builtFiles(root) {
  const dists = ['apps/site/dist', 'apps/catalog/dist'].map((d) => path.join(root, d))
  return { pages: dists.flatMap((d) => walk(d, '.html')), styles: dists.flatMap((d) => walk(d, '.css')) }
}

/** @param {Finding} f */
export function formatFinding(f) {
  return `${f.file}:${f.line} ${f.rule} ${f.level === 'warn' ? 'warning: ' : ''}${f.text}`
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--root')
  const root = at >= 0 ? path.resolve(args[at + 1] ?? '.') : path.resolve(import.meta.dirname, '..')
  const rel = (f) => path.relative(root, f).split(path.sep).join('/')
  const names = componentNames(root)
  /** @type {Finding[]} */
  const findings = []
  let count = 0
  if (args.includes('--built')) {
    const { pages, styles } = builtFiles(root)
    if (pages.length === 0) {
      console.error('copy check: no built HTML in apps/site/dist or apps/catalog/dist (run npm run site:build and npm run catalog:build)')
      process.exit(1)
    }
    for (const f of pages) findings.push(...checkHtml(fs.readFileSync(f, 'utf8'), { file: rel(f), names, clientRendered: CLIENT_RENDERED.includes(rel(f)) }))
    for (const f of styles) findings.push(...checkCss(fs.readFileSync(f, 'utf8'), { file: rel(f) }))
    const texts = builtTextFiles(root)
    for (const f of texts) findings.push(...checkInternal(fs.readFileSync(f, 'utf8'), { file: rel(f) }))
    count = new Set([...pages, ...styles, ...texts]).size
  } else {
    const files = docFiles(root)
    if (files.length === 0) {
      console.error('copy check: no markdown to read (README.md, CHANGELOG.md, docs/**/*.md, src/*/README.md)')
      process.exit(1)
    }
    for (const f of files) findings.push(...checkMarkdown(fs.readFileSync(f, 'utf8'), { file: rel(f), names }))
    const published = publishedFiles(root)
    for (const { file } of published) findings.push(...checkInternal(fs.readFileSync(file, 'utf8'), { file: rel(file) }))
    count = new Set([...files, ...published.map((p) => p.file)]).size
  }
  const failures = findings.filter((f) => f.level === 'fail')
  const warnings = findings.filter((f) => f.level === 'warn')
  for (const f of warnings) console.log(formatFinding(f))
  for (const f of failures) console.error(formatFinding(f))
  const summary = `copy check: ${failures.length} failures, ${warnings.length} warnings in ${count} files (docs/PRINCIPLES.md 11.2, Copy)`
  if (failures.length > 0) {
    console.error(summary)
    process.exit(1)
  }
  console.log(summary)
}

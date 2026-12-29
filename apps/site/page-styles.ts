// What a pre-rendered page's head needs for its first paint to be the finished page: its stylesheets, its fonts, and
// the menu's form for the window.
//
// The stylesheets. The built index.html links the entry's stylesheet alone; a page's own code is loaded on demand, and
// Vite adds its stylesheets from the script. Without them in the head a page paints part unstyled until its script
// runs, and for good where scripts are off. So each page links the stylesheets that hold the
// classes its HTML uses; Vite finds them there and does not add them again.

/** Class names are by-<file>-<name> (vite.config.ts, generateScopedName). */
const FILE_OF = /by-([A-Za-z0-9]+)-[\w-]+/g

/** Which built stylesheet holds each CSS module: the one with most of its classes, since another may name one of them. */
export function stylesheetOwners(sheets: Readonly<Record<string, string>>): ReadonlyMap<string, string> {
  const best = new Map<string, { readonly sheet: string; readonly count: number }>()
  for (const [sheet, css] of Object.entries(sheets)) {
    const classes = new Map<string, Set<string>>()
    for (const [name, file = ''] of css.matchAll(FILE_OF)) classes.set(file, (classes.get(file) ?? new Set<string>()).add(name))
    for (const [file, names] of classes) {
      if (names.size > (best.get(file)?.count ?? 0)) best.set(file, { sheet, count: names.size })
    }
  }
  return new Map([...best].map(([file, { sheet }]) => [file, sheet]))
}

/** What stylesheetOrder reads of a built chunk. */
interface BuiltChunk {
  readonly type: 'chunk'
  readonly isEntry: boolean
  readonly imports: readonly string[]
  readonly dynamicImports: readonly string[]
  readonly viteMetadata?: { readonly importedCss: ReadonlySet<string> }
}

/**
 * The built stylesheets, by file name, in the order their rules are written to apply: those of the code a part imports
 * before its own, whether it is loaded at once or on demand, as Vite adds them. NumberField narrows TextField's box, for
 * one, and that only works when its stylesheet comes later.
 */
export function stylesheetOrder(bundle: Readonly<Record<string, BuiltChunk | { readonly type: 'asset' }>>): readonly string[] {
  const seen = new Set<string>()
  const order = new Set<string>()
  const later: string[] = []
  const visit = (name: string) => {
    const chunk = bundle[name]
    if (chunk?.type !== 'chunk' || seen.has(name)) return
    seen.add(name)
    for (const next of chunk.imports) visit(next)
    for (const css of chunk.viteMetadata?.importedCss ?? []) order.add(css.replace(/^assets\//, ''))
    later.push(...chunk.dynamicImports)
  }
  for (const [name, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isEntry) visit(name)
  // What is loaded on demand arrives after what asks for it.
  for (const name of later) visit(name)
  return [...order]
}

/** The page without its inert parts (divs with nothing to press or read, such as the component index's pictures). */
export function withoutInert(html: string): string {
  let kept = ''
  let rest = html
  for (;;) {
    const start = rest.search(/<div [^>]*\binert=""/)
    if (start < 0) return kept + rest
    kept += rest.slice(0, start)
    rest = rest.slice(start)
    let depth = 0
    let end = -1
    for (const tag of rest.matchAll(/<(\/?)div\b[^>]*>/g)) {
      depth += tag[1] ? -1 : 1
      if (depth === 0) {
        end = tag.index + tag[0].length
        break
      }
    }
    if (end < 0) throw new Error('an inert div is never closed')
    rest = rest.slice(end)
  }
}

/** The built stylesheets that hold the classes the HTML uses. */
function stylesheetsOf(html: string, owners: ReadonlyMap<string, string>): ReadonlySet<string> {
  const files = new Set<string>()
  for (const [, value = ''] of html.matchAll(/\sclass="([^"]*)"/g)) for (const [, file = ''] of value.matchAll(FILE_OF)) files.add(file)
  return new Set([...files].flatMap((file) => owners.get(file) ?? []))
}

/**
 * The page with a link, at the end of its head, to each stylesheet its classes need and it does not link yet, in the
 * order of stylesheetOrder().
 *
 * With `join`, those that only its inert parts need are linked as the one file it names. No script asks for them, and
 * the component index has some 30: as one file its first paint came 0.25 s sooner on a phone's connection (1.6 Mbps,
 * 150 ms), and the page's stylesheets went from 35 to 24 KB compressed.
 */
export function linkStylesheets(html: string, owners: ReadonlyMap<string, string>, order: readonly string[], join?: (sheets: readonly string[]) => string): string {
  const used = stylesheetsOf(html, owners)
  const unplaced = [...used].filter((sheet) => !order.includes(sheet))
  if (unplaced.length) throw new Error(`no built code imports ${unplaced.join(', ')}, so its place among the stylesheets is not known`)
  const needed = order.filter((sheet) => used.has(sheet) && !html.includes(`href="/assets/${sheet}"`))
  const own = join ? stylesheetsOf(withoutInert(html), owners) : new Set(needed)
  const pictures = needed.filter((sheet) => !own.has(sheet))
  const links = [...needed.filter((sheet) => own.has(sheet)), ...(join && pictures.length ? [join(pictures)] : [])]
  return html.replace('</head>', () => `${links.map((sheet) => `  <link rel="stylesheet" crossorigin href="/assets/${sheet}">\n  `).join('')}</head>`)
}

/**
 * The fonts every page's first screen is set in. The browser learns of them only from the stylesheet, so without a
 * preload the text is drawn in a stand-in first and moves when they arrive.
 */
const FONTS = ['SourceSans3-latin', 'Archivo-latin', 'JetBrainsMono-latin']

/** The page with a preload for each of those fonts, before anything else its head asks for. */
export function preloadFonts(html: string, assets: readonly string[]): string {
  const links = FONTS.map((name) => {
    const file = assets.find((f) => f.startsWith(`${name}-`) && f.endsWith('.woff2'))
    if (!file) throw new Error(`no built font ${name} (page-styles.ts, FONTS)`)
    return `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${file}">\n    `
  })
  return html.replace('<title>', () => `${links.join('')}<title>`)
}

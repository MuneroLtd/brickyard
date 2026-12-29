// What the build puts in each pre-rendered page's head (page-styles.ts, used by vite.config.ts prerender).
import { expect, test, vi } from 'vitest'
import { linkStylesheets, preloadFonts, stylesheetOrder, stylesheetOwners, withoutInert } from '../page-styles'

const sheets = {
  'index-a.css': '.by-Shell-frame{color:red}.by-Shell-foot{color:red}',
  'Page-b.css': '.by-Page-main{margin:0}.by-Page-main .by-Fold-panel{display:block}',
  'Fold-c.css': '.by-Fold-root{margin:0}.by-Fold-panel{margin:0}',
  'Table-d.css': '.by-Table-root{margin:0}',
}
const order = ['index-a.css', 'Table-d.css', 'Fold-c.css', 'Page-b.css']
const page = (body: string) => `<html><head>\n    <link rel="stylesheet" crossorigin href="/assets/index-a.css">\n  </head><body>${body}</body></html>`
const linked = (html: string) => [...html.matchAll(/href="\/assets\/([^"]*)"/g)].map((m) => m[1])

test('a stylesheet that only names a class of another file does not own it', () => {
  expect(Object.fromEntries(stylesheetOwners(sheets))).toEqual({ Shell: 'index-a.css', Page: 'Page-b.css', Fold: 'Fold-c.css', Table: 'Table-d.css' })
})

const chunk = (imports: string[], css: string[], more: { isEntry?: boolean; dynamicImports?: string[] } = {}) => ({
  type: 'chunk' as const,
  isEntry: false,
  dynamicImports: [],
  imports,
  viteMetadata: { importedCss: new Set(css.map((f) => `assets/${f}`)) },
  ...more,
})

test("NumberField's stylesheet comes after TextField's, which it overrides, in the order and in the page", () => {
  // TextField's own is in a chunk both share, and both are loaded on demand, as on the built site.
  const built = stylesheetOrder({
    'NumberField.js': chunk(['shared.js', 'react.js'], ['NumberField.css']),
    'index.html': { type: 'asset' },
    'shared.js': chunk(['react.js'], ['TextField.css']),
    'react.js': chunk([], []),
    'index.js': chunk(['react.js'], ['index.css'], { isEntry: true, dynamicImports: ['NumberField.js', 'TextField.js'] }),
    'TextField.js': chunk(['shared.js'], []),
  })
  expect(built).toEqual(['index.css', 'TextField.css', 'NumberField.css'])
  const css = { 'NumberField.css': '.by-NumberField-input{width:7.5rem}', 'TextField.css': '.by-TextField-input{width:100%}' }
  const html = linkStylesheets(page('<input class="by-TextField-input by-NumberField-input">'), stylesheetOwners(css), built)
  expect(linked(html)).toEqual(['index-a.css', 'TextField.css', 'NumberField.css'])
})

test('a part loaded on demand has its stylesheet after that of the part that loads it, and one never loaded has none', () => {
  const built = stylesheetOrder({
    'Drawer.js': chunk([], ['Drawer.css']),
    'Alone.js': chunk([], ['Alone.css']),
    'index.js': chunk([], ['index.css'], { isEntry: true, dynamicImports: ['Drawer.js'] }),
  })
  expect(built).toEqual(['index.css', 'Drawer.css'])
  expect(() => linkStylesheets(page('<i class="by-Alone-root">'), stylesheetOwners({ 'Alone.css': '.by-Alone-root{margin:0}' }), built)).toThrow('Alone.css')
})

test('a page links the stylesheets of the classes it uses, once each, before the end of its head', () => {
  const html = linkStylesheets(page('<div class="by-Shell-frame"><p class="x by-Fold-panel by-Page-main"></p></div>'), stylesheetOwners(sheets), order)
  expect(linked(html)).toEqual(['index-a.css', 'Fold-c.css', 'Page-b.css'])
  expect(html.indexOf('Page-b.css')).toBeLessThan(html.indexOf('</head>'))
})

test('a class name in the text of a page is not a use of it', () => {
  expect(linked(linkStylesheets(page('<code>by-Table-root</code>'), stylesheetOwners(sheets), order))).toEqual(['index-a.css'])
})

test('the stylesheets only an inert picture needs are linked last, as one file, where the page joins them', () => {
  const body = '<p class="by-Page-main"></p><div inert=""><div class="by-Page-main"><i class="by-Table-root"></i></div><i class="by-Fold-root"></i></div>'
  const join = vi.fn(() => 'pictures-d.css')
  expect(linked(linkStylesheets(page(body), stylesheetOwners(sheets), order, join))).toEqual(['index-a.css', 'Page-b.css', 'pictures-d.css'])
  expect(join).toHaveBeenCalledExactlyOnceWith(['Table-d.css', 'Fold-c.css'])
  expect(linked(linkStylesheets(page(body), stylesheetOwners(sheets), order))).toEqual(['index-a.css', 'Table-d.css', 'Fold-c.css', 'Page-b.css'])
})

test('a page without its inert parts keeps everything round them', () => {
  expect(withoutInert('<p>a</p><div class="x" inert=""><div>b</div><div inert="">c</div></div><p>d</p><div inert="">e</div>f')).toBe('<p>a</p><p>d</p>f')
  expect(() => withoutInert('<div inert=""><div></div>')).toThrow('never closed')
})

test('the fonts are asked for first, and one the build lacks fails it', () => {
  const fonts = ['Archivo-latin-x.woff2', 'ArchivoNarrow-latin-x.woff2', 'SourceSans3-latin-x.woff2', 'JetBrainsMono-latin-x.woff2']
  const html = preloadFonts('<head><title>Page</title></head>', fonts)
  expect(linked(html)).toEqual(['SourceSans3-latin-x.woff2', 'Archivo-latin-x.woff2', 'JetBrainsMono-latin-x.woff2'])
  expect(html.indexOf('JetBrainsMono')).toBeLessThan(html.indexOf('<title>'))
  expect(() => preloadFonts(html, fonts.slice(1))).toThrow('Archivo-latin')
})

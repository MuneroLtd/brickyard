// check-visual-audit.mjs [module]: proves the published visual audit (dist/visual-audit/audit.js, the package export
// "@munero/brickyard/visual-audit") works the way a consuming app uses it. Playwright's page.evaluate(fn) sends only
// fn.toString() into the page, so each exported function must run with nothing from its module: no imports, no
// module-level constants, no compiler helpers. Each one is evaluated from its source text alone inside a jsdom page
// (as page.evaluate does) and called; a ReferenceError there is the failure this exists to catch. Runs in npm run build.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMain } from './is-main.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const EXPECTED = ['audit', 'pageOverflow', 'proseTwins']

/**
 * What is wrong with the compiled audit at `file`, one message per problem; an empty list means it passes. A missing
 * export is reported before jsdom loads (about two seconds of the run), so that failure costs only the module's import.
 */
export async function checkVisualAudit(file) {
  const mod = await import(pathToFileURL(file).href)
  const missing = EXPECTED.filter((name) => typeof mod[name] !== 'function')
  if (missing.length) return ['visual audit: ' + path.relative(root, file) + ' does not export ' + missing.join(', ')]

  const { JSDOM } = await import('jsdom')
  // The page carries what each check reads: a hidden="until-found" panel (the hidden test's content-visibility) and a
  // button whose ::after draws its ring (the ring check's pseudo-element reads).
  const dom = new JSDOM('<!doctype html><html><head><style>button{position:relative}button::after{content:"";position:absolute;inset:0}button:focus::after{outline:3px solid #000}</style></head><body><main data-testid="m"><h1>Title</h1><p>Text <a href="#x">link</a></p><button>Save</button><input aria-label="Name"><div hidden="until-found"><span>Found</span></div></main></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true })
  const args = { audit: { roots: ['main'], focus: true, minTarget: 44 }, pageOverflow: undefined, proseTwins: undefined }
  const failures = []
  for (const name of EXPECTED) {
    try {
      // The function's own source, compiled in the page's realm with no access to the module: page.evaluate's contract.
      const fn = dom.window.eval('(' + mod[name].toString() + ')')
      const result = await fn(args[name])
      const ok = name === 'pageOverflow' ? result === null || typeof result === 'string' : Array.isArray(result)
      if (!ok) throw new Error('returned ' + JSON.stringify(result))
    } catch (e) {
      failures.push('visual audit: ' + name + ' does not run from its own source in a page: ' + (e instanceof Error ? e.message : String(e)))
    }
  }
  dom.window.close()
  return failures
}

if (isMain(import.meta.url)) {
  const file = path.resolve(process.argv[2] ?? path.join(root, 'dist/visual-audit/audit.js'))
  const failures = await checkVisualAudit(file)
  for (const f of failures) console.error(f)
  if (failures.length) process.exit(1)
  console.log('visual audit: ' + EXPECTED.join(', ') + ' run from their own source in a page (' + path.relative(root, file) + ')')
}

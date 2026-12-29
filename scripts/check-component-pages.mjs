// check-component-pages.mjs: the built site has a page for every component in index.json, and each page renders every
// one of that component's catalogue states, once, and no other. The states are
// index.json's measured.states, which npm run index:check holds to each src/<Name>/<Name>.catalogue.tsx, so a state
// added to a catalogue without reaching its page, or a page showing a state the catalogue dropped, fails here naming it.
// Each state tile on a page carries data-catalogue-state="<name>" (apps/site/src/pages/ComponentPage.tsx).
//
//   node scripts/check-component-pages.mjs [site-dist] [--index index.json]   (default apps/site/dist, ./index.json)
import fs from 'node:fs'
import path from 'node:path'
import { isMain } from './is-main.mjs'

const root = path.resolve(import.meta.dirname, '..')

const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/**
 * @param {string} dist the built site folder
 * @param {{ components: { name: string, measured: { states: { name: string }[] } }[] }} index
 * @returns {string[]} the problems, each naming its page
 */
export function checkComponentPages(dist, index) {
  const problems = []
  for (const c of index.components) {
    const slug = c.name.toLowerCase()
    const where = `/components/${slug}/`
    const file = path.join(dist, 'components', slug, 'index.html')
    if (!fs.existsSync(file)) {
      problems.push(`${where}: no page (components/${slug}/index.html)`)
      continue
    }
    const html = fs.readFileSync(file, 'utf8')
    const shown = [...html.matchAll(/data-catalogue-state="([^"]*)"/g)].map((m) => unescape(m[1] ?? ''))
    const wanted = c.measured.states.map((s) => s.name)
    for (const name of wanted) if (!shown.includes(name)) problems.push(`${where}: no state "${name}" (${c.name}.catalogue.tsx has it)`)
    for (const name of new Set(shown)) {
      if (!wanted.includes(name)) problems.push(`${where}: state "${name}" is not in ${c.name}.catalogue.tsx`)
      const times = shown.filter((s) => s === name).length
      if (times > 1) problems.push(`${where}: state "${name}" is shown ${times} times`)
    }
  }
  return problems
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--index')
  const indexFile = at >= 0 ? args[at + 1] : path.join(root, 'index.json')
  const dist = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)) ?? path.join(root, 'apps/site/dist')
  if (indexFile === undefined) {
    console.error('check-component-pages: --index needs a file')
    process.exit(2)
  }
  const problems = checkComponentPages(dist, JSON.parse(fs.readFileSync(indexFile, 'utf8')))
  if (problems.length) {
    console.error(`check-component-pages: ${problems.length} problem${problems.length === 1 ? '' : 's'} in ${dist}`)
    for (const p of problems) console.error(`  ${p}`)
    process.exit(1)
  }
  console.log(`check-component-pages: every component page shows every catalogue state (${dist})`)
}

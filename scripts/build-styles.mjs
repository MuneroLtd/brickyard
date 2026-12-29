#!/usr/bin/env node
// build-styles.mjs: writes dist/styles.css (layers, fonts, theme, reset, test mode) with its @imports inlined, and
// copies the fonts beside it as files (Vite's library mode would inline them as base64: 150 kB of CSS).
// Also writes dist/themes/<id>.css for every theme, so an app can swap the theme without the base.
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const styles = path.join(root, 'src', 'styles')
const dist = path.join(root, 'dist')

function inline(file, seen = new Set()) {
  if (seen.has(file)) return ''
  seen.add(file)
  const css = fs.readFileSync(file, 'utf8')
  return css.replace(/@import\s+'([^']+)';/g, (_, rel) => {
    const target = path.join(path.dirname(file), rel)
    let body = inline(target, seen)
    // Font URLs are relative to the imported file; rebase them onto dist/.
    const relDir = path.relative(styles, path.dirname(target))
    if (relDir) body = body.replace(/url\(\.\/([^)]+)\)/g, `url(./${relDir}/$1)`)
    return body
  })
}

fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true })
fs.writeFileSync(path.join(dist, 'styles.css'), inline(path.join(styles, 'base.css')))
for (const f of fs.readdirSync(path.join(styles, 'fonts'))) {
  if (/\.(woff2|txt)$/.test(f)) fs.copyFileSync(path.join(styles, 'fonts', f), path.join(dist, 'fonts', f))
}
fs.mkdirSync(path.join(dist, 'themes'), { recursive: true })
for (const f of fs.readdirSync(styles).filter((n) => /^theme-.+\.css$/.test(n))) {
  fs.copyFileSync(path.join(styles, f), path.join(dist, 'themes', f.replace(/^theme-/, '')))
}
console.log(`wrote dist/styles.css (${fs.statSync(path.join(dist, 'styles.css')).size} bytes), fonts and themes`)

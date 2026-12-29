// What a page pays for a list it shows. The lists take their failure from the app (`error`, a LoadFailure), so none of them
// may import EmptyState or Button by itself, however far down: that once made Table eight times larger to download.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '..')

/** Every module a file loads at run time, itself included, by its path under src. */
function loads(file: string, seen = new Set<string>()): Set<string> {
  const found = [file, `${file}.tsx`, `${file}.ts`, path.join(file, 'index.ts')].find((f) => /\.tsx?$/.test(f) && fs.existsSync(f))
  if (found === undefined || seen.has(path.relative(SRC, found))) return seen
  seen.add(path.relative(SRC, found))
  for (const [, types, names, from] of fs.readFileSync(found, 'utf8').matchAll(/^(?:import|export)\s+(type\s)?([^'"]*?)from '(\.[^']*)'/gm)) {
    const onlyTypes = types !== undefined || /^\{(\s*type\s[^,}]*,?)+\s*\}\s*$/.test(names ?? '')
    if (!onlyTypes && !(from ?? '').endsWith('.css')) loads(path.resolve(path.dirname(found), from ?? ''), seen)
  }
  return seen
}

describe('what a list loads', () => {
  it.each(['Table', 'StepList', 'RowList', 'ChapterList'])('%s: neither EmptyState nor Button', (name) => {
    const all = [...loads(path.join(SRC, name, name))]
    expect(all).toContain('internal/FailureSlot.tsx')
    expect(all.filter((f) => /^(EmptyState|Button)\//.test(f))).toEqual([])
  })

  it('the walk sees an import through another module', () => {
    expect([...loads(path.join(SRC, 'Widget', 'Widget'))]).toContain('Button/Button.tsx')
  })
})

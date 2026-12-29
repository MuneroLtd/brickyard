// @vitest-environment node
// Brickyard checks a form with whatever schema the app brings. Zod and Valibot are here to test with: no module that ships may
// import one, and package.json may name them for development only.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const VALIDATOR = /from '(zod|valibot|arktype|@standard-schema\/spec)[/']/
const root = path.resolve(import.meta.dirname, '../..')

/** Every module of the package: not its tests, nor the catalogue states. */
function modules(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'test' ? [] : modules(file)
    return /\.tsx?$/.test(entry.name) && !/\.(test|catalogue)\.tsx?$/.test(entry.name) ? [file] : []
  })
}

describe('formSchema and the validators', () => {
  it('no module of the package imports one', () => {
    const files = modules(path.join(root, 'src'))
    expect(files.length).toBeGreaterThan(100)
    expect(files.filter((file) => VALIDATOR.test(fs.readFileSync(file, 'utf8')))).toEqual([])
    expect(VALIDATOR.test(fs.readFileSync(path.join(import.meta.dirname, 'formSchema.test.tsx'), 'utf8')), 'the check finds an import').toBe(true)
  })

  it('they are development dependencies, at an exact version', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as Record<string, Readonly<Record<string, string>> | undefined>
    for (const name of ['zod', 'valibot']) {
      expect(manifest.devDependencies?.[name]).toMatch(/^\d+\.\d+\.\d+$/)
      expect(manifest.dependencies?.[name]).toBeUndefined()
      expect(manifest.peerDependencies?.[name]).toBeUndefined()
    }
  })
})

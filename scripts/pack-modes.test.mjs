import { chmodSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setPackModes } from './pack-modes.mjs'

describe('setPackModes', () => {
  let root
  const put = (file, mode) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), 'x')
    chmodSync(join(root, file), mode)
  }
  const mode = (file) => (statSync(join(root, file)).mode & 0o777).toString(8)
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'pack-modes-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('gives shipped files one mode, whatever the umask they were written under, and leaves the rest', () => {
    for (const file of ['package.json', 'README.md', 'LICENSE', 'dist/index.js', 'src/Button/README.md', 'one.json']) put(file, 0o600)
    put('dist/shared.js', 0o664)
    put('dist/cli.mjs', 0o700)
    put('private/key', 0o600)
    setPackModes(root, ['dist', 'src', 'one.json', 'absent'])
    for (const file of ['package.json', 'README.md', 'LICENSE', 'dist/index.js', 'src/Button/README.md', 'one.json', 'dist/shared.js']) expect([file, mode(file)]).toEqual([file, '644'])
    expect(mode('dist/cli.mjs')).toBe('755')
    expect(mode('private/key')).toBe('600')
  })

  it('refuses a pattern, which it would not follow', () => {
    expect(() => setPackModes(root, ['dist', 'src/*/README.md'])).toThrow('src/*/README.md: name files and folders')
  })
})

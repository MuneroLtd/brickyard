// @vitest-environment node
// What package.json promises an app and the release, checked offline in npm run check. Brickyard's peer dependencies
// are react and react-dom only: an optional peer of the runtime package makes npm count an app's copy of that package,
// and everything it reaches, as production (0.6.0 did this with eslint, vitest and user-event; docs/OVERVIEW.md -> What the
// Node-side subpaths run inside). The check that proves it in a real install, npm run consumer:check, installs from
// npm's public registry, so the apps publish receiver runs it for each release tag, after npm run check and before
// release.mjs publish-tag, and npm run check never does. A release is only a pushed tag, so package.json has no release script.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

/** What is wrong with a package.json's peers, as a list; empty when react and react-dom are the only ones. */
function peerProblems(manifest) {
  const problems = []
  const extra = Object.keys(manifest.peerDependencies ?? {}).filter((name) => name !== 'react' && name !== 'react-dom')
  if (extra.length > 0) problems.push('peers beyond react and react-dom: ' + extra.join(', '))
  if (manifest.peerDependenciesMeta !== undefined) problems.push('peerDependenciesMeta: ' + Object.keys(manifest.peerDependenciesMeta).join(', '))
  return problems
}

/** The npm scripts a script runs, in order: each `npm run <name>` in it. */
function runs(script) {
  return [...(script ?? '').matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1])
}

describe('package.json', () => {
  it('names react and react-dom as its only peers, with no peerDependenciesMeta', () => {
    expect(peerProblems(pkg)).toEqual([])
    expect(Object.keys(pkg.peerDependencies).sort()).toEqual(['react', 'react-dom'])
  })

  it("refuses 0.6.0's peers, the shape that made an app's dev tools production", () => {
    const v060 = {
      peerDependencies: { '@testing-library/react': '^16.3.0', react: '^19.0.0', 'react-dom': '^19.0.0', eslint: '>=9.10.0', '@testing-library/user-event': '^14.5.0', typescript: '>=5.0.0', vitest: '>=3.2.0' },
      peerDependenciesMeta: { '@testing-library/react': { optional: true }, eslint: { optional: true }, '@testing-library/user-event': { optional: true }, typescript: { optional: true }, vitest: { optional: true } },
    }
    expect(peerProblems(v060)).toEqual([
      'peers beyond react and react-dom: @testing-library/react, eslint, @testing-library/user-event, typescript, vitest',
      'peerDependenciesMeta: @testing-library/react, eslint, @testing-library/user-event, typescript, vitest',
    ])
  })

  it('depends on React Aria and its date library only, the date library in the range React Aria asks for', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@internationalized/date', 'react-aria-components'])
    const aria = JSON.parse(fs.readFileSync(new URL('../node_modules/react-aria-components/package.json', import.meta.url), 'utf8'))
    expect(pkg.dependencies['react-aria-components']).toBe(aria.version)
    expect(pkg.dependencies['@internationalized/date']).toBe(aria.dependencies['@internationalized/date'])
  })

  it('keeps npm run check offline: it does not run consumer:check, which installs from the public registry', () => {
    expect(runs(pkg.scripts.check)).not.toContain('consumer:check')
  })

  it('keeps consumer:check as its own script, the one the publish receiver runs before publish-tag', () => {
    expect(pkg.scripts['consumer:check']).toBe('node scripts/check-consumer-lock.mjs')
  })

  it('has no release script: a release is a pushed v* tag, published by the apps receiver, never a local publish', () => {
    expect(pkg.scripts.release).toBeUndefined()
    const localPublish = Object.entries(pkg.scripts).filter(([, script]) => /release\.mjs(?! publish-tag| forgejo-release)|npm publish/.test(script))
    expect(localPublish).toEqual([])
  })

  it('names no registry: package.json ships, and the private registry comes from the environment (scripts/registry.mjs)', async () => {
    const { registryUrl } = await import('./registry.mjs')
    expect(pkg.publishConfig).toBeUndefined()
    expect(JSON.stringify(pkg)).not.toMatch(/api\/packages/)
    expect(registryUrl({ MUNERO_NPM_REGISTRY: 'https://registry.example.test/npm/' })).toBe('https://registry.example.test/npm/')
    for (const bad of [undefined, '', 'http://registry.example.test/npm/', 'https://registry.example.test/npm', ['https://u', 'p@registry.example.test/npm/'].join(':')])
      expect(() => registryUrl({ MUNERO_NPM_REGISTRY: bad }), String(bad)).toThrow(/MUNERO_NPM_REGISTRY/)
    expect(pkg.repository.url).toBe('git+https://github.com/MuneroLtd/brickyard.git')
  })

  it('ships docs by name: no directory and no exclusion, so no internal doc is ever named or packed', () => {
    const docs = pkg.files.filter((f) => f.replace(/^!/, '').startsWith('docs'))
    expect(docs.every((f) => /^docs\/[A-Z]+\.md$/.test(f))).toBe(true)
    expect(pkg.files.filter((f) => f.startsWith('!'))).toEqual([])
  })
})

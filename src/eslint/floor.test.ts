// @vitest-environment node
// The lint plugin checks the ESLint it runs with when it loads: below the floor (9.10.0, the first ESLint to ship its
// own types, which the plugin's types are written against) it refuses with an error that names the floor and how to
// install it, since Brickyard no longer declares ESLint as a peer for npm to check (an optional peer made every app's
// ESLint count as production). ESLint gives a plugin no handle on the running instance (a rule's context holds cwd,
// filename, physicalFilename, sourceCode, languageOptions and settings: lib/linter/file-context.js, ESLint 10.16.0),
// so it reads the ESLint the app resolves first (process.cwd(), where the ESLint that runs it is installed), then the
// one beside Brickyard. Found nowhere, it warns once and runs. Versions are faked where Node finds them
// (src/test/peers.ts).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appInstalledAt, installedAt, installPeers, restorePeers, repoRoot } from '../test/peers'

afterEach(() => {
  restorePeers()
  vi.restoreAllMocks()
})

const INSTALL = 'npm install --save-dev "eslint@>=9.10.0"'

describe('the lint plugin, loaded with an ESLint', () => {
  it('older than 9.10.0, refuses to load, naming the floor', async () => {
    installPeers({ eslint: '9.9.0' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/eslint needs eslint >=9.10.0 (found 9.9.0 in ' + installedAt('eslint') + '). Install it as a devDependency of your app: ' + INSTALL,
    )
  })

  it("older than 9.10.0 in the app, refuses to load, though a newer one sits beside Brickyard: the app's runs it", async () => {
    installPeers({}, { eslint: '9.9.0' })
    await expect(import('./index')).rejects.toThrow('@munero/brickyard/eslint needs eslint >=9.10.0 (found 9.9.0 in ' + appInstalledAt('eslint') + ').')
  })

  it("at 9.10.0 or later in the app and found nowhere beside Brickyard (an isolated layout), loads without a warning", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    installPeers({ eslint: null }, { eslint: '10.0.0' })
    expect((await import('./index')).default.meta.namespace).toBe('brickyard')
    expect(warn).not.toHaveBeenCalled()
  })

  it('that cannot be found, loads and warns once, naming the floor and where it looked', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    installPeers({ eslint: null })
    expect((await import('./index')).default.meta.namespace).toBe('brickyard')
    vi.resetModules()
    expect((await import('./index')).default.meta.namespace).toBe('brickyard')
    expect(warn.mock.calls).toEqual([
      [
        '@munero/brickyard/eslint cannot check eslint >=9.10.0: it is in no node_modules folder above ' + repoRoot + ' or ' + repoRoot + '/src/eslint. It runs on; if it is older, install a newer one as a devDependency of your app: ' + INSTALL,
      ],
    ])
  })

  it('at 9.10.0 or later, loads', async () => {
    installPeers({ eslint: '9.10.0' })
    const plugin = (await import('./index')).default
    expect(plugin.meta.namespace).toBe('brickyard')
    installPeers({ eslint: '10.0.0' })
    expect((await import('./index')).default.meta.namespace).toBe('brickyard')
  })
})

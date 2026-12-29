// The component index kit checks the Testing Library and TypeScript beside it when it loads: @testing-library/react
// ^16.3.0 (it renders each catalogue state with React 19) and TypeScript 5.0.0 or later (it reads props with the
// compiler API). Below either it refuses with an error naming each floor and how to install it, since Brickyard no
// longer declares them as peers for npm to check (an optional peer made every app's Testing Library and TypeScript
// count as production). The installed versions are faked where Node finds them (src/test/peers.ts).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appInstalledAt, installedAt, installPeers, restorePeers, repoRoot } from '../test/peers'

afterEach(() => {
  restorePeers()
  vi.restoreAllMocks()
})

describe('the component index kit, loaded beside', () => {
  it('a Testing Library for React older than 16.3.0, refuses to load, naming the floor', async () => {
    installPeers({ '@testing-library/react': '16.2.0', typescript: '6.0.3' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/component-index needs @testing-library/react ^16.3.0 (found 16.2.0 in ' + installedAt('@testing-library/react') + '). Install it as a devDependency of your app: npm install --save-dev "@testing-library/react@^16.3.0"',
    )
  })

  it('a TypeScript older than 5.0.0, refuses to load, naming the floor', async () => {
    installPeers({ '@testing-library/react': '16.3.0', typescript: '4.9.5' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/component-index needs typescript >=5.0.0 (found 4.9.5 in ' + installedAt('typescript') + '). Install it as a devDependency of your app: npm install --save-dev "typescript@>=5.0.0"',
    )
  })

  it('Testing Library 16.3.0 and TypeScript 5.0.0 or later, loads', async () => {
    installPeers({ '@testing-library/react': '16.3.0', typescript: '5.0.0' })
    expect(typeof (await import('./index')).measureCatalogues).toBe('function')
  })

  it('a TypeScript older than 5.0.0 in the app and none beside Brickyard, refuses to load, naming the floor', async () => {
    installPeers({ typescript: null }, { typescript: '4.9.5' })
    await expect(import('./index')).rejects.toThrow('@munero/brickyard/component-index needs typescript >=5.0.0 (found 4.9.5 in ' + appInstalledAt('typescript') + ').')
  })

  it('neither found, loads and warns once, naming both floors', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    installPeers({ '@testing-library/react': null, typescript: null })
    expect(typeof (await import('./index')).measureCatalogues).toBe('function')
    expect(warn.mock.calls).toEqual([
      [
        '@munero/brickyard/component-index cannot check @testing-library/react ^16.3.0 and typescript >=5.0.0: they are in no node_modules folder above ' + repoRoot + '/src/component-index or ' + repoRoot + '. It runs on; if one is older, install a newer one as a devDependency of your app: npm install --save-dev "@testing-library/react@^16.3.0" "typescript@>=5.0.0"',
      ],
    ])
  })
})

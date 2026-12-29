// @vitest-environment node
// The test kit checks the Vitest and user-event beside it when it loads: Vitest 3.2.0 or later (the first to abort a
// test's signal when it times out, which stops its users) and user-event ^14.5.0 (the first to export the Options and
// UserEvent types the kit's are built on). Below either it refuses with an error naming each floor and how to install
// it, since Brickyard no longer declares them as peers for npm to check (an optional peer made every app's Vitest and
// user-event count as production). The installed versions are faked where Node finds them (src/test/peers.ts).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appInstalledAt, installedAt, installPeers, restorePeers, repoRoot } from '../test/peers'

afterEach(() => {
  restorePeers()
  vi.restoreAllMocks()
})

const VITEST = 'vitest >=3.2.0'
const USER_EVENT = '@testing-library/user-event ^14.5.0'

describe('the test kit, loaded beside', () => {
  it('a user-event older than 14.5.0, refuses to load, naming the floor', async () => {
    installPeers({ vitest: '3.2.0', '@testing-library/user-event': '14.4.3' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/test-kit needs ' + USER_EVENT + ' (found 14.4.3 in ' + installedAt('@testing-library/user-event') + '). Install it as a devDependency of your app: npm install --save-dev "@testing-library/user-event@^14.5.0"',
    )
  })

  it('a user-event 15, refuses to load: the floor is ^14.5.0', async () => {
    installPeers({ vitest: '4.1.12', '@testing-library/user-event': '15.0.0' })
    await expect(import('./index')).rejects.toThrow('(found 15.0.0 in ')
  })

  it('a Vitest older than 3.2.0, refuses to load, naming the floor', async () => {
    installPeers({ vitest: '3.1.4', '@testing-library/user-event': '14.6.1' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/test-kit needs ' + VITEST + ' (found 3.1.4 in ' + installedAt('vitest') + '). Install it as a devDependency of your app: npm install --save-dev "vitest@>=3.2.0"',
    )
  })

  it('both below their floors, names both in one error', async () => {
    installPeers({ vitest: '3.1.4', '@testing-library/user-event': '14.4.3' })
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/test-kit needs ' + VITEST + ' (found 3.1.4 in ' + installedAt('vitest') + ') and ' + USER_EVENT + ' (found 14.4.3 in ' + installedAt('@testing-library/user-event') + '). Install them as devDependencies of your app: npm install --save-dev "vitest@>=3.2.0" "@testing-library/user-event@^14.5.0"',
    )
  })

  it('Vitest 3.2.0 and user-event 14.5.0 or later, loads', async () => {
    installPeers({ vitest: '3.2.0', '@testing-library/user-event': '14.5.0' })
    expect(typeof (await import('./index')).setupUser).toBe('function')
  })

  it("a user-event older than 14.5.0 in the app and none beside Brickyard, refuses to load, naming the app's", async () => {
    installPeers({ '@testing-library/user-event': null }, { '@testing-library/user-event': '14.4.3' })
    await expect(import('./index')).rejects.toThrow('@munero/brickyard/test-kit needs ' + USER_EVENT + ' (found 14.4.3 in ' + appInstalledAt('@testing-library/user-event') + ').')
  })

  it('an older user-event in the app but a newer one beside Brickyard, loads: the kit imports the one beside it', async () => {
    installPeers({ '@testing-library/user-event': '14.6.1' }, { '@testing-library/user-event': '14.4.3' })
    expect(typeof (await import('./index')).setupUser).toBe('function')
  })

  it("no Vitest or user-event it can find, loads; it checks user-event by its API and warns once that it cannot check Vitest's version", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    installPeers({ vitest: null, '@testing-library/user-event': null })
    expect(typeof (await import('./index')).setupUser).toBe('function')
    vi.resetModules()
    await import('./index')
    expect(warn.mock.calls).toEqual([
      [
        '@munero/brickyard/test-kit cannot check vitest >=3.2.0: it is in no node_modules folder above ' + repoRoot + '/src/test-kit or ' + repoRoot + '. It runs on; if it is older, install a newer one as a devDependency of your app: npm install --save-dev "vitest@>=3.2.0"',
      ],
    ])
  })
})

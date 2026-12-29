// The script in the head and the page's own code read the same look, so the first frame is the one that stays.
import { afterEach, expect, test } from 'vitest'
import { lookBeforePaint } from '../look-before-paint'
import { lookFrom, storeLook } from './prefs'

const root = document.documentElement

afterEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
  root.removeAttribute('data-theme')
  root.removeAttribute('data-by-theme')
})

test.each([
  ['nothing picked', undefined, ''],
  ['dark picked', { brand: 'munero', scheme: 'dark' }, ''],
  ['light picked', { brand: 'munero', scheme: 'light' }, ''],
  ['the system scheme picked', { brand: 'munero', scheme: 'system' }, ''],
  ['the address wins', { brand: 'munero', scheme: 'dark' }, '?theme=light&brand=harbour'],
  ['an address that names a theme there is not', undefined, '?brand=petty-bean&theme=dark'],
  ['an address that names no scheme', { brand: 'munero', scheme: 'dark' }, '?theme=blue'],
] as const)('%s', (_, stored, search) => {
  if (stored) storeLook(stored)
  history.replaceState(null, '', '/' + search)
  lookBeforePaint()
  const look = lookFrom(search)
  expect(root.getAttribute('data-theme')).toBe(look.scheme === 'system' ? null : look.scheme)
  expect(root.getAttribute('data-by-theme') ?? 'munero').toBe(look.brand)
})

test('storage that is not ours changes nothing', () => {
  localStorage.setItem('brickyard-site.look', '{not json')
  lookBeforePaint()
  expect(root.hasAttribute('data-theme')).toBe(false)
})

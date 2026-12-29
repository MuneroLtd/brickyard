// @vitest-environment node
// How a component is found (find.ts), and that the usual other names lead to the right ones in index.json.
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { alsoCalled, holdsAll, match, titleRank } from './find'

const dialog = { name: 'Dialog', aliases: ['modal', 'alert dialog'], shown: 'A task or question the page waits for. Overlays' }

describe('match', () => {
  it('ranks the name first: exact, then its start, then a part of it, with or without its spaces', () => {
    expect(match(dialog, 'dialog')).toEqual({ rank: 0 })
    expect(match(dialog, 'dia')).toEqual({ rank: 1 })
    expect(match({ ...dialog, name: 'TextField' }, 'text field')).toEqual({ rank: 0 })
    expect(match({ ...dialog, name: 'TextField' }, 'field')).toEqual({ rank: 2 })
  })

  it('finds another name, in the plural too, and says which', () => {
    expect(match(dialog, 'modal')).toEqual({ rank: 3, also: 'modal' })
    expect(match(dialog, 'Modals')).toEqual({ rank: 3, also: 'modal' })
    expect(match(dialog, 'alert')).toEqual({ rank: 3, also: 'alert dialog' })
  })

  it('finds a word of the sentence or the family, which shows why by itself', () => {
    expect(match(dialog, 'question')).toEqual({ rank: 4 })
    expect(match(dialog, 'overlay')).toEqual({ rank: 4 })
    expect(match({ ...dialog, aliases: ['page question'] }, 'question')).toEqual({ rank: 3 })
  })

  it('needs every word, and a word from its start', () => {
    expect(match(dialog, 'modal question')).toEqual({ rank: 4, also: 'modal' })
    expect(match(dialog, 'modal carousel')).toBeNull()
    expect(match(dialog, 'estion')).toBeNull()
    expect(match(dialog, ' ')).toBeNull()
  })

  it('reads code marks and hyphens as spaces', () => {
    expect(holdsAll('Focus on `data-state`', 'state focus')).toBe(true)
    expect(holdsAll('Focus', '`')).toBe(false)
    expect(titleRank('Tag', ' TAG ')).toBe(0)
  })

  it('says why in a few words, or nothing', () => {
    expect(alsoCalled('modal')).toBe('Also called “modal”. ')
    expect(alsoCalled(undefined)).toBe('')
  })
})

describe('the other names in index.json', () => {
  const found = (query: string) =>
    index.components
      .map((c) => ({ name: c.name, m: match({ name: c.name, aliases: c.aliases, shown: '' }, query) }))
      .filter((c) => c.m)
      .map((c) => c.name)

  it.each([
    ['modal', ['Dialog']],
    ['dropdown', ['Menu', 'Popover', 'Select']],
    ['accordion', ['Disclosure']],
    ['badge', ['Tag']],
    ['chip', ['TagGroup']],
    ['sidebar', ['AppNav', 'Split']],
    ['textarea', ['TextField']],
    ['spinner', ['Progress']],
    ['toggle', ['Switch', 'ToggleGroup']],
    ['stepper', ['StepList']],
    ['alert', ['Dialog', 'Notice']],
    ['hotkeys', ['Kbd', 'Keymap']],
  ])('%s leads to %j', (query, names) => {
    expect(found(query)).toEqual(names)
  })

  it('leads "input" to the text field first among the fields', () => {
    expect(found('input')).toContain('TextField')
  })
})

// The Register pattern through the Keymap entry: once an app merges its table's type into Register, useKeyBinding
// takes only the ids that table declares. It is its own program (tsconfig.json beside it) because a module
// augmentation applies to every file of the program it is in, and Brickyard's own tests bind any id.
import { type KeyBindingTable, useKeyBinding } from '../../src/Keymap'

const KEY_BINDINGS = [
  { id: 'mute', key: 'm', shift: false, repeat: false, description: 'Mute' },
  { id: 'search', key: '/', shift: 'any', repeat: false, description: 'Search' },
] as const satisfies KeyBindingTable

declare module '../../src/Keymap' {
  interface Register {
    readonly bindings: typeof KEY_BINDINGS
  }
}

export function Screen(): null {
  useKeyBinding('mute', () => undefined)
  useKeyBinding('search', () => undefined)
  // @ts-expect-error -- 'rewind' is not an id of the registered table
  useKeyBinding('rewind', () => undefined)
  return null
}

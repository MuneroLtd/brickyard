import type { KeyBindingTable } from '@munero/brickyard/Keymap'

// "/" opens search from any page (SiteActions.tsx, which binds it only while the visitor has it on); 'any' Shift, for
// layouts that type "/" with Shift.
export const KEYS = [{ id: 'search', key: '/', shift: 'any', repeat: false, description: 'Open search' }] as const satisfies KeyBindingTable

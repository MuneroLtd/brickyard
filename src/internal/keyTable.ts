'use client'
// The app's binding table, as KeymapProvider was given it: for a component that shows a binding's keys (CommandPalette),
// so an app writes a shortcut once.
import { createContext } from 'react'
import type { KeyBindingTable } from '../Keymap/engine'

export const KeyTableContext = createContext<KeyBindingTable | null>(null)

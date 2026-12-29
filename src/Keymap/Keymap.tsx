'use client'
// Key layers in React: the provider an app installs once around its screens with its binding table, the hook a
// component registers a binding's handler with, and the layer an overlay opens so Esc reaches it first. Dialog, Drawer
// and Popover open their own layer while they are open, so an app never wraps overlay content in EscapeLayer. Without
// a KeymapProvider every hook here does nothing, so components work in an app that has no key bindings. The rules
// themselves live in engine.ts.
import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { KeyTableContext } from '../internal/keyTable'
import { type BindingId, createKeymap, type KeyBindingTable, type KeyHandler, type Keymap } from './engine'

const KeymapContext = createContext<Keymap | null>(null)

/** How deep the nearest layer is; 0 on the page itself. Portals keep it, since they keep context. */
const LayerDepthContext = createContext(0)

export interface KeymapProviderProps {
  /**
   * The app's binding table. Keep it stable (a module constant, or memoised); another table replaces this one, which is
   * how an app lets people turn off or remap single-character shortcuts (WCAG 2.1.4).
   */
  readonly bindings: KeyBindingTable
  /** The part of the app the shortcuts work in. */
  readonly children?: ReactNode
}

/** Listens for the app's key bindings on the document while it is mounted. Install it once, around every screen. */
export function KeymapProvider({ bindings, children }: KeymapProviderProps) {
  const keymap = useMemo(() => createKeymap(bindings), [bindings])
  useEffect(() => keymap.attach(document), [keymap])
  return (
    <KeymapContext value={keymap}>
      <KeyTableContext value={bindings}>{children}</KeyTableContext>
    </KeymapContext>
  )
}

/** The latest value, readable from an effect's callback without re-running the effect. */
function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value)
  useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

export interface KeyBindingOptions {
  /** False unregisters the handler until it is true again. @default true */
  readonly enabled?: boolean
}

/**
 * Registers what a binding of the app's table does while the calling component is mounted. The handler may change on
 * every render; the latest one runs. The component that registered a binding last wins it. Outside a KeymapProvider it
 * does nothing.
 */
export function useKeyBinding(id: BindingId, handler: KeyHandler, options?: KeyBindingOptions): void {
  const keymap = useContext(KeymapContext)
  const enabled = options?.enabled ?? true
  const latest = useLatest(handler)
  useEffect(() => {
    if (keymap === null || !enabled) return undefined
    return keymap.bind(id, (event) => {
      latest.current(event)
    })
  }, [keymap, id, enabled, latest])
}

export interface EscapeLayerProps {
  /** Closes the layer: called for Esc while this layer is the top-most open one. */
  readonly onEscape: () => void
  /** Whether the layer is open. Keep it mounted and pass false while it animates out. @default true */
  readonly active?: boolean
  /**
   * Whether the page behind is inert while the layer is open, so no binding but Esc fires. A non-modal panel passes
   * false and leaves the page's keys working. @default true
   */
  readonly modal?: boolean
  /** The content of the layer. */
  readonly children?: ReactNode
}

/**
 * A layer Esc reaches before anything beneath it: the layer nested deepest inside other layers is top-most, then the
 * one opened last. Outside a KeymapProvider it only renders its children.
 */
export function EscapeLayer({ onEscape, active = true, modal = true, children }: EscapeLayerProps) {
  const keymap = useContext(KeymapContext)
  const depth = useContext(LayerDepthContext) + 1
  const latest = useLatest(onEscape)
  useEffect(() => {
    if (keymap === null || !active) return undefined
    return keymap.openLayer({
      depth,
      modal,
      onEscape: () => {
        latest.current()
      },
    })
  }, [keymap, depth, modal, active, latest])
  return <LayerDepthContext value={depth}>{children}</LayerDepthContext>
}

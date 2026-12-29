# Keymap

The app's keyboard shortcuts from one table. They wait while a person types or an overlay is open.

Status: stable, added in 0.5.0.

## When to use
- An app with keyboard shortcuts: install `KeymapProvider` once around every screen with the app's table, and register each binding's handler with `useKeyBinding` in the component that owns it.
- Type the ids: beside the table, `declare module '@munero/brickyard/Keymap' { interface Register { readonly bindings: typeof KEY_BINDINGS } }`, and `useKeyBinding` takes only the ids the table declares.
- A panel of the app's own (not a Brickyard overlay) that Esc should close first: wrap it in `EscapeLayer`; `modal={false}` leaves the page's keys working.
- Show the keys in help text with `Kbd`, from the same table (each binding has a `description`).

## When not to
- Esc to close a Brickyard overlay: each opens its own layer while it is open, so it needs no EscapeLayer: use Dialog, Drawer or Popover as they are.
- Keys that act on one focused control, such as arrows in a list or Enter on a button: use the control itself (React Aria handles its keys).

## Example
```tsx
import { Kbd } from '@munero/brickyard/Kbd'
import { KeymapProvider, type KeyBindingTable, useKeyBinding } from '@munero/brickyard/Keymap'

export const KEY_BINDINGS = [
  {
    id: 'mute',
    key: 'm',
    shift: false,
    repeat: false,
    description: 'Mute',
  },
] as const satisfies KeyBindingTable

declare module '@munero/brickyard/Keymap' {
  interface Register {
    readonly bindings: typeof KEY_BINDINGS
  }
}

<KeymapProvider bindings={KEY_BINDINGS}>
  <p>
    <Kbd keys="m" /> mutes, wherever you
    are in the app.
  </p>
</KeymapProvider>

useKeyBinding('mute', () => {
  player.toggleMute()
})
```

Yours to write:
- `player`: `{ toggleMute: () => void }`

## Props: KeymapProviderProps
- `bindings`: `KeyBindingTable`, required. The app's binding table. Keep it stable (a module constant, or memoised); another table replaces this one, which is how an app lets people turn off or remap single-character shortcuts (WCAG 2.1.4).
- `children`: `ReactNode`. The part of the app the shortcuts work in.

## Props: EscapeLayerProps
- `onEscape`: `() => void`, required. Closes the layer: called for Esc while this layer is the top-most open one.
- `active`: `boolean`, default `true`. Whether the layer is open. Keep it mounted and pass false while it animates out.
- `modal`: `boolean`, default `true`. Whether the page behind is inert while the layer is open, so no binding but Esc fires. A non-modal panel passes false and leaves the page's keys working.
- `children`: `ReactNode`. The content of the layer.

## Types
- `KeyBindingTable = KeyBinding[]`
- `KeyBinding = { id: string; key: string; shift: boolean | 'any'; repeat: boolean; description: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: no element of its own; one keydown listener on the document while the provider is mounted

```ts
await page.keyboard.press('m')
await expect(page.getByTestId('player.status')).toHaveText('Muted.')
await page.getByRole('button', { name: 'Account' }).click()
await page.keyboard.press('m') // an open overlay holds the page's bindings
await page.keyboard.press('Escape') // closes the overlay, not the page
await expect(page.getByTestId('player.status')).toHaveText('Muted.')
```

## States
`data-state` on the root: (none: renders no element of its own; EscapeLayer renders only its children).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Esc goes to the top-most open layer whether or not the table binds Esc: the layer nested deepest, then the one opened last. With no layer open, the table's own Esc binding (if any) gets it.
- The component that registered a binding last wins it, and the one before takes over again when it unmounts, so an open panel can take a key from its screen.
- A key that reaches a handler is claimed (preventDefault); a binding nobody registered leaves the key alone.

Keyboard, roles and accessibility: [the full page](../src/Keymap/README.md), also at https://brickyard.munero.co.uk/components/keymap/.

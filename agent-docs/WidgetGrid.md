# WidgetGrid

A dashboard its users can rearrange: they add, remove, move and resize widgets, by pointer or keyboard.

Status: stable, added in 0.4.0.

## When to use
- A page each user can rearrange (a dashboard). The app supplies the registry, the default layout and storage (onLayoutChange).

## When not to
- The layout is fixed by the app: use Grid.

## Example
```tsx
import { WidgetGrid } from '@munero/brickyard/WidgetGrid'

<WidgetGrid
  layout={layout}
  defaultLayout={DEFAULT}
  registry={registry}
  label="Dashboard widgets"
  onLayoutChange={(next) => save(next)}
  testId="dashboard.widgets"
/>
```

Yours to write:
- `layout`: `PageLayout`
- `DEFAULT`: `PageLayout`
- `registry`: `WidgetRegistry`
- `save`: `(next: PageLayout) => void`

## Props: WidgetGridProps
- `layout`: `PageLayout`, required. The layout to show (the user's, or the default). Controlled: update it from onLayoutChange.
- `defaultLayout`: `PageLayout`, required. The app's default for this page: Reset to default goes back to it.
- `registry`: `WidgetRegistry`, required. The widgets a layout can name, by type: what each is called and how it is drawn.
- `onLayoutChange`: `((layout: PageLayout, change: LayoutChange) => void)`. Called with the new layout on every change; the app stores it (P64).
- `isEditing`: `boolean`. Controlled edit mode.
- `onEditingChange`: `((isEditing: boolean) => void)`. Called when edit mode starts or ends.
- `editable`: `boolean`, default `true`. Show the Edit layout button.
- `label`: `string`, default `Widgets`. The region's name.

## Types
- `PageLayout = { $schema?: string; version: typeof LAYOUT_VERSION; page: string; columns: { compact: number; medium: number; expanded: number }; items: LayoutItem[] }`
- `LayoutItem = { id: string; type: string; config?: Record<string, unknown>; x: number; y: number; w: number; h: number }`
- `WidgetRegistry = { get(id: string): WidgetType | undefined; list(): WidgetType[]; describe(): WidgetTypeDescription[] }`
- `WidgetType<C> = { id: string; title: string; description: string; defaultSize: WidgetSize; minSize: WidgetSize; maxSize: WidgetSize; label?: (config: C) => string; configSchema?: JsonSchema; defaultConfig?: C; render: (ctx: WidgetRenderContext<C>) => ReactNode }`
- `WidgetSize = { w: number; h: number }`
- `` JsonSchema = { type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null'; const?: unknown; enum?: unknown[]; minimum?: number; maximum?: number; minLength?: number; maxLength?: number; pattern?: string; required?: string[]; properties?: Readonly<Record<string, JsonSchema>>; additionalProperties?: boolean; items?: JsonSchema; minItems?: number; maxItems?: number; title?: string; description?: string; default?: unknown; [key: `$${string}`]: unknown } ``
- `WidgetRenderContext<C> = { config: C; item: LayoutItem; isEditing: boolean }`
- `WidgetTypeDescription = Omit<WidgetType, 'render' | 'label'>`
- `LayoutChange = { kind: LayoutChangeKind; id?: string; message: string }`
- `LayoutChangeKind = 'move' | 'resize' | 'add' | 'remove' | 'undo' | 'reset'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the region
- `.toolbar`: Edit layout, or Add/Undo/Reset/Done
- `.edit`: Edit layout
- `.add`: Add widget (opens add-menu; add.<type-id> per type)
- `.undo`: Undo
- `.reset`: Reset to default
- `.done`: Done
- `.status`: the polite status line (what the last change did)
- `.instructions`: how to move and resize
- `.grid`: the grid (data-columns, data-bp)
- `.widget.<id>`: one cell (data-key, data-type, data-state)
- `.widget.<id>.handle`: move handle: drag, or arrows (Shift resizes); expanded grids and up only (medium and compact grids use the Arrange menu)
- `.widget.<id>.arrange`: Arrange menu trigger
- `.widget.<id>.arrange.icon`: the trigger's icon (IconButton's icon part; aria-hidden)
- `.widget.<id>.arrange.<move-up|move-down|move-left|move-right|wider|narrower|taller|shorter>`: menu actions; on a compact grid only move-up and move-down, which step one place through the stacked reading order
- `.widget.<id>.remove`: Remove (undoable)
- `.widget.<id>.remove.icon`: Remove's icon (IconButton's icon part; aria-hidden)
- `.widget.<id>.resize`: corner grip (pointer only; aria-hidden; expanded grids and up)

```ts
await page.getByRole('button', { name: 'Edit layout' }).click()
await page.getByRole('button', { name: 'Move Orders', exact: true }).press('ArrowDown')
await expect(page.getByTestId('dashboard.widgets.status')).toContainText('Moved Orders down')
await page.getByTestId('dashboard.widgets.widget.orders.arrange').click(); await page.getByRole('button', { name: 'Wider' }).click()
```

## States
`data-state` on the root: `idle` (root and each cell); data-editing in edit mode and data-dragging during a drag, on the root and on each cell, which also has data-key and data-type.
- idle: a static grid; only an Edit layout button
- data-editing: Arrange menus, Remove, and the Add/Undo/Reset/Done toolbar; a move handle and resize grip on expanded grids and up
- data-dragging: a pointer drag is in progress (Escape cancels)

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these throws an error in development:
- layout version … is newer than this Brickyard (…).
- no migration from layout version ….
- unknown widget type ….
- widget type id "…" must be lowercase, digits, dots and dashes.
- widget type "…" is registered twice.
- widget type "…": sizes must satisfy 1 <= min <= default <= max.

Keyboard, roles and accessibility: [the full page](../src/WidgetGrid/README.md), also at https://brickyard.munero.co.uk/components/widgetgrid/.

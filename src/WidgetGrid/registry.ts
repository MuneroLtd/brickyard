// The widget registry (P62): the widget types an app offers on its pages. Each type has an id, a title and
// description (shown in "Add widget" and published for agents), its allowed sizes, an optional JSON Schema for its
// config, and a render function that returns a <Widget> wrapping existing components.
import type { ReactNode } from 'react'
import type { JsonSchema, LayoutItem } from './layout'

export interface WidgetSize {
  /** Columns on the expanded grid. */
  readonly w: number
  /** Rows. */
  readonly h: number
}

export interface WidgetRenderContext<C> {
  readonly config: C
  readonly item: LayoutItem
  readonly isEditing: boolean
}

export interface WidgetType<C extends Record<string, unknown> = Record<string, unknown>> {
  /** Stable type id, e.g. sales.orders. */
  readonly id: string
  /** The name people see ("Orders"). */
  readonly title: string
  /** One line: what it shows. */
  readonly description: string
  readonly defaultSize: WidgetSize
  readonly minSize: WidgetSize
  readonly maxSize: WidgetSize
  /**
   * The instance's name when one page can hold several of this type ("Numbers: Views"), so every control and
   * announcement names the right one (2.4.6). @default the title
   */
  readonly label?: (config: C) => string
  /** JSON Schema for `config` (validated on load and on save). */
  readonly configSchema?: JsonSchema
  readonly defaultConfig?: C
  /** Renders the widget: a <Widget> around existing components. */
  readonly render: (ctx: WidgetRenderContext<C>) => ReactNode
}

/** What a registry publishes about a type for agents and test maps (everything but render). */
export type WidgetTypeDescription = Omit<WidgetType, 'render' | 'label'>

export interface WidgetRegistry {
  get(id: string): WidgetType | undefined
  list(): readonly WidgetType[]
  /** JSON-safe description of every type, for test-map.json and agents. */
  describe(): readonly WidgetTypeDescription[]
}

/** Declares a widget type with a typed config; the registry stores it with the config type erased. */
export function defineWidget<C extends Record<string, unknown>>(type: WidgetType<C>): WidgetType {
  return type as unknown as WidgetType
}

/** Builds a registry; throws on a duplicate id or impossible sizes, so a bad registration fails at start-up. */
export function createWidgetRegistry(types: readonly WidgetType[]): WidgetRegistry {
  const map = new Map<string, WidgetType>()
  for (const t of types) {
    if (!/^[a-z0-9][a-z0-9.-]{0,60}$/.test(t.id)) throw new Error(`widget type id "${t.id}" must be lowercase, digits, dots and dashes`)
    if (map.has(t.id)) throw new Error(`widget type "${t.id}" is registered twice`)
    const { minSize: mi, maxSize: ma, defaultSize: d } = t
    if (mi.w > d.w || d.w > ma.w || mi.h > d.h || d.h > ma.h || mi.w < 1 || mi.h < 1) {
      throw new Error(`widget type "${t.id}": sizes must satisfy 1 <= min <= default <= max`)
    }
    map.set(t.id, t)
  }
  return {
    get: (id) => map.get(id),
    list: () => [...map.values()],
    describe: () => [...map.values()].map(({ render: _render, label: _label, ...rest }) => rest),
  }
}

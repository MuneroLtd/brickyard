// Page layouts as data (P63, P64, P70): the types, a JSON Schema validator (the subset Brickyard's schemas use), layout
// validation against the schema and the app's widget registry, migrations between schema versions, and the pure
// operations edit mode performs (move, resize, add, remove) with collision push-down and vertical compaction.
// Pure functions only: easy to test, and an agent can run the same validation before it writes a layout.
import schema from './page-layout.schema.json'
import type { WidgetRegistry } from './registry'

export const LAYOUT_VERSION = 1 as const
export const pageLayoutSchema = schema as JsonSchema

export interface LayoutItem {
  /** Stable instance id (kebab-case). */
  readonly id: string
  /** A widget type id from the registry. */
  readonly type: string
  /** The instance's settings, validated against its type's configSchema. */
  readonly config?: Record<string, unknown>
  /** Column (0-based) on the expanded grid. */
  readonly x: number
  /** Row (0-based). */
  readonly y: number
  /** Columns spanned. */
  readonly w: number
  /** Rows spanned. */
  readonly h: number
}

export interface PageLayout {
  readonly $schema?: string
  readonly version: typeof LAYOUT_VERSION
  /** The page id, e.g. sales.dashboard. */
  readonly page: string
  /** Columns per size class; positions are on `expanded`. */
  readonly columns: { readonly compact: number; readonly medium: number; readonly expanded: number }
  readonly items: readonly LayoutItem[]
}

// ---- JSON Schema (subset: type, const, enum, minimum, maximum, minLength, maxLength, pattern, required,
// properties, additionalProperties false, items, minItems, maxItems) ----

export interface JsonSchema {
  readonly type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null'
  readonly const?: unknown
  readonly enum?: readonly unknown[]
  readonly minimum?: number
  readonly maximum?: number
  readonly minLength?: number
  readonly maxLength?: number
  readonly pattern?: string
  readonly required?: readonly string[]
  readonly properties?: Readonly<Record<string, JsonSchema>>
  readonly additionalProperties?: boolean
  readonly items?: JsonSchema
  readonly minItems?: number
  readonly maxItems?: number
  readonly title?: string
  readonly description?: string
  readonly default?: unknown
  readonly [key: `$${string}`]: unknown
}

const typeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v)

/** Validates `value` against `schema`; returns problems as "path: what is wrong" (empty when valid). */
export function validateJson(value: unknown, s: JsonSchema, path = '$'): string[] {
  const out: string[] = []
  const t = typeOf(value)
  if (s.type) {
    const ok = s.type === t || (s.type === 'number' && t === 'integer')
    if (!ok) return [`${path}: should be ${s.type}, is ${t}`]
  }
  if ('const' in s && value !== s.const) out.push(`${path}: should be ${JSON.stringify(s.const)}`)
  if (s.enum && !s.enum.includes(value)) out.push(`${path}: should be one of ${s.enum.map((e) => JSON.stringify(e)).join(', ')}`)
  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum) out.push(`${path}: should be at least ${s.minimum}`)
    if (s.maximum !== undefined && value > s.maximum) out.push(`${path}: should be at most ${s.maximum}`)
  }
  if (typeof value === 'string') {
    if (s.minLength !== undefined && value.length < s.minLength) out.push(`${path}: should be at least ${s.minLength} characters`)
    if (s.maxLength !== undefined && value.length > s.maxLength) out.push(`${path}: should be at most ${s.maxLength} characters`)
    if (s.pattern !== undefined && !new RegExp(s.pattern).test(value)) out.push(`${path}: should match ${s.pattern}`)
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems) out.push(`${path}: should have at least ${s.minItems} items`)
    if (s.maxItems !== undefined && value.length > s.maxItems) out.push(`${path}: should have at most ${s.maxItems} items`)
    if (s.items) value.forEach((v, i) => out.push(...validateJson(v, s.items as JsonSchema, `${path}[${i}]`)))
  }
  if (t === 'object') {
    const obj = value as Record<string, unknown>
    for (const r of s.required ?? []) if (!(r in obj)) out.push(`${path}: ${r} is required`)
    for (const [k, v] of Object.entries(obj)) {
      const sub = s.properties?.[k]
      if (sub) out.push(...validateJson(v, sub, `${path}.${k}`))
      else if (s.additionalProperties === false) out.push(`${path}: ${k} is not allowed`)
    }
  }
  return out
}

// ---- migrations (P63): each step takes version N to N+1. There is only version 1 so far. ----

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>
const MIGRATIONS: Readonly<Record<number, Migration>> = {}

/** Brings a stored layout up to LAYOUT_VERSION, step by step. Throws on a newer or unknown version. */
export function migrateLayout(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  let cur = raw as Record<string, unknown>
  let v = typeof cur.version === 'number' ? cur.version : 0
  if (v > LAYOUT_VERSION) throw new Error(`layout version ${v} is newer than this Brickyard (${LAYOUT_VERSION})`)
  while (v < LAYOUT_VERSION) {
    const step = MIGRATIONS[v]
    if (!step) throw new Error(`no migration from layout version ${v}`)
    cur = step(cur)
    v += 1
  }
  return cur
}

// ---- geometry ----

export const collides = (a: LayoutItem, b: LayoutItem): boolean =>
  a.id !== b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** Reading order: top to bottom, then start to end (P68). */
export const sortItems = (items: readonly LayoutItem[]): LayoutItem[] => [...items].sort((a, b) => a.y - b.y || a.x - b.x)

/** Moves every item up as far as it goes without overlapping the ones above it (vertical compaction, P70). */
export function compact(items: readonly LayoutItem[]): LayoutItem[] {
  const placed: LayoutItem[] = []
  for (const it of sortItems(items)) {
    let item = { ...it }
    while (item.y > 0 && !placed.some((p) => collides({ ...item, y: item.y - 1 }, p))) item = { ...item, y: item.y - 1 }
    placed.push(item)
  }
  return placed
}

/** Keeps `fixedId` where it is and pushes whatever overlaps it (and, in turn, what those overlap) down. */
function pushDown(items: readonly LayoutItem[], fixedId: string): LayoutItem[] {
  const fixed = items.find((i) => i.id === fixedId)
  if (!fixed) return [...items]
  const placed: LayoutItem[] = [fixed]
  for (const it of sortItems(items.filter((i) => i.id !== fixedId))) {
    let item = it
    for (let hits = placed.filter((p) => collides(item, p)); hits.length; hits = placed.filter((p) => collides(item, p))) {
      item = { ...item, y: Math.max(...hits.map((h) => h.y + h.h)) }
    }
    placed.push(item)
  }
  return placed
}

function settle(layout: PageLayout, items: LayoutItem[], movedId: string): PageLayout {
  return { ...layout, items: sortItems(compact(pushDown(items, movedId))) }
}

export interface SizeLimits {
  readonly minW: number
  readonly maxW: number
  readonly minH: number
  readonly maxH: number
}

function limitsFor(item: LayoutItem, layout: PageLayout, registry?: WidgetRegistry): SizeLimits {
  const t = registry?.get(item.type)
  const cols = layout.columns.expanded
  return {
    minW: Math.min(cols, t?.minSize.w ?? 1),
    maxW: Math.min(cols, t?.maxSize.w ?? cols),
    minH: t?.minSize.h ?? 1,
    maxH: t?.maxSize.h ?? 24,
  }
}

/** Places an item at (x, y), clamped to the grid; others make room, then everything compacts. */
export function moveItem(layout: PageLayout, id: string, to: { readonly x: number; readonly y: number }): PageLayout {
  const cols = layout.columns.expanded
  const items = layout.items.map((i) => (i.id === id ? { ...i, x: Math.max(0, Math.min(cols - i.w, to.x)), y: Math.max(0, to.y) } : i))
  return settle(layout, items, id)
}

export type Direction = 'up' | 'down' | 'left' | 'right'

/**
 * One step in a direction, as keyboard and buttons do it: left/right shift one column; up/down swap places with the
 * nearest widget above or below that shares columns (compaction would undo a one-row nudge). Returns null when the
 * widget cannot go further that way.
 */
export function moveStep(layout: PageLayout, id: string, dir: Direction): PageLayout | null {
  const item = layout.items.find((i) => i.id === id)
  if (!item) return null
  const cols = layout.columns.expanded
  if (dir === 'left' || dir === 'right') {
    const x = item.x + (dir === 'left' ? -1 : 1)
    if (x < 0 || x + item.w > cols) return null
    return moveItem(layout, id, { x, y: item.y })
  }
  const sharesColumns = (o: LayoutItem) => o.id !== id && o.x < item.x + item.w && item.x < o.x + o.w
  if (dir === 'up') {
    const above = layout.items.filter((o) => sharesColumns(o) && o.y + o.h <= item.y).sort((a, b) => b.y + b.h - (a.y + a.h))[0]
    if (!above) return null
    return moveItem(layout, id, { x: item.x, y: above.y })
  }
  const below = layout.items.filter((o) => sharesColumns(o) && o.y >= item.y + item.h).sort((a, b) => a.y - b.y)[0]
  if (!below) return null
  // Lift the one below into this place first, then put this one under it.
  const lifted = layout.items.map((o) => (o.id === below.id ? { ...o, y: item.y } : o.id === id ? { ...o, y: item.y + below.h } : o))
  return settle(layout, lifted, below.id)
}

/**
 * One step through reading order, as a phone shows the grid (widgets stacked one per row): the widget changes places
 * with the one before it (up) or after it (down) in reading order, and nothing else changes order. Where the two can
 * simply trade places on the wide grid they do; otherwise the moved pair and everything after them are placed again
 * in the new order, each as near its old place as reading order allows. Returns null at the start or end.
 */
export function moveInOrder(layout: PageLayout, id: string, dir: 'up' | 'down'): PageLayout | null {
  const order = sortItems(layout.items)
  const i = order.findIndex((o) => o.id === id)
  if (i < 0) return null
  const j = dir === 'up' ? i - 1 : i + 1
  const a = order[Math.min(i, j)]
  const b = order[Math.max(i, j)]
  if (!a || !b) return null
  const want = order.map((o) => o.id)
  want[Math.min(i, j)] = b.id
  want[Math.max(i, j)] = a.id
  const inOrder = (items: readonly LayoutItem[]) => sortItems(items).every((o, k) => o.id === want[k])
  const cols = layout.columns.expanded
  // 1. Trade places, when each fits where the other was.
  if (a.x + b.w <= cols && b.x + a.w <= cols) {
    const traded = layout.items.map((o) => (o.id === a.id ? { ...o, x: b.x, y: b.y } : o.id === b.id ? { ...o, x: a.x, y: a.y } : o))
    const settled = settle(layout, traded, b.id)
    if (inOrder(settled.items)) return settled
  }
  // 2. Place the pair and what follows again, in the new order: each item after the one before it in reading order,
  // at its old spot if that is free, else on the first row that has room, at its old column if it can be.
  const start = Math.min(i, j)
  const placed: LayoutItem[] = order.slice(0, start)
  const prefer = new Map<string, { readonly x: number; readonly y: number }>(order.slice(start).map((o) => [o.id, { x: o.x, y: o.y }]))
  prefer.set(b.id, { x: a.x, y: a.y })
  const after = (p: { readonly x: number; readonly y: number }, q: LayoutItem | undefined) => !q || p.y > q.y || (p.y === q.y && p.x > q.x)
  for (const nextId of want.slice(start)) {
    const it = layout.items.find((o) => o.id === nextId)
    if (!it) continue
    const prev = placed[placed.length - 1]
    const pref = prefer.get(it.id) ?? { x: it.x, y: it.y }
    const px = Math.max(0, Math.min(cols - it.w, pref.x))
    const fits = (x: number, y: number) => after({ x, y }, prev) && !placed.some((p) => collides({ ...it, x, y }, p))
    let spot: { x: number; y: number } | null = fits(px, pref.y) ? { x: px, y: pref.y } : null
    for (let y = prev?.y ?? 0; !spot; y += 1) {
      const xs = [px, ...Array.from({ length: cols - it.w + 1 }, (_, x) => x).filter((x) => x !== px)]
      const x = xs.find((cx) => fits(cx, y))
      if (x !== undefined) spot = { x, y }
    }
    placed.push({ ...it, ...spot })
  }
  const compacted = sortItems(compact(placed))
  return { ...layout, items: inOrder(compacted) ? compacted : sortItems(placed) }
}

/** Sets an item's size, clamped to its type's limits and the grid. Returns null when nothing would change. */
export function resizeItem(layout: PageLayout, id: string, size: { readonly w: number; readonly h: number }, registry?: WidgetRegistry): PageLayout | null {
  const item = layout.items.find((i) => i.id === id)
  if (!item) return null
  const lim = limitsFor(item, layout, registry)
  const w = Math.max(lim.minW, Math.min(lim.maxW, size.w, layout.columns.expanded - item.x))
  const h = Math.max(lim.minH, Math.min(lim.maxH, size.h))
  if (w === item.w && h === item.h) return null
  return settle(layout, layout.items.map((i) => (i.id === id ? { ...i, w, h } : i)), id)
}

/** The longest instance id the layout schema accepts (page-layout.schema.json: ^[a-z0-9][a-z0-9-]{0,40}$). */
const MAX_ID = 41

/**
 * Adds a widget of `type` at the bottom, in its default size and config, with a new id the layout schema accepts and
 * unique in the layout: the type's last segment, its leading hyphens dropped ('widget' when nothing is left), cut to
 * fit, then -2, -3 ... when it is taken.
 */
export function addItem(layout: PageLayout, type: string, registry: WidgetRegistry): { readonly layout: PageLayout; readonly id: string } {
  const t = registry.get(type)
  if (!t) throw new Error(`unknown widget type ${type}`)
  const base = (type.split('.').pop() ?? '').replace(/[^a-z0-9-]/g, '-').replace(/^-+/, '') || 'widget'
  const candidate = (n: number): string => (n === 1 ? base.slice(0, MAX_ID) : `${base.slice(0, MAX_ID - `-${n}`.length)}-${n}`)
  let n = 1
  while (layout.items.some((i) => i.id === candidate(n))) n += 1
  const id = candidate(n)
  const bottom = layout.items.reduce((m, i) => Math.max(m, i.y + i.h), 0)
  const w = Math.min(t.defaultSize.w, layout.columns.expanded)
  const item: LayoutItem = { id, type, x: 0, y: bottom, w, h: t.defaultSize.h, ...(t.defaultConfig ? { config: { ...t.defaultConfig } } : {}) }
  return { layout: settle(layout, [...layout.items, item], id), id }
}

export function removeItem(layout: PageLayout, id: string): PageLayout {
  return { ...layout, items: sortItems(compact(layout.items.filter((i) => i.id !== id))) }
}

// ---- validation ----

export interface LayoutCheck {
  readonly valid: boolean
  readonly errors: readonly string[]
}

/**
 * Checks a layout: the JSON Schema, unique ids, every item inside the grid and not overlapping, and (given the
 * registry) every type registered, sizes within the type's limits and config valid against the type's schema.
 */
export function validateLayout(raw: unknown, registry?: WidgetRegistry): LayoutCheck {
  const errors = validateJson(raw, pageLayoutSchema)
  if (errors.length) return { valid: false, errors }
  const layout = raw as PageLayout
  const cols = layout.columns.expanded
  const seen = new Set<string>()
  for (const it of layout.items) {
    const at = `items[${it.id}]`
    if (seen.has(it.id)) errors.push(`${at}: duplicate id`)
    seen.add(it.id)
    if (it.x + it.w > cols) errors.push(`${at}: x + w = ${it.x + it.w} is past the ${cols} columns`)
    if (registry) {
      const t = registry.get(it.type)
      if (!t) {
        errors.push(`${at}: unknown widget type ${it.type}`)
        continue
      }
      const lim = limitsFor(it, layout, registry)
      if (it.w < lim.minW || it.w > lim.maxW) errors.push(`${at}: w ${it.w} is outside ${lim.minW}–${lim.maxW} for ${it.type}`)
      if (it.h < lim.minH || it.h > lim.maxH) errors.push(`${at}: h ${it.h} is outside ${lim.minH}–${lim.maxH} for ${it.type}`)
      if (t.configSchema) errors.push(...validateJson(it.config ?? {}, t.configSchema, `${at}.config`))
    }
  }
  for (const a of layout.items) for (const b of layout.items) if (a.id < b.id && collides(a, b)) errors.push(`items[${a.id}] overlaps items[${b.id}]`)
  return { valid: errors.length === 0, errors }
}

/**
 * The layout to show: the user's (migrated) when it is valid for this page, else the default. `problem` says why
 * the user's layout was not used, so the app can log it.
 */
export function resolveLayout(user: unknown, fallback: PageLayout, registry?: WidgetRegistry): { readonly layout: PageLayout; readonly source: 'user' | 'default'; readonly problem?: string } {
  if (user === null || user === undefined) return { layout: fallback, source: 'default' }
  let migrated: unknown
  try {
    migrated = migrateLayout(user)
  } catch (e) {
    return { layout: fallback, source: 'default', problem: (e as Error).message }
  }
  const check = validateLayout(migrated, registry)
  if (!check.valid) return { layout: fallback, source: 'default', problem: check.errors.slice(0, 5).join('; ') }
  if ((migrated as PageLayout).page !== fallback.page) return { layout: fallback, source: 'default', problem: `layout is for page ${(migrated as PageLayout).page}` }
  return { layout: migrated as PageLayout, source: 'user' }
}

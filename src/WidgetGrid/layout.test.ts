import { describe, expect, it } from 'vitest'
import { addItem, collides, compact, migrateLayout, moveInOrder, moveItem, moveStep, type PageLayout, removeItem, resizeItem, resolveLayout, validateJson, validateLayout } from './layout'
import schema from './page-layout.schema.json'
import { createWidgetRegistry, defineWidget, type WidgetRegistry } from './registry'

const registry = createWidgetRegistry([
  defineWidget({ id: 'demo.list', title: 'List', description: 'A list', defaultSize: { w: 6, h: 3 }, minSize: { w: 3, h: 2 }, maxSize: { w: 12, h: 8 }, render: () => null }),
  defineWidget<{ limit: number }>({
    id: 'demo.numbers',
    title: 'Numbers',
    description: 'Some numbers',
    defaultSize: { w: 4, h: 2 },
    minSize: { w: 2, h: 1 },
    maxSize: { w: 6, h: 4 },
    configSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 10 } }, additionalProperties: false },
    defaultConfig: { limit: 3 },
    render: () => null,
  }),
])

const base: PageLayout = {
  version: 1,
  page: 'demo.dashboard',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'a', type: 'demo.list', x: 0, y: 0, w: 6, h: 3 },
    { id: 'b', type: 'demo.numbers', x: 6, y: 0, w: 6, h: 2, config: { limit: 3 } },
    { id: 'c', type: 'demo.list', x: 0, y: 3, w: 12, h: 2 },
  ],
}
const pos = (l: PageLayout) => Object.fromEntries(l.items.map((i) => [i.id, [i.x, i.y, i.w, i.h]]))
const noOverlap = (l: PageLayout) => l.items.every((a) => l.items.every((b) => !collides(a, b)))

describe('layout validation', () => {
  it('a good layout is valid against the schema and the registry', () => {
    expect(validateLayout(base, registry)).toEqual({ valid: true, errors: [] })
  })

  it('reports schema errors with paths', () => {
    const r = validateLayout({ ...base, version: 2, extra: true }, registry)
    expect(r.valid).toBe(false)
    expect(r.errors).toContain('$.version: should be 1')
    expect(r.errors).toContain('$: extra is not allowed')
  })

  it('reports unknown types, sizes outside the type limits, bad config, overlaps, duplicates and overflow', () => {
    const bad = {
      ...base,
      items: [
        { id: 'a', type: 'demo.list', x: 0, y: 0, w: 2, h: 3 },
        { id: 'a', type: 'demo.numbers', x: 10, y: 0, w: 4, h: 2, config: { limit: 99 } },
        { id: 'z', type: 'demo.nope', x: 0, y: 1, w: 1, h: 1 },
      ],
    }
    const { errors } = validateLayout(bad, registry)
    expect(errors.join('\n')).toMatch(/w 2 is outside 3–12/)
    expect(errors.join('\n')).toMatch(/duplicate id/)
    expect(errors.join('\n')).toMatch(/past the 12 columns/)
    expect(errors.join('\n')).toMatch(/config.limit: should be at most 10/)
    expect(errors.join('\n')).toMatch(/unknown widget type demo.nope/)
    expect(errors.join('\n')).toMatch(/overlaps/)
  })

  it('validateJson covers the subset (enum, pattern, items, required)', () => {
    expect(validateJson('x', { type: 'string', enum: ['a'] })).toEqual(['$: should be one of "a"'])
    expect(validateJson('A', { type: 'string', pattern: '^[a-z]$' })).toEqual(['$: should match ^[a-z]$'])
    expect(validateJson([1, 'x'], { type: 'array', items: { type: 'integer' } })).toEqual(['$[1]: should be integer, is string'])
    expect(validateJson({}, { type: 'object', required: ['id'] })).toEqual(['$: id is required'])
  })

  it('migrate: version 1 passes through; newer versions are refused', () => {
    expect(migrateLayout(base)).toBe(base)
    expect(() => migrateLayout({ ...base, version: 9 })).toThrow(/newer/)
  })

  it('resolveLayout: the user layout when valid, else the default with the reason', () => {
    expect(resolveLayout(null, base, registry)).toEqual({ layout: base, source: 'default' })
    const user = moveStep(base, 'c', 'up')
    expect(resolveLayout(user, base, registry).source).toBe('user')
    const broken = resolveLayout({ ...base, items: [{ id: 'a', type: 'demo.nope', x: 0, y: 0, w: 1, h: 1 }] }, base, registry)
    expect(broken.source).toBe('default')
    expect(broken.problem).toMatch(/unknown widget type/)
    expect(resolveLayout({ ...base, page: 'other.page' }, base, registry).problem).toMatch(/other.page/)
  })
})

describe('layout operations', () => {
  it('compact pulls items up into empty rows', () => {
    const items = compact([{ id: 'a', type: 't', x: 0, y: 4, w: 2, h: 2 }])
    expect(items[0]?.y).toBe(0)
  })

  it('moveStep left/right shifts a column, refusing past the edge', () => {
    const l = moveStep(base, 'b', 'left')
    expect(l).not.toBeNull()
    expect(pos(l as PageLayout).b?.[0]).toBe(5)
    expect(noOverlap(l as PageLayout)).toBe(true)
    expect(moveStep(base, 'b', 'right')).toBeNull()
    expect(moveStep(base, 'a', 'left')).toBeNull()
  })

  it('moveStep up/down swaps with the neighbour that shares columns', () => {
    const up = moveStep(base, 'c', 'up') as PageLayout
    expect(pos(up).c?.[1]).toBe(0)
    expect(pos(up).a?.[1]).toBe(2)
    expect(noOverlap(up)).toBe(true)
    const down = moveStep(up, 'c', 'down') as PageLayout
    expect(pos(down).c?.[1]).toBeGreaterThan(0)
    expect(noOverlap(down)).toBe(true)
    expect(moveStep(base, 'a', 'up')).toBeNull()
    expect(moveStep(base, 'c', 'down')).toBeNull()
  })

  it('moveInOrder steps one place through reading order (the phone order), trading places where they fit', () => {
    const order = (l: PageLayout | null) => (l ? [...l.items].sort((p, q) => p.y - q.y || p.x - q.x).map((i) => i.id) : null)
    // b sits beside a: up trades their places, so b reads first and c stays under both
    const bUp = moveInOrder(base, 'b', 'up') as PageLayout
    expect(order(bUp)).toEqual(['b', 'a', 'c'])
    expect(pos(bUp)).toEqual({ b: [0, 0, 6, 2], a: [6, 0, 6, 3], c: [0, 3, 12, 2] })
    // a down is the same step as b up
    expect(pos(moveInOrder(base, 'a', 'down') as PageLayout)).toEqual(pos(bUp))
    // b and the full-width c cannot trade places: c goes under a, b under c at its own column
    const bDown = moveInOrder(base, 'b', 'down') as PageLayout
    expect(order(bDown)).toEqual(['a', 'c', 'b'])
    expect(pos(bDown)).toEqual({ a: [0, 0, 6, 3], c: [0, 3, 12, 2], b: [6, 5, 6, 2] })
    expect(pos(moveInOrder(base, 'c', 'up') as PageLayout)).toEqual(pos(bDown))
    expect(noOverlap(bDown)).toBe(true)
    expect(moveInOrder(base, 'a', 'up')).toBeNull()
    expect(moveInOrder(base, 'c', 'down')).toBeNull()
  })

  it('moveInOrder on a 2 × 2 grid: every widget can step both ways but the ends', () => {
    const grid: PageLayout = {
      ...base,
      items: [
        { id: 'a', type: 'demo.list', x: 0, y: 0, w: 6, h: 2 },
        { id: 'b', type: 'demo.list', x: 6, y: 0, w: 6, h: 2 },
        { id: 'c', type: 'demo.list', x: 0, y: 2, w: 6, h: 2 },
        { id: 'd', type: 'demo.list', x: 6, y: 2, w: 6, h: 2 },
      ],
    }
    expect(pos(moveInOrder(grid, 'b', 'up') as PageLayout)).toEqual({ b: [0, 0, 6, 2], a: [6, 0, 6, 2], c: [0, 2, 6, 2], d: [6, 2, 6, 2] })
    expect(pos(moveInOrder(grid, 'b', 'down') as PageLayout)).toEqual({ a: [0, 0, 6, 2], c: [6, 0, 6, 2], b: [0, 2, 6, 2], d: [6, 2, 6, 2] })
    expect(pos(moveInOrder(grid, 'c', 'up') as PageLayout)).toEqual({ a: [0, 0, 6, 2], c: [6, 0, 6, 2], b: [0, 2, 6, 2], d: [6, 2, 6, 2] })
    expect(pos(moveInOrder(grid, 'c', 'down') as PageLayout)).toEqual({ a: [0, 0, 6, 2], b: [6, 0, 6, 2], d: [0, 2, 6, 2], c: [6, 2, 6, 2] })
    expect(pos(moveInOrder(grid, 'd', 'up') as PageLayout)).toEqual({ a: [0, 0, 6, 2], b: [6, 0, 6, 2], d: [0, 2, 6, 2], c: [6, 2, 6, 2] })
    expect(moveInOrder(grid, 'a', 'up')).toBeNull()
    expect(moveInOrder(grid, 'd', 'down')).toBeNull()
  })

  it('moveItem pushes overlapped items down and keeps the grid without overlaps', () => {
    const l = moveItem(base, 'c', { x: 0, y: 0 })
    expect(noOverlap(l)).toBe(true)
    expect(pos(l).c?.slice(0, 2)).toEqual([0, 0])
  })

  it('resizeItem clamps to the type limits and the grid; null when nothing changes', () => {
    const l = resizeItem(base, 'a', { w: 99, h: 1 }, registry) as PageLayout
    expect(pos(l).a?.slice(2)).toEqual([12, 2])
    expect(noOverlap(l)).toBe(true)
    expect(resizeItem(base, 'b', { w: 6, h: 2 }, registry)).toBeNull()
  })

  it('addItem places a new widget at the bottom with a unique id and its default config; removeItem compacts', () => {
    const { layout, id } = addItem(base, 'demo.numbers', registry)
    expect(id).toBe('numbers')
    const added = layout.items.find((i) => i.id === id)
    expect(added).toMatchObject({ x: 0, w: 4, h: 2, config: { limit: 3 } })
    expect(validateLayout(layout, registry).valid).toBe(true)
    const again = addItem(layout, 'demo.numbers', registry)
    expect(again.id).toBe('numbers-2')
    const removed = removeItem(base, 'a')
    expect(pos(removed).c?.[1]).toBe(2)
  })

  it('registry refuses duplicates and impossible sizes; describe drops render', () => {
    expect(() => createWidgetRegistry([...registry.list(), ...registry.list()])).toThrow(/twice/)
    expect(() => createWidgetRegistry([defineWidget({ id: 'x', title: 'X', description: '', defaultSize: { w: 1, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 3, h: 1 }, render: () => null })])).toThrow(/sizes/)
    expect(registry.describe()[0]).not.toHaveProperty('render')
  })
})

// addItem's id is the layout's own key: whatever the type id (any the registry allows, e.g. a last segment that starts
// with a hyphen or is empty, or a long one), the new id passes the layout schema and is unique within the layout.
describe('addItem ids for any registry-valid type id', () => {
  const ID_PATTERN = new RegExp((schema as { properties: { items: { items: { properties: { id: { pattern: string } } } } } }).properties.items.items.properties.id.pattern)
  const anyType = { get: (id: string) => ({ ...registry.get('demo.list'), id }) } as unknown as WidgetRegistry

  it("gives 'sales.-x' an id the layout accepts, and a second '-x' type a different one", () => {
    const keyed = createWidgetRegistry([
      defineWidget({ id: 'sales.-x', title: 'Sales X', description: '', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => null }),
      defineWidget({ id: 'ops.-x', title: 'Ops X', description: '', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => null }),
    ])
    const first = addItem({ ...base, items: [] }, 'sales.-x', keyed)
    const second = addItem(first.layout, 'ops.-x', keyed)
    expect(first.id).toMatch(ID_PATTERN)
    expect(second.id).toMatch(ID_PATTERN)
    expect(second.id).not.toBe(first.id)
    expect(validateLayout(second.layout, keyed)).toEqual({ valid: true, errors: [] })
  })

  it('gives every type id of a seeded corpus of registry-valid ids, added three times, ids the schema accepts and unique', () => {
    let state = 20261130
    const random = () => {
      state = (state * 1103515245 + 12345) % 2147483648
      return state / 2147483648
    }
    const pick = (chars: string) => chars[Math.floor(random() * chars.length)] ?? 'a'
    const bad: string[] = []
    for (let n = 0; n < 3000; n++) {
      const length = 1 + Math.floor(random() ** 2 * 61)
      let type = pick('abcdefghijklmnopqrstuvwxyz0123456789')
      while (type.length < length) type += pick('abcdefghijklmnopqrstuvwxyz0123456789..--')
      let layout: PageLayout = { ...base, items: [] }
      const ids: string[] = []
      for (let k = 0; k < 3; k++) {
        const added = addItem(layout, type, anyType)
        layout = added.layout
        ids.push(added.id)
      }
      if (!ids.every((id) => ID_PATTERN.test(id)) || new Set(ids).size !== ids.length) bad.push(`${type} -> ${ids.join(', ')}`)
    }
    expect(bad).toEqual([])
  })
})

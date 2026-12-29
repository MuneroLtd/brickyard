// The one scroll-into-row helper: Tabs' followSelected, ChapterList's followCurrent and ToggleGroup's scroll
// variant all move their row through it. jsdom does no layout, so each test lays the row out itself: a row's box and
// its items' boxes, which move left as the row's scrollLeft grows (in right-to-left too, where scrollLeft is negative).
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { scrollIntoRow } from './scrollIntoRow'

const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) }) as DOMRect

/** A row 300 px wide showing items 100 px wide; `rtl` lays them out from the right. scroll-padding as given. */
function row(options: { readonly items: number; readonly rtl?: boolean; readonly scrollPadding?: number }) {
  const box = document.createElement('div')
  let scrollLeft = 0
  const max = options.items * 100 - 300
  Object.defineProperty(box, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    // The browser clamps: 0..max, or -max..0 in right-to-left.
    set: (v: number) => {
      scrollLeft = options.rtl ? Math.min(0, Math.max(-max, v)) : Math.max(0, Math.min(max, v))
    },
  })
  box.style.scrollPaddingLeft = `${options.scrollPadding ?? 0}px`
  box.style.scrollPaddingRight = `${options.scrollPadding ?? 0}px`
  box.getBoundingClientRect = () => rect(0, 300)
  const items = Array.from({ length: options.items }, (_, i) => {
    const item = document.createElement('span')
    item.getBoundingClientRect = () => rect((options.rtl ? 300 - (i + 1) * 100 : i * 100) - scrollLeft, 100)
    box.append(item)
    return item
  })
  document.body.append(box)
  return { box, items }
}

const inside = (box: HTMLElement, item: HTMLElement, inset = 0) => {
  const r = box.getBoundingClientRect()
  const p = item.getBoundingClientRect()
  return p.left >= r.left + inset - 0.5 && p.right <= r.right - inset + 0.5
}

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('scrollIntoRow', () => {
  it('centre: the item is centred as far as the row allows, by the row alone', () => {
    const page = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const into = vi.fn()
    Element.prototype.scrollIntoView = into
    const { box, items } = row({ items: 11 })
    // Item 5 spans 500..600; centred in a 300 px row is scrollLeft 400.
    scrollIntoRow(box, items[5] as HTMLElement, { align: 'centre', behavior: 'instant' })
    expect(box.scrollLeft).toBe(400)
    // The last item cannot be centred: the row stops at its end (1100 - 300 = 800), the item wholly in view.
    scrollIntoRow(box, items[10] as HTMLElement, { align: 'centre', behavior: 'instant' })
    expect(box.scrollLeft).toBe(800)
    expect(inside(box, items[10] as HTMLElement)).toBe(true)
    expect(into).not.toHaveBeenCalled()
    expect(page).not.toHaveBeenCalled()
  })

  it('nearest: moves only as far as needed, stopping the scroll-padding in from the edge; nothing when it is in view', () => {
    const { box, items } = row({ items: 11, scrollPadding: 44 })
    // Item 4 spans 400..500: its end comes to 300 - 44, so scrollLeft 244.
    scrollIntoRow(box, items[4] as HTMLElement, { align: 'nearest', behavior: 'instant' })
    expect(box.scrollLeft).toBe(244)
    expect(inside(box, items[4] as HTMLElement, 44)).toBe(true)
    // Item 3 (300..400, now 56..156) is already clear of both paddings: the row does not move.
    scrollIntoRow(box, items[3] as HTMLElement, { align: 'nearest', behavior: 'instant' })
    expect(box.scrollLeft).toBe(244)
    // Item 2 (200..300, now -44..56): its start comes to 44, so scrollLeft 156.
    scrollIntoRow(box, items[2] as HTMLElement, { align: 'nearest', behavior: 'instant' })
    expect(box.scrollLeft).toBe(156)
  })

  it('right to left: the same relative offsets give a negative scrollLeft, for centre and nearest', () => {
    const { box, items } = row({ items: 11, rtl: true, scrollPadding: 44 })
    scrollIntoRow(box, items[10] as HTMLElement, { align: 'centre', behavior: 'instant' })
    expect(box.scrollLeft).toBe(-800)
    expect(inside(box, items[10] as HTMLElement)).toBe(true)
    // Item 1 (from the right: 100..200 in, now 900..1000 px): its far edge comes to 300 - 44, so scrollLeft -56.
    scrollIntoRow(box, items[1] as HTMLElement, { align: 'nearest', behavior: 'instant' })
    expect(box.scrollLeft).toBe(-56)
    expect(inside(box, items[1] as HTMLElement, 44)).toBe(true)
  })

  it('nearest: an item too wide for the room between the paddings is centred, so neither end is cut', () => {
    const { box, items } = row({ items: 11, scrollPadding: 44 })
    const wide = items[4] as HTMLElement
    // 280 px wide, from 400: wider than the 212 px between the paddings, narrower than the row.
    wide.getBoundingClientRect = () => rect(400 - box.scrollLeft, 280)
    scrollIntoRow(box, wide, { align: 'nearest', behavior: 'instant' })
    expect(box.scrollLeft).toBe(390)
    expect(inside(box, wide, 10)).toBe(true)
  })

  it('scrolls with Element.scrollTo where the DOM has it, passing the behaviour (smooth for ChapterList)', () => {
    const { box, items } = row({ items: 11 })
    const scrollTo = vi.fn()
    box.scrollTo = scrollTo as unknown as typeof box.scrollTo
    scrollIntoRow(box, items[5] as HTMLElement, { align: 'centre', behavior: 'smooth' })
    expect(scrollTo).toHaveBeenCalledWith({ left: 400, behavior: 'smooth' })
  })
})

describe('one scroll-into-row helper in src', () => {
  const src = path.resolve(import.meta.dirname, '..')
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) return files(p)
      return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : []
    })

  it('no source but the helper sets a row\'s scrollLeft or scrolls it sideways with scrollTo', () => {
    const all = files(src)
    // The walk finds the sources (an empty walk would pass vacuously), the helper among them.
    expect(all.length).toBeGreaterThan(50)
    expect(all.some((f) => f.endsWith(path.join('internal', 'scrollIntoRow.ts')))).toBe(true)
    // An assignment to scrollLeft (=, += or -=, never a comparison), or a scrollTo given a `left`.
    const sideways = /\.scrollLeft\s*[-+]?=(?!=)|\.scrollTo\(\s*\{[^}]*\bleft\b/
    const offenders = all.filter((f) => !f.endsWith(path.join('internal', 'scrollIntoRow.ts')) && sideways.test(readFileSync(f, 'utf8'))).map((f) => path.relative(src, f))
    expect(offenders).toEqual([])
  })
})

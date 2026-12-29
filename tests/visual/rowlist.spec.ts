// Row's danger tone, selection bar and start part in a browser: jsdom resolves no cascade colour and lays
// nothing out, so the painted edges, tint, forced colours, the start part's alignment and the text contrast on
// the tint are only true here. Walked on RowList's own catalogue states (src/RowList/RowList.catalogue.tsx), each
// alone on the catalogue's state page, at 320 and 1440 px, light and dark, in every engine the suite runs.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }
const ROWLIST = INDEX.components.find((c) => c.name === 'RowList')

/** A state's place in the catalogue, looked up by name so a new state never moves a test onto the wrong one. */
function stateIndex(name: string): number {
  const at = ROWLIST?.measured.states.findIndex((s) => s.name === name) ?? -1
  if (at < 0) throw new Error('RowList has no catalogue state "' + name + '"')
  return at
}

const FAILED = stateIndex('failed rows: named, link and note')
const SELECTED = stateIndex('selected rows, neutral and failed')
/** The start part holding an Icon and an Avatar: each state, its rows' ids and its screenshot. */
const STARTS = [
  { mark: 'an Icon', n: stateIndex('a mark before the title'), keys: ['f1', 'f2', 'f3'], shot: 'start.png' },
  { mark: 'an Avatar', n: stateIndex('an Avatar before the title: link, failed and plain rows'), keys: ['s1', 's2', 's3'], shot: 'start-avatar.png' },
] as const
const RTL = stateIndex('failed and selected rows, right to left')

const WIDTHS = [320, 1440] as const
/** List widths for a narrow container such as a sidebar or a catalogue state card. */
const NARROW = [160, 200] as const
const SCHEMES = ['light', 'dark'] as const

async function open(page: Page, n: number, scheme: 'light' | 'dark', width: number, forced = false) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, forcedColors: forced ? 'active' : 'none', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state: 'rowlist', n: String(n), brand: 'munero', theme: scheme, test: '' }).toString())
  await expect(page.locator('main li').first()).toBeVisible()
}

/** Each row as painted: its edges, outline, shadow and background, and the theme's danger colours resolved the same way. */
function paintOf(page: Page) {
  return page.evaluate(() => {
    // Any CSS colour to [r, g, b, a] through a canvas, so oklch, hex and named colours compare alike.
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('no 2d canvas')
    const rgba = (c: string): number[] => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = '#000'
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data)
    }
    const token = (name: string) => {
      const probe = document.createElement('span')
      probe.style.setProperty('color', 'var(' + name + ')')
      document.querySelector('main')!.appendChild(probe)
      const c = getComputedStyle(probe).color
      probe.remove()
      return rgba(c)
    }
    const rows = Array.from(document.querySelectorAll<HTMLElement>('main li')).map((li) => {
      const s = getComputedStyle(li)
      const link = li.querySelector('a')
      return {
        key: li.dataset.key ?? '',
        tone: li.dataset.tone ?? '',
        state: li.dataset.state ?? '',
        selected: li.getAttribute('aria-current') === 'true' || link?.getAttribute('aria-current') === 'true',
        startWidth: parseFloat(s.borderInlineStartWidth),
        startStyle: s.borderInlineStartStyle,
        startColor: rgba(s.borderInlineStartColor),
        endWidth: parseFloat(s.borderInlineEndWidth),
        endStyle: s.borderInlineEndStyle,
        endColor: rgba(s.borderInlineEndColor),
        left: parseFloat(s.borderLeftWidth),
        right: parseFloat(s.borderRightWidth),
        outlineStyle: s.outlineStyle,
        background: rgba(s.backgroundColor),
        linkBackground: link ? rgba(getComputedStyle(link).backgroundColor) : null,
        ariaInvalid: li.querySelector('[aria-invalid]') !== null || li.hasAttribute('aria-invalid'),
      }
    })
    return { rows, danger: token('--danger'), dangerSoft: token('--danger-soft'), selectedBar: token('--selected'), selectedSoft: token('--selected-soft'), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
}

/** The lowest contrast of the title, meta, time, text and Tag words in each danger row against what they sit on. */
function textContrast(page: Page) {
  return page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('no 2d canvas')
    const rgba = (c: string): number[] => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = '#000'
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data)
    }
    const lum = ([r, g, b]: number[]) => {
      const ch = (v: number) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * ch(r!) + 0.7152 * ch(g!) + 0.0722 * ch(b!)
    }
    /** The first opaque background at or above an element. */
    const ground = (el: Element | null): number[] => {
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor)
        if (c[3]! > 0) return c
      }
      return [255, 255, 255, 255]
    }
    const out: { key: string; text: string; ratio: number }[] = []
    for (const li of Array.from(document.querySelectorAll<HTMLElement>('main li[data-tone="danger"]'))) {
      const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement
        if (!el || (n.textContent ?? '').trim() === '') continue
        const fg = lum(rgba(getComputedStyle(el).color))
        const bg = lum(ground(el))
        const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
        out.push({ key: li.dataset.key ?? '', text: (n.textContent ?? '').trim(), ratio })
      }
    }
    return out
  })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['danger rows: the edge on the inline start in --danger, the --danger-soft tint, 7:1 text', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await open(page, FAILED, scheme, width)
      const { rows, danger, dangerSoft, sideways } = await paintOf(page)
      const failed = rows.filter((r) => r.tone === 'danger')
      expect(failed.map((r) => r.key)).toEqual(['x1', 'x2', 'x4'])
      for (const r of failed) {
        expect(r.state, r.key).toBe('error')
        expect(r.ariaInvalid, r.key).toBe(false)
        expect(r.startStyle, r.key).toBe('solid')
        expect(r.startWidth, r.key).toBe(3)
        expect(r.left, r.key + ': the start is on the left in LTR').toBe(3)
        expect(r.startColor, r.key).toEqual(danger)
        expect(r.background, r.key).toEqual(dangerSoft)
        // A link row's tint shows through its link (transparent) or is painted on it in the same colour.
        if (r.linkBackground && r.linkBackground[3]! > 0) expect(r.linkBackground, r.key).toEqual(dangerSoft)
      }
      const fine = rows.find((r) => r.key === 'x3')!
      expect(fine).toMatchObject({ tone: 'neutral', state: 'idle', startWidth: 0 })
      expect(fine.background).not.toEqual(dangerSoft)
      expect(sideways, 'no sideways scroll').toBeLessThanOrEqual(0)
      for (const t of await textContrast(page)) expect(t.ratio, `${t.key} "${t.text}" ${t.ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(7)
      await page.screenshot({ path: info.outputPath('failed.png'), fullPage: true })
    })

    test(['selected rows: a bar and a tint and no outline; a failed one keeps its danger edge and has the bar at its end', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await open(page, SELECTED, scheme, width)
      const { rows, danger, dangerSoft, selectedBar, selectedSoft, sideways } = await paintOf(page)
      const selected = rows.filter((r) => r.selected)
      expect(selected.map((r) => r.key)).toEqual(['i1', 'i3', 'i4'])
      for (const r of selected) expect(r.outlineStyle, r.key + ': the outline is left to focus').toBe('none')
      const neutral = rows.find((r) => r.key === 'i1')!
      expect(neutral).toMatchObject({ startStyle: 'solid', startWidth: 3, endWidth: 0 })
      expect(neutral.startColor).toEqual(selectedBar)
      expect(neutral.background).toEqual(selectedSoft)
      for (const key of ['i3', 'i4']) {
        const r = rows.find((x) => x.key === key)!
        expect(r).toMatchObject({ state: 'error', startStyle: 'solid', startWidth: 3, endStyle: 'solid', endWidth: 3 })
        expect(r.startColor, key + ' keeps the danger edge').toEqual(danger)
        expect(r.endColor, key + ' has the selected bar at its end').toEqual(selectedBar)
        expect(r.background, key + ' keeps the danger tint').toEqual(dangerSoft)
      }
      expect(rows.find((r) => r.key === 'i2')!).toMatchObject({ startWidth: 0, endWidth: 0 })
      expect(sideways).toBeLessThanOrEqual(0)
      await page.screenshot({ path: info.outputPath('selected.png'), fullPage: true })
    })

    for (const { mark, n, keys, shot } of STARTS) {
      test(['start: the mark before the title, the title and meta lined up after it', mark, scheme, width + 'px'].join(' · '), async ({ page }, info) => {
        await open(page, n, scheme, width)
        const placed = await page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>('main li')).map((li) => {
            const box = (sel: string) => li.querySelector(sel)!.getBoundingClientRect()
            const start = box('[class*="by-RowList-start"]')
            const main = box('[class*="by-RowList-main"]')
            const title = box('[class*="by-RowList-title"]')
            const meta = box('[class*="by-RowList-meta"]')
            return {
              key: li.dataset.key ?? '',
              startEnd: start.right,
              titleLeft: title.left,
              metaLeft: meta.left,
              centreGap: Math.abs(start.top + start.height / 2 - (main.top + main.height / 2)),
              titleLines: Math.round(title.height / parseFloat(getComputedStyle(li.querySelector('[class*="by-RowList-title"]')!).lineHeight)),
            }
          }),
        )
        expect(placed.map((p) => p.key)).toEqual([...keys])
        for (const p of placed) {
          expect(p.titleLeft, p.key + ': the title after the mark').toBeGreaterThan(p.startEnd)
          expect(Math.abs(p.metaLeft - p.titleLeft), p.key + ': meta lined up under the title').toBeLessThanOrEqual(0.5)
          expect(p.centreGap, p.key + ': the mark centred against title and meta').toBeLessThanOrEqual(1)
        }
        // At 320 the long title wraps and stays lined up after the mark.
        if (width === 320) expect(placed[1]!.titleLines).toBeGreaterThan(1)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        await page.screenshot({ path: info.outputPath(shot), fullPage: true })
      })
    }
  }

  // A narrow list (a sidebar, a card): the mark and the text never separate. The start part and the text block stay on
  // one line, the mark level with the words and the title after it; `end` still wraps below the text.
  for (const width of NARROW) {
    for (const dir of ['ltr', 'rtl'] as const) {
      for (const { mark, n, keys, shot } of STARTS) {
        test(['start in a narrow list: the mark beside the title, never above it', mark, dir, scheme, width + 'px list'].join(' · '), async ({ page }, info) => {
          await open(page, n, scheme, 1440)
          await page.evaluate(
            ([w, d]) => {
              const list = document.querySelector<HTMLElement>('main ul')!
              list.style.width = w + 'px'
              list.dir = d
            },
            [width, dir] as const,
          )
          const placed = await page.evaluate(() =>
            Array.from(document.querySelectorAll<HTMLElement>('main li')).map((li) => {
              const el = (sel: string) => li.querySelector<HTMLElement>(sel)
              const start = el('[class*="by-RowList-start"]')!.getBoundingClientRect()
              const titleEl = el('[class*="by-RowList-title"]')!
              const title = titleEl.getBoundingClientRect()
              const meta = el('[class*="by-RowList-meta"]')!.getBoundingClientRect()
              const end = el('[class*="by-RowList-end"]')?.getBoundingClientRect() ?? null
              const box = li.querySelector<HTMLElement>('a') ?? li
              return {
                key: li.dataset.key ?? '',
                start: { top: start.top, bottom: start.bottom, left: start.left, right: start.right },
                title: { top: title.top, left: title.left, right: title.right },
                metaLeft: meta.left,
                metaRight: meta.right,
                endTop: end ? end.top : null,
                textBottom: Math.max(title.bottom, meta.bottom),
                overflow: box.scrollWidth - box.clientWidth,
              }
            }),
          )
          expect(placed.map((p) => p.key)).toEqual([...keys])
          for (const p of placed) {
            // Beside, not stacked: the mark is centred on the words, title and meta together.
            const centreGap = Math.abs((p.start.top + p.start.bottom) / 2 - (p.title.top + p.textBottom) / 2)
            expect(centreGap, p.key + ': the mark centred against title and meta').toBeLessThanOrEqual(1)
            expect(p.start.bottom, p.key + ': the mark is not above the title').toBeGreaterThan(p.title.top)
            if (dir === 'ltr') {
              expect(p.title.left, p.key + ': the title starts after the mark').toBeGreaterThan(p.start.right)
              expect(Math.abs(p.metaLeft - p.title.left), p.key + ': meta lined up under the title').toBeLessThanOrEqual(0.5)
            } else {
              expect(p.title.right, p.key + ': the title starts after the mark (RTL)').toBeLessThan(p.start.left)
              expect(Math.abs(p.metaRight - p.title.right), p.key + ': meta lined up under the title').toBeLessThanOrEqual(0.5)
            }
            if (p.endTop !== null) expect(p.endTop, p.key + ': end wraps below the text').toBeGreaterThanOrEqual(p.textBottom)
            expect(p.overflow, p.key + ': nothing pushes the row wider than the list').toBeLessThanOrEqual(0)
          }
          await page.screenshot({ path: info.outputPath(dir + '-' + width + '-' + shot), fullPage: true })
        })
      }
    }
  }

  test(['right to left: the danger edge on the right, the bar of a selected row on its own side', scheme].join(' · '), async ({ page }, info) => {
    await open(page, RTL, scheme, 390)
    const { rows, danger, selectedBar } = await paintOf(page)
    for (const r of rows.filter((x) => x.tone === 'danger')) {
      expect(r.startWidth, r.key).toBe(3)
      expect(r.right, r.key + ': the start is on the right in RTL').toBe(3)
      expect(r.left, r.key + ': the end edge only when selected').toBe(r.selected ? 3 : 0)
      expect(r.startColor, r.key).toEqual(danger)
    }
    for (const r of rows.filter((x) => x.selected)) {
      expect(r.outlineStyle, r.key).toBe('none')
      expect(r.tone === 'danger' ? r.endColor : r.startColor, r.key).toEqual(selectedBar)
      if (r.tone !== 'danger') expect(r.right, r.key + ': the bar is on the right in RTL').toBe(3)
    }
    await page.screenshot({ path: info.outputPath('rtl.png'), fullPage: true })
  })

  test(['forced colours: the danger edge and the selected bar are still drawn', scheme].join(' · '), async ({ page }, info) => {
    await open(page, SELECTED, scheme, 1440, true)
    const active = await page.evaluate(() => matchMedia('(forced-colors: active)').matches)
    test.skip(!active, info.project.name + ' cannot emulate forced-colors (Playwright emulateMedia forcedColors)')
    const { rows } = await paintOf(page)
    for (const r of rows.filter((x) => x.tone === 'danger')) {
      // Told apart from a selected bar by shape: the two can be the same system colour.
      expect(r.startStyle, r.key).toBe('double')
      expect(r.startWidth, r.key).toBe(3)
      expect(r.startColor[3], r.key + ': a system colour, not transparent').toBe(255)
    }
    const selected = rows.filter((r) => r.selected)
    expect(selected).toHaveLength(3)
    for (const r of selected) {
      const bar = r.tone === 'danger' ? { style: r.endStyle, width: r.endWidth, colour: r.endColor } : { style: r.startStyle, width: r.startWidth, colour: r.startColor }
      expect(bar, r.key).toMatchObject({ style: 'solid', width: 3 })
      expect(bar.colour[3], r.key + ': a system colour, not transparent').toBe(255)
    }
    await page.screenshot({ path: info.outputPath('forced.png'), fullPage: true })
  })
}

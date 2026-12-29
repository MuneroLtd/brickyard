// A button in a tight row, in every engine: its label breaks between words, never inside one, and a word longer than
// the page still wraps, with no sideways scroll at 320 px (WCAG 1.4.10). The rows are built here from the catalogue's
// own rendered buttons, so each holds only what the case needs.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }
const DETAIL_STATE = 'a link (href), with a detail'

const LONG_TEXT = 'Everything the workshop sent back this week, with the notes from each inspection and who signed them'
const LONG_WORD = 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkbauunterbeamtengesellschaft'
const ROW = 'display: flex; align-items: center; gap: 8px'
/** The Button catalogue states used: a plain one, and one with a detail ("Harbour, Project"). */
const PLAIN = 0
const WITH_DETAIL = INDEX.components.find((c) => c.name === 'Button')?.measured.states.findIndex((s) => s.name === DETAIL_STATE) ?? -1

interface Case {
  readonly state: number
  readonly dir: 'ltr' | 'rtl'
  readonly layout: string
  readonly label: string
  readonly text?: string
  readonly small?: boolean
  /** The class of a wrapper round the button (a Cluster, a Row's actions). */
  readonly wrapper?: string
  /** The label is an element, so Button does not see how long its words are. */
  readonly unread?: boolean
}

async function place(page: Page, c: Case) {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto('./?' + new URLSearchParams({ state: 'button', n: String(c.state), brand: 'munero', theme: 'light', test: '' }).toString())
  await page.locator('main [class*="by-Button-button"]').first().waitFor()
  if (c.state === WITH_DETAIL) await expect(page.locator('main [class*="by-Button-detail"]')).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return page.evaluate((p) => {
    const button = document.querySelector('main [class*="by-Button-button"]')!.cloneNode(true) as HTMLElement
    button.querySelector('[class*="by-Button-label"]')!.firstChild!.textContent = p.label
    if (p.small) button.classList.add('by-Button-sm')
    // What Button adds for a word of more than 20 characters (Button.test.tsx holds it to that).
    if (!p.unread && p.label.length > 20 && !p.label.includes(' ')) button.classList.add('by-Button-longWord')
    const row = document.createElement('div')
    row.style.cssText = p.layout
    row.dir = p.dir
    if (p.text) {
      const words = document.createElement('div')
      words.textContent = p.text
      row.append(words)
    }
    if (p.wrapper) {
      const wrapper = document.createElement('div')
      wrapper.className = p.wrapper
      wrapper.append(button)
      row.append(wrapper)
    } else row.append(button)
    document.querySelector('main')!.replaceChildren(row)
    // Words drawn on more than one line, and how far any word runs past the button's edges.
    const broken: string[] = []
    const b = button.getBoundingClientRect()
    let spill = 0
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const m of (n.textContent ?? '').matchAll(/[^\s,]+/g)) {
        const range = document.createRange()
        range.setStart(n, m.index)
        range.setEnd(n, m.index + m[0].length)
        const rects = Array.from(range.getClientRects())
        if (new Set(rects.map((r) => Math.round(r.top))).size > 1) broken.push(m[0])
        for (const r of rects) spill = Math.max(spill, b.left - r.left, r.right - b.right)
      }
    }
    return { broken, spill, left: b.left, right: b.right, width: b.width, height: b.height, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  }, c)
}

for (const dir of ['ltr', 'rtl'] as const) {
  test(['a label beside long text at 320 px keeps its words whole', dir].join(' · '), async ({ page }) => {
    for (const c of [
      { state: PLAIN, label: 'Copy' },
      { state: PLAIN, label: 'Copy', small: true },
      { state: PLAIN, label: 'Download everything' },
      { state: WITH_DETAIL, label: 'Harbour' },
    ]) {
      const placed = await place(page, { ...c, dir, layout: ROW, text: LONG_TEXT })
      expect(placed.broken, c.label + ': no word broken').toEqual([])
      expect(placed.spill, c.label + ': the words stay inside the button').toBeLessThanOrEqual(0.5)
      expect(placed.sideways, c.label).toBeLessThanOrEqual(0)
      expect(Math.min(placed.width, placed.height), c.label).toBeGreaterThanOrEqual(43.99)
    }
  })

  test(['a label in a wrapper (Cluster, Stack, a row of actions) beside long text at 320 px keeps its words whole and inside the button', dir].join(' · '), async ({ page }) => {
    for (const wrapper of ['by-Cluster-cluster by-gap-gap', 'by-Stack-stack by-gap-gap', 'by-RowList-actions', 'by-AppBar-actions', 'by-Card-end']) {
      for (const state of [PLAIN, WITH_DETAIL]) {
        const placed = await place(page, { state, label: 'Reconcile', dir, layout: ROW, text: LONG_TEXT, wrapper })
        expect(placed.broken, wrapper).toEqual([])
        expect(placed.spill, wrapper).toBeLessThanOrEqual(0.5)
        expect(placed.sideways, wrapper).toBeLessThanOrEqual(0)
      }
    }
  })

  test(['a word longer than the page, inside an element Button cannot read, stays in the page in a flex row', dir].join(' · '), async ({ page }) => {
    for (const layout of ['display: block', ROW, ROW + '; flex-wrap: wrap', 'display: flex; flex-direction: column; align-items: flex-start']) {
      const placed = await place(page, { state: PLAIN, label: LONG_WORD, unread: true, dir, layout })
      expect(placed.sideways, layout).toBeLessThanOrEqual(0)
      expect(placed.spill, layout).toBeLessThanOrEqual(0.5)
    }
  })

  test(['a word longer than the page wraps inside its button at 320 px, with no sideways scroll', dir].join(' · '), async ({ page }) => {
    for (const layout of ['display: block', ROW, ROW + '; flex-wrap: wrap', 'display: flex; flex-direction: column; align-items: flex-start', 'display: grid', 'display: grid; justify-items: start']) {
      const placed = await place(page, { state: PLAIN, label: LONG_WORD, dir, layout })
      expect(placed.sideways, layout).toBeLessThanOrEqual(0)
      expect(placed.spill, layout).toBeLessThanOrEqual(0.5)
      expect(placed.left, layout).toBeGreaterThanOrEqual(0)
      expect(placed.right, layout).toBeLessThanOrEqual(320)
    }
    // Beside other text as well, and with a detail after it.
    for (const state of [PLAIN, WITH_DETAIL]) {
      const beside = await place(page, { state, label: LONG_WORD, dir, layout: ROW, text: LONG_TEXT })
      expect(beside.sideways, 'beside text').toBeLessThanOrEqual(0)
      expect(beside.width, 'beside text: several letters to a line').toBeGreaterThan(150)
      expect(beside.spill, 'beside text').toBeLessThanOrEqual(0.5)
    }
  })
}

test('a one-letter label is still a 44 px target, at both sizes', async ({ page }) => {
  for (const small of [false, true]) {
    const placed = await place(page, { state: PLAIN, label: 'A', small, dir: 'ltr', layout: 'display: block' })
    expect(placed.width).toBeGreaterThanOrEqual(43.99)
    expect(placed.height).toBeGreaterThanOrEqual(43.99)
  }
})

test('an IconButton beside long text stays 44 px wide (it draws with the styles of Button, and has no label to hold it)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto('./?' + new URLSearchParams({ state: 'iconbutton', n: '0', brand: 'munero', theme: 'light', test: '' }).toString())
  await page.locator('main [class*="by-IconButton-icon"]').first().waitFor()
  const width = await page.evaluate(([layout, text]) => {
    const row = document.createElement('div')
    row.style.cssText = layout
    const words = document.createElement('div')
    words.textContent = text
    const button = document.querySelector('main [class*="by-IconButton-icon"]')!.cloneNode(true) as HTMLElement
    row.append(words, button)
    document.querySelector('main')!.replaceChildren(row)
    return button.getBoundingClientRect().width
  }, [ROW, LONG_TEXT] as const)
  expect(width).toBeGreaterThanOrEqual(43.99)
})

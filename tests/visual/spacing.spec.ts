// Spacing with one owner, and components in hard places, in every engine. In a padded container (Card, Dialog, Popover)
// the words of a RowList, a Table and a KeyValue start on the container's own text edge; in a flush one they keep its
// inset. A row that scrolls sideways is never wider than its parent and marks the end that hides something. A title, a
// tab label or a button's label breaks between words before it breaks inside one, and a component that is a size
// container keeps a width in a parent sized by its content. Parents are built here round the catalogue's own rendered
// components, so each holds only what the case needs.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }

/** The place of a named state in a component's catalogue. */
function at(component: string, state: string): number {
  const n = INDEX.components.find((c) => c.name === component)?.measured.states.findIndex((s) => s.name === state) ?? -1
  if (n === -1) throw new Error(`${component} has no catalogue state "${state}" in index.json: run npm run index`)
  return n
}

async function open(page: Page, component: string, n: number, o: { width?: number; scheme?: 'light' | 'dark'; forced?: boolean; textSize?: string } = {}) {
  await page.setViewportSize({ width: o.width ?? 1280, height: 900 })
  await page.emulateMedia({ colorScheme: o.scheme ?? 'light', forcedColors: o.forced ? 'active' : 'none', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state: component.toLowerCase(), n: String(n), brand: 'munero', theme: o.scheme ?? 'light', test: '' }).toString())
  await page.locator('main').waitFor()
  if (o.textSize) await page.evaluate((size) => document.documentElement.style.setProperty('font-size', size, 'important'), o.textSize)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Words drawn on more than one line inside `selector`. */
const brokenWords = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const broken: string[] = []
    for (const root of Array.from(document.querySelectorAll(s))) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        for (const m of (n.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(n, m.index)
          range.setEnd(n, m.index + m[0].length)
          if (new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size > 1) broken.push(m[0])
        }
      }
    }
    return broken
  }, selector)

const INSET = [
  { component: 'RowList', n: 0, root: '.by-RowList-list', first: '.by-RowList-title', last: '.by-RowList-actions' },
  { component: 'Table', n: 0, root: '.by-Table-frame', first: 'tbody th', last: 'tbody tr > :last-child' },
  { component: 'KeyValue', n: 0, root: '.by-KeyValue-list', first: 'dt', last: null },
] as const

for (const dir of ['ltr', 'rtl'] as const) {
  for (const c of INSET) {
    test(`${c.component}: the container owns the inset · ${dir}`, async ({ page }) => {
      await open(page, c.component, c.n)
      const measured = await page.evaluate(
        ({ root, first, last, direction }) => {
          const source = document.querySelector(root)!
          const wordEdges = (el: Element) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            return range.getBoundingClientRect()
          }
          return ['by-Card-body', 'by-Card-body by-Card-flush', 'by-Card-section'].map((classes) => {
            const card = document.createElement('div')
            card.className = 'by-Card-card'
            card.dir = direction
            card.style.width = '600px'
            const body = document.createElement('div')
            body.className = classes
            body.append(source.cloneNode(true))
            card.append(body)
            document.querySelector('main')!.replaceChildren(card)
            const outer = card.getBoundingClientRect()
            const words = wordEdges(body.querySelector(first)!)
            const end = last === null ? null : wordEdges(body.querySelector(last)!)
            const ltr = direction === 'ltr'
            // Past the card's own border, in from each edge.
            return {
              start: (ltr ? words.left - outer.left : outer.right - words.right) - 1,
              end: end === null ? null : (ltr ? outer.right - end.right : end.left - outer.left) - 1,
              past: body.scrollWidth - body.clientWidth,
            }
          })
        },
        { root: c.root, first: c.first, last: c.last, direction: dir },
      )
      // Card's header pads its title by space-4, 14 px in Munero: so do all three kinds of body, once.
      for (const m of measured) {
        expect(Math.abs(m.start - 14), 'start').toBeLessThanOrEqual(0.6)
        if (m.end !== null) expect(Math.abs(m.end - 14), 'end').toBeLessThanOrEqual(0.6)
        expect(m.past, 'nothing past the body').toBeLessThanOrEqual(0)
      }
    })
  }
}

test('RowList in a padded Card: a tinted row reaches past the words on both sides and stays inside the card', async ({ page }) => {
  await open(page, 'RowList', at('RowList', 'in a padded Card: the words start under its title; selected and failed rows reach past them'), { width: 390 })
  const rows = await page.locator('.by-RowList-row').evaluateAll((all) =>
    all.map((row) => {
      const card = row.closest('.by-Card-card')!.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      const words = row.querySelector('.by-RowList-title')!.getBoundingClientRect()
      return { room: words.left - r.left, start: r.left - card.left, end: card.right - r.right }
    }),
  )
  expect(rows).toHaveLength(4)
  for (const r of rows) {
    expect(r.room).toBeGreaterThanOrEqual(7.5)
    expect(r.start).toBeGreaterThan(0)
    expect(r.end).toBeGreaterThan(0)
  }
})

test('Stack: a paragraph adds nothing to the gap, and two in a row stand at least the paragraph gap apart', async ({ page }) => {
  await open(page, 'Stack', 0)
  const gaps = await page.evaluate(() => {
    const stack = document.querySelector('.by-Stack-stack') as HTMLElement
    const [a, b] = Array.from(stack.children) as [HTMLElement, HTMLElement]
    const between = () => b.getBoundingClientRect().top - a.getBoundingClientRect().bottom
    const two = between()
    const tail = stack.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom
    b.replaceWith(Object.assign(document.createElement('div'), { textContent: 'Not a paragraph' }))
    const next = stack.children[1]!.getBoundingClientRect().top - a.getBoundingClientRect().bottom
    return { two, tail, next }
  })
  expect(gaps.tail).toBe(0)
  expect(gaps.next).toBeCloseTo(8, 1)
  expect(gaps.two).toBeCloseTo(12, 1)
})

for (const dir of ['ltr', 'rtl'] as const) {
  test(`ToggleGroup scroll: never wider than a parent that lets it choose its width · ${dir}`, async ({ page }) => {
    await open(page, 'ToggleGroup', at('ToggleGroup', 'scroll'))
    for (const css of ['display: grid; justify-items: start', 'display: flex; flex-direction: column; align-items: flex-start', 'display: flex', '']) {
      const over = await page.evaluate(
        ([style, direction]) => {
          const group = document.querySelector('main .by-ToggleGroup-group')!
          const parent = document.createElement('div')
          parent.dir = direction
          parent.style.cssText = `${style}; width: 260px`
          document.querySelector('main')!.append(parent)
          parent.append(group.cloneNode(true))
          const p = parent.getBoundingClientRect()
          const row = parent.querySelector('.by-ToggleGroup-items')!
          const r = row.getBoundingClientRect()
          const result = { past: Math.max(r.right - p.right, p.left - r.left), scrolls: row.scrollWidth > row.clientWidth }
          parent.remove()
          return result
        },
        [css, dir] as const,
      )
      expect(over.scrolls, css).toBe(true)
      expect(over.past, css).toBeLessThanOrEqual(0.5)
    }
  })
}

test('ToggleGroup scroll and Table: each end that hides something is marked and fades', async ({ page }) => {
  for (const [component, state, scroller] of [
    ['ToggleGroup', 'scroll, in a narrow place: the end that hides items fades', '.by-ToggleGroup-items'],
    ['Table', 'more columns than fit: each end that hides some fades', '.by-Table-wrap'],
  ] as const) {
    await open(page, component, at(component, state))
    const row = page.locator(scroller)
    const marks = () => row.evaluate((el) => [el.hasAttribute('data-more-start'), el.hasAttribute('data-more-end'), getComputedStyle(el).maskImage !== 'none'])
    await expect.poll(marks, component).toEqual([false, true, true])
    await row.evaluate((el) => {
      el.scrollLeft = 10_000
    })
    await expect.poll(marks, component).toEqual([true, false, true])
  }
})

test('Table: the fade never cuts the focus ring of the region', async ({ page }) => {
  await open(page, 'Table', at('Table', 'more columns than fit: each end that hides some fades'))
  await page.keyboard.press('Tab')
  await expect(page.locator('.by-Table-wrap')).toBeFocused()
  const ring = await page.evaluate(() => {
    const frame = getComputedStyle(document.querySelector('.by-Table-frame')!)
    return { style: frame.outlineStyle, width: parseFloat(frame.outlineWidth), masked: frame.maskImage }
  })
  expect(ring).toEqual({ style: 'solid', width: 2, masked: 'none' })
})

/** Puts the component's root beside a long sentence, in a row they share. */
const besideText = (page: Page, root: string, width: string) =>
  page.evaluate(({ root, width }) => {
    const el = document.querySelector('main ' + root)!
    const row = document.createElement('div')
    row.style.cssText = `display: flex; gap: 8px; width: ${width}`
    const words = document.createElement('div')
    words.textContent = 'Everything the workshop sent back this week, with the notes from each inspection and who signed them'
    row.append(words, el.cloneNode(true))
    document.querySelector('main')!.replaceChildren(row)
  }, { root, width })

test('small controls beside long text keep their words whole: on a phone, in a narrow box and at 200% text', async ({ page }) => {
  for (const [component, root] of [
    ['Kbd', '.by-Kbd-key'],
    ['Tag', '.by-Tag-tag'],
    ['TagGroup', '.by-TagGroup-group'],
    ['Select', '.by-field-field'],
    ['Switch', '.by-Switch-wrap'],
    ['Checkbox', '.by-Checkbox-field'],
    ['Link', '.by-Link-link'],
  ] as const) {
    for (const o of [{ width: 320, box: 'auto' }, { width: 1280, box: '260px' }, { width: 320, box: 'auto', textSize: '200%' }]) {
      await open(page, component, 0, o)
      await besideText(page, root, o.box)
      expect(await brokenWords(page, 'main ' + root), `${component} ${JSON.stringify(o)}`).toEqual([])
      expect(await sideways(page), `${component} ${JSON.stringify(o)}`).toBeLessThanOrEqual(0)
    }
  }
})

for (const c of [
  { component: 'ToggleGroup', state: 'row', root: '.by-ToggleGroup-group', item: '.by-ToggleGroup-item', words: '.by-ToggleGroup-name' },
  { component: 'RadioGroup', state: 'segmented', root: '.by-RadioGroup-segmented', item: '.by-RadioGroup-option', words: '.by-RadioGroup-option' },
]) {
  test(`${c.component}: a word stays whole beside long text, and the group stays in the page`, async ({ page }) => {
    await open(page, c.component, at(c.component, c.state), { width: 320 })
    await page.evaluate((root) => {
      const group = document.querySelector('main ' + root)!
      const row = document.createElement('div')
      row.style.cssText = 'display: flex; gap: 8px'
      const words = document.createElement('div')
      words.textContent = 'Everything the workshop sent back this week, with the notes from each inspection and who signed them'
      row.append(words, group.cloneNode(true))
      document.querySelector('main')!.replaceChildren(row)
    }, c.root)
    expect(await page.locator(c.words).count()).toBeGreaterThan(1)
    expect(await brokenWords(page, c.words)).toEqual([])
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })

  test(`${c.component}: a word too long for the whole row breaks, and none of it is cut`, async ({ page }) => {
    await open(page, c.component, at(c.component, c.state), { width: 320 })
    const past = await page.evaluate(({ root, item, words }) => {
      const group = document.querySelector('main ' + root)!
      const walker = document.createTreeWalker(group.querySelector(words)!, NodeFilter.SHOW_TEXT)
      const text = walker.nextNode()!
      text.textContent = 'Supercalifragilisticexpialidocious_and_more_of_the_same_word'
      const range = document.createRange()
      range.selectNodeContents(text)
      const box = group.querySelector(item)!.getBoundingClientRect()
      const lines = Array.from(range.getClientRects())
      return { lines: lines.length, out: Math.max(...lines.map((r) => Math.max(r.right - box.right, box.left - r.left))) }
    }, c)
    expect(past.lines).toBeGreaterThan(1)
    expect(past.out).toBeLessThanOrEqual(0)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })
}

test('ToggleGroup in forced colours: the selected item is filled and its words show on the fill', async ({ page }, info) => {
  for (const [state, name] of [
    ['row', 'Map'],
    ['scroll', 'North mast'],
  ] as const) {
    await open(page, 'ToggleGroup', at('ToggleGroup', state), { forced: true, scheme: 'dark' })
    test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), info.project.name + ' cannot emulate forced-colors')
    const item = page.locator('.by-ToggleGroup-item[data-selected]')
    await expect(item).toContainText(name)
    const words = item.locator('.by-ToggleGroup-name')
    // The page's own screenshot of their box: one of the element would wait for the hidden words to show again.
    const clip = await words.boundingBox()
    if (!clip) throw new Error(state + ': no words')
    const seen = await page.screenshot({ clip })
    await words.evaluate((el) => el.style.setProperty('visibility', 'hidden'))
    expect(seen.equals(await page.screenshot({ clip })), state).toBe(false)
  }
})

for (const forced of [false, true]) {
  test(`ToggleGroup: waiting keeps its colours and width, and shows a ring · ${forced ? 'forced colours' : 'theme colours'}`, async ({ page }, info) => {
    await open(page, 'ToggleGroup', at('ToggleGroup', 'row'), { forced })
    if (forced) test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), info.project.name + ' cannot emulate forced-colors')
    const look = () =>
      page.locator('.by-ToggleGroup-item').evaluateAll((all) => all.map((b) => ({ width: b.getBoundingClientRect().width, opacity: getComputedStyle(b).opacity, color: getComputedStyle(b).color })))
    const rest = await look()
    await open(page, 'ToggleGroup', at('ToggleGroup', 'pending'), { forced })
    const waiting = await look()
    expect(waiting).toHaveLength(rest.length)
    waiting.forEach((w, i) => {
      expect(Math.abs(w.width - rest[i]!.width)).toBeLessThanOrEqual(0.5)
      expect(w.opacity).toBe('1')
      expect(w.color).toBe(rest[i]!.color)
    })
    const ring = page.locator('.by-ToggleGroup-waiting')
    await expect(ring).toHaveCount(1)
    const seen = await ring.screenshot()
    await ring.evaluate((el) => (el as SVGElement).style.setProperty('opacity', '0'))
    expect(seen.equals(await ring.screenshot())).toBe(false)
  })
}

test('ToggleGroup: hover does not look like selected', async ({ page }) => {
  await open(page, 'ToggleGroup', at('ToggleGroup', 'row'))
  const item = page.getByRole('button', { name: 'List' })
  const ground = () => item.evaluate((el) => getComputedStyle(el).backgroundColor)
  const rest = await ground()
  await item.hover()
  await expect(item).toHaveAttribute('data-hovered')
  expect(await ground()).toBe(rest)
  expect(await item.locator('.by-ToggleGroup-name').evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('underline')
})

test('PageHeader display: the title gets smaller before a word breaks, and keeps its size on a phone', async ({ page }) => {
  for (const [width, textSize] of [
    [390, undefined],
    [320, undefined],
    [390, '32px'],
  ] as const) {
    await open(page, 'PageHeader', at('PageHeader', 'display, for a landing page'), { width, ...(textSize ? { textSize } : {}) })
    expect(await brokenWords(page, 'h1'), `${width} ${textSize ?? ''}`).toEqual([])
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  }
  await open(page, 'PageHeader', at('PageHeader', 'display, for a landing page'), { width: 390 })
  expect(await page.locator('h1').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(36)
  // In a wide window, a narrow column: the size follows the header, not the window.
  await open(page, 'PageHeader', at('PageHeader', 'display, for a landing page'), { width: 1440 })
  for (const column of [400, 260, 180]) {
    await page.evaluate((w) => (document.querySelector('main') as HTMLElement).style.setProperty('width', `${w}px`), column)
    expect(await brokenWords(page, 'h1'), `a ${column} px column`).toEqual([])
  }
})

test('PageHeader and KeyValue keep a width in a parent sized by its content, and never widen a phone', async ({ page }) => {
  for (const [component, root] of [
    ['PageHeader', '.by-PageHeader-header'],
    ['KeyValue', '.by-KeyValue-list'],
  ] as const) {
    for (const width of [1280, 320]) {
      for (const textSize of [undefined, '32px']) {
        await open(page, component, 0, { width, ...(textSize ? { textSize } : {}) })
        for (const css of ['display: inline-block', 'float: left', 'display: table-cell', 'display: grid; width: fit-content']) {
          const got = await page.evaluate(
            ([selector, style]) => {
              const el = document.querySelector(`main ${selector}`)!
              const parent = document.createElement('div')
              parent.style.cssText = style
              parent.append(el.cloneNode(true))
              document.querySelector('main')!.append(parent)
              const w = parent.firstElementChild!.getBoundingClientRect().width
              const over = document.documentElement.scrollWidth - document.documentElement.clientWidth
              parent.remove()
              return { w, over }
            },
            [root, css] as const,
          )
          expect(got.w, `${component} ${width} ${textSize ?? ''} ${css}`).toBeGreaterThanOrEqual(180)
          expect(got.over, `${component} ${width} ${textSize ?? ''} ${css}`).toBeLessThanOrEqual(0)
        }
      }
    }
  }
})

test('AppNav tab bar: one line of tabs at the default text size; at 200% on a phone it takes another line, and no word breaks', async ({ page }) => {
  const lines = () => page.locator('nav .by-AppNav-link:visible').evaluateAll((all) => new Set(all.map((a) => Math.round(a.getBoundingClientRect().top))).size)
  const state = at('AppNav', 'tab bar with More')
  for (const width of [390, 320]) {
    await open(page, 'AppNav', state, { width })
    expect(await lines(), `${width} px`).toBe(1)
    await open(page, 'AppNav', state, { width, textSize: '32px' })
    expect(await lines(), `${width} px, 200%`).toBeGreaterThan(1)
    expect(await brokenWords(page, '.by-AppNav-label')).toEqual([])
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  }
})

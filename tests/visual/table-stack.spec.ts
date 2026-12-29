// Table narrowLayout="stack" in the catalogue, three engines, light and dark. jsdom lays nothing out, so only
// a browser can say that the stacked table is still a table in the engine's own accessibility tree, where each cell
// label sits against its value, that the rows are divided with no border per row, how wide and far apart an action
// cell's controls are, and whether anything scrolls the page sideways. The look:
// stackBelow="medium" stacks under 600 px of the region's own width,
// rows divided by the table's rule, the label beside its value in a label column at least 6rem and 40% of the card.
// The demos are apps/catalog/src/demos.tsx (catalog.table-*).
import { expect, type Locator, type Page, test } from '@playwright/test'

const SCHEMES = ['light', 'dark'] as const
const NARROW = [320, 390] as const

async function open(page: Page, width: number, scheme: 'light' | 'dark') {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, test: '', filter: 'Table' }).toString() + '#table')
  await expect(page.getByTestId('catalog.table-stack')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const pageOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

/** The px value of a space token, resolved by the browser (it may be written in rem). */
const tokenPx = (page: Page, token: string) =>
  page.evaluate((t) => {
    const probe = document.createElement('div')
    probe.style.width = `var(${t})`
    document.body.append(probe)
    const w = probe.getBoundingClientRect().width
    probe.remove()
    return w
  }, token)

interface LabelPlacement {
  readonly labels: number
  readonly worst: { readonly besideBy: number; readonly firstLineOffset: number; readonly labelLines: number; readonly text: string }[]
}

/**
 * For every cell label in a table: its first line against its value's first line (both read from the text's own line
 * boxes, not the elements' boxes), how far it ends before the value starts, and how many lines it takes.
 */
function labelPlacement(table: Locator): Promise<LabelPlacement> {
  return table.evaluate((root) => {
    const lines = (el: Element) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
      const tops = [...new Set(rects.map((r) => Math.round(r.top)))].sort((a, b) => a - b)
      return { rects, tops }
    }
    const labels = Array.from(root.querySelectorAll('[data-testid$=".cell-label"]'))
    const worst = labels.map((label) => {
      const value = label.nextElementSibling!
      const l = lines(label)
      const v = lines(value)
      const lFirst = l.rects.filter((r) => Math.round(r.top) === l.tops[0])
      const vFirst = v.rects.filter((r) => Math.round(r.top) === v.tops[0])
      const mid = (rs: DOMRect[]) => (Math.min(...rs.map((r) => r.top)) + Math.max(...rs.map((r) => r.bottom))) / 2
      return {
        besideBy: Math.min(...v.rects.map((r) => r.left)) - Math.max(...l.rects.map((r) => r.right)),
        firstLineOffset: Math.abs(mid(lFirst) - mid(vFirst)),
        labelLines: l.tops.length,
        text: label.textContent ?? '',
      }
    })
    return { labels: labels.length, worst }
  })
}

interface RowLook {
  readonly rows: number
  readonly sides: number
  readonly backgrounds: string[]
  readonly bottoms: number[]
}

/** The borders and background each stacked body row paints. */
function rowLook(table: Locator): Promise<RowLook> {
  return table.evaluate((root) => {
    const rows = Array.from(root.querySelectorAll('tbody > tr'))
    const width = (v: string) => Number.parseFloat(v) || 0
    let sides = 0
    for (const tr of rows) {
      const s = getComputedStyle(tr)
      sides += width(s.borderTopWidth) + width(s.borderLeftWidth) + width(s.borderRightWidth)
      for (const cell of Array.from(tr.children)) {
        const c = getComputedStyle(cell)
        sides += width(c.borderTopWidth) + width(c.borderLeftWidth) + width(c.borderRightWidth) + width(c.borderBottomWidth)
      }
    }
    return {
      rows: rows.length,
      sides,
      backgrounds: rows.map((tr) => getComputedStyle(tr).backgroundColor),
      bottoms: rows.map((tr) => width(getComputedStyle(tr).borderBottomWidth)),
    }
  })
}

interface ActionGeometry {
  readonly cellWidth: number
  readonly rowWidth: number
  readonly labels: number
  readonly heights: number[]
  readonly gap: number
}

/** The first body row's action cell: its width against the row's, its controls' heights and the gap between the first two. */
function actionGeometry(table: Locator): Promise<ActionGeometry> {
  return table.evaluate((root) => {
    const tr = root.querySelector('tbody > tr')!
    const cell = tr.lastElementChild!
    const boxes = Array.from(cell.querySelectorAll('button')).map((b) => b.getBoundingClientRect())
    const [a, b] = boxes
    // The gap between the two boxes, measured as they sit: beside each other, or the second wrapped under the first.
    const gap = !a || !b ? Number.NaN : Math.round(b.top) === Math.round(a.top) ? b.left - a.right : b.top - a.bottom
    const pad = (el: Element) => {
      const s = getComputedStyle(el)
      return Number.parseFloat(s.paddingLeft) + Number.parseFloat(s.paddingRight)
    }
    return {
      cellWidth: cell.getBoundingClientRect().width,
      rowWidth: tr.getBoundingClientRect().width - pad(tr),
      labels: cell.querySelectorAll('[data-testid$=".cell-label"]').length,
      heights: boxes.map((r) => r.height),
      gap,
    }
  })
}

async function axRoles(page: Page, table: Locator): Promise<string[]> {
  await table.evaluate((el) => el.setAttribute('data-probe-ax', ''))
  const cdp = await page.context().newCDPSession(page)
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-probe-ax]' })
  const { node } = await cdp.send('DOM.describeNode', { nodeId })
  const { nodes } = await cdp.send('Accessibility.getFullAXTree')
  await table.evaluate((el) => el.removeAttribute('data-probe-ax'))
  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const start = nodes.find((n) => n.backendDOMNodeId === node.backendNodeId)
  if (!start) throw new Error('the table is not in the accessibility tree')
  const roles: string[] = []
  const walk = (id: string) => {
    const n = byId.get(id)
    if (!n) return
    if (!n.ignored && typeof n.role?.value === 'string') roles.push(n.role.value)
    for (const child of n.childIds ?? []) walk(child)
  }
  walk(start.nodeId)
  return roles
}

for (const scheme of SCHEMES) {
  for (const width of NARROW) {
    test(['Table stacked', scheme, width + 'px'].join(' · '), async ({ page, browserName }, info) => {
      await open(page, width, scheme)
      const region = page.getByTestId('catalog.table-stack')
      const table = page.getByTestId('catalog.table-stack.table')
      await region.scrollIntoViewIfNeeded()
      await expect(region).toHaveAttribute('data-layout', 'stacked')

      // Still a table in the engine's own tree, which screen readers read (Chromium; Playwright's aria snapshot reads the DOM).
      if (browserName === 'chromium') {
        const roles = await axRoles(page, table)
        expect(roles[0]).toBe('table')
        for (const role of ['row', 'columnheader', 'rowheader', 'cell']) expect(roles, role).toContain(role)
        expect(roles.filter((r) => r === 'columnheader')).toHaveLength(5)
        expect(roles.filter((r) => r === 'cell')).toHaveLength(12)
      }

      // Each label beside its value, its first line on the value's first line.
      const placed = await labelPlacement(table)
      expect(placed.labels, 'the instrument sees the labels: four a row, three rows').toBe(12)
      for (const p of placed.worst) {
        expect(p.besideBy, `"${p.text}" ends before its value starts`).toBeGreaterThanOrEqual(0)
        expect(p.firstLineOffset, `"${p.text}" first line on its value's first line`).toBeLessThanOrEqual(4)
      }

      // A label longer than its column wraps under itself, beside its value, never above it.
      const long = await labelPlacement(page.getByTestId('catalog.table-stack-long.table'))
      const twoLine = long.worst.filter((p) => p.text === 'Started, local date and time')
      expect(twoLine.length, 'the long sample has its long label').toBeGreaterThan(0)
      expect(Math.max(...twoLine.map((p) => p.labelLines)), 'the long label wraps').toBeGreaterThanOrEqual(2)
      for (const p of long.worst) {
        expect(p.besideBy, `"${p.text}" beside its value`).toBeGreaterThanOrEqual(0)
        expect(p.firstLineOffset, `"${p.text}" first line on its value's first line`).toBeLessThanOrEqual(4)
      }

      // Rows divided by the table's rule: a bottom rule between rows, none after the last, no other border or background.
      const look = await rowLook(table)
      expect(look.rows).toBe(3)
      expect(look.sides, 'no border per row or cell but the divider').toBe(0)
      expect(look.bottoms.slice(0, -1).every((b) => b >= 1), 'a rule under every row but the last').toBe(true)
      expect(look.bottoms.at(-1)).toBe(0)
      for (const bg of look.backgrounds) expect(bg, 'no background per row').toBe('rgba(0, 0, 0, 0)')

      // A stacked table that fits has no tab stop.
      await expect(region).not.toHaveAttribute('tabindex')

      // The isAction column: the card's full width, no label, 44 px targets, the controls never touching.
      const actions = page.getByTestId('catalog.table-stack-actions')
      await expect(actions).toHaveAttribute('data-layout', 'stacked')
      const a = await actionGeometry(page.getByTestId('catalog.table-stack-actions.table'))
      expect(a.heights.length, 'the first row has two controls').toBe(2)
      expect(a.labels).toBe(0)
      expect(Math.abs(a.cellWidth - a.rowWidth), 'the action line spans the card').toBeLessThanOrEqual(1)
      for (const h of a.heights) expect(h).toBeGreaterThanOrEqual(44)
      const space2 = await tokenPx(page, '--space-2')
      expect(space2).toBeGreaterThan(0)
      expect(a.gap, 'the controls are at least --space-2 apart').toBeGreaterThanOrEqual(space2 - 0.5)

      // Either layout: the hidden record names stay in their region (position: relative), the page never scrolls sideways.
      for (const id of ['catalog.table-stack-actions', 'catalog.table-scroll-actions']) {
        expect(await page.getByTestId(id).evaluate((el) => getComputedStyle(el).position), id).toBe('relative')
      }
      await expect(page.getByTestId('catalog.table-scroll-actions')).not.toHaveAttribute('data-layout')
      expect(await pageOverflow(page), 'no sideways page scroll').toBeLessThanOrEqual(0)

      // The row header set on the second column comes first while stacked; with none, every line is labelled.
      const statusFirst = page.getByTestId('catalog.table-stack-status-first.table')
      expect(await statusFirst.evaluate((t) => t.querySelector('tbody > tr')?.firstElementChild?.getAttribute('scope'))).toBe('row')
      expect((await labelPlacement(page.getByTestId('catalog.table-stack-no-row-header.table'))).labels).toBe(15)

      for (const id of ['table-stack', 'table-stack-long', 'table-stack-actions', 'table-stack-no-row-header', 'table-stack-status-first', 'table-stack-card', 'table-stack-empty', 'table-stack-loading', 'table-scroll-actions']) {
        await page.getByTestId('catalog.' + id).screenshot({ path: info.outputPath(id + '.png') })
      }
    })
  }

  test(['Table stacked demos are tables at 1440', scheme].join(' · '), async ({ page }, info) => {
    await open(page, 1440, scheme)
    await expect(page.getByTestId('catalog.table-stack')).toHaveAttribute('data-layout', 'table')
    await expect(page.getByTestId('catalog.table-stack-actions')).toHaveAttribute('data-layout', 'table')
    // As a table the action column's header is visible text, and the controls still never touch.
    await expect(page.getByTestId('catalog.table-stack-actions').getByRole('columnheader', { name: 'Actions' })).toBeVisible()
    const a = await actionGeometry(page.getByTestId('catalog.table-stack-actions.table'))
    expect(a.gap).toBeGreaterThanOrEqual((await tokenPx(page, '--space-2')) - 0.5)
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0)
    await page.getByTestId('catalog.table-stack').screenshot({ path: info.outputPath('table-stack-1440.png') })
    await page.getByTestId('catalog.table-stack-actions').screenshot({ path: info.outputPath('table-stack-actions-1440.png') })
  })
}

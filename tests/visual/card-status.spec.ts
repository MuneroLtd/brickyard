// Card status layout in the catalogue: at 1440 the status sits on the heading's line right after it, with
// sub and actions at the end of the header; at 320 and 390 a long title wraps and the status follows it on the next
// line, without overlap; sub and actions stay together at the end (actions never wrap alone to the start); on a
// whole-card link the status describes the link; nothing scrolls the page sideways. Light and dark. The demos are
// apps/catalog/src/demos.tsx.
import { expect, type Locator, type Page, test } from '@playwright/test'

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Card', brand: 'munero', theme: scheme, test: '' }).toString() + '#card')
  await expect(page.getByTestId('catalog.card-heading-status')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

interface HeaderGeometry {
  readonly header: Box
  readonly title: Box
  readonly titleLines: number
  readonly status: Box
  readonly sub: Box | null
  readonly actions: Box | null
}

/** The header's content box and its parts' boxes, and how many lines the heading's text runs to. */
function geometry(card: Locator): Promise<HeaderGeometry> {
  return card.evaluate((el) => {
    const id = el.getAttribute('data-testid')!
    const part = (name: string) => el.querySelector(`[data-testid="${id}.${name}"]`)
    const box = (e: Element | null) => {
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }
    const header = part('header')!
    const cs = getComputedStyle(header)
    const hb = header.getBoundingClientRect()
    const title = part('title')!
    const range = document.createRange()
    range.selectNodeContents(title)
    const lineTops = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)))
    return {
      header: { left: hb.left + parseFloat(cs.paddingLeft), right: hb.right - parseFloat(cs.paddingRight), top: hb.top, bottom: hb.bottom },
      title: box(title)!,
      titleLines: lineTops.size,
      status: box(part('status'))!,
      sub: box(part('sub')),
      actions: box(part('actions')),
    }
  })
}

const overlaps = (a: Box, b: Box) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Card status layout', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, scheme)
      const wide = width === 1440

      // Status, sub-line and actions.
      const main = page.getByTestId('catalog.card-heading-status')
      await main.scrollIntoViewIfNeeded()
      const m = await geometry(main)
      expect(m.sub).not.toBeNull()
      expect(m.actions).not.toBeNull()
      const sub = m.sub!
      const actions = m.actions!
      for (const [a, b] of [[m.title, m.status], [m.status, sub], [m.status, actions], [m.title, sub], [m.title, actions]] as const) {
        expect(overlaps(a, b), 'no overlap at ' + width).toBe(false)
      }
      expect(Math.abs(m.header.right - actions.right), 'actions flush to the end at ' + width).toBeLessThanOrEqual(1)
      expect(sub.right, 'sub before actions').toBeLessThanOrEqual(actions.left + 0.5)
      if (wide) {
        // One line: the status right after the heading, sub and actions at the end.
        const mid = (b: Box) => (b.top + b.bottom) / 2
        expect(Math.abs(mid(m.status) - mid(m.title)), 'status on the heading line').toBeLessThanOrEqual(2)
        expect(m.status.left - m.title.right, 'status right after the heading').toBeGreaterThan(0)
        expect(m.status.left - m.title.right).toBeLessThanOrEqual(12)
        expect(Math.abs(mid(actions) - mid(m.title)), 'actions on the heading line').toBeLessThanOrEqual(4)
      } else if (Math.round(sub.top) !== Math.round(actions.top)) {
        // Wrapped within the end group: actions under sub, still at the end, never alone at the start.
        expect(actions.left - m.header.left, 'actions not at the start at ' + width).toBeGreaterThan(1)
      }

      // A long title wraps and the status follows it on the next line.
      const long = page.getByTestId('catalog.card-heading-status-long')
      await long.scrollIntoViewIfNeeded()
      const l = await geometry(long)
      expect(l.sub).not.toBeNull()
      for (const [a, b] of [[l.title, l.status], [l.status, l.sub!], [l.title, l.sub!]] as const) {
        expect(overlaps(a, b), 'long title: no overlap at ' + width).toBe(false)
      }
      expect(l.status.left, 'status after the heading').toBeGreaterThanOrEqual(l.header.left - 0.5)
      if (!wide) {
        expect(l.titleLines, 'the long title wraps at ' + width).toBeGreaterThanOrEqual(2)
        expect(l.status.top, 'the status follows the wrapped title').toBeGreaterThanOrEqual(l.title.bottom - 0.5)
        expect(Math.abs(l.status.left - l.header.left), 'the status starts its line').toBeLessThanOrEqual(1)
      }
      expect(l.status.right).toBeLessThanOrEqual(l.header.right + 0.5)

      // A whole-card link: the status shows, outside the link, and describes it.
      const linkCard = page.getByTestId('catalog.card-heading-status-link')
      const link = linkCard.getByRole('link', { name: 'Harbour Lane' })
      await expect(link).toHaveAccessibleName('Harbour Lane')
      await expect(link).toHaveAccessibleDescription('linked')
      await expect(linkCard.getByTestId('catalog.card-heading-status-link.status')).toBeVisible()

      // Nothing scrolls the page sideways.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'no sideways scroll').toBeLessThanOrEqual(0)

      await main.screenshot({ path: info.outputPath('card-status.png') })
      await long.screenshot({ path: info.outputPath('card-status-long.png') })
      await linkCard.screenshot({ path: info.outputPath('card-status-link.png') })
    })
  }
}

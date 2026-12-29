// Avatar in a browser: jsdom lays nothing out, loads no picture and has no server render, so the mark's size, the
// initials' contrast and fit at 200% text, a picture replacing the initials once loaded, a picture that failed before
// hydration and the alignment beside a name in a RowList row and a Card heading are only true here. Walked on the
// catalogue's Avatar demos (apps/catalog/src/demos.tsx) at 320, 390 and 1440, light and dark, and on the built site's
// Avatar page, whose
// catalogue states are rendered on the server.
import { expect, type Locator, type Page, test } from '@playwright/test'
import { hydrated, SITE } from './site-pages'

test.use({ actionTimeout: 15_000 })
const FIRST_RENDER = 60_000

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [390, 1440] as const

const MARKS = ['catalog.avatar-mira', 'catalog.avatar-tomasz', 'catalog.avatar-emile', 'catalog.avatar-field-team', 'catalog.avatar-northfield', 'catalog.avatar-harbour', 'catalog.avatar-kiln'] as const

async function open(page: Page, scheme: 'light' | 'dark', width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  const q = new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, filter: 'Avatar', test: '' })
  await page.goto('./?' + q.toString() + '#avatar')
  await expect(page.getByTestId('catalog.avatar-mira')).toBeVisible({ timeout: FIRST_RENDER })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const rgb = (c: string): [number, number, number] => {
  const m = c.match(/[\d.]+/g)
  if (!m || m.length < 3) throw new Error('not an rgb colour: ' + c)
  return [Number(m[0]), Number(m[1]), Number(m[2])]
}
const lum = ([r, g, b]: [number, number, number]) => {
  const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** The mark's box, the theme's chip height, its colours, and the initials' box. */
function measure(mark: Locator) {
  return mark.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    const initials = el.querySelector('[data-testid$=".initials"]')
    const i = initials?.getBoundingClientRect()
    return {
      width: r.width,
      height: r.height,
      chip: parseFloat(s.getPropertyValue('--size-chip')),
      color: s.color,
      background: s.backgroundColor,
      ariaHidden: el.getAttribute('aria-hidden'),
      inside: i ? i.left >= r.left - 0.5 && i.right <= r.right + 0.5 && i.top >= r.top - 0.5 && i.bottom <= r.bottom + 0.5 : false,
    }
  })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['every mark is chip height and square, aria-hidden, its initials at 7:1', scheme, String(width)].join(' · '), async ({ page }) => {
      await open(page, scheme, width)
      for (const id of MARKS) {
        const m = await measure(page.getByTestId(id))
        expect(m.chip, id).toBeGreaterThan(0)
        expect(m.height, id).toBeCloseTo(m.chip, 1)
        expect(m.width, id).toBeCloseTo(m.chip, 1)
        expect(m.ariaHidden, id).toBe('true')
        expect(m.inside, id + ': initials inside the mark').toBe(true)
        expect(contrast(m.color, m.background), id).toBeGreaterThanOrEqual(7)
      }
      const doc = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(doc, 'no sideways scroll').toBeLessThanOrEqual(0)
    })
  }

  test(['a picture replaces the initials once loaded; a broken one keeps them', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, 1440)
    const loaded = page.getByTestId('catalog.avatar-harbour')
    await expect(loaded).toHaveAttribute('data-state', 'idle')
    await expect(page.getByTestId('catalog.avatar-harbour.image')).toBeVisible()
    const cover = await loaded.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const img = el.querySelector('img')?.getBoundingClientRect()
      const b = parseFloat(getComputedStyle(el).borderTopWidth)
      return img ? Math.abs(img.width - (r.width - 2 * b)) < 0.5 && Math.abs(img.height - (r.height - 2 * b)) < 0.5 : false
    })
    expect(cover, 'the picture covers the square').toBe(true)

    const broken = page.getByTestId('catalog.avatar-kiln')
    await expect(broken).toHaveAttribute('data-state', 'error')
    await expect(page.getByTestId('catalog.avatar-kiln.image')).toBeHidden()
    await expect(page.getByTestId('catalog.avatar-kiln.initials')).toHaveText('OK')
    await expect(page.getByTestId('catalog.avatar-kiln.initials')).toBeVisible()
  })

  test(['at 200% text the initials still fit inside the mark', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, 1440)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    for (const id of MARKS) {
      const m = await measure(page.getByTestId(id))
      expect(m.height, id).toBeCloseTo(m.chip, 1)
      expect(m.inside, id + ': initials inside the mark at 200%').toBe(true)
    }
  })

  for (const width of [320, 1440] as const) {
    test(['beside its name in a RowList row: centred against title and meta, both lined up after it', scheme, String(width)].join(' · '), async ({ page }) => {
      await open(page, scheme, width)
      for (const row of ['harbour', 'northfield', 'kiln'] as const) {
        const at = await page.getByTestId('catalog.avatar-rows.' + row).evaluate((li) => {
          const box = (sel: string) => li.querySelector(sel)!.getBoundingClientRect()
          const mark = box('[data-testid^="catalog.avatar-row-"]')
          const main = box('[class*="by-RowList-main"]')
          const title = box('[class*="by-RowList-title"]')
          const meta = box('[class*="by-RowList-meta"]')
          const line = parseFloat(getComputedStyle(li.querySelector('[class*="by-RowList-title"]')!).lineHeight)
          return {
            markRight: mark.right,
            centreGap: Math.abs(mark.top + mark.height / 2 - (main.top + main.height / 2)),
            titleLeft: title.left,
            titleBottom: title.bottom,
            metaLeft: meta.left,
            metaTop: meta.top,
            titleLines: Math.round(title.height / line),
          }
        })
        expect(at.centreGap, row + ': the mark centred against title and meta').toBeLessThanOrEqual(1)
        expect(at.titleLeft, row + ': the title after the mark').toBeGreaterThan(at.markRight)
        expect(Math.abs(at.metaLeft - at.titleLeft), row + ': the meta lined up under the title').toBeLessThanOrEqual(0.5)
        expect(at.metaTop, row + ': the meta below the title').toBeGreaterThanOrEqual(at.titleBottom - 0.5)
        if (row === 'northfield' && width === 320) expect(at.titleLines, 'the long title wraps after the mark').toBeGreaterThan(1)
      }
      // The row's link is named by its words: the mark is hidden from assistive tech.
      await expect(page.getByTestId('catalog.avatar-rows.harbour.link')).toHaveAccessibleName(/^Harbour Lane/)
      const doc = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(doc, 'no sideways scroll').toBeLessThanOrEqual(0)
    })
  }

  test(['in a Card heading the mark is centred against the name, and a long title wraps beside it', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, 390)
    for (const [mark, card] of [
      ['catalog.avatar-card-harbour', 'catalog.avatar-card-link'],
      ['catalog.avatar-card-northfield', 'catalog.avatar-card-long'],
    ] as const) {
      const at = await page.getByTestId(mark).evaluate((el) => {
        const heading = el.closest('h1, h2, h3, h4, h5, h6')
        const name = el.parentElement?.nextElementSibling
        const r = el.getBoundingClientRect()
        const n = name?.getBoundingClientRect()
        const lines = name && n ? Math.round(n.height / parseFloat(getComputedStyle(name).lineHeight)) : 0
        return { centre: r.top + r.height / 2, nameCentre: n ? n.top + n.height / 2 : NaN, nameLeft: n?.left ?? NaN, right: r.right, heading: heading?.textContent ?? '', lines }
      })
      expect(Math.abs(at.centre - at.nameCentre), mark + ': centred against the name').toBeLessThanOrEqual(1)
      expect(at.nameLeft - at.right, mark + ': the 8 px gap').toBeCloseTo(8, 0)
      // The heading's name is the words: the initials are hidden from assistive tech.
      const heading = page.getByTestId(card).getByRole('heading')
      await expect(heading).toHaveAccessibleName(card === 'catalog.avatar-card-link' ? 'Harbour Lane' : 'Northfield Joinery and Fitting Ltd, Leeds workshop')
      if (card === 'catalog.avatar-card-long') expect(at.lines, 'the long title wraps').toBeGreaterThan(1)
    }
  })
}

// The site pre-renders each component's catalogue states, so the broken picture is in the served HTML and fails
// before React hydrates: no onError reaches React, and the mark reads the image after mount.
test('a picture that failed before hydration shows the initials with data-state="error" once hydrated', async ({ page, request }) => {
  const html = await (await request.get(SITE + '/components/avatar/')).text()
  expect(html).toContain('src="data:image/png;base64,broken"')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(SITE + '/components/avatar/')
  await hydrated(page)
  const state = page.locator('li[data-catalogue-state="a broken picture"] [aria-hidden="true"][data-state]')
  await expect(state).toHaveCount(1)
  await expect(state).toHaveAttribute('data-state', 'error')
  await expect(state.locator('img')).toBeHidden()
  await expect(state.locator('span').first()).toHaveText('OK')
  const loaded = page.locator('li[data-catalogue-state="a picture"] [aria-hidden="true"][data-state]')
  await expect(loaded).toHaveAttribute('data-state', 'idle')
  await expect(loaded.locator('img')).toBeVisible()
})

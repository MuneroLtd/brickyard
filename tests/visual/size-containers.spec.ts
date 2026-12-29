// A component whose root is an inline-size container keeps its width in a shrink-to-fit parent.
// Inline-size containment lays the root out as if it were empty on the inline axis (css-contain-3), so in a parent that
// sizes its children fit-content (a grid with justify-items: start, as the site's state tiles are) the root was 0 px
// wide: ChapterList's strip 0 px with 18 px chapters, every Card 2 px, Disclosure and KeyValue 0 px, AppBar 32 px. On
// the built site, in the components' own pages at 320 and 1440 px: each state's root fills its tile (a nested one, or a
// DisclosureGroup's members, nearly so), a copy of it in a 250 px `display: grid; justify-items: start` box is at least 249 px wide, and the audit's 44 px target check finds
// nothing in the Card and ChapterList tiles (the "Atlas" link card and every chapter).
import { expect, type Page, test } from '@playwright/test'
import { audit } from './audit'
import { hydrated, SITE } from './site-pages'

/**
 * Each measured component's page and its roots' classes (CSS Modules: by-<file>-<class>, vite.config.ts). Disclosure's
 * page also shows DisclosureGroup, whose root is no container but holds Disclosures that fill it.
 */
const COMPONENTS = [
  { slug: 'card', roots: ['by-Card-card'] },
  { slug: 'chapterlist', roots: ['by-ChapterList-strip'] },
  { slug: 'disclosure', roots: ['by-Disclosure-root', 'by-Disclosure-group'] },
  { slug: 'keyvalue', roots: ['by-KeyValue-list'] },
  { slug: 'appbar', roots: ['by-AppBar-bar'] },
] as const
/** A root nested in a state (a Disclosure in a Card) is inside at most a card's border and padding. */
const NESTED_INSET = 64

const WIDTHS = [320, 1440] as const
const TILE_BODY = '.by-ComponentPage-tileBody'

async function open(page: Page, slug: string, width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`${SITE}/components/${slug}/`)
  await hydrated(page)
  // A phone folds the states after the third; a folded one has no size to measure.
  const more = page.getByRole('button', { name: /^Show all \d+ states$/ })
  if (width < 600 && (await more.count()) > 0) await more.click()
}

for (const { slug, roots } of COMPONENTS) {
  for (const width of WIDTHS) {
    test(`${slug} · ${width}: every state's root fills its tile, and a copy fills a 250 px justify-items:start box`, async ({ page }) => {
      await open(page, slug, width)
      const measured = await page.evaluate(
        ({ tileBody, rootClasses, inset }) => {
          // Every root in a tile: one that is the tile's own child fills it; one nested in the state (a Disclosure in a
          // Card or a group) is at most a card's border and padding narrower.
          const fills: { state: string; root: number; min: number }[] = []
          const selector = rootClasses.map((c) => '.' + c).join(', ')
          for (const body of Array.from(document.querySelectorAll<HTMLElement>(tileBody))) {
            const state = body.closest('[data-catalogue-state]')?.getAttribute('data-catalogue-state') ?? 'the example'
            for (const el of Array.from(body.querySelectorAll(selector))) {
              // A state that puts it in a narrow place of its own (an inline style on a wrapper) sets the width itself.
              if (el.parentElement?.closest('[style]') && body.contains(el.parentElement.closest('[style]'))) continue
              const min = el.parentElement === body ? body.clientWidth - 1 : body.clientWidth - inset
              fills.push({ state: `${state} (${el.className.split(' ')[0]})`, root: el.getBoundingClientRect().width, min })
            }
          }
          const rootClass = rootClasses[0]
          // A copy of the first root in a box that sizes its children fit-content, as the TC states it. Styled through
          // the CSSOM, so the site's CSP (no inline style attributes) holds.
          const first = document.querySelector(`${tileBody} > .${rootClass}`)
          const box = document.createElement('div')
          box.style.setProperty('display', 'grid')
          box.style.setProperty('justify-items', 'start')
          box.style.setProperty('inline-size', '250px')
          box.appendChild(first!.cloneNode(true))
          document.querySelector('main')!.appendChild(box)
          const copy = (box.firstElementChild as HTMLElement).getBoundingClientRect().width
          box.remove()
          return { fills, copy }
        },
        { tileBody: TILE_BODY, rootClasses: [...roots], inset: NESTED_INSET },
      )
      expect(measured.fills.length, `states of ${slug} shown in a tile`).toBeGreaterThan(0)
      for (const f of measured.fills) expect(f.root, `${f.state}: ${f.root} px, at least ${f.min} px`).toBeGreaterThanOrEqual(f.min)
      expect(measured.copy, `a copy in a 250 px justify-items:start box`).toBeGreaterThanOrEqual(249)
    })
  }
}

for (const width of WIDTHS) {
  test(`card and chapterlist · ${width}: the "Atlas" link card and every chapter pass the 44 px target check`, async ({ page }) => {
    await open(page, 'card', width)
    const atlas = page.locator('[data-catalogue-state="the whole card is a link"]')
    await expect(atlas.getByRole('link', { name: /Atlas/ })).toHaveCount(1)
    const card = await page.evaluate(audit, { roots: ['[data-catalogue-state="the whole card is a link"]'], focus: false, minTarget: 44 })
    expect(card.filter((p) => p.check === 'target').map((p) => p.where + ' · ' + p.detail)).toEqual([])

    await open(page, 'chapterlist', width)
    // The chapters (keyed options): the empty and loading states' option is React Aria's display: contents wrapper.
    const options = await page.locator(`${TILE_BODY} [role="option"][data-key]`).evaluateAll((els) => els.map((o) => o.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })))
    expect(options.length).toBeGreaterThan(0)
    for (const o of options) {
      expect(o.w).toBeGreaterThanOrEqual(44)
      expect(o.h).toBeGreaterThanOrEqual(44)
    }
    const chapters = await page.evaluate(audit, { roots: [TILE_BODY], focus: false, minTarget: 44 })
    expect(chapters.filter((p) => p.check === 'target').map((p) => p.where + ' · ' + p.detail)).toEqual([])
  })
}

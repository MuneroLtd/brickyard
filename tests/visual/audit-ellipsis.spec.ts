// The audit's clipped-text check on text cut with an ellipsis (a line clamp or text-overflow): allowed only where the
// whole text is still exposed. Each case is a page built here, so the check is proved against the failure it exists
// for, not only against the catalogue: a clamped text with no way to its full words must be reported, and a clamped
// text inside a link or button that names itself from its content (no aria-label or aria-labelledby: accname 1.2,
// https://www.w3.org/TR/accname-1.2/ step 2F) must not, because that name holds every word.
import { expect, type Page, test } from '@playwright/test'
import { audit, type Problem } from './audit'

const WORDS = 'The upstream refused the connection after three retries, so the export was stopped and nothing was written to the archive at all.'
const CLAMP = 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;width:160px;font:16px/1.5 sans-serif'

async function clipped(page: Page, body: string): Promise<Problem[]> {
  await page.setContent('<!doctype html><html lang="en"><body><main>' + body + '</main></body></html>')
  const problems = await page.evaluate(audit, { roots: ['main'], focus: false, minTarget: 0 })
  return problems.filter((p) => p.check === 'clipped')
}

test.describe('audit: text cut with an ellipsis', () => {
  test('the clamp really cuts the text in this engine (or every case below proves nothing)', async ({ page }) => {
    await page.setContent('<!doctype html><html lang="en"><body><main><span id="t" style="' + CLAMP + '">' + WORDS + '</span></main></body></html>')
    const cut = await page.evaluate(() => {
      const el = document.getElementById('t') as HTMLElement
      return el.scrollHeight > el.clientHeight + 1
    })
    expect(cut).toBe(true)
  })

  test('reported where nothing exposes the full text', async ({ page }) => {
    const ps = await clipped(page, '<div><span style="' + CLAMP + '">' + WORDS + '</span></div>')
    expect(ps.map((p) => p.detail)).toEqual(['truncated with an ellipsis but the full text is not exposed (title or accessible name)'])
  })

  test('reported inside a link whose aria-label replaces its content', async ({ page }) => {
    const ps = await clipped(page, '<a href="#e1" aria-label="Open the error"><span style="' + CLAMP + '">' + WORDS + '</span></a>')
    expect(ps).toHaveLength(1)
  })

  test('reported inside a link named by aria-labelledby', async ({ page }) => {
    const ps = await clipped(page, '<span id="n">Open</span><a href="#e1" aria-labelledby="n"><span style="' + CLAMP + '">' + WORDS + '</span></a>')
    expect(ps).toHaveLength(1)
  })

  test('reported when the cut text is hidden from the name (aria-hidden)', async ({ page }) => {
    const ps = await clipped(page, '<a href="#e1">Error <span aria-hidden="true" style="' + CLAMP + '">' + WORDS + '</span></a>')
    expect(ps).toHaveLength(1)
  })

  test('allowed inside a link named from its content: the name holds every word', async ({ page }) => {
    const ps = await clipped(page, '<a href="#e1"><b>ConnectionError</b> <span style="' + CLAMP + '">' + WORDS + '</span></a>')
    expect(ps).toEqual([])
  })

  test('allowed inside a button named from its content', async ({ page }) => {
    const ps = await clipped(page, '<button type="button"><span style="' + CLAMP + '">' + WORDS + '</span></button>')
    expect(ps).toEqual([])
  })

  test('allowed where a title holds the full text (unchanged)', async ({ page }) => {
    const ps = await clipped(page, '<div title="' + WORDS + '"><span style="' + CLAMP + '">' + WORDS + '</span></div>')
    expect(ps).toEqual([])
  })
})

// The overlap check on a line clamp: the lines the clamp hides are not drawn, so they cannot overlap the text below.
// The clamped element clips its own text (it is the element with overflow hidden), and the audit used to measure its
// text against its ancestors' clipping only, so it reported every hidden line as drawn over whatever came next: a
// search result's clamped summary over the next result at 320 px. A line the clamp shows is still measured.
async function overlaps(page: Page, body: string): Promise<Problem[]> {
  await page.setContent('<!doctype html><html lang="en"><body style="margin:0"><main>' + body + '</main></body></html>')
  const problems = await page.evaluate(audit, { roots: ['main'], focus: false, minTarget: 0 })
  return problems.filter((p) => p.check === 'overlap')
}

test.describe('audit: lines a clamp hides', () => {
  const next = '<p style="margin:0;width:160px;font:16px/1.5 sans-serif">The next result</p>'

  test('a clamped text named from its link is not drawn over the text below it', async ({ page }) => {
    const ps = await overlaps(page, '<a href="#r1"><span style="' + CLAMP + '">' + WORDS + '</span></a>' + next)
    expect(ps).toEqual([])
  })

  test('nor is a clamped text whose words sit in a child element', async ({ page }) => {
    const ps = await overlaps(page, '<a href="#r1"><span style="' + CLAMP + '"><b>' + WORDS + '</b></span></a>' + next)
    expect(ps).toEqual([])
  })

  test('a line the clamp shows is still reported when text is drawn over it', async ({ page }) => {
    const over = '<span style="position:absolute;left:0;top:0;font:16px/1.5 sans-serif">Over the first line</span>'
    const ps = await overlaps(page, '<div style="position:relative"><a href="#r1"><span style="' + CLAMP + '">' + WORDS + '</span></a>' + over + '</div>')
    expect(ps.length).toBeGreaterThan(0)
  })
})

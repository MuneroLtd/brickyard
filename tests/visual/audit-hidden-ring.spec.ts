// The audit on two things it used to misread. Each case is a page built here, as in
// audit-ellipsis.spec.ts, so the check is proved against the failure it exists for.
// - Content hidden until found: hidden="until-found" maps to content-visibility: hidden, not display: none
//   (html.spec.whatwg.org/multipage/rendering.html#hidden-elements). Its contents are not painted
//   (drafts.csswg.org/css-contain-2/#content-visibility), yet layout queries still return their real boxes, so the
//   overlap check used to report a closed panel's words as drawn over whatever sits where they would be.
//   content-visibility: auto stays visible: on screen its contents are painted, findable and focusable.
// - A focus ring drawn on ::before or ::after: the element itself has outline: none and its pseudo-element draws
//   the ring (Disclosure's section and row heads). The ring check read outlines on elements only, so it reported
//   "no outline appears on focus".
import { expect, type Page, test } from '@playwright/test'
import { audit, type Problem } from './audit'

const FONT = 'font:16px/1.5 sans-serif;margin:0'

async function run(page: Page, body: string, check: Problem['check'], focus = false): Promise<Problem[]> {
  await page.setContent('<!doctype html><html lang="en"><body style="margin:0"><main>' + body + '</main></body></html>')
  const problems = await page.evaluate(audit, { roots: ['main'], focus, minTarget: 0 })
  return problems.filter((p) => p.check === check)
}

// The visible words sit absolutely over the panel's first line; the panel's words take the same place in the flow.
const over = '<p style="position:absolute;left:0;top:0;' + FONT + '">Drawn on top</p>'
const stage = (panel: string) => '<div style="position:relative;width:300px">' + over + panel + '</div>'

test.describe('audit: content hidden until found', () => {
  test('the panel computes content-visibility: hidden (display: none where the engine has no until-found)', async ({ page }) => {
    await page.setContent('<!doctype html><html lang="en"><body><div id="p" hidden="until-found">Words</div></body></html>')
    const s = await page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById('p') as HTMLElement)
      return { display: cs.display, contentVisibility: cs.getPropertyValue('content-visibility') }
    })
    expect(s.contentVisibility === 'hidden' || s.display === 'none', JSON.stringify(s)).toBe(true)
  })

  test('the same markup without hidden is reported as overlapping (or the cases below prove nothing)', async ({ page }) => {
    const ps = await run(page, stage('<div style="' + FONT + '">Under the words</div>'), 'overlap')
    expect(ps.length).toBeGreaterThan(0)
    const span = await run(page, stage('<div style="' + FONT + '"><span>Under the words</span></div>'), 'overlap')
    expect(span.length).toBeGreaterThan(0)
  })

  test('text directly inside a hidden="until-found" panel is not drawn over anything', async ({ page }) => {
    const ps = await run(page, stage('<div hidden="until-found" style="' + FONT + '">Under the words</div>'), 'overlap')
    expect(ps).toEqual([])
  })

  test('nor is text in a child of the panel', async ({ page }) => {
    const ps = await run(page, stage('<div hidden="until-found" style="' + FONT + '"><span>Under the words</span></div>'), 'overlap')
    expect(ps).toEqual([])
  })

  test('content-visibility: auto is still visible, so its overlap is reported', async ({ page }) => {
    const ps = await run(page, stage('<div style="content-visibility:auto;' + FONT + '">Under the words</div>'), 'overlap')
    expect(ps.length).toBeGreaterThan(0)
  })
})

// A 48 px button (no target finding to muddy the list) whose own outline is off.
const BUTTON = 'button.t{position:relative;inline-size:48px;block-size:48px;outline:none;background:#fff;color:#000;border:1px solid #000}button.t::after{content:"";position:absolute;inset:0}'
async function rings(page: Page, css: string, body = '<button class="t" type="button">Go</button>'): Promise<string[]> {
  const ps = await run(page, '<style>' + BUTTON + css + '</style>' + body, 'focus-ring', true)
  return ps.map((p) => p.detail)
}

test.describe('audit: a focus ring drawn on a pseudo-element', () => {
  test('an ::after ring that focus adds is measured, not reported missing', async ({ page }) => {
    expect(await rings(page, 'button.t:focus::after{outline:3px solid #000;outline-offset:-3px}')).toEqual([])
  })

  test('so is a ::before ring', async ({ page }) => {
    expect(await rings(page, 'button.t::before{content:"";position:absolute;inset:0}button.t:focus::before{outline:3px solid #000;outline-offset:-3px}')).toEqual([])
  })

  test('a button with no ring on itself or a pseudo-element is still reported', async ({ page }) => {
    expect(await rings(page, '')).toEqual(['no outline appears on focus (box-shadow rings vanish in forced colours)'])
  })

  test('a pseudo-element outline that is there without focus does not show focus', async ({ page }) => {
    expect(await rings(page, 'button.t::after{outline:3px solid #000;outline-offset:-3px}')).toEqual(['the outline is the same with and without focus, so it does not show focus'])
  })

  test('a pseudo-element ring is judged by its own box: one drawn outside a clipping parent is cut off', async ({ page }) => {
    // The clipping box (100 px, 20 px in from the page) is big enough to show the whole ring, which the audit needs
    // before it judges a cut. The button sits in its corner: its padding box is 21..67, so the ring (3 px wide, 2 px
    // out) spans 16..72 and its top-left runs past the clipping box at 20.
    const ps = await rings(page, 'button.t:focus::after{outline:3px solid #000;outline-offset:2px}', '<div style="margin:20px;overflow:hidden;inline-size:100px;block-size:100px"><button class="t" type="button" style="display:block">Go</button></div>')
    expect(ps).toHaveLength(1)
    expect(ps[0]).toMatch(/^ring 16,16,72,72 cut off by /)
  })

  test('a pseudo-element ring in a colour too close to the ground is reported', async ({ page }) => {
    expect(await rings(page, 'button.t:focus::after{outline:3px solid #eee;outline-offset:-3px}')).toEqual([expect.stringMatching(/^the ring is 1\.\d\d:1 against the colour behind it/)])
  })
})

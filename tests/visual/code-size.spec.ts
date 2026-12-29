// Inline code's size, measured in the engine: Code and Prose's inline code are 0.9em of the text around them, and
// never smaller than --font-size-xs, the smallest text Brickyard sets (12 px or more in every theme,
// scripts/component-css.test.mjs). The stress page's Code section puts Code inside a Notice, a RowList Row and a
// KeyValue, whose text is smaller than body text, so 0.9em alone falls under the floor there; Prose puts inline code
// in body text, where 0.9em is above it. Each run checks every inline code element on the page, at a phone width with
// and without WCAG 1.4.12 text spacing, and at tablet and desktop widths.
import { expect, test } from '@playwright/test'
import { TEXT_SPACING } from './conditions'
import { expectFirstRender } from './first-render'

const THEMES = ['munero'] as const
const DIRS = ['ltr', 'rtl'] as const
const CASES = [
  { width: 320, mode: 'plain' },
  { width: 320, mode: 'text spacing' },
  { width: 390, mode: 'plain' },
  { width: 1440, mode: 'plain' },
] as const

interface Sized {
  /** The stress section and the nearest component around the code element. */
  readonly where: string
  /** The code element's computed font size, in px. */
  readonly size: number
  /** Its parent's computed font size (the text around it), in px. */
  readonly around: number
  /** --font-size-xs in this theme, in px. */
  readonly floor: number
}

/** Every Code and every Prose inline code element on the stress page, with its size and the sizes it is set from. A
 *  component's own code part (EmptyState's) has a size of its own and is not inline code. */
function inlineCode(): Sized[] {
  const page = document.querySelector('[data-testid="stress.page"]')
  if (!page) throw new Error('no stress page')
  const probe = document.createElement('span')
  probe.style.fontSize = 'var(--font-size-xs)'
  page.appendChild(probe)
  const floor = parseFloat(getComputedStyle(probe).fontSize)
  probe.remove()
  const out: Sized[] = []
  for (const el of Array.from(page.querySelectorAll<HTMLElement>('code'))) {
    if (el.closest('pre')) continue
    let owner = el.parentElement
    while (owner && !/(^|\s)by-(?!Code-)/.test(owner.className)) owner = owner.parentElement
    const component = owner ? (/(?:^|\s)by-([A-Za-z]+)-/.exec(owner.className)?.[1] ?? '') : ''
    const isCode = /(^|\s)by-Code-/.test(el.className)
    const isProseCode = !/(^|\s)by-/.test(el.className) && component === 'Prose'
    if (!isCode && !isProseCode) continue
    const section = el.closest('section')?.getAttribute('data-testid') ?? ''
    out.push({ where: section + ' › ' + component + (isCode ? '' : ' (inline code)'), size: parseFloat(getComputedStyle(el).fontSize), around: parseFloat(getComputedStyle(el.parentElement as Element).fontSize), floor })
  }
  return out
}

for (const theme of THEMES) {
  for (const dir of DIRS) {
    for (const c of CASES) {
      test([theme, c.width + 'px', dir, c.mode].join(' · '), async ({ page }) => {
        await page.setViewportSize({ width: c.width, height: 900 })
        await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
        const q = new URLSearchParams({ page: 'stress', test: '', brand: theme, theme: 'light' })
        if (dir === 'rtl') q.set('dir', 'rtl')
        await page.goto('./?' + q.toString())
        await expectFirstRender(page, 'stress.page', test.info().project.name)
        if (c.mode === 'text spacing') await page.addStyleTag({ content: TEXT_SPACING })
        await page.evaluate(() => document.fonts.ready.then(() => undefined))

        const sized = await page.evaluate(inlineCode)
        if (process.env.VISUAL_SIZES) for (const s of sized) console.log(test.info().project.name, theme, c.width, dir, c.mode, s.where, 'size', s.size, 'around', s.around, 'floor', s.floor)
        // The check sees the contexts it exists for, or a pass proves nothing.
        const where = new Set(sized.map((s) => s.where))
        for (const want of ['stress.code › Notice', 'stress.code › RowList', 'stress.code › KeyValue', 'stress.prose › Prose', 'stress.prose › Prose (inline code)']) expect([...where], want).toContain(want)

        const wrong = sized
          .filter((s) => s.size < s.floor - 0.05 || Math.abs(s.size - Math.max(0.9 * s.around, s.floor)) > 0.1)
          .map((s) => s.where + ': ' + s.size + ' px, around ' + s.around + ' px, floor ' + s.floor + ' px (want ' + Math.max(0.9 * s.around, s.floor).toFixed(2) + ')')
        expect(wrong, wrong.join('\n')).toEqual([])
      })
    }
  }
}

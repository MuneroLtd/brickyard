// The pointer target of every RadioGroup option, Checkbox and Switch is at least the theme's target size each way, and so
// is the native input inside it. jsdom lays nothing out, so only a browser
// can measure it. React Aria renders the input in a visually hidden 1 px span inside the label, and the engines draw it
// at their own size (12 to 16 px); axe-core's target-size rule measures the input, so an app's 2.5.5 run (44 px, AAA)
// failed on every RadioGroup and Switch (0.9.0), and on a list option whose label is short ("All", 0.9.1). The input lies
// at the start of the label, over the control's mark, unseen, at least --size-target each way; the words are drawn over
// it, and a segmented option's input covers the whole segment (src/internal/pressInput.module.css). Checked here: a press
// at the middle and at each edge of the target lands on the label or in it, the middle of the input is the input itself,
// the input is at least the target size and stays inside the target, no two targets overlap, the input is out of sight,
// and axe target-size at 44 px (target-offset off, the 2.5.5 reading) judges and passes every enabled input. Walked on
// the catalogue's components page (the RadioGroup, Checkbox and Switch sections, short labels included, and the top
// bar's RadioGroups), light and dark, in every engine the suite runs. Pressing them is press-by-role.spec.ts.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const INPUTS = 'input[type="radio"], input[type="checkbox"]'
const SCOPES = ['.switches', 'section#radiogroup', 'section#checkbox', 'section#switch'] as const

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', sections: 'all', brand: 'munero', theme: scheme, test: '' }).toString())
  for (const scope of SCOPES) await expect(page.locator(scope).locator(INPUTS).first()).toBeAttached()
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface Measured {
  readonly scope: string
  readonly where: string
  /** The target: the label's box grown, about its centre, to at least the target size each way. */
  readonly target: Box
  readonly onPage: Box
  readonly input: Box
  /** Presses in the middle and near each edge of the target that did not land on the label (or inside it). */
  readonly missed: readonly string[]
  /** The middle of the input is the input: where a test that found it by its role presses. Not while read-only. */
  readonly pressable: boolean
  readonly hidden: boolean
}

// Two segments side by side share the 1 px divider between them, so their boxes lie one over the other by that pixel.
const DIVIDER = 1
const overlap = (a: Box, b: Box) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > DIVIDER + 0.5 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > DIVIDER + 0.5

for (const scheme of ['light', 'dark'] as const) {
  test(['RadioGroup, Checkbox and Switch: a 44 px target with a 44 px native input, passing axe target-size', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme)
    const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-by-theme]') ?? document.documentElement).getPropertyValue('--size-target')))
    expect(size).toBeGreaterThanOrEqual(44)

    const measured: Measured[] = await page.evaluate(
      ({ scopes, inputs, size, edge }) =>
        scopes.flatMap((scope) =>
          Array.from(document.querySelectorAll(scope + ' ' + inputs.split(', ').join(', ' + scope + ' '))).map((el) => {
            const input = el as HTMLInputElement
            const label = input.closest('label')
            if (!label) throw new Error('an input outside a label: ' + input.outerHTML.slice(0, 120))
            // Centred in the window, clear of the sticky top bar, so a probe lands on what is drawn there.
            label.scrollIntoView({ block: 'center', inline: 'nearest' })
            const l = label.getBoundingClientRect()
            const width = Math.max(l.width, size)
            const height = Math.max(l.height, size)
            const target = { x: l.x + (l.width - width) / 2, y: l.y + (l.height - height) / 2, width, height }
            // The same box in page coordinates, so targets measured at different scroll positions can be compared.
            const onPage = { x: target.x + window.scrollX, y: target.y + window.scrollY, width, height }
            const i = input.getBoundingClientRect()
            const cx = target.x + target.width / 2
            const cy = target.y + target.height / 2
            const probes: [string, number, number][] = [
              ['middle', cx, cy],
              ['start edge', target.x + edge, cy],
              ['end edge', target.x + target.width - edge, cy],
              ['top edge', cx, target.y + edge],
              ['bottom edge', cx, target.y + target.height - edge],
            ]
            const missed = probes.filter(([, x, y]) => {
              const hit = document.elementFromPoint(x, y)
              return !hit || !label.contains(hit)
            }).map(([name]) => name)
            return {
              scope,
              where: scope + ' ' + (label.textContent ?? '').trim().slice(0, 40),
              target,
              onPage,
              input: { x: i.x, y: i.y, width: i.width, height: i.height },
              missed,
              pressable: label.hasAttribute('data-readonly') || document.elementFromPoint(i.x + i.width / 2, i.y + i.height / 2) === input,
              hidden: parseFloat(getComputedStyle(input).opacity) === 0,
            }
          }),
        ),
      { scopes: [...SCOPES], inputs: INPUTS, size, edge: DIVIDER + 1 },
    )
    expect(measured.length, 'radios, checkboxes and switches found').toBeGreaterThanOrEqual(10)
    const fmt = (b: Box) => b.width.toFixed(1) + ' x ' + b.height.toFixed(1) + ' px'
    expect(measured.filter((m) => m.missed.length).map((m) => m.where + ': a press at its ' + m.missed.join(', ') + ' misses it'), 'targets a press does not reach').toEqual([])
    expect(measured.filter((m) => m.input.width + 0.5 < size || m.input.height + 0.5 < size).map((m) => m.where + ': ' + fmt(m.input)), 'inputs smaller than the ' + size + ' px target').toEqual([])
    const outside = (m: Measured) => Math.max(m.target.x - m.input.x, m.target.y - m.input.y, m.input.x + m.input.width - m.target.x - m.target.width, m.input.y + m.input.height - m.target.y - m.target.height)
    expect(measured.filter((m) => outside(m) > 0.5).map((m) => m.where + ': input ' + fmt(m.input) + ', target ' + fmt(m.target)), 'inputs that reach outside their target').toEqual([])
    expect(measured.filter((m) => !m.pressable).map((m) => m.where), 'inputs whose middle is covered').toEqual([])
    const overlapping: string[] = []
    measured.forEach((a, i) => measured.slice(i + 1).forEach((b) => {
      if (a.scope === b.scope && overlap(a.onPage, b.onPage)) overlapping.push(a.where + ' / ' + b.where)
    }))
    expect(overlapping, 'targets overlapping a neighbour').toEqual([])
    expect(measured.filter((m) => !m.hidden).map((m) => m.where), 'inputs drawn where they can be seen').toEqual([])

    // axe target-size at 2.5.5's 44 px with no spacing allowance, each scope scrolled into view (a target under the
    // sticky top bar is "obscured" to axe, dequelabs/axe-core#3720). Every input must be judged and pass.
    await page.addScriptTag({ path: AXE })
    for (const scope of SCOPES) {
      await page.locator(scope).scrollIntoViewIfNeeded()
      const result = await page.evaluate(async ({ scope, minSize }) => {
        type Node = { html: string; target: string[]; failureSummary?: string }
        type Result = { id: string; nodes: Node[] }
        const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: Result[]; incomplete: Result[]; passes: Result[] }> } }).axe
        const r = await axe.run(
          { include: [scope] },
          { runOnly: { type: 'rule', values: ['target-size'] }, checks: { 'target-size': { options: { minSize } }, 'target-offset': { enabled: false } } },
        )
        const flat = (rs: Result[]) => rs.flatMap((x) => x.nodes.map((n) => n.html.slice(0, 60) + ' ' + n.target.join(' ') + (n.failureSummary ? ' [' + n.failureSummary.replace(/\s+/g, ' ') + ']' : '')))
        return { violations: flat(r.violations), incomplete: flat(r.incomplete), passes: flat(r.passes) }
      }, { scope, minSize: 44 })
      expect(result.violations, 'axe target-size violations in ' + scope).toEqual([])
      // axe leaves disabled controls out of target-size; every other input must be judged.
      const judged = await page.locator(scope).locator('input[type="radio"]:not(:disabled), input[type="checkbox"]:not(:disabled)').count()
      expect(result.incomplete.filter((t) => t.startsWith('<input')), 'inputs axe could not judge in ' + scope).toEqual([])
      expect(result.passes.filter((t) => t.startsWith('<input')).length, 'inputs axe judged and passed in ' + scope).toBe(judged)
    }
  })
}

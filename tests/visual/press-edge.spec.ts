// A press at the very edge of a control counts, in every engine. A control that shrank while pressed moved its edge from
// under the pointer, and the release then landed outside it. Also here: sizes that only a real layout gives, a Container
// in a flex column and a component in a scaled box.
import { expect, type Locator, type Page, test } from '@playwright/test'

async function open(page: Page, state: string) {
  await page.setViewportSize({ width: 1000, height: 900 })
  await page.goto('./?' + new URLSearchParams({ state: state.toLowerCase(), n: '0', brand: 'munero', theme: 'light' }).toString())
  // A collection puts an empty <template> first, which is never visible.
  await page.locator('main > :not(template)').first().waitFor()
}

const CONTROLS = [
  { state: 'Button', control: 'main button' },
  { state: 'ToggleGroup', control: 'main button[aria-pressed]' },
  { state: 'Pagination', control: 'main nav a[href], main nav button' },
  { state: 'ChapterList', control: 'main [role="option"]' },
  { state: 'TagGroup', control: 'main [role="row"] button' },
]

/** The outermost whole pixel of one side that this engine gives the control: a box may start part way through a pixel. */
function edgeOf(control: Locator, side: Side) {
  return control.evaluate((el, side) => {
    const r = el.getBoundingClientRect()
    const isHit = (x: number, y: number) => el.contains(document.elementFromPoint(x, y))
    for (let d = 0; d <= 3; d++) {
      const x = side === 'left' ? Math.floor(r.left) + d : side === 'right' ? Math.ceil(r.right) - d : Math.round(r.left + r.width / 2)
      const y = side === 'top' ? Math.floor(r.top) + d : side === 'bottom' ? Math.ceil(r.bottom) - d : Math.round(r.top + r.height / 2)
      if (isHit(x, y)) return { x, y, inside: { left: x - r.left, right: r.right - x, top: y - r.top, bottom: r.bottom - y }[side] }
    }
    return null
  }, side)
}

const SIDES = ['left', 'right', 'top', 'bottom'] as const
type Side = (typeof SIDES)[number]

for (const { state, control } of CONTROLS) {
  test(`${state}: a press on the outermost pixel of any edge counts`, async ({ page }) => {
    for (const side of SIDES) {
      // A new page for each: a pointer moved off a pressed link starts a drag, and WebKit then sends no more presses.
      await open(page, state)
      const el = page.locator(control).last()
      await expect(el, `${state} has the control in its first state`).toBeVisible()
      await el.scrollIntoViewIfNeeded()
      const before = (await el.boundingBox())!
      const at = await edgeOf(el, side)
      expect(at, `${side}: the control reaches its own edge`).not.toBeNull()
      expect(at!.inside, `${side}: no more than 2 px in`).toBeLessThan(2)
      await page.mouse.move(at!.x, at!.y)
      await page.mouse.down()
      await expect(el, `${side}: pressed`).toHaveAttribute('data-pressed', 'true')
      // Held long enough for a pressed style to finish: the box is where it was, so the release lands on it too.
      await page.waitForTimeout(250)
      const held = (await el.boundingBox())!
      expect(Math.abs(held.width - before.width) + Math.abs(held.height - before.height), `${side}: the box keeps its size`).toBeLessThan(0.1)
      expect(await el.evaluate((e, p) => e.contains(document.elementFromPoint(p.x, p.y)), at!), `${side}: still under the pointer`).toBe(true)
      await page.mouse.up()
    }
  })
}

test('Container: page wide inside a flex column, however little it holds', async ({ page }) => {
  await open(page, 'Container')
  const widths = await page.evaluate(() => {
    const model = document.querySelector<HTMLElement>('main [class*="Container-container"]')!
    return ['block', 'flex'].map((display) => {
      const parent = document.createElement('div')
      parent.style.cssText = `display: ${display}; flex-direction: column; width: 900px`
      const box = model.cloneNode(false) as HTMLElement
      box.dataset.width = 'page'
      box.textContent = 'Short'
      parent.append(box)
      document.querySelector('main')!.append(parent)
      return Math.round(box.getBoundingClientRect().width)
    })
  })
  expect(widths[1]).toBe(widths[0])
  expect(widths[1]).toBeGreaterThan(800)
})

test('AppShell: in a scaled box it keeps the layout of its own width', async ({ page }) => {
  await open(page, 'AppShell')
  const shell = page.locator('[data-bp]').first()
  await expect(shell).toBeVisible()
  const full = await shell.getAttribute('data-bp')
  await shell.evaluate((el) => {
    // The shell holds the page's main, so the scaled box is what the shell stands in.
    const box = el.parentElement!
    box.style.transformOrigin = '0 0'
    box.style.transform = 'scale(0.4)'
  })
  expect((await shell.boundingBox())!.width).toBeLessThan(500)
  // A new width makes it measure again.
  await page.setViewportSize({ width: 1010, height: 900 })
  await page.waitForTimeout(300)
  await expect(shell).toHaveAttribute('data-bp', full!)
})

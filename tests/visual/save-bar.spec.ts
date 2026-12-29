// SaveBar in a browser. Its main promise is that it never covers the focused control: on a long form, in AppShell's action
// bar and on a page of its own, at 320, 390 and 1440, every control is focused by Tab, by Shift+Tab and by script, and
// the control and its ring end above the bar each time; again when the bar grows under a focused box. Discard asks
// first, the result is announced, and the bar keeps its height when its buttons come and go.
import { expect, type Page, test } from '@playwright/test'
import { audit, pageOverflow } from './audit'
import { expectSound, openSection, VIEWS, viewName } from './component-section'
import { FIRST_RENDER_MS } from './first-render'

const WIDTHS = [320, 390, 1440] as const
const PLACES = ['shell', 'own'] as const

async function openForm(page: Page, width: number, place: (typeof PLACES)[number], height = 640): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('./?steps=SaveBar&theme=light&place=' + place)
  await expect(page.getByTestId('shop.save')).toBeVisible({ timeout: FIRST_RENDER_MS })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** How far the focused control and its ring reach under the bar, in px; 0 when clear. Two frames after focus moved. */
const covered = (page: Page): Promise<{ readonly what: string; readonly by: number }> =>
  page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const el = document.activeElement as HTMLElement
    const inner = document.querySelector('[data-testid="shop.save"]')!
    const what = (el.getAttribute('aria-label') ?? el.id) || el.tagName
    if (el === document.body || inner.contains(el) || !(inner.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)) return { what, by: 0 }
    const s = getComputedStyle(el)
    const ring = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth) + Math.max(0, parseFloat(s.outlineOffset))
    const box = el.getBoundingClientRect()
    const bar = (inner.closest('section') ?? inner).getBoundingClientRect()
    if (box.right <= bar.left || box.left >= bar.right) return { what, by: 0 }
    return { what, by: Math.max(0, Math.round(box.bottom + ring - bar.top)) }
  })

for (const place of PLACES) {
  for (const width of WIDTHS) {
    test(['SaveBar', place, width + 'px', 'no focused control is covered'].join(' · '), async ({ page }) => {
      await openForm(page, width, place)
      const boxes = page.getByTestId('shop.form').locator('input, button')
      const count = await boxes.count()
      expect(count).toBeGreaterThan(8)
      const wrong: string[] = []
      const check = async (how: string) => {
        const c = await covered(page)
        if (c.by > 0) wrong.push([how, c.what, c.by + 'px'].join(' · '))
      }
      await boxes.first().focus()
      for (let i = 0; i < count; i++) {
        await check('Tab')
        await page.keyboard.press('Tab')
      }
      await boxes.last().focus()
      for (let i = 0; i < count; i++) {
        await check('Shift+Tab')
        await page.keyboard.press('Shift+Tab')
      }
      // By script, from the top each time, and once with the control left half under the bar.
      for (let i = 0; i < count; i++) {
        await page.evaluate(() => scrollTo(0, 0))
        await boxes.nth(i).evaluate((el: HTMLElement) => el.focus())
        await check('script')
        await boxes.nth(i).evaluate((el: HTMLElement) => {
          el.blur()
          const inner = document.querySelector('[data-testid="shop.save"]')!
          const bar = (inner.closest('section') ?? inner).getBoundingClientRect()
          scrollBy(0, el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2 - bar.top)
          el.focus({ preventScroll: true })
        })
        await check('script, half under the bar')
      }
      expect(wrong).toEqual([])
    })

    test(['SaveBar', place, width + 'px', 'a bar that grows leaves the box in view'].join(' · '), async ({ page }) => {
      await openForm(page, width, place)
      const box = page.getByRole('textbox', { name: 'Shop name' })
      await box.focus()
      await box.evaluate((el) => {
        const inner = document.querySelector('[data-testid="shop.save"]')!
        const bar = (inner.closest('section') ?? inner).getBoundingClientRect()
        scrollBy(0, el.getBoundingClientRect().bottom + 6 - bar.top)
      })
      const before = await page.getByTestId('shop.save').evaluate((el) => el.getBoundingClientRect().height)
      await page.keyboard.type('!')
      await expect(page.getByTestId('shop.save.unsaved')).toContainText('Shop name')
      const after = await page.getByTestId('shop.save').evaluate((el) => el.getBoundingClientRect().height)
      if (width === 1440) expect(after, 'one height with and without its buttons').toBe(before)
      expect((await covered(page)).by).toBe(0)
    })
  }

  test(['SaveBar', place, 'Discard asks first, the result is said, and focus goes to the bar'].join(' · '), async ({ page }) => {
    await openForm(page, 390, place)
    const box = page.getByRole('textbox', { name: 'Shop name' })
    await box.focus()
    await page.keyboard.type('!')
    await page.getByRole('button', { name: 'Discard' }).press('Enter')
    const dialog = page.getByRole('alertdialog', { name: 'Discard your changes?' })
    await expect(dialog.getByRole('listitem')).toHaveText(['Shop name'])
    await expect(dialog.getByRole('button', { name: 'Keep editing' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Discard' })).toBeFocused()
    await page.keyboard.press('Enter')
    await dialog.getByRole('button', { name: 'Discard changes' }).press('Enter')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByTestId('shop.save').getByRole('status')).toHaveText('Changes discarded')
    await expect(page.getByTestId('shop.save')).toBeFocused()
    await expect(box).toHaveValue('Harbour')
  })

  test(['SaveBar', place, 'on a window under 30rem tall it stands at the end of the page'].join(' · '), async ({ page }) => {
    await openForm(page, 390, place, 400)
    const position = await page.getByTestId('shop.save').evaluate((el) => {
      const section = el.closest('section')
      return [getComputedStyle(el).position, section ? getComputedStyle(section).position : 'static']
    })
    expect(position).not.toContain('sticky')
    expect(await page.evaluate(pageOverflow), 'sideways scroll').toBeNull()
  })
}

test('SaveBar: Enter in the form saves, and focus stays in the box', async ({ page }) => {
  await openForm(page, 390, 'shell')
  const box = page.getByRole('textbox', { name: 'Shop name' })
  await box.focus()
  await page.keyboard.type('!')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('shop.save').getByRole('status')).toHaveText('Saved')
  await expect(box).toBeFocused()
})

for (const view of VIEWS) {
  test(['SaveBar', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'SaveBar', view)
    await expectSound(page, 'SaveBar', view)
    await page.locator('#savebar').screenshot({ path: info.outputPath('save-bar.png') })
  })
}

test('SaveBar: in forced colours its edge, its buttons and its rings stay', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'SaveBar', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  const problems = await page.evaluate(audit, { roots: ['#savebar'], focus: true, minTarget: 44, forcedColors: true })
  expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
})

// TagInput in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right to
// left and in forced colours; a long value wraps in its pill, inside the box; one ring at a time; and, on the catalogue's
// working field, adding, a refusal, a pasted list, and removing by keyboard, with focus never lost.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['TagInput: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('TagInput')) {
        for (const rtl of [false, true]) {
          await openState(page, 'TagInput', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['TagInput: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('TagInput')) {
      await openState(page, 'TagInput', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

test('TagInput: every tag is inside the box, and at least 44 px', async ({ page }) => {
  for (const width of WIDTHS) {
    await openState(page, 'TagInput', 'many tags, one of them long', { scheme: 'light', width })
    const outside = await page.getByRole('textbox').evaluate((input) => {
      const box = (input.parentElement as HTMLElement).getBoundingClientRect()
      return [...(input.parentElement as HTMLElement).querySelectorAll('[role=row]')].filter((tag) => {
        const r = tag.getBoundingClientRect()
        // Firefox lays 44 px out at 43.99994.
        return r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom || r.height < 43.99 || r.width < 43.99
      }).length
    })
    expect(outside, String(width)).toBe(0)
  }
})

test('TagInput: added, refused, pasted and removed by keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./?filter=TagInput')
  const field = page.getByTestId('catalog.recipients')
  const box = page.getByTestId('catalog.recipients.input')
  const tags = page.getByTestId('catalog.recipients.tag')
  const group = box.locator('xpath=..')
  const ring = (el: Element) => getComputedStyle(el).outlineStyle

  await page.getByRole('heading', { name: 'TagInput' }).first().scrollIntoViewIfNeeded()
  await box.focus()
  await page.keyboard.type('grace')
  await page.keyboard.press('Enter')
  await expect(field).toHaveAttribute('data-state', 'error')
  await expect(box).toHaveValue('grace')
  await page.keyboard.type('@example.com')
  await page.keyboard.press('Enter')
  await expect(tags).toHaveCount(3)
  await expect(box).toHaveValue('')
  await expect(box).toBeFocused()

  // A real copy and paste: Firefox gives a made-up paste event no text.
  await page.evaluate(() => {
    const source = document.createElement('input')
    source.id = 'copied-from'
    source.value = 'mary@example.com, radia@example.com'
    document.body.append(source)
  })
  await page.locator('#copied-from').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+c')
  await page.locator('#copied-from').evaluate((el) => el.remove())
  await box.focus()
  await page.keyboard.press('ControlOrMeta+v')
  await expect(tags).toHaveCount(5)

  await page.keyboard.press('Backspace')
  await expect(tags).toHaveCount(5)
  await expect(tags.last()).toBeFocused()
  expect(await tags.last().evaluate(ring)).toBe('solid')
  expect(await group.evaluate(ring), 'the box has no ring while a tag has focus').toBe('none')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Delete')
  await expect(tags).toHaveCount(4)
  await expect(tags.last()).toBeFocused()
  await expect(tags.last()).toContainText('radia@example.com')
  await page.keyboard.press('Delete')
  await expect(box).toBeFocused()
  expect(await group.evaluate(ring)).toBe('solid')
})

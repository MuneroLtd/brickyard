// FieldGroup in a browser: the row wraps where its boxes do not fit, Tab goes through the boxes in order, a refused
// Save puts focus on the Form's summary and the group's link in it moves focus to the first box, in view; the legend
// keeps full contrast while the group is disabled. At 320, 390 and 1440, light and dark, right to left, and in forced
// colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

const HOURS = 'catalog.hours-form.hours'

for (const view of VIEWS) {
  test(['FieldGroup', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'FieldGroup', view)
    await expectSound(page, 'FieldGroup', view)

    // From and To fit side by side at every width here; To is after From in the reading direction.
    const group = page.getByRole('group', { name: 'Opening hours' })
    const from = group.getByRole('textbox', { name: 'From' })
    const to = group.getByRole('textbox', { name: 'To' })
    const a = (await from.boundingBox())!
    const b = (await to.boundingBox())!
    expect(Math.abs(a.y - b.y), 'one row').toBeLessThanOrEqual(1)
    if (view.dir === 'rtl') expect(b.x + b.width).toBeLessThanOrEqual(a.x)
    else expect(a.x + a.width).toBeLessThanOrEqual(b.x)

    // Tab goes from one box to the next.
    await from.focus()
    await page.keyboard.press('Tab')
    await expect(to).toBeFocused()

    // Refused: focus on the summary, whose link goes to the first box.
    await page.getByRole('button', { name: 'Save hours' }).press('Enter')
    const summary = page.getByTestId('catalog.hours-form.summary')
    await expect(summary).toBeFocused()
    await expect(page.getByTestId(HOURS)).toHaveAttribute('data-state', 'error')
    await expect(group).toHaveAccessibleDescription(/Choose an end after the start\.$/)
    await expectSound(page, 'FieldGroup', view)
    await page.locator('#fieldgroup').screenshot({ path: info.outputPath('field-group.png') })
    await summary.getByRole('link', { name: 'Choose an end after the start.' }).focus()
    await page.keyboard.press('Enter')
    await expect(from).toBeFocused()
    await expect(from).toBeInViewport({ ratio: 1 })

    // Put right and saved: the error goes.
    await to.fill('18:00')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId(HOURS)).toHaveAttribute('data-state', 'idle')
    await expect(page.getByTestId('catalog.hours-form.status')).toHaveText('Hours saved.')
  })
}

test('FieldGroup: disabled, its boxes take no key and no press, and its legend keeps its ink', async ({ page }) => {
  await openSection(page, 'FieldGroup', { width: 1440, scheme: 'light' })
  const group = page.getByTestId('catalog.print-size')
  // The attribute: toBeDisabled() does not count a fieldset.
  await expect(group).toHaveAttribute('disabled', '')
  const width = group.getByRole('textbox', { name: /^Width/ })
  await expect(width).toBeDisabled()
  await width.click({ force: true })
  await expect(width).not.toBeFocused()
  await page.keyboard.type('9')
  await expect(width).toHaveValue('210')
  const legend = page.getByTestId('catalog.print-size.label')
  const look = await legend.evaluate((el) => ({ color: getComputedStyle(el).color, page: getComputedStyle(document.body).color, faded: Boolean(el.closest('[data-state="disabled"]')) && getComputedStyle(el.closest('fieldset')!).opacity !== '1' }))
  expect(look).toEqual({ color: look.page, page: look.page, faded: false })
})

test('FieldGroup: in forced colours every box keeps its edge and its ring', async ({ page }) => {
  await openSection(page, 'FieldGroup', { width: 390, scheme: 'light', forced: true })
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await expectSound(page, 'FieldGroup', { width: 390, scheme: 'light', forced: true })
})

test('FieldGroup: a date range the wrong way round is refused on the group, and sent once either day is right', async ({ page }) => {
  const view = { width: 320, scheme: 'light' } as const
  await openSection(page, 'FieldGroup', view)
  const form = page.getByTestId('catalog.stay-form')
  const stay = page.getByTestId('catalog.stay-form.stay')
  await form.getByRole('button', { name: 'Ask for these days' }).press('Enter')
  const summary = page.getByTestId('catalog.stay-form.summary')
  await expect(summary).toBeFocused()
  await expect(stay).toHaveAttribute('data-state', 'error')
  await expectSound(page, 'FieldGroup', view)
  await summary.getByRole('link', { name: 'Choose a last day that is not before the first day.' }).press('Enter')
  await expect(stay.getByRole('spinbutton').first()).toBeFocused()
  await stay.getByRole('spinbutton', { name: /^day/ }).first().focus()
  await page.keyboard.type('09')
  await form.getByRole('button', { name: 'Ask for these days' }).press('Enter')
  await expect(page.getByTestId('catalog.stay-form.status')).toHaveText('Sent: 2027-03-09 to 2027-03-09.')
})

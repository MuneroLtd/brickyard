// A Form and its server's errors in a browser. Each engine's own checks refuse a submit before the page hears of it, which
// jsdom only imitates: an error on the last page that is put right in the first must not hold the form. Pressed twice
// with nothing changed, the same answer shows again and takes focus again. An error that no field has is a line of the
// summary. At 320, 390 and 1440, light and dark, right to left, and in forced colours.
import { expect, type Page, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

const ON_FIELD = 'The last page is before the first.'
const ON_NO_FIELD = 'The printer is out of paper.'

async function expectRefused(page: Page): Promise<void> {
  const summary = page.getByTestId('catalog.print-form.summary')
  await expect(summary).toBeFocused()
  await expect(summary.getByRole('listitem')).toHaveText([ON_NO_FIELD, ON_FIELD])
  await expect(summary.getByRole('link')).toHaveText([ON_FIELD])
  await expect(page.getByRole('textbox', { name: 'Last page' })).toHaveAccessibleDescription(ON_FIELD)
  await expect(page.getByTestId('catalog.print-form')).toHaveAttribute('data-state', 'error')
}

for (const view of VIEWS) {
  test(['Form, server errors', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'Form', view)
    const print = page.getByRole('button', { name: 'Print', exact: true })
    await print.press('Enter')
    await expectRefused(page)
    await expectSound(page, 'Form', view)
    await page.getByTestId('catalog.print-form').screenshot({ path: info.outputPath('server-errors.png') })

    // Nothing changed: the server is asked again, says the same, and focus goes to the summary again.
    await print.click()
    await expectRefused(page)

    // Put right in the other field, from the keyboard.
    const first = page.getByRole('textbox', { name: 'First page' })
    await first.fill('2')
    await first.press('Enter')
    await expect(page.getByTestId('catalog.print-form.status')).toHaveText('Sent to the printer.')
    await expect(page.getByTestId('catalog.print-form.summary')).toHaveCount(0)
    await expect(page.getByTestId('catalog.print-form')).toHaveAttribute('data-state', 'idle')
  })
}

test('Form, server errors: the summary keeps its edge and its ring in forced colours', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'Form', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await page.getByRole('button', { name: 'Print', exact: true }).press('Enter')
  await expectRefused(page)
  await expectSound(page, 'Form', view)
})

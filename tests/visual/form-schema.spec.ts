// A Form with a schema in a browser: the browser's own checks come first, a check that takes time shows as pending, its
// refusal reaches each field and the summary takes focus, and what was put right goes. At 320, 390 and 1440, light and
// dark, right to left, and in forced colours.
import { expect, type Page, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

const ISSUES = ['Another delivery has this reference. Enter a new one.', 'Enter 40 boxes or fewer.', 'Choose at least one day.']

const parts = (page: Page) => ({
  form: page.getByTestId('catalog.delivery-form'),
  summary: page.getByTestId('catalog.delivery-form.summary'),
  status: page.getByTestId('catalog.delivery-form.status'),
  save: page.getByRole('button', { name: 'Save delivery' }),
  reference: page.getByTestId('catalog.delivery-form').getByRole('textbox', { name: 'Reference' }),
})

/** Waits in the page for the check to end. In Firefox, expect()'s own wait for an element that is not there yet holds the
 *  page's timers until it gives up: the demo's 400 ms took 5.2 s, just past the limit (Playwright 1.66.1, 2026-12-26). */
const checkEnds = (page: Page, state: string) =>
  page.waitForFunction((wanted) => document.querySelector<HTMLElement>('[data-testid="catalog.delivery-form"]')?.dataset['state'] === wanted, state, { timeout: 5000 })

async function expectRefused(page: Page): Promise<void> {
  const { form, summary } = parts(page)
  await checkEnds(page, 'error')
  await expect(summary).toBeFocused()
  await expect(summary.getByRole('link')).toHaveText(ISSUES)
  await expect(form).toHaveAttribute('data-state', 'error')
}

for (const view of VIEWS) {
  test(['Form with a schema', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'Form', view)
    const { form, summary, status, reference } = parts(page)
    await reference.press('Enter')
    await expect(form).toHaveAttribute('data-state', 'pending')
    await expectRefused(page)
    await expectSound(page, 'Form', view)
    await form.screenshot({ path: info.outputPath('schema.png') })

    // From the summary to the first box of the group, by keyboard, and everything put right.
    await summary.getByRole('link', { name: ISSUES[2] }).press('Enter')
    const monday = page.getByRole('checkbox', { name: 'Monday' })
    await expect(monday).toBeFocused()
    await page.keyboard.press('Space')
    await form.getByRole('textbox', { name: 'Boxes' }).fill('12')
    await reference.fill('A-101')
    await reference.press('Enter')
    await checkEnds(page, 'idle')
    await expect(status).toHaveText('Saved: 12 boxes, one day.')
    await expect(summary).toHaveCount(0)
    await expect(form.locator('[data-error-for]')).toHaveCount(0)
  })
}

test('Form with a schema: an empty required field is refused by the browser, before the schema', async ({ page }) => {
  await openSection(page, 'Form', { width: 390, scheme: 'light' })
  const { form, summary, reference, save } = parts(page)
  await reference.fill('')
  await save.click()
  await expect(summary).toBeFocused()
  await expect(summary.getByRole('link')).toHaveText(['Enter a reference.'])
  await expect(form).toHaveAttribute('data-state', 'error')
})

test('Form with a schema: a plain control that is not a field keeps the browser’s own refusal and its focus', async ({ page }) => {
  await openSection(page, 'Form', { width: 390, scheme: 'light' })
  const { form, reference } = parts(page)
  const isPrevented = await form.evaluate((el) => {
    const plain = document.createElement('input')
    plain.required = true
    plain.setAttribute('aria-label', 'Plain')
    el.append(plain)
    return new Promise<boolean>((done) => {
      plain.addEventListener('invalid', (event) => setTimeout(() => done(event.defaultPrevented)))
      ;(el as HTMLFormElement).requestSubmit()
    })
  })
  expect(isPrevented).toBe(false)
  await expect(page.getByRole('textbox', { name: 'Plain' })).toBeFocused()
  await expect(reference).not.toHaveAttribute('aria-invalid', 'true')
})

test('Form with a schema: the summary keeps its edge and its ring in forced colours', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'Form', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await parts(page).save.press('Enter')
  await expectRefused(page)
  await expectSound(page, 'Form', view)
})

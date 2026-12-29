// FileField in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; and, on the catalogue's working field, choosing, a refusal, removing with focus never
// lost, and that a form submits the files kept and no other.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

const file = (name: string, mimeType: string) => ({ name, mimeType, buffer: Buffer.from('x') })

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['FileField: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('FileField')) {
        for (const rtl of [false, true]) {
          await openState(page, 'FileField', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['FileField: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('FileField')) {
      await openState(page, 'FileField', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

test('FileField: the button opens the picker; files are taken, refused, removed and submitted', async ({ page }) => {
  await page.goto('./?filter=FileField')
  const field = page.getByTestId('catalog.invoices')
  const choose = page.getByTestId('catalog.invoices.choose')
  const files = page.getByTestId('catalog.invoices.file')
  const sent = () =>
    field.evaluate((el) => {
      const input = el.querySelector<HTMLInputElement>('input[type=file][name]')
      return [...(input?.files ?? [])].map((one) => one.name)
    })

  const opened = page.waitForEvent('filechooser')
  await choose.press('Enter')
  await (await opened).setFiles([file('a.pdf', 'application/pdf'), file('b.pdf', 'application/pdf')])
  await expect(files).toHaveCount(2)
  await page.getByTestId('catalog.invoices.picker').setInputFiles([file('c.pdf', 'application/pdf'), file('d.txt', 'text/plain')])
  await expect(files).toHaveCount(3)
  await expect(page.getByTestId('catalog.invoices.refused')).toHaveText('d.txt: This kind of file is not accepted.')
  expect(await sent()).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])

  await page.getByRole('button', { name: 'Remove b.pdf' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Remove c.pdf' })).toBeFocused()
  expect(await sent()).toEqual(['a.pdf', 'c.pdf'])
  await page.keyboard.press('Enter')
  await expect(choose).toBeFocused()
  expect(await sent()).toEqual(['a.pdf'])
})

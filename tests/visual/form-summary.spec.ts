// Form's error summary in a real browser. jsdom flushes React's renders inside act(), so a Vitest run cannot
// show what a browser does between React Aria committing each field's error (two renders, the second from an effect)
// and the next animation frame. Until 0.8.0 the summary read the fields' errors from the DOM one frame after the
// submit was refused, so in a browser it could list only the fields that had already rendered their error, or none
// (then it never showed and focus stayed put: Firefox, after the browser's own constraint check refused the submit).
// Each engine, at tablet and desktop width: the catalogue's three-field form (two required, one with a pattern),
// refused by a click on Save and by Enter in a field, many times over, lists all three errors in the fields' order,
// links each to its input, and takes focus.
import { expect, type Page, test } from '@playwright/test'

const ERRORS = ['Enter a title for the note.', 'Say what is wrong.', 'Enter the timecode as minutes and seconds, like 00:41.']
const FIELDS = ['Title', 'Note', 'Timecode']
// Twenty times at each width, in parts of five: a slow engine needs half a minute to load the page, and a part stays well
// inside the time a test has.
const PARTS = [1, 2, 3, 4]
const REPEATS = 5

async function openForm(page: Page) {
  await page.goto('./?' + new URLSearchParams({ page: 'components', test: '', brand: 'munero', theme: 'light', filter: 'wraps fields' }).toString())
  const form = page.getByTestId('catalog.note-form')
  await expect(form).toHaveCount(1)
  await form.scrollIntoViewIfNeeded()
  return form
}

async function expectSummary(page: Page) {
  const form = page.getByTestId('catalog.note-form')
  const summary = page.getByTestId('catalog.note-form.summary')
  await expect(summary).toBeVisible()
  await expect(summary).toBeFocused()
  const links = summary.getByRole('link')
  await expect(links).toHaveText(ERRORS)
  // Each link points at its field's input, in the fields' order.
  for (const [i, label] of FIELDS.entries()) {
    const input = form.getByRole('textbox', { name: label, exact: true })
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    const id = await input.getAttribute('id')
    await expect(links.nth(i)).toHaveAttribute('href', '#' + String(id))
  }
  await expect(form).toHaveAttribute('data-state', 'error')
}

for (const width of [768, 1440]) {
  for (const part of PARTS) {
    test(['a click on Save lists every refused field', REPEATS + ' times', 'part ' + part + ' of ' + PARTS.length, width + 'px'].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (let run = 0; run < REPEATS; run++) {
        await test.step('run ' + (run + 1), async () => {
          const form = await openForm(page)
          await form.getByRole('button', { name: 'Save note' }).click()
          await expectSummary(page)
        })
      }
    })
  }

  test(['Enter in a field: the browser refuses the submit, and the summary renders and takes focus', width + 'px'].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (let run = 0; run < 5; run++) {
      await test.step('run ' + (run + 1), async () => {
        const form = await openForm(page)
        await form.getByRole('textbox', { name: 'Timecode', exact: true }).press('Enter')
        await expectSummary(page)
      })
    }
  })
}

// A field whose error already shows when Save is pressed: a NumberField the page checks itself; from the
// second refused press its error is on screen, and registered with the Form, before the submit (an error shows only
// on a submit attempt, never as the box is left). In 0.7.0 the summary
// rendered and took focus inside React's invalid listener, and React Aria's listener on the same input then moved focus
// to the field, so the summary stayed on screen unfocused, in every engine. Each refused press, by a click on Save
// after leaving the box and by Enter in the box, at phone, tablet and desktop width: focus ends on the summary, the
// same summary stays mounted, and the field keeps what was typed.
async function openLimitForm(page: Page) {
  await page.goto('./?' + new URLSearchParams({ page: 'components', test: '', brand: 'munero', theme: 'light', filter: 'wraps fields' }).toString())
  const form = page.getByTestId('catalog.limit-form')
  await expect(form).toHaveCount(1)
  await form.scrollIntoViewIfNeeded()
  return form
}

for (const width of [390, 768, 1440]) {
  for (const how of ['leave the box, then click Save', 'Enter in the box'] as const) {
    test(['a field already showing its error: each refused press focuses the summary', how, width + 'px'].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const form = await openLimitForm(page)
      const box = form.getByRole('textbox', { name: /^Retries, at most/ })
      const summary = page.getByTestId('catalog.limit-form.summary')
      await box.fill('41')
      for (let press = 0; press < 3; press++) {
        await test.step('press ' + (press + 1), async () => {
          if (how === 'Enter in the box') await box.press('Enter')
          else {
            await box.focus()
            await box.blur()
            // Leaving the box never shows an error (errors on submit); from the second press the error
            // a refused press showed is on screen as Save is pressed.
            const error = page.getByTestId('catalog.limit-form.retries.error')
            if (press === 0) await expect(error).toHaveCount(0)
            else await expect(error).toHaveText('Retries: enter 3 to 40.')
            await form.getByRole('button', { name: 'Save limit' }).click()
          }
          await expect(summary).toBeFocused()
          await expect(summary.getByRole('link')).toHaveText(['Retries: enter 3 to 40.'])
          await expect(form).toHaveAttribute('data-state', 'error')
          await expect(box).toHaveValue('41')
          await expect(box).toHaveAttribute('aria-invalid', 'true')
        })
      }
    })
  }
}

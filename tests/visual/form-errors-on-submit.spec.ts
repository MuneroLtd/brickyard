// Errors on submit in a real browser. Until 0.8.1 a field committed its error when it was left (React Aria's
// default: "validation errors are displayed after the value is committed (e.g. on blur)"), so after a refused submit,
// fixing the field just above Save and pressing Save once lost the press: the press's pointerdown left the field, its
// error went, Save moved up by the error's height between pointerdown and pointerup, and the click landed on no button.
// Now a field shows or clears its error only on a submit attempt. Each engine, at phone, tablet and desktop width: the
// catalogue's note form, refused, then every field fixed; leaving the last field moves nothing (Save's box is measured
// before and after) and its error stays; one press on Save then submits, and every error and the summary go.
import { expect, test } from '@playwright/test'

for (const width of [390, 768, 1440]) {
  test(['after a fix, one press on Save submits; leaving a field moves nothing', width + 'px'].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'components', test: '', brand: 'munero', theme: 'light', filter: 'wraps fields' }).toString())
    const form = page.getByTestId('catalog.note-form')
    await expect(form).toHaveCount(1)
    await form.scrollIntoViewIfNeeded()
    const save = form.getByRole('button', { name: 'Save note' })
    const timecode = form.getByRole('textbox', { name: 'Timecode', exact: true })
    const timecodeError = form.locator('[data-error-for="' + String(await timecode.getAttribute('id')) + '"]')

    // Leaving a field with a wrong value shows nothing before a submit.
    await timecode.fill('41')
    await timecode.blur()
    await expect(timecodeError).toHaveCount(0)

    await save.click()
    await expect(page.getByTestId('catalog.note-form.summary')).toBeFocused()
    await expect(timecodeError).toBeVisible()

    await form.getByRole('textbox', { name: 'Title', exact: true }).fill('Sign cut off')
    await form.getByRole('textbox', { name: 'Note', exact: true }).fill('The sign is cut off at 00:41.')
    await timecode.fill('00:41')
    const before = await save.boundingBox()
    await timecode.blur()
    await expect(timecodeError).toBeVisible()
    expect(await save.boundingBox()).toEqual(before)

    // One press, with the pointer, from the fixed field: the press reaches Save and the note is saved.
    await timecode.focus()
    await save.click()
    await expect(page.getByTestId('catalog.note-form.status')).toHaveText('Note saved.')
    await expect(page.getByTestId('catalog.note-form.summary')).toHaveCount(0)
    await expect(form.locator('[data-error-for]')).toHaveCount(0)
    await expect(form).not.toHaveAttribute('data-state', 'error')
  })
}

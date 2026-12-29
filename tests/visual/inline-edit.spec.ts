// InlineEdit in a browser: Edit opens the box with focus and its ring in view, Escape and Enter close it with focus back
// on Edit, the label keeps its place, a refused save keeps the text and says why, and nothing is cut or covered while the
// box is open. At 320, 390 and 1440, light and dark, right to left, and in forced colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['InlineEdit', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'InlineEdit', view)
    await expectSound(page, 'InlineEdit', view)

    const root = page.getByTestId('catalog.project')
    const edit = root.getByRole('button', { name: 'Edit Project name' })
    const box = root.getByRole('textbox', { name: 'Project name' })
    const labelTop = async () => (await root.getByText('Project name', { exact: true }).boundingBox())!.y - (await root.boundingBox())!.y

    // A press on the text does nothing; the button opens the box.
    await page.getByTestId('catalog.project.value').click()
    await expect(box).toHaveCount(0)
    const before = await labelTop()
    await edit.press('Enter')
    await expect(box).toBeFocused()
    await expect(box).toBeInViewport({ ratio: 1 })
    expect(Math.abs((await labelTop()) - before), 'the label keeps its place').toBeLessThanOrEqual(1)

    // Escape: the old text, and focus on Edit.
    await page.keyboard.type(' 2')
    await page.keyboard.press('Escape')
    await expect(edit).toBeFocused()
    await expect(page.getByTestId('catalog.project.value')).toHaveText('Harbour refit')

    // Refused: the box keeps the text and focus, and the reason is said.
    await page.keyboard.press('Enter')
    await box.fill('Quay')
    await page.keyboard.press('Enter')
    await expect(root).toHaveAttribute('data-state', 'pending')
    await expect(root).toHaveAttribute('data-state', 'error')
    await expect(root.getByRole('alert')).toHaveText('Another project has this name.')
    await expect(box).toHaveValue('Quay')
    await expect(box).toBeFocused()
    await expectSound(page, 'InlineEdit', view)
    await page.locator('#inlineedit').screenshot({ path: info.outputPath('inline-edit.png') })

    // Put right: saved, and focus on Edit.
    await box.focus()
    await box.fill('Quay Street')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('catalog.project.value')).toHaveText('Quay Street')
    await expect(edit).toBeFocused()
    await expect(root.getByRole('status')).toHaveText('Saved')
  })
}

test('InlineEdit: in forced colours the box and the buttons keep their edges and rings', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'InlineEdit', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await page.getByRole('button', { name: 'Edit Project name' }).first().press('Enter')
  await expectSound(page, 'InlineEdit', view)
})

// The catalogue's agent page (?page=agent), from the request for access to the undo, by keyboard alone: Tab, Space, the
// arrow keys and Enter, never a click or a focus() call. At 320 px in light and dark, and at 1440.
import { expect, type Page, test } from '@playwright/test'
import { audit, pageOverflow } from './audit'
import { FIRST_RENDER_MS } from './first-render'

/** Tab until the wanted control has focus, as a person does. */
async function tabTo(page: Page, testId: string, name?: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    const there = await page.evaluate(
      ([id, words]) => {
        const el = document.activeElement
        return el?.closest(`[data-testid="${id}"]`) !== null && el?.closest(`[data-testid="${id}"]`) !== undefined && (words === undefined || (el?.textContent ?? '').includes(words))
      },
      [testId, name] as const,
    )
    if (there) return
  }
  throw new Error('Tab never reached ' + testId)
}

async function expectSoundPage(page: Page): Promise<void> {
  const problems = await page.evaluate(audit, { roots: ['#main'], focus: false, minTarget: 44, forcedColors: false })
  expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
  expect(await page.evaluate(pageOverflow), 'sideways scroll').toBeNull()
}

for (const [width, scheme] of [[320, 'light'], [320, 'dark'], [1440, 'light']] as const) {
  test(`the agent page by keyboard alone · ${scheme} · ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto(`./?page=agent&brand=munero&theme=${scheme}&test=`)
    await expect(page.getByTestId('agent.access')).toBeVisible({ timeout: FIRST_RENDER_MS })

    // Access: two of the three permissions, for an hour.
    await tabTo(page, 'agent.access.permissions')
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(page.getByRole('radio', { name: 'For 1 hour' })).toBeChecked()
    await tabTo(page, 'agent.access.grant')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('agent.access')).toHaveAttribute('data-status', 'granted')
    await expect(page.getByTestId('agent.access')).toBeFocused()
    // It proposes nothing that it was not allowed to do.
    await expect(page.getByTestId('agent.changes')).not.toContainText('Email 340 customers')
    await expectSoundPage(page)

    // Changes: open one, approve it, go to the next and approve that, then send.
    await tabTo(page, 'agent.changes.open')
    await page.keyboard.press('Enter')
    await tabTo(page, 'agent.changes.choice')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await tabTo(page, 'agent.changes.next')
    await page.keyboard.press('Enter')
    await tabTo(page, 'agent.changes.choice')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(page.getByTestId('agent.changes')).toContainText('2 to approve')
    await expectSoundPage(page)
    await tabTo(page, 'agent.changes.send')
    await page.keyboard.press('Enter')

    // The run goes to its end.
    const run = page.getByTestId('agent.run')
    await expect(run).toHaveAttribute('data-status', 'running')
    await expect(run).toHaveAttribute('data-status', 'done', { timeout: 15_000 })
    await expect(page.getByTestId('agent.changes')).toContainText('2 applied')

    // One of the two can be undone.
    await tabTo(page, 'agent.activity.undo')
    await page.keyboard.press('Enter')
    const raised = page.getByTestId('agent.activity').locator('[data-key="prices"]')
    await expect(raised).toHaveAttribute('data-undo', 'undone')
    await expect(raised).toBeFocused()
    await expectSoundPage(page)
    await page.screenshot({ fullPage: true, path: info.outputPath('agent.png') })
  })
}

test('the agent page: Stop halts the run between two changes, and says what was made', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('./?page=agent&brand=munero&theme=light&test=')
  await expect(page.getByTestId('agent.access')).toBeVisible({ timeout: FIRST_RENDER_MS })
  await page.getByRole('checkbox', { name: 'Change prices' }).check()
  await page.getByRole('checkbox', { name: 'Print shelf labels' }).check()
  await page.getByRole('radio', { name: 'For 1 hour' }).check()
  await page.getByTestId('agent.access.grant').click()
  for (const id of ['prices', 'labels']) {
    const change = page.getByTestId('agent.changes').locator(`[data-key="${id}"]`)
    await change.getByRole('button').first().click()
    await change.getByRole('radio', { name: 'Approve' }).check()
  }
  await page.getByTestId('agent.changes.send').click()
  await page.getByTestId('agent.run.stop').click()
  const run = page.getByTestId('agent.run')
  await expect(run).toHaveAttribute('data-status', 'stopping')
  await expect(run).not.toContainText('Stopped')
  await expect(run).toHaveAttribute('data-status', 'stopped')
  await expect(run).toContainText('1 of 2 changes were made. They are kept.')
  await expect(page.getByTestId('agent.changes')).toContainText('1 not run')
})

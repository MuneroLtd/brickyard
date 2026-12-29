// The Testing page on the built site (apps/site/src/pages/Testing.tsx): its own Playwright test passes on its own form,
// the state it shows is the one the form has, nothing moves while it changes, and no width scrolls the page sideways.
import { expect, test } from '@playwright/test'
import { hydrated, SITE } from './site-pages'

for (const width of [320, 390, 768, 1440]) {
  test(`the test on the page passes on the form beside it, and nothing moves · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${SITE}/testing/`)
    await hydrated(page)
    const states = page.getByTestId('testing.live.state')
    const below = page.getByRole('heading', { level: 2, name: 'Wait for a state' })
    const at = async () => [await states.first().boundingBox(), await below.boundingBox()]
    await expect(states).toHaveText(['idle', 'idle', 'empty'])
    const rest = await at()

    await page.getByRole('button', { name: 'Save note' }).click()
    await expect(states).toHaveText(['idle', 'pending', 'empty'])
    expect(await at()).toEqual(rest)

    await expect(page.getByTestId('note.add.status')).toHaveAttribute('data-state', 'success')
    await expect(states).toHaveText(['idle', 'idle', 'success'])
    expect(await at()).toEqual(rest)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  })
}

test('on a phone the contents are folded under the form, and a link in them goes to its section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${SITE}/testing/`)
  await hydrated(page)
  const link = page.getByRole('link', { name: 'Check the layout' })
  await expect(link).toBeHidden()
  await page.getByRole('button', { name: 'On this page' }).click()
  await link.click()
  await expect(page).toHaveURL(/#check-the-layout$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Check the layout' })).toBeInViewport()
})

for (const [route, area] of [
  ['/testing/', 'testing.page'],
  ['/start/', 'start'],
] as const) {
  for (const width of [320, 390]) {
    test(`${route} has Copy page beside its title · ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`${SITE}${route}`)
      await hydrated(page)
      const title = await page.getByRole('heading', { level: 1 }).boundingBox()
      const copy = await page.getByTestId(`${area}.copy-page.button`).boundingBox()
      if (!title || !copy) throw new Error('no title or no button')
      expect(copy.y).toBeLessThan(title.y + title.height)
      expect(copy.x).toBeGreaterThan(title.x)
    })
  }
}

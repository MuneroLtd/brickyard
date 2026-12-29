// The catalogue's wayfinding and its figures: it has the site's bar and menu, the component count is the one the landing
// page and index.json give, a component's name leads to its page, every view has its own document title, the whole-page
// examples are shown with the menu still there, and a look picked in the catalogue holds on the rest of the site.
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'

const SITE = 'http://127.0.0.1:5196/'
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: unknown[] }
const open = (page: import('@playwright/test').Page, view = 'components') =>
  page.goto('./?' + new URLSearchParams({ ...(view === 'components' ? {} : { page: view }), test: '', brand: 'munero', theme: 'light' }).toString())

test('the catalogue and the landing page give one component count, the index.json one', async ({ page }) => {
  const n = String(INDEX.components.length)
  await open(page)
  await expect(page.locator('.intro')).toContainText(n + ' components')
  await expect(page.locator('.count')).toHaveText(n + ' of ' + n + ' shown')
  await page.goto(SITE)
  await expect(page.getByRole('main')).toContainText(n + ' components for React 19')
})

test('the catalogue has the site menu, with Components marked, and a name leads to its component', async ({ page }) => {
  await open(page)
  const menu = page.getByRole('navigation', { name: 'Site' })
  await expect(menu).toHaveCount(1)
  await expect(menu.getByRole('link', { name: 'Components' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('site.bar.home')).toHaveAttribute('href', '/')
  await expect(page.locator('#button-h a')).toHaveAttribute('href', '/components/button/')
})

for (const view of ['app', 'website']) {
  test(['a whole-page example is shown with the menu still there', view].join(' · '), async ({ page }) => {
    await open(page, view)
    await expect(page.getByRole('navigation', { name: 'Site' })).toBeVisible()
    await expect(page.frameLocator('[data-testid="catalog.framed"]').getByRole('heading', { level: 1 })).toBeVisible()
  })
}

test('a look picked in the catalogue is in its address and is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  await page.getByTestId('site.theme').click()
  await page.getByRole('radio', { name: 'Dark' }).check({ force: true })
  await expect(page).toHaveURL(/theme=dark/)
  await page.goto('./?page=layout')
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark')
})

test('every catalogue view has its own document title', async ({ page }) => {
  const titles = new Map<string, string>()
  for (const view of ['components', 'layout', 'dashboard', 'agent', 'stress', 'app', 'website', 'shell', 'site']) {
    await open(page, view)
    await expect(page.locator('#root > *').first()).toBeVisible()
    await expect.poll(() => page.title()).toMatch(/^Brickyard · /)
    titles.set(view, await page.title())
  }
  expect(new Set(titles.values()).size, JSON.stringify(Object.fromEntries(titles))).toBe(titles.size)
  expect(titles.get('components')).toBe('Brickyard · catalogue')
})

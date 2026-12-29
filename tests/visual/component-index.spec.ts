// The component index on the built site (apps/site/src/pages/ComponentIndex.tsx): every picture is whole and at natural
// size, none can be reached by Tab, a press anywhere on a tile opens its page, the filter keeps the pictures it hides,
// and each page of the site has its own styles before any script runs.
import { expect, test } from '@playwright/test'
import { hydrated, SITE, SLUGS } from './site-pages'

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [320, 390, 768, 1440]) {
    test(`every component has a picture, whole and unscaled · ${width} · ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${SITE}/components/`)
      await hydrated(page)
      const wrong = await page.getByTestId('components.tile').evaluateAll((tiles) =>
        tiles.flatMap((tile) => {
          const picture = tile.firstElementChild as HTMLElement
          const name = tile.querySelector('a[data-testid="components.tile.link"]')?.textContent ?? ''
          const room = picture.getBoundingClientRect()
          // a form control's own input is there for assistive technology or the browser, in a box of 1 px that clips it to nothing
          const clippedToNothing = (e: Element) => {
            for (let up = e.parentElement; up && up !== picture; up = up.parentElement) {
              const box = up.getBoundingClientRect()
              if (box.width <= 1 && box.height <= 1 && getComputedStyle(up).overflow === 'hidden') return true
            }
            return false
          }
          const parts = [...picture.querySelectorAll('*:not(input[type="range"])')].filter((e) => {
            const box = e.getBoundingClientRect()
            return box.width > 1 && box.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !clippedToNothing(e)
          })
          const out = parts.filter((e) => {
            const box = e.getBoundingClientRect()
            return box.left < room.left - 1 || box.right > room.right + 1 || box.top < room.top - 1 || box.bottom > room.bottom + 1
          })
          return [...(parts.length ? [] : [`${name}: nothing drawn`]), ...(out.length ? [`${name}: ${out[0]?.className ?? ''} is cut`] : []), ...(picture.inert ? [] : [`${name}: can be reached`])]
        }),
      )
      expect(wrong).toEqual([])
      await expect(page.getByTestId('components.tile')).toHaveCount(SLUGS.length)
    })
  }
}

test('a press on a picture opens the component, and Tab goes from name to name', async ({ page }) => {
  await page.goto(`${SITE}/components/`)
  await hydrated(page)
  const names = page.getByTestId('components.tile.link')
  await names.first().focus()
  await page.keyboard.press('Tab')
  await expect(names.nth(1)).toBeFocused()
  const box = await page.getByTestId('components.tile').first().locator('> div').first().boundingBox()
  if (!box) throw new Error('no picture')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(`${SITE}/components/button/`)
})

test('the filter hides tiles and brings their pictures back', async ({ page }) => {
  await page.goto(`${SITE}/components/`)
  await hydrated(page)
  // By its link, not its place: the filter puts the best match first.
  const button = page.getByTestId('components.tile').filter({ has: page.locator('a[href="/components/button/"]') })
  const drawn = await button.locator('> div').first().innerHTML()
  await page.getByRole('searchbox', { name: 'Filter components' }).fill('dialog')
  await expect(button).toBeHidden()
  await page.getByRole('searchbox', { name: 'Filter components' }).fill('')
  await expect(button).toBeVisible()
  expect(await button.locator('> div').first().innerHTML()).toBe(drawn)
})

test('the filter finds a component by another name, and says what there is none for', async ({ page }) => {
  await page.goto(`${SITE}/components/`)
  await hydrated(page)
  const filter = page.getByRole('searchbox', { name: 'Filter components' })
  const tiles = page.getByTestId('components.tile').filter({ visible: true })
  await filter.fill('modal')
  await expect(tiles).toHaveCount(1)
  await expect(tiles).toContainText('Also called “modal”.')
  await filter.fill('charts')
  await expect(page.getByTestId('components.absent')).toContainText('Brickyard has no charts.')
  await expect(tiles).toHaveCount(1)
  await filter.fill('carousel')
  await expect(page.getByTestId('components.none')).toContainText('Brickyard has no carousel.')
  await expect(tiles).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Families' })).toBeHidden()
})

for (const [route, needs] of [
  ['/components/', ['ComponentIndex', 'PageHeader', 'SearchField', 'pictures']],
  ['/components/table/', ['ComponentPage', 'PageHeader', 'TableView']],
  ['/start/', ['PageHeader', 'CopyCode']],
  ['/docs/principles/', ['DocLayout', 'PageHeader']],
  ['/', ['Landing']],
] as const) {
  test(`${route} is drawn in its own styles where no script runs`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    const loaded: string[] = []
    page.on('response', (r) => {
      if (r.ok() && r.url().endsWith('.css')) loaded.push(new URL(r.url()).pathname)
    })
    await page.goto(SITE + route, { waitUntil: 'networkidle' })
    await context.close()
    for (const name of needs) expect(loaded.some((file) => file.startsWith(`/assets/${name}-`)), name).toBe(true)
  })
}

// A component's page on the built site (apps/site/src/pages/ComponentPage.tsx): the live example comes first and what is
// said beside it is what a test finds; a closed overlay is a picture and an open one is the real thing, never both; the
// list of components shows whole rows only; a phone folds the long parts, and without scripts nothing is folded.
import { expect, type Page, test } from '@playwright/test'
import { hydrated, SITE, SLUGS } from './site-pages'

const stage = (page: Page) => page.getByTestId('component.example.stage')

async function open(page: Page, slug: string, width: number, height = 900) {
  await page.setViewportSize({ width, height })
  await page.goto(`${SITE}/components/${slug}/`)
  await hydrated(page)
}

for (const width of [390, 1440]) {
  test(`the example is on the first screen, and says the state a test finds · ${width}`, async ({ page }) => {
    await open(page, 'button', width, width === 390 ? 844 : 900)
    const button = stage(page).getByTestId('review.note-box.save')
    await expect(button).toBeInViewport({ ratio: 1 })
    const state = page.getByTestId('component.example.state')
    await expect(state).toHaveText('idle')
    if (width === 390) await page.getByRole('button', { name: 'Change the example' }).click()
    await page.getByRole('region', { name: 'Example' }).getByText('pending', { exact: true }).last().click()
    await expect(button).toHaveAttribute('data-state', 'pending')
    await expect(state).toHaveText('pending')
  })

  for (const [slug, trigger, id] of [
    ['dialog', 'Delete note…', 'review.delete-note'],
    ['drawer', 'Open task 4', 'tasks.detail'],
    ['popover', 'Account', 'top.account'],
  ] as const) {
    test(`${slug}: the picture goes while the real one is open, and comes back · ${width}`, async ({ page }) => {
      await open(page, slug, width)
      const drawn = page.getByTestId('component.example.picture').locator('> *')
      const state = page.getByTestId('component.example.state')
      const closed = page.getByTestId('component.example.closed')
      await expect(drawn).toBeVisible()
      await expect(closed).toBeVisible()
      await expect(state).toHaveCount(0)
      const button = stage(page).getByRole('button', { name: trigger })
      await button.click()
      await expect(page.getByTestId(id)).toBeVisible()
      await expect(drawn).toBeHidden()
      await expect(state).toHaveText('idle')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId(id)).toBeHidden()
      await expect(drawn).toBeVisible()
      await expect(closed).toBeVisible()
      await expect(state).toHaveCount(0)
      await expect(button).toBeFocused()
    })
  }
}

// A size container (Card, KeyValue, Widget) measures nothing in a parent that takes its width from its content, and a
// Container centres itself by its margins: each drew a column one letter wide until its example filled the stage.
// In parts, so that no one test opens every page.
const PART = 11
for (const width of [390, 1440]) for (let from = 0; from < SLUGS.length; from += PART) {
  test(`an example that takes the width it is given fills the stage, and none is a sliver · ${width} · from ${SLUGS[from] ?? ''}`, async ({ page }) => {
    test.setTimeout(180_000)
    const thin: string[] = []
    for (const slug of SLUGS.slice(from, from + PART)) {
      await open(page, slug, width)
      const box = await stage(page).evaluate((el) => {
        const live = el.querySelector('[class*="by-ComponentPage-live"]')
        const drawn = Array.from(live?.children ?? []).find((c) => c.tagName !== 'TEMPLATE')?.getBoundingClientRect()
        return live && drawn ? { fills: live.hasAttribute('data-fill'), of: live.getBoundingClientRect().width, w: drawn.width, h: drawn.height } : null
      })
      if (box && (box.fills ? box.w < Math.min(box.of, 480) - 1 : box.h > 6 * box.w)) thin.push(`${slug}: ${Math.round(box.w)} x ${Math.round(box.h)} in ${Math.round(box.of)}`)
    }
    expect(thin).toEqual([])
  })
}

for (const height of [740, 900, 1000]) {
  test(`the list of components shows whole rows only, the current one among them · 1440 × ${height}`, async ({ page }) => {
    for (const slug of [SLUGS[0] ?? '', 'dialog', SLUGS[SLUGS.length - 1] ?? '']) {
      await open(page, slug, 1440, height)
      const box = page.getByTestId('component.side')
      await expect(box.getByTestId('component.side.current')).toBeInViewport({ ratio: 1 })
      const cut = await box.evaluate((nav) => {
        const room = nav.parentElement
        if (!room) throw new Error('no box')
        const edge = room.getBoundingClientRect()
        // The box keeps room for a focus ring at each end, so a hidden row may show those few pixels of blank ground.
        const ring = Number.parseFloat(getComputedStyle(room).paddingTop) + 1
        return Array.from(nav.querySelectorAll('li'))
          .filter((li) => {
            const r = li.getBoundingClientRect()
            return (r.top < edge.top && r.bottom > edge.top + ring) || (r.bottom > edge.bottom && r.top < edge.bottom - ring)
          })
          .map((li) => li.textContent)
      })
      expect(cut, slug).toEqual([])
    }
  })
}

test('a phone folds the long parts, each opens on a press, and nothing scrolls out of sight', async ({ page }) => {
  await open(page, 'button', 390, 844)
  const states = page.locator('li[data-catalogue-state]')
  await expect(states.filter({ visible: true })).toHaveCount(3)
  await page.getByRole('button', { name: /^Show all \d+ states$/ }).click()
  await expect(states.filter({ visible: true })).toHaveCount(await states.count())
  const prop = page.getByTestId('component.props-list').getByRole('button', { name: /^variant/ })
  await prop.click()
  await expect(prop).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: /accessibility notes$/ }).click()
  await expect(page.locator('#accessibility li').first()).toBeVisible()
  const wide = await page.locator('main pre').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length)
  expect(wide).toBe(0)
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('a phone still has every state, prop and accessibility note', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${SITE}/components/button/`)
    const states = page.locator('li[data-catalogue-state]')
    await expect(states.filter({ visible: true })).toHaveCount(await states.count())
    await expect(page.locator('#accessibility li').first()).toBeVisible()
    await expect(page.getByTestId('component.props-list').getByText('A ref to the button element.')).toBeVisible()
  })
})

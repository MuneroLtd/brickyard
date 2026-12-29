import { expect, test } from '@playwright/test'

// A screen reader says an alert again only when its region changes. Each failed retry must empty the region, and leave it
// empty long enough to be drawn, before the same words come back; the focus stays on Try again. The changes are recorded
// as they happen, with their times: WebKit holds frames back here, so looking once a frame would miss the empty region.
test('EmptyState: every failed retry empties the alert region and fills it again', async ({ page }) => {
  await page.goto('./?filter=EmptyState&brand=munero&theme=light')
  const region = page.getByTestId('catalog.fails-again.announce')
  const words = 'The invoices could not be loaded.'
  await expect(region).toHaveText(words)
  const retry = page.getByTestId('catalog.fails-again.retry')
  await retry.focus()
  const missed = await region.evaluate(async (el, text) => {
    const button = document.querySelector<HTMLElement>('[data-testid="catalog.fails-again.retry"]')!
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    let changes: { text: string; at: number }[] = []
    new MutationObserver(() => changes.push({ text: el.textContent ?? '', at: performance.now() })).observe(el, { childList: true, characterData: true, subtree: true })
    const missed: string[] = []
    for (let press = 1; press <= 60; press += 1) {
      changes = []
      button.click()
      for (let i = 0; i < 100 && changes.at(-1)?.text !== text; i += 1) await wait(20)
      const [empty, full] = changes
      const isSaid = changes.length === 2 && empty?.text === '' && full?.text === text && full.at - empty.at >= 50
      if (!isSaid) missed.push(`press ${press}: ${JSON.stringify(changes)}`)
    }
    return missed
  }, words)
  expect(missed, 'presses whose failure did not empty the region and fill it again').toEqual([])
  await expect(retry).toBeFocused()
})

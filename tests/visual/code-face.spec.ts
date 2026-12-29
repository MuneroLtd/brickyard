// Code in the theme's mono face, in every engine: code inside a pre, and a bare <code> no component styles. A
// browser's own sheet sets both in its `monospace`, at 13 px for a 16 px page, and only a browser has that sheet.
// The code block is Prose's, on the catalogue's stress page and the site's; the bare code is a prop's type in the
// site's props table (the catalogue styles its own bare code, so it cannot show the fault).
import { expect, type Page, test } from '@playwright/test'

const SITE = 'http://127.0.0.1:5196'

/** The first element the selector finds, with the theme's mono family and smallest size resolved beside it. */
async function face(page: Page, selector: string) {
  await page.locator(selector).first().waitFor({ state: 'attached' })
  return page.locator(selector).first().evaluate((el) => {
    const parent = el.parentElement!
    const probe = document.createElement('span')
    probe.style.cssText = 'font-family: var(--font-mono); font-size: var(--font-size-xs)'
    parent.appendChild(probe)
    const mono = getComputedStyle(probe).fontFamily
    const floor = parseFloat(getComputedStyle(probe).fontSize)
    probe.remove()
    return { family: getComputedStyle(el).fontFamily, size: parseFloat(getComputedStyle(el).fontSize), around: parseFloat(getComputedStyle(parent).fontSize), mono, floor }
  })
}

for (const brand of ['munero', 'harbour'] as const) {
  test(['the code in a pre, inside Prose', brand].join(' · '), async ({ page }) => {
    await page.goto('./?' + new URLSearchParams({ page: 'stress', test: '', brand, theme: 'light' }).toString())
    const pre = page.locator('[class*="by-Prose-prose"] pre').first()
    await pre.waitFor({ state: 'attached' })
    // The stress page's own block holds bare text; a Markdown block holds a code element, so put one in.
    await pre.evaluate((el) => {
      const code = document.createElement('code')
      code.textContent = 'npm install'
      code.id = 'in-a-pre'
      el.appendChild(code)
    })
    const code = await face(page, '#in-a-pre')
    expect(code.family).toBe(code.mono)
    expect(code.size, 'the block sets the size').toBeCloseTo(code.around, 1)
  })
}

test('the site: a code block, and a type in the props table', async ({ page }) => {
  await page.goto(SITE + '/start/')
  const block = await face(page, 'main pre > code')
  expect(block.family).toBe(block.mono)
  expect(block.size).toBeCloseTo(block.around, 1)

  await page.goto(SITE + '/components/button/')
  const bare = await face(page, 'main td code:not([class])')
  expect(bare.family).toBe(bare.mono)
  // The size Code and Prose give inline code: 0.9em of the text around it, never under the smallest text size.
  expect(bare.size).toBeCloseTo(Math.max(0.9 * bare.around, bare.floor), 1)
})

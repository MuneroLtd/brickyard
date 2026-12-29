// The Playwright steps each component publishes (`playwright` in its meta.json: its README, the site and index.json print
// them) are run here, every line of every component, in the order they are printed, in every engine. The page is the
// smallest app the lines describe (apps/catalog/src/steps.tsx, ?steps=<name>). A line that cannot work (a role that two
// elements have, a test ID no part carries, a name the example does not give) fails with the line in the message.
// The lines of one component are one script, as a reader would paste them: a `const` of one line is there for the next.
import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import index from '../../index.json' with { type: 'json' }

/** The width a component's lines are written for, where it is not a desktop's: AppShell's action bar is a phone's. */
const PHONE: readonly string[] = ['AppShell']

const published = (name: string) => (JSON.parse(readFileSync(new URL('../../src/' + name + '/meta.json', import.meta.url), 'utf8')) as { readonly playwright: readonly string[] }).playwright

type Script = (page: Page, expectation: typeof expect, at: (line: number) => Promise<void>) => Promise<void>
const AsyncFunction = (async () => undefined).constructor as new (...args: string[]) => Script

/** The lines as one async function that says which line comes next. They are this repository's own meta.json, nothing else. */
const scriptOf = (lines: readonly string[]) => new AsyncFunction('page', 'expect', 'at', lines.map((line, i) => 'await at(' + String(i) + ')\n' + line).join('\n'))

for (const { name } of index.components) {
  test(name + ': its published steps run as printed', async ({ page }) => {
    const lines = published(name)
    expect(lines.length, name + ' publishes no steps').toBeGreaterThan(0)
    page.setDefaultTimeout(10_000)
    await page.setViewportSize(PHONE.includes(name) ? { width: 390, height: 844 } : { width: 1280, height: 900 })
    await page.goto('./?' + new URLSearchParams({ steps: name, theme: 'dark' }).toString())
    await expect(page.locator('html[data-steps="ready"]')).toBeAttached()

    let current = 0
    try {
      await scriptOf(lines)(page, expect, async (line) => {
        current = line
        await page.evaluate((next) => window.dispatchEvent(new CustomEvent('published-step', { detail: next })), line)
      })
    } catch (error) {
      throw new Error(name + ', line ' + String(current + 1) + ' of ' + String(lines.length) + ': ' + (lines[current] ?? '') + '\n' + String(error), { cause: error })
    }
  })
}

// CopyButton in Chromium, Firefox and WebKit: the result is shown beside the button and stays while focus does; a refusal
// says what to do; the button is a 44 px target with a ring nothing cuts; the words wrap under the button in a narrow
// place, at 320, 390 and 1440, light and dark, right to left and in forced colours, where the visual audit finds nothing;
// the words fade in, and not under reduced motion. The demos are apps/catalog/src/demos.tsx (CopyButton).
//
// Headless engines differ on whether they let a page write to the clipboard, so the clipboard here is a stand-in that
// records or refuses. One Chromium test uses the real one.
import { expect, type Page, test } from '@playwright/test'
import { audit } from './audit'

const FIRST_RENDER = 60_000
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const
const DEMOS = ['catalog.copy-icon', 'catalog.copy-label', 'catalog.copy-narrow'] as const

interface Options {
  readonly scheme?: 'light' | 'dark'
  readonly testMode?: boolean
  readonly clipboard?: 'works' | 'refuses' | 'real'
}

async function open(page: Page, { scheme = 'light', testMode = true, clipboard = 'works' }: Options = {}) {
  if (clipboard !== 'real') {
    await page.addInitScript((refuses) => {
      const texts: string[] = []
      Object.assign(window, { copiedTexts: texts })
      const writeText = (text: string) => (refuses ? Promise.reject(new DOMException('refused', 'NotAllowedError')) : Promise.resolve(void texts.push(text)))
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    }, clipboard === 'refuses')
  }
  const q = new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, filter: 'CopyButton' })
  if (testMode) q.set('test', '')
  await page.goto('./?' + q.toString())
  await expect(page.getByTestId('catalog.copy-icon')).toBeVisible({ timeout: FIRST_RENDER })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

test('CopyButton: Enter copies, focus stays, and the words stay until focus leaves', async ({ page }) => {
  await open(page)
  const root = page.getByTestId('catalog.copy-icon')
  const button = page.getByRole('button', { name: 'Copy trace id' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(root).toHaveAttribute('data-state', 'success')
  await expect(page.getByTestId('catalog.copy-icon.status')).toHaveText('Copied')
  await expect(button).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { copiedTexts: string[] }).copiedTexts)).toEqual(['7f2a9c1e4b5d'])
  await page.mouse.move(0, 0)
  await expect(root).toHaveAttribute('data-state', 'success')
  await page.keyboard.press('Tab')
  await expect(root).toHaveAttribute('data-state', 'idle')
  await expect(page.getByTestId('catalog.copy-icon.status')).toBeEmpty()
})

test('CopyButton: a press puts the text on the real clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test read the clipboard back')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, { clipboard: 'real' })
  await page.getByRole('button', { name: 'Copy command' }).click()
  await expect(page.getByTestId('catalog.copy-label')).toHaveAttribute('data-state', 'success')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm run build')
})

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    for (const dir of ['ltr', 'rtl'] as const) {
      test(['CopyButton', scheme, width + 'px', dir].join(' · '), async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await open(page, { scheme, clipboard: 'refuses' })
        await page.evaluate((d) => document.documentElement.setAttribute('dir', d), dir)
        for (const id of DEMOS) {
          const button = page.getByTestId(id + '.button')
          await button.click()
          await expect(page.getByTestId(id)).toHaveAttribute('data-state', 'error')
          const target = await button.boundingBox()
          expect(target!.height, id).toBeGreaterThanOrEqual(43.99)
          expect(target!.width, id).toBeGreaterThanOrEqual(43.99)
          // The words are beside the button on its end side, or under it; never on it.
          const words = await page.getByTestId(id + '.status').boundingBox()
          const beside = dir === 'ltr' ? words!.x >= target!.x + target!.width - 0.5 : words!.x + words!.width <= target!.x + 0.5
          expect(beside || words!.y >= target!.y + target!.height - 0.5, id + ': words clear of the button').toBe(true)
          expect(await page.evaluate(audit, { roots: [`[data-testid="${id}"]`], focus: false, minTarget: 44 }), id).toEqual([])
          await page.getByTestId(id).screenshot({ path: info.outputPath(id + '.png') })
        }
        expect(await page.evaluate(audit, { roots: DEMOS.map((id) => `[data-testid="${id}"]`), focus: true, minTarget: 44 })).toEqual([])
      })
    }
  }
}

test('CopyButton: in forced colours the words and the ring are drawn', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page)
  await page.getByRole('button', { name: 'Copy command' }).click()
  await expect(page.getByTestId('catalog.copy-label.status')).toHaveText('Copied')
  expect(await page.evaluate(audit, { roots: ['[data-testid="catalog.copy-label"]'], focus: true, minTarget: 44, forcedColors: true })).toEqual([])
})

test('CopyButton: the words fade in, and not under reduced motion', async ({ page }) => {
  await open(page, { testMode: false })
  const seconds = () => page.getByTestId('catalog.copy-label.status').locator('span').evaluate((el) => parseFloat(getComputedStyle(el).animationDuration))
  await page.getByRole('button', { name: 'Copy command' }).click()
  await expect(page.getByTestId('catalog.copy-label.status')).toHaveText('Copied')
  expect(await seconds()).toBeGreaterThan(0.05)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await seconds()).toBeLessThanOrEqual(0.001)
})

// An app's own theme in a browser, by the route docs/THEMING.md gives an app: a token file, `npx @munero/brickyard theme`, one CSS
// import, and an entry in the provider's `themes`. The app and its theme are examples/harbour. Each run copies
// them to a folder of its own, runs the command there and builds the app as an app would, so what is measured is the
// bundled CSS, where a bundler has already merged the sheets and could have changed the order of the layers.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import react from '@vitejs/plugin-react'
import { build, preview, type PreviewServer } from 'vite'
import { sourceAliases } from '../../apps/source-aliases'

const root = path.resolve(import.meta.dirname, '../..')
let server: PreviewServer
let url: string

/** A second own theme: Harbour with a green main action, rounder cards, and no component token for its buttons. */
function quay(harbour: string) {
  const theme = JSON.parse(harbour)
  theme.$extensions.brickyard = { id: 'quay', label: 'Quay' }
  for (const name of ['action', 'action-edge']) theme.color.light[name].$value = '{primitive.color.green-800}'
  theme.component = { card: { radius: { $type: 'dimension', $value: '{radius.3}' } } }
  return theme
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ browserName }, info) => {
  // Inside the repository, so the app finds react as any app does; test-results/ is never committed.
  const dir = path.join(root, 'test-results', `own-theme-${browserName}-${info.parallelIndex}`)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.cpSync(path.join(root, 'examples/harbour'), dir, { recursive: true })
  fs.cpSync(path.join(import.meta.dirname, 'own-themes'), dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'quay.tokens.json'), JSON.stringify(quay(fs.readFileSync(path.join(dir, 'harbour.tokens.json'), 'utf8'))))
  for (const file of ['harbour.tokens.json', 'quay.tokens.json']) {
    const command = spawnSync(process.execPath, [path.join(root, 'scripts/brickyard.mjs'), 'theme', file], { cwd: dir, encoding: 'utf8' })
    expect(command.status, command.stderr).toBe(0)
  }
  const config = { configFile: false as const, root: dir, logLevel: 'warn' as const, plugins: [react()], resolve: { alias: sourceAliases(root) } }
  const pages = [path.join(dir, 'index.html'), path.join(dir, 'nested.html')]
  await build({ ...config, build: { rollupOptions: { input: pages }, cssTarget: ['chrome120', 'edge120', 'firefox114', 'safari16.4'] } })
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  url = server.resolvedUrls?.local[0] ?? ''
  expect(url).not.toBe('')
})

test.afterAll(async () => {
  await server.close()
})

async function open(page: Page, query = '', width = 1000) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`${url}?${query}`)
  await page.getByTestId('page.card').waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}
const token = (page: Page, testId: string, name: string) => page.getByTestId(testId).evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name)
const look = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((el) => {
    const s = getComputedStyle(el)
    return { fill: s.backgroundColor, corner: s.borderTopLeftRadius, face: s.fontFamily.split(',')[0]?.replaceAll('"', '') }
  })

const BLUE = 'rgb(18, 63, 134)'
const PALE_BLUE = 'rgb(169, 201, 255)'
const AMBER = 'rgb(244, 170, 61)'
const GREEN = 'rgb(10, 75, 41)'

test('the page wears the theme: its colours, shape and self-hosted font, and a nested Munero wears its own', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') warnings.push(m.text())
  })
  await open(page, 'scheme=light')
  expect(await look(page, 'page.book')).toEqual({ fill: BLUE, corner: '999px', face: 'Atkinson Hyperlegible Next' })
  expect(await look(page, 'nested.book')).toEqual({ fill: AMBER, corner: '4px', face: 'Source Sans 3' })
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')))
  expect(loaded).toContain('Atkinson Hyperlegible Next')
  expect(warnings).toEqual([])
})

test('it nests inside Munero the same way', async ({ page }) => {
  await open(page, 'scheme=light&theme=munero')
  expect((await look(page, 'page.book')).fill).toBe(AMBER)
  expect(await look(page, 'nested.book')).toEqual({ fill: BLUE, corner: '999px', face: 'Atkinson Hyperlegible Next' })
})

test("dark follows the provider, or the reader's system when nothing is set", async ({ page }) => {
  await open(page, 'scheme=dark')
  expect((await look(page, 'page.book')).fill).toBe(PALE_BLUE)
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page)
  expect((await look(page, 'page.book')).fill).toBe(PALE_BLUE)
  await open(page, 'scheme=light')
  expect((await look(page, 'page.book')).fill).toBe(BLUE)
})

test('layout turns at its own breakpoints: at 580 px a rail, where Munero has a tab bar', async ({ page }) => {
  await open(page, '', 580)
  await expect(page.getByTestId('app.shell')).toHaveAttribute('data-bp', 'medium')
  await expect(page.getByTestId('app.nav')).toHaveAttribute('data-layout', 'rail')
  await open(page, 'theme=munero', 580)
  await expect(page.getByTestId('app.shell')).toHaveAttribute('data-bp', 'compact')
  await expect(page.getByTestId('app.nav')).toHaveAttribute('data-layout', 'tabbar')
})

test('a dialog wears the theme it was opened in', async ({ page }) => {
  await open(page, 'scheme=light')
  for (const [area, theme, corner] of [['page', 'harbour', '16px'], ['nested', 'munero', '8px']] as const) {
    await page.getByTestId(`${area}.release`).click()
    const dialog = page.getByRole('dialog', { name: 'Release berth 14?' })
    await expect(dialog).toBeVisible()
    await expect(page.getByTestId(`${area}.confirm.scrim`)).toHaveAttribute('data-by-theme', theme)
    expect(await token(page, `${area}.confirm.scrim`, '--radius-card')).toBe(corner)
    await page.keyboard.press('Escape')
    // The test build of WebKit can stop drawing for some seconds just after it starts (dialog-escape.spec.ts).
    await expect(dialog).toBeHidden({ timeout: 30_000 })
  }
})

test('compact density, reduced motion and forced colours still win over the theme', async ({ page }) => {
  await open(page, 'density=compact')
  // Read on <main>'s ancestor <html>, the element the provider dresses.
  const value = (name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)
  expect(await value('--space-4')).toBe('14px')
  expect(await value('--size-target')).toBe('48px')
  expect(await value('--motion-travel')).toBe('6px')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await value('--motion-travel')).toMatch(/^0(px)?$/)
  await page.emulateMedia({ forcedColors: 'active' })
  // WebKit has no forced colours to emulate.
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) expect((await value('--focus')).toLowerCase()).toBe('canvastext')
})

test('two own themes nest in each other, and neither takes the other\'s colours or component tokens', async ({ page }) => {
  await page.goto(`${url}nested.html`)
  await page.getByTestId('inner.card').waitFor()
  const button = async (area: string) => {
    const { fill, corner } = await look(page, `${area}.main`)
    return { fill, corner, card: (await look(page, `${area}.card`)).corner }
  }
  const harbour = { fill: BLUE, corner: '999px', card: '16px' }
  expect(await button('outer')).toEqual(harbour)
  expect(await button('middle')).toEqual({ fill: GREEN, corner: '10px', card: '24px' })
  expect(await button('inner')).toEqual(harbour)
})

test("an own theme's popover, select list and drawer wear the theme they were opened in", async ({ page }) => {
  await page.goto(`${url}nested.html`)
  await page.getByTestId('inner.card').waitFor()
  const themeOf = (testId: string) => page.getByTestId(testId).evaluate((el) => el.closest('[data-by-theme]')?.getAttribute('data-by-theme'))
  for (const [area, theme, fill, corner] of [['outer', 'harbour', BLUE, '999px'], ['middle', 'quay', GREEN, '10px'], ['inner', 'harbour', BLUE, '999px']] as const) {
    await page.getByTestId(`${area}.more`).click()
    await expect(page.getByTestId(`${area}.popover-main`)).toBeVisible()
    expect(await themeOf(`${area}.popover-main`)).toBe(theme)
    expect(await look(page, `${area}.popover-main`)).toMatchObject({ fill, corner })
    await page.keyboard.press('Escape')
    await expect(page.getByTestId(`${area}.popover-main`)).toBeHidden()

    await page.getByTestId(`${area}.tide.button`).click()
    await expect(page.getByTestId(`${area}.tide.list`)).toBeVisible()
    expect(await themeOf(`${area}.tide.list`)).toBe(theme)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId(`${area}.tide.list`)).toBeHidden()

    await page.getByTestId(`${area}.details`).click()
    await expect(page.getByTestId(`${area}.drawer-main`)).toBeVisible()
    expect(await themeOf(`${area}.drawer-main`)).toBe(theme)
    expect(await look(page, `${area}.drawer-main`)).toMatchObject({ fill, corner })
    await page.keyboard.press('Escape')
    await expect(page.getByTestId(`${area}.drawer-main`)).toBeHidden()
  }
})

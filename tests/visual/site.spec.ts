// The landing page (apps/site, served on its own port by playwright.config.ts) light and dark, at 320,
// 390 and 1440 px: never wider than the screen (1.4.10), the visual audit finds nothing (clipping, overflow, focus
// rings, overlap, targets), and axe finds no WCAG 2.2 A, AA or AAA violation. Phones get a mobile layout viewport and
// touch where the engine has them. One primary action, "Install Brickyard" to /start/; an h1 of at most 10
// words; the npm install command in the Install section only, never in the hero; no gradient background and no decorative image anywhere on the page, every img or svg
// above the fold inside a live Brickyard component or named; the page has its own frame, with no side menu; the release line
// names the newest release and links its changelog entry; nothing moves with reduced motion, and nothing for more than 5 s
// without. The first view: the state is the largest text on the page and fills its column in every state, the field changes
// colour with it, nothing else on the page moves, and the word lies over neither button (a mouse press reaches both).
import { createRequire } from 'node:module'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { audit, pageOverflow } from './audit'
import { axeViolations, hydrated, NOT_FOUND, ROUTES, SCHEMES, SHOT_LIMIT, shotSlices, SITE as ORIGIN, WIDTHS } from './site-pages'

const SITE = ORIGIN + '/'
const INDEX = createRequire(import.meta.url)('../../index.json') as { version: string; components: { playwright: string[] }[]; themes: unknown[] }
const PKG = createRequire(import.meta.url)('../../package.json') as { version: string }

/** What the page must not show: gradient backgrounds, unnamed images above the fold, running animations. */
function forbidden() {
  const where = (el: Element) => el.tagName.toLowerCase() + (el.getAttribute('data-testid') ? `[${el.getAttribute('data-testid')}]` : '')
  const gradients = [...document.querySelectorAll('*')].filter((el) => /gradient\(/.test(getComputedStyle(el).backgroundImage)).map(where)
  const fold = window.innerHeight
  const unnamed = [...document.querySelectorAll('img, svg')]
    .filter((el) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || r.top >= fold) return false
      // Inside a live Brickyard component: an ancestor carrying a test ID on the scheme, which only a component renders.
      const component = el.parentElement?.closest('[data-testid]')
      if (component && /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(component.getAttribute('data-testid') ?? '')) return false
      const name = el.tagName === 'IMG' ? el.getAttribute('alt') : (el.getAttribute('aria-label') ?? el.querySelector('title')?.textContent)
      return !name?.trim()
    })
    .map(where)
  const running = document
    .getAnimations()
    .filter((a) => a.playState === 'running')
    .map((a) => (a.effect instanceof KeyframeEffect && a.effect.target ? where(a.effect.target) : 'an animation'))
  return { gradients, unnamed, running }
}

/** The landing page's content checks: the h1, the one primary action, the install command below the hero, the example, the release. */
async function landingFacts(page: Page) {
  const main = page.getByRole('main')
  const h1 = (await main.getByRole('heading', { level: 1 }).innerText()).trim()
  expect(h1.split(/\s+/).length, h1).toBeLessThanOrEqual(10)
  // One on the whole page: the example's own button is of another variant.
  const primary = main.locator('[data-variant="primary"]')
  await expect(primary).toHaveCount(1)
  await expect(primary).toHaveText('Install Brickyard')
  await expect(primary).toHaveAttribute('href', '/start/')
  await expect(page.getByTestId('site.all')).toHaveText(`See all ${INDEX.components.length} components`)
  await expect(page.getByTestId('site.all')).toHaveAttribute('href', '/components/')
  // The npm install command sits in the Install section only: nothing above that heading names one (research.md D3).
  const install = main.getByTestId('site.install')
  await expect(page.getByTestId('site.install.box').locator('pre')).toHaveText('npm install @munero/brickyard')
  const text = await main.innerText()
  const heading = text.indexOf((await install.getByRole('heading', { level: 2 }).innerText()).trim())
  expect(heading).toBeGreaterThan(0)
  expect(text.slice(0, heading)).not.toMatch(/\b(?:npm (?:i|install|add)|npx|yarn add|pnpm (?:add|install)|bun add)\b/)
  // Every line of the printed test is in view, its last word above all, in either theme.
  const code = main.getByTestId('site.test')
  expect(await code.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  // The newest release is the package version (scripts/changelog.test.mjs); the line links that release's entry.
  const news = page.getByTestId('site.whats-new')
  await expect(news.getByRole('link')).toContainText(PKG.version)
  await expect(news.getByRole('link')).toHaveAttribute('href', new RegExp(`^/changelog/#${PKG.version.replace(/\./g, '')}-\\d{4}-\\d{2}-\\d{2}$`))
  await expect(news.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/)
  // The site's menu once: in the bar, or as a phone's tab bar.
  const wide = (page.viewportSize()?.width ?? 0) >= 600
  await expect(page.getByRole('navigation', { name: 'Site' })).toHaveCount(1)
  await expect(page.getByTestId('site.links')).toBeVisible({ visible: wide })
  await expect(page.getByTestId('site.nav')).toBeVisible({ visible: !wide })
  await expect(page.getByTestId('site.bar.home').getByText('Brickyard')).toBeInViewport({ ratio: 1 })
  // On a wide screen the large state and the button that changes it are both in the first screen.
  if ((page.viewportSize()?.width ?? 0) >= 1440) {
    await expect(page.getByTestId('site.state.word')).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('ferry.close')).toBeInViewport({ ratio: 1 })
  }
  // The bar's links have no rule until the pointer or the keyboard is on one.
  if (wide) {
    const link = page.getByTestId('site.links').getByRole('link', { name: 'Docs' })
    const rule = () => link.evaluate((el) => getComputedStyle(el).textDecorationLine)
    expect(await rule()).toBe('none')
    await link.hover()
    await expect.poll(rule).toBe('underline')
    await page.mouse.move(0, 0)
  }
  // The install command is at least as large as the page's text, all of it in view, with its Copy button in the same box:
  // beside the command, or under it where the two do not fit side by side.
  const box = await page.getByTestId('site.install.box').evaluate((el) => {
    const [pre, copy] = ['pre', '[data-testid="site.install.copy"]'].map((q) => el.querySelector(q)?.getBoundingClientRect())
    const r = el.getBoundingClientRect()
    const text = document.querySelector('[data-testid="site.lede"]')
    const command = el.querySelector('pre')
    if (!pre || !copy || !text || !command) throw new Error('no install box')
    const size = (x: Element) => parseFloat(getComputedStyle(x).fontSize)
    return { inside: copy.right <= r.right && copy.top >= r.top && copy.bottom <= r.bottom && (pre.right <= copy.left || pre.bottom <= copy.top), over: command.scrollWidth - command.clientWidth, bigger: size(command) - size(text) }
  })
  expect(box).toMatchObject({ inside: true, over: 0 })
  expect(box.bigger).toBeGreaterThanOrEqual(0)
}

/** Every box of the page that a change of state must leave where it is: the word's own box, all that is below it, and the screen beside it. */
const STILL = ['site.example', 'site.state', 'ferry.ramp', 'ferry.close', 'site.check', 'site.test', 'ferry.sailing', 'ferry.aboard', 'ferry.tonight', 'site.field', 'site.live.states', 'site.install']

/** The large state: the largest text on the page, as wide as its column and never wider, lying over neither button. */
async function stateFits(page: Page, state: string): Promise<{ boxes: string; fill: string }> {
  await expect(page.getByTestId('site.state.word')).toHaveText(state)
  await expect(page.getByTestId('site.field')).toHaveAttribute('data-shows', state)
  const m = await page.evaluate((ids) => {
    const find = (id: string) => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
      if (!el) throw new Error(`no ${id}`)
      return el
    }
    const word = find('site.state.word')
    const box = find('site.state').getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(word)
    const text = range.getBoundingClientRect()
    const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize)
    // Elements with text of their own: a container's size draws nothing.
    const others = [...document.querySelectorAll('main *')].filter((el) => el !== word && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())).map(size)
    // The middle of each side of a button, just inside it: what a press there reaches (the word's line is taller than its box).
    const covered = ['site.start', 'site.all', 'ferry.close'].filter((id) => {
      const el = find(id)
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2]
      return [[x, r.top + 3], [x, r.bottom - 3], [r.left + 3, y], [r.right - 3, y]].some(([a = 0, b = 0]) => !el.contains(document.elementFromPoint(a, b)))
    })
    window.scrollTo({ top: 0, behavior: 'instant' })
    const boxes = ids.map((id) => {
      const r = find(id).getBoundingClientRect()
      return [id, Math.round(r.left), Math.round(r.top + window.scrollY), Math.round(r.width), Math.round(r.height)].join(' ')
    })
    return { over: text.right - box.right, share: text.width / box.width, size: size(word), next: Math.max(...others), covered, boxes, fill: getComputedStyle(find('site.field')).backgroundColor }
  }, STILL)
  expect(m.over, `${state} stays in its column`).toBeLessThanOrEqual(1)
  expect(m.share, `${state} fills its column`).toBeGreaterThanOrEqual(0.95)
  expect(m.size, `${state} is the largest text`).toBeGreaterThan(m.next * 1.4)
  expect(m.covered, `${state} lies over no button`).toEqual([])
  return { boxes: m.boxes.join('\n'), fill: m.fill }
}

/** How long an outcome may take: WebKit stood still for over 5 s on a busy CI machine, then showed the right state. */
const OUTCOME = { timeout: 20_000 }

/** Stops the page's clock a little ahead of now, so that a timer started next does not end. page.clock.resume() lets it go on. */
const holdClock = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5000)

/** The example works by a real press: idle, pending, success, and the check the page prints passes. Run last: it moves focus. */
async function exampleWorks(page: Page) {
  const idle = await stateFits(page, 'idle')
  // The page's clock stands while pending is measured: it lasts 1.2 s, less than a slow engine needs.
  await holdClock(page)
  await page.getByRole('main').getByRole('button', { name: 'Close boarding' }).click()
  await expect(page.getByTestId('site.state.word')).toHaveText('pending')
  const pending = await stateFits(page, 'pending')
  expect(pending.boxes, 'pending moves nothing').toBe(idle.boxes)
  await page.clock.resume()
  await expect(page.getByTestId('ferry.ramp')).toHaveAttribute('data-state', 'success', OUTCOME)
  await expect(page.getByTestId('site.state.say')).toHaveText('The ramp is up: the test passes.', OUTCOME)
  // The colour has settled (it changes over the theme's state motion, 1 ms with reduced motion).
  await expect.poll(async () => (await stateFits(page, 'success')).fill).not.toBe(idle.fill)
  expect((await stateFits(page, 'success')).boxes, 'success moves nothing').toBe(idle.boxes)
}

/** The form under it: it opens with an empty message, which is an error, and each part's state is beside it. */
async function partsReport(page: Page) {
  const state = (id: string) => page.getByTestId('site.live.states').locator(`li[data-key="${id}"] [data-shows]`)
  await expect(state('message.language')).toContainText('disabled')
  await expect(state('message.text')).toContainText('error')
  await expect(state('message.status')).toContainText('success')
  const end = async () => page.getByTestId('site.live.states').evaluate((el) => Math.round(el.getBoundingClientRect().height))
  const height = await end()
  await page.getByRole('textbox', { name: 'Message to passengers' }).fill('The 19:50 leaves 10 minutes late.')
  await expect(state('message.text')).toContainText('idle')
  expect(await end(), 'the error goes and moves nothing').toBe(height)
  await holdClock(page)
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(state('message.send')).toContainText('pending')
  await expect(state('message.status')).toContainText('empty')
  await page.clock.resume()
  await expect(state('message.status')).toContainText('success')
  expect(await end(), 'sending moves nothing').toBe(height)
  await page.getByRole('textbox', { name: 'Message to passengers' }).fill('')
  await expect(state('message.text')).toContainText('error')
  await expect(page.getByTestId('message.text')).toHaveAttribute('data-state', 'error')
}

const THEMES = ['munero'] as const

for (const theme of THEMES) {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      test(['site', theme, scheme, width + 'px'].join(' · '), async ({ browser, browserName }) => {
        const phone = width < 600 && browserName !== 'firefox'
        const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
        const page = await context.newPage()
        await page.clock.install()
        await page.goto(SITE + '?' + new URLSearchParams({ brand: theme, theme: scheme }).toString())
        await expect(page.getByTestId('site.header')).toBeVisible()
        // The static HTML shows before the page is hydrated, and the audit needs the hydrated page: focus rings are
        // React Aria's data-focus-visible, Prose makes a scrolling pre focusable, and ?brand= applies after hydration.
        // data-search="ready" (SiteActions.tsx) comes once the page is hydrated and idle.
        await hydrated(page)
        // The checks must see the page: the headline, the example and the sections.
        expect(await page.locator('h1, h2, [data-testid="site.live.states"]').count()).toBeGreaterThanOrEqual(5)
        expect(await page.evaluate(pageOverflow)).toBeNull()
        await landingFacts(page)
        // With reduced motion nothing runs at all.
        expect(await page.evaluate(forbidden)).toEqual({ gradients: [], unnamed: [], running: [] })
        await page.mouse.move(0, 0)
        // Past the skip link, which shows over the bar while focused by design (skip.spec.ts checks it), to the bar's
        // home link.
        await page.keyboard.press('Tab')
        await page.keyboard.press('Tab')
        await expect(page.getByTestId('site.bar.home')).toBeFocused()
        // The bar, the site navigation and main, each its own frame: on a phone the tab bar is fixed to the bottom of
        // the window and the page scrolls under it by design (appshell.spec.ts checks it never covers a focused control).
        const problems = await page.evaluate(audit, { roots: ['[data-testid="site.shell.header"]', '[data-testid="site.nav"]', 'main'], focus: true, minTarget: 44 })
        expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
        expect(await axeViolations(page)).toEqual([])
        await exampleWorks(page)
        expect(await axeViolations(page)).toEqual([])
        await partsReport(page)
        expect(await axeViolations(page)).toEqual([])
        expect(await page.evaluate(pageOverflow)).toBeNull()
        await context.close()
      })
    }
  }
}

// WCAG 2.2.2: without reduced motion, anything that moves on load has stopped within 5 s.
test('site · nothing on the landing page moves for more than 5 s after load', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  await page.goto(SITE)
  await expect(page.getByTestId('site.header')).toBeVisible()
  await page.waitForTimeout(5000)
  expect(await page.evaluate(forbidden)).toEqual({ gradients: [], unnamed: [], running: [] })
  await context.close()
})

// In forced colours the system paints a plate behind each line of text. The word's line is taller than its box, so with a
// plate it would hide the buttons and the code, which no box or pointer check sees.
test('site · forced colours · the word has no plate over the buttons', async ({ browser, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, forcedColors: 'active' })
  const page = await context.newPage()
  await page.goto(SITE)
  const word = page.getByTestId('site.state.word')
  await expect(word).toHaveCSS('forced-color-adjust', 'none')
  const [ink, text] = await word.evaluate((el) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = 'CanvasText'
    return [getComputedStyle(el).color, getComputedStyle(probe).color]
  })
  expect(ink).toBe(text)
  await context.close()
})

// Between a phone and a wide window the column is narrow: the button keeps its label on one line.
test('site · the button of the example keeps one line · 840px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 840, height: 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(SITE)
  await hydrated(page)
  const [close, all] = [await page.getByTestId('ferry.close').boundingBox(), await page.getByTestId('site.all').boundingBox()]
  expect(close?.height).toBe(all?.height)
  await context.close()
})

// The demo by keyboard alone, at each width: Tab from the headline reaches the button, Enter closes boarding, and focus
// stays on the button through the wait (it is never disabled), with the word and the button in view.
for (const width of WIDTHS) {
  test(`site · the example by keyboard · ${width}px`, async ({ browser, browserName }) => {
    const phone = width < 600 && browserName !== 'firefox'
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto(SITE)
    await hydrated(page)
    const close = page.getByTestId('ferry.close')
    const word = page.getByTestId('site.state.word')
    await tabTo(page, close, 16)
    await page.keyboard.press('Enter')
    await expect(word).toHaveText('pending')
    await expect(word).toHaveText('success', OUTCOME)
    await expect(close).toBeFocused()
    await expect(close).toBeInViewport({ ratio: 1 })
    await expect(word).toBeInViewport({ ratio: 1 })
    await context.close()
  })
}

// The first screen, in the site's own theme: a headline of two lines on a wide window and at most three on a phone, then the
// two actions, the word whole and the card it belongs to with its button, 44 px or taller, all above a phone's tab bar, which cuts
// through no control. The code is 16 px or more on a wide window.
for (const width of WIDTHS) {
  test(`site · the first screen shows the word and its button · ${width}px`, async ({ browser, browserName }) => {
    const phone = width < 600 && browserName !== 'firefox'
    const height = width < 600 ? 844 : 900
    const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto(SITE)
    await hydrated(page)
    const lines = await page.getByRole('heading', { level: 1 }).evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
    expect(lines, 'lines of the headline').toBeLessThanOrEqual(width < 600 ? 3 : 2)
    const floor = width < 600 ? ((await page.getByTestId('site.nav').boundingBox())?.y ?? 0) : height
    for (const id of ['site.start', 'site.all', 'site.state.word', 'ferry.sailing', 'ferry.press', 'ferry.close']) {
      const box = await page.getByTestId(id).boundingBox()
      expect((box?.y ?? 9999) + (box?.height ?? 0), `${id} is on the first screen`).toBeLessThanOrEqual(floor)
      if (id !== 'ferry.press') expect(box?.height, `${id} is 44 px or taller`).toBeGreaterThanOrEqual(44)
    }
    const cut = await page.getByRole('main').locator('a, button, input').evaluateAll((all, y) => all.filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top < y && r.bottom > y }).map((el) => el.outerHTML.slice(0, 80)), floor)
    if (width < 600) expect(cut, 'the tab bar cuts through no control').toEqual([])
    const code = await page.getByTestId('site.test').evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), over: el.scrollWidth - el.clientWidth }))
    expect(code.over, 'the code fits its box').toBeLessThanOrEqual(0)
    if (width >= 600) {
      expect(code.size).toBeGreaterThanOrEqual(16)
      // The card and the check beside it start on one line and end on one, and so do the two columns.
      const edges = await Promise.all(['ferry.sailing', 'site.check', 'site.example', 'ferry.tonight'].map(async (id) => page.getByTestId(id).evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })))
      const [card, check, example, tonight] = edges
      if (!card || !check || !example || !tonight) throw new Error('no edges')
      expect(Math.abs(card.top - check.top)).toBeLessThanOrEqual(1)
      expect(Math.abs(card.bottom - check.bottom)).toBeLessThanOrEqual(1)
      expect(Math.abs(example.bottom - tonight.bottom)).toBeLessThanOrEqual(1)
      // The fold falls before the next section's heading, not through it.
      expect((await page.getByRole('heading', { level: 2, name: 'Each part reports its own state' }).boundingBox())?.y).toBeGreaterThanOrEqual(height)
    }
    // Only a link has a line under it: the awaited value does not.
    await expect(page.getByTestId('site.test').locator('span')).toHaveCSS('text-decoration-line', 'none')
    await expect(page.getByTestId('site.test').locator('span')).toHaveCSS('border-bottom-width', '0px')
    await context.close()
  })
}

// The example's dialog, in each scheme's half: it opens in that scheme, passes axe at AAA, and gives focus back.
test('site · the example dialog opens in its own scheme', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(SITE)
  await hydrated(page)
  const grounds: string[] = []
  for (const half of ['light', 'dark']) {
    const book = page.getByTestId(`booking.${half}.book`)
    await book.click()
    const dialog = page.getByRole('dialog', { name: 'Book crossing' })
    await expect(dialog).toBeVisible()
    grounds.push(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor))
    const holdsFocus = () => dialog.evaluate((el) => el.contains(document.activeElement))
    await expect.poll(holdsFocus, `${half}: the open dialog has the focus`).toBe(true)
    expect(await axeViolations(page)).toEqual([])
    expect(await holdsFocus(), `${half}: and keeps it`).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(book).toBeFocused()
  }
  expect(grounds[0]).not.toBe(grounds[1])
  await context.close()
})

// One frame: every kind of page has the same menu in the same place, and its text and its side column start where the
// others' do.
for (const width of [600, 768, 960, 1440]) {
  test(['site · one menu and one left edge on every page', width + 'px'].join(' · '), async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    const page = await context.newPage()
    const seen = new Map<string, string>()
    for (const route of ['/', '/start/', '/components/', '/components/button/', '/testing/', '/docs/theming/', '/docs/', '/changelog/', '/accessibility/', NOT_FOUND]) {
      await page.goto(ORIGIN + route)
      await hydrated(page)
      await expect(page.getByRole('navigation', { name: 'Site' }), route).toHaveCount(1)
      const at = await page.evaluate(() => {
        const box = (el: Element | null | undefined) => el?.getBoundingClientRect()
        const links = Array.from(document.querySelectorAll('[data-testid="site.links"] a'))
        const seenIn = (q: string) => Array.from(document.querySelectorAll(q)).find((el) => el.getClientRects().length > 0)
        // The side column's own padding holds its focus rings.
        const side = seenIn('main [class*="-side"] nav')
        return {
          menu: links.map((a) => a.textContent + ' ' + Math.round(box(a)?.left ?? -1) + ',' + Math.round(box(a)?.top ?? -1)).join(' | '),
          bar: Math.round(box(document.querySelector('[data-testid="site.bar"]'))?.height ?? 0),
          edge: Math.round(box(side ?? seenIn('main h1'))?.left ?? -1),
        }
      })
      seen.set(route, JSON.stringify({ ...at, edge: 0 }))
      const home = Math.round((await page.getByTestId('site.bar.home').boundingBox())?.x ?? -1)
      expect(Math.abs(at.edge - home), route + ' starts at ' + at.edge + ', the bar at ' + home).toBeLessThanOrEqual(6)
    }
    expect(new Set(seen.values()).size, JSON.stringify(Object.fromEntries(seen))).toBe(1)
    await context.close()
  })
}

// A page is a static file in the default look: the visitor's own is on it from the first frame, not once its script runs.
for (const route of ['/', '/docs/theming/', '/catalogue/']) {
  test(['site · dark picked on a light system is dark from the first frame', route].join(' · '), async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
    await context.addInitScript(() => {
      localStorage.setItem('brickyard-site.look', JSON.stringify({ brand: 'munero', scheme: 'dark' }))
      const seen: string[] = []
      Object.assign(window, { seen })
      const look = () => {
        const scheme = getComputedStyle(document.documentElement).colorScheme
        if (document.body && seen[seen.length - 1] !== scheme) seen.push(scheme)
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    const page = await context.newPage()
    // The site's preview serves no catalogue: it has a server of its own.
    await page.goto(route === '/catalogue/' ? './' : ORIGIN + route)
    await expect(page.getByTestId('site.theme')).toBeVisible()
    await page.waitForTimeout(500)
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
    // Before the stylesheet is in, the document has no scheme of its own ('normal').
    expect(seen.filter((s) => s !== 'normal')).toEqual(['dark'])
    await context.close()
  })
}

// The evidence shot of a page at 320 px: the whole page, top to bottom. Firefox and WebKit take no screenshot over 32,767
// device pixels a side (Playwright refuses it), and the longest docs and the changelog at 320 px are taller. So a page
// that fits is one full-page shot, page-<scheme>-<width>.png, and a longer one is full-page clips, each within the
// limit, page-<scheme>-<width>-<n>-of-<count>.png. Returns the files it wrote.
async function evidenceShots(page: Page, outputPath: (name: string) => string, scheme: string, width: number): Promise<string[]> {
  // Measured as Playwright measures a full page (the larger of body's and the root's scroll, offset and client size).
  const size = await page.evaluate(() => {
    const { body, documentElement: root } = document
    const side = (k: 'Width' | 'Height') => Math.max(body[`scroll${k}`], root[`scroll${k}`], body[`offset${k}`], root[`offset${k}`], body[`client${k}`], root[`client${k}`])
    return { width: side('Width'), height: side('Height'), scale: window.devicePixelRatio }
  })
  const slices = shotSlices(size.height, size.scale)
  if (slices.length === 1) {
    const file = outputPath(`page-${scheme}-${width}.png`)
    await page.screenshot({ path: file, fullPage: true })
    return [file]
  }
  const files: string[] = []
  for (const [i, slice] of slices.entries()) {
    const file = outputPath(`page-${scheme}-${width}-${i + 1}-of-${slices.length}.png`)
    // With fullPage, clip is in page coordinates, not the window's.
    await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: slice.y, width: size.width, height: slice.height } })
    files.push(file)
  }
  return files
}

test('the evidence slices cover a page top to bottom, each within the engines\' limit', () => {
  expect(shotSlices(900, 1)).toEqual([{ y: 0, height: 900 }])
  expect(shotSlices(32_767, 1)).toEqual([{ y: 0, height: 32_767 }])
  expect(shotSlices(32_768, 1)).toEqual([{ y: 0, height: 32_767 }, { y: 32_767, height: 1 }])
  expect(shotSlices(40_000, 2)).toEqual([{ y: 0, height: 16_383 }, { y: 16_383, height: 16_383 }, { y: 32_766, height: 7_234 }])
  const cases: readonly (readonly [number, number])[] = [[70_001, 1], [50_000, 3], [12_345, 1.5]]
  for (const [height, scale] of cases) {
    const slices = shotSlices(height, scale)
    expect(slices.reduce((n, s) => n + s.height, 0)).toBe(height)
    let y = 0
    for (const s of slices) {
      expect(Math.ceil(s.height * scale)).toBeLessThanOrEqual(SHOT_LIMIT)
      expect(s.y).toBe(y)
      y += s.height
    }
  }
})

// Every other page of the site (the landing has its own, fuller check above), and the
// not-found page, at 320, 390 and 1440 px in light and dark, hydrated as a visitor sees it: no sideways scroll
// (WCAG 1.4.10 Reflow: none at 320 CSS px), the visual audit finds nothing in the bar, the site navigation or main
// (clipping, overflow, focus rings, overlap, 44 px targets), and axe finds no WCAG 2.2 A, AA or AAA violation.
// ROUTES is derived from index.json and the docs' sources (site-pages.ts), so a new page joins the matrix by itself.
for (const route of [...ROUTES.filter((r) => r !== '/'), NOT_FOUND]) {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      test(['site page', route, scheme, width + 'px'].join(' · '), async ({ browser, browserName }, testInfo) => {
        const phone = width < 600 && browserName !== 'firefox'
        const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
        const page = await context.newPage()
        await page.goto(`${ORIGIN}${route}?theme=${scheme}`)
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
        await hydrated(page)
        // Each check is soft, so a failing page reports all three, not only the first.
        expect.soft(await page.evaluate(pageOverflow), 'sideways scroll').toBeNull()
        expect.soft(await axeViolations(page), 'axe').toEqual([])
        await page.mouse.move(0, 0)
        const problems = await page.evaluate(audit, { roots: ['[data-testid="site.shell.header"]', '[data-testid="site.nav"]', 'main'], focus: true, minTarget: 44 })
        expect.soft(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail), 'visual audit').toEqual([])
        if (width === 320) await evidenceShots(page, (name) => testInfo.outputPath(name), scheme, width)
        await context.close()
      })
    }
  }
}

// Presses Tab until the target has focus, at most `max` times: the keyboard is the only thing that moves focus.
async function tabTo(page: Page, target: Locator, max: number): Promise<number> {
  for (let n = 1; n <= max; n++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return n
  }
  throw new Error(`${String(target)} not reached in ${max} presses of Tab`)
}

// A keyboard-only path through the site navigation, at each width and in each scheme. From the landing, Tab
// reaches the navigation's sections in order, one press apart; Enter on Components opens the index with that section
// marked current; the skip link is the first stop on the new page and moves focus into main; Tab reaches a component's
// link and Enter opens its page; from there Tab reaches Docs and Enter opens its index. No mouse, and no goto after the
// first. Search by keyboard is site-search.spec.ts.
for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['site keyboard path', scheme, width + 'px'].join(' · '), async ({ browser, browserName }) => {
      const phone = width < 600 && browserName !== 'firefox'
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
      const page = await context.newPage()
      await page.goto(`${SITE}?theme=${scheme}`)
      await hydrated(page)
      const nav = page.getByRole('navigation', { name: 'Site' })
      const item = (name: string) => nav.getByRole('link', { name, exact: true })
      const sections = ['Get started', 'Components', 'Examples', 'Docs']
      await tabTo(page, item(sections[0]!), 12)
      for (const name of sections.slice(1)) {
        await page.keyboard.press('Tab')
        await expect(item(name)).toBeFocused()
      }
      for (const _ of sections.slice(2)) await page.keyboard.press('Shift+Tab')
      await expect(item('Components')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(`${SITE}components/`)
      await hydrated(page)
      await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Components' })).toBeVisible()
      await expect(item('Components')).toHaveAttribute('aria-current', 'page')
      // A new page starts at the top: the skip link is the first stop, and it moves focus into main.
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('main')).toBeFocused()
      // From main into the list: the first component link, and its page.
      const component = page.getByRole('main').locator('a[href^="/components/"]').first()
      const href = (await component.getAttribute('href')) ?? ''
      expect(href).toMatch(/^\/components\/[a-z]+\/$/)
      await tabTo(page, component, 40)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(ORIGIN + href)
      await hydrated(page)
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
      // On to a doc through the navigation.
      await tabTo(page, item('Docs'), 12)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(`${SITE}docs/`)
      // Its styles are in, so one of the two menus is drawn.
      await hydrated(page)
      await expect(item('Docs')).toHaveAttribute('aria-current', 'page')
      await context.close()
    })
  }
}

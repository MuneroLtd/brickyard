// Disclosure in the catalogue, in Chromium, Firefox and WebKit, light and dark, at 320, 390 and 1440: every
// trigger at least 44 px tall in all three variants; nothing scrolls the page sideways; a section outside a Card at
// 320 puts its summary under its name; a closed panel draws nothing in every engine; find in page (a text fragment)
// opens a closed panel in every engine, and never a disabled one, whose closed panel is plain hidden (on a
// page small enough for WebKit's slow search); printed, every panel shows and the chevrons go; the panel's motion
// stops under reduced motion and in test mode; in a one-open group the trigger just pressed keeps its place;
// foldBelow follows the Disclosure's own width; after Tab and then a press no trigger draws a ring.
// The demos are apps/catalog/src/demos.tsx (Disclosure).
import { expect, type Locator, type Page, test } from '@playwright/test'
import { hydrated, SITE } from './site-pages'

// A wait that never ends is a failure, not a 10-minute stall: every action gives up after 15 s. The 45 s this file had
// was blamed on a slow WebKit evaluate; the measured cause is the size of the whole catalogue (16,092 nodes). React
// draws it after the load event, 9-11 s later in Chromium and 23-37 s in WebKit with the suite's parallel workers
// so every page load waits for that first render on its own (FIRST_RENDER), the one wait allowed
// past 15 s. On the whole page WebKit also needs over 15 s for an element screenshot's stability check, over 15 s to
// relayout it at a new width, and 72-84 s for its text-fragment search (see find in page below). So every test opens
// the catalogue already filtered to Disclosure's own section (?filter=Disclosure, 812 nodes).
test.use({ actionTimeout: 15_000 })
const FIRST_RENDER = 60_000

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const

function url(scheme: 'light' | 'dark', testMode = true): string {
  const q = new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, filter: 'Disclosure' })
  if (testMode) q.set('test', '')
  return './?' + q.toString() + '#disclosure'
}

/** Loads the catalogue filtered to Disclosure's section and waits for its first render. */
async function load(page: Page, scheme: 'light' | 'dark', testMode: boolean) {
  await page.goto(url(scheme, testMode))
  await expect(page.getByTestId('catalog.disclosure-card')).toBeVisible({ timeout: FIRST_RENDER })
  await expect(page.locator('main section.component')).toHaveCount(1)
  await expect(page.getByTestId('catalog.disclosure')).toBeVisible()
}

async function open(page: Page, scheme: 'light' | 'dark', testMode = true) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: testMode ? 'reduce' : 'no-preference' })
  await load(page, scheme, testMode)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** The box a closed panel draws: its own size and whether anything in it is rendered. */
function drawn(panel: Locator): Promise<{ readonly height: number; readonly width: number; readonly visible: boolean; readonly hidden: string | null }> {
  return panel.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const child = el.firstElementChild
    const visible = child instanceof HTMLElement && typeof child.checkVisibility === 'function' ? child.checkVisibility() : (child as HTMLElement | null)?.offsetHeight !== 0
    return { height: r.height, width: r.width, visible, hidden: el.getAttribute('hidden') }
  })
}

const TRIGGERS = [
  ['section', 'catalog.disclosure-video'],
  ['section, disabled', 'catalog.disclosure-audio'],
  ['row', 'catalog.disclosure-row-site'],
  ['row, disabled', 'catalog.disclosure-row-archive'],
  ['inline', 'catalog.disclosure-inline'],
  ['inline, disabled', 'catalog.disclosure-inline-disabled'],
] as const

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Disclosure', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, scheme)

      // Every trigger at least 44 px tall, in all three variants.
      for (const [variant, id] of TRIGGERS) {
        const box = await page.getByTestId(id + '.trigger').boundingBox()
        expect(box, variant + ' trigger has a box').not.toBeNull()
        // 44 px (min-height: --size-target); Firefox lays it out at 43.99994, as it does Button (button.spec.ts).
        expect(box!.height, variant + ' trigger at least 44 px tall').toBeGreaterThanOrEqual(43.99)
      }

      // A closed panel draws nothing: an enabled one (until-found) and a disabled one (plain hidden).
      const video = await drawn(page.getByTestId('catalog.disclosure-video.panel'))
      expect(video.hidden).toBe('until-found')
      expect(video.height, 'a closed panel is 0 px tall').toBe(0)
      expect(video.visible, 'nothing in a closed panel is rendered').toBe(false)
      const audio = await drawn(page.getByTestId('catalog.disclosure-audio.panel'))
      expect(audio.hidden, 'a disabled panel is plain hidden').toBe('')
      expect(audio.height).toBe(0)
      expect(audio.visible).toBe(false)
      // The instrument sees an open panel too: the Advanced section is open at first.
      const advanced = await drawn(page.getByTestId('catalog.disclosure-advanced.panel'))
      expect(advanced.hidden).toBeNull()
      expect(advanced.height).toBeGreaterThan(20)

      // The reason is its own line under the name and summary, whatever measure the page puts on paragraphs.
      for (const id of ['catalog.disclosure-audio', 'catalog.disclosure-row-archive']) {
        const lines = await page.getByTestId(id).evaluate((el) => ({
          name: el.querySelector('[data-testid$=".trigger"]')!.getBoundingClientRect().bottom,
          summary: el.querySelector('[data-testid$=".summary"]')!.getBoundingClientRect().bottom,
          reason: el.querySelector('[data-testid$=".reason"]')!.getBoundingClientRect().top,
        }))
        expect(lines.reason, id + ': the reason under the name').toBeGreaterThanOrEqual(lines.name - 1)
        expect(lines.reason, id + ': the reason under the summary').toBeGreaterThanOrEqual(lines.summary - 1)
      }

      // A refused press opens nothing and says why. Playwright's click() waits for an aria-disabled element to be
      // enabled, so the press is a real pointer press at the trigger's centre, then Enter from the keyboard.
      const refused = page.getByTestId('catalog.disclosure-audio.trigger')
      await refused.scrollIntoViewIfNeeded()
      const target = await refused.boundingBox()
      await page.mouse.click(target!.x + target!.width / 2, target!.y + target!.height / 2)
      await expect(refused).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('catalog.disclosure-audio.trigger')).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByTestId('catalog.disclosure-audio.reason')).toHaveAttribute('data-refused', 'true')
      expect((await drawn(page.getByTestId('catalog.disclosure-audio.panel'))).hidden).toBe('')

      // foldBelow="medium" reads its own width: closed under 600 px, open from it.
      const fold = page.getByTestId('catalog.disclosure-fold')
      const foldWidth = await fold.evaluate((el) => el.getBoundingClientRect().width)
      await expect(page.getByTestId('catalog.disclosure-fold.trigger')).toHaveAttribute('aria-expanded', foldWidth >= 600 ? 'true' : 'false')
      if (width === 320) {
        expect(foldWidth).toBeLessThan(600)
        // Outside a card, narrow: the summary goes under the name, starting where the name starts.
        // Measured on the ink (a Range over the text), not the boxes: the summary's box starts under the chevron and
        // pads its words to where the name's words start.
        const geometry = await fold.evaluate((el) => {
          const ink = (node: Element) => {
            const range = document.createRange()
            range.selectNodeContents(node)
            return range.getClientRects()[0]!
          }
          const title = ink(el.querySelector('[data-testid$=".trigger"]')!.lastElementChild!)
          const summary = ink(el.querySelector('[data-testid$=".summary"]')!)
          return { titleLeft: title.left, titleBottom: title.bottom, summaryLeft: summary.left, summaryTop: summary.top }
        })
        expect(geometry.summaryTop, 'the summary under the name').toBeGreaterThanOrEqual(geometry.titleBottom - 1)
        expect(Math.abs(geometry.summaryLeft - geometry.titleLeft), 'the summary starts where the name starts').toBeLessThanOrEqual(1)
      }
      if (width === 1440) expect(foldWidth).toBeGreaterThanOrEqual(600)

      // In a one-open group the trigger just pressed keeps its place when the open one above it closes.
      const lower = page.getByTestId('catalog.disclosure-one-audio.trigger')
      await lower.scrollIntoViewIfNeeded()
      // Room to scroll back by what closes: the page scrolls up by it.
      await page.evaluate(() => window.scrollBy(0, 200))
      const before = await lower.evaluate((el) => el.getBoundingClientRect().top)
      await lower.click()
      await expect(lower).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByTestId('catalog.disclosure-one-video.trigger')).toHaveAttribute('aria-expanded', 'false')
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const after = await lower.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(after - before), 'the pressed trigger keeps its place').toBeLessThanOrEqual(1)

      // Nothing scrolls the page sideways.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'no sideways scroll').toBeLessThanOrEqual(0)

      await page.getByTestId('catalog.disclosure-card').screenshot({ path: info.outputPath('disclosure-card.png') })
      await page.getByTestId('catalog.disclosure-rows').screenshot({ path: info.outputPath('disclosure-rows.png') })
      await page.getByTestId('catalog.disclosure-fold').screenshot({ path: info.outputPath('disclosure-fold.png') })
      await page.locator('#disclosure').screenshot({ path: info.outputPath('disclosure-stage.png') })
    })
  }
}

/** The ring a trigger draws: its own outline (inline) and its head's, drawn by its ::after (section, row). */
function rings(trigger: Locator): Promise<{ readonly own: string; readonly head: string }> {
  return trigger.evaluate((el) => ({ own: getComputedStyle(el).outlineStyle, head: getComputedStyle(el, '::after').outlineStyle }))
}

/**
 * The head ring's width and offset, with Munero's --focus-width beside them. The ring is drawn inside the head, and an
 * inset ring 2 px thick has less area than the 2 px perimeter 2.4.13 asks for (4w + 4h - 16 against 4w + 4h), so it
 * is one pixel wider than the theme's ring: 3 px in Munero (README, Accessibility).
 */
function headRing(trigger: Locator): Promise<{ readonly width: number; readonly offset: number; readonly focusWidth: number }> {
  return trigger.evaluate((el) => {
    const after = getComputedStyle(el, '::after')
    return { width: parseFloat(after.outlineWidth), offset: parseFloat(after.outlineOffset), focusWidth: parseFloat(getComputedStyle(el).getPropertyValue('--focus-width')) }
  })
}

// No ring after Tab and then a press. The press moves no focus, so the browser keeps
// :focus-visible on, while React Aria drops data-focus-visible on pointerdown; the library rule in base.css takes the
// browser's ring away, so nothing is drawn round the button or across its summary. The next key brings the
// signed-off ring back: the whole head's for section and row, the rounded one inline.
for (const scheme of SCHEMES) {
  test(['Disclosure', scheme, 'no ring after Tab then a press'].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, scheme)
    for (const [variant, id] of TRIGGERS) {
      const trigger = page.getByTestId(id + '.trigger')
      const ring = variant.startsWith('inline') ? { own: 'solid', head: 'none' } : { own: 'none', head: 'solid' }
      await trigger.scrollIntoViewIfNeeded()
      await expect(trigger, variant + ' is a React Aria element').toHaveAttribute('data-rac', '')
      // Tab to it: from the trigger itself back one stop and forward again.
      await trigger.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(trigger, variant).toBeFocused()
      await expect(trigger, variant).toHaveAttribute('data-focus-visible')
      expect(await rings(trigger), variant + ': the ring from the keyboard').toEqual(ring)
      if (!variant.startsWith('inline')) {
        expect(await headRing(trigger), variant + ': the head ring is 3 px, all of it inside the head (2.4.13)').toEqual({ width: 3, offset: -3, focusWidth: 2 })
      }
      // A real press at the trigger's centre (Playwright's click() would wait on an aria-disabled one).
      const box = await trigger.boundingBox()
      if (box === null) throw new Error(variant + ' trigger has no box')
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(trigger, variant).toBeFocused()
      await expect(trigger, variant).not.toHaveAttribute('data-focus-visible')
      expect(await rings(trigger), variant + ': nothing drawn after a press').toEqual({ own: 'none', head: 'none' })
      await page.getByTestId(id).screenshot({ path: info.outputPath(id.replace('catalog.', '') + '-after-press.png') })
      await page.keyboard.press('Escape')
      await expect(trigger, variant).toHaveAttribute('data-focus-visible')
      expect(await rings(trigger), variant + ': the ring back with the next key').toEqual(ring)
    }
  })
}

// Find in page, on a page small enough for WebKit. Every engine supports hidden="until-found" and beforematch (Chrome
// 102, Firefox 148, Safari 26.2; MDN browser-compat-data 8.1.14), so every engine must open the closed panel. But
// WebKit's text-directive search is quadratic in the page's size (WebKit's own FIXME at
// FragmentDirectiveRangeFinder.cpp:238, main 435b28a677ea): on the whole catalogue (16,092 nodes) a fragment with no
// visible match, the disabled panel's text included, holds WebKit's main thread for 72-84 s, against at most 27 ms in
// Chromium and Firefox. On Disclosure's section alone (load above), 812 nodes, the search for the disabled panel's text
// took 650-1,993 ms in WebKit, 29-161 ms in Chromium and 114-254 ms in Firefox (four runs through
// scripts/visual-docker.sh, the higher figures with other browsers running). The test refuses a page over 1,000 nodes, so a growing demo cannot bring the
// slow search back unseen. The fragment arrives by location.hash, never page.goto: a hash-only goto fires no load
// event to wait for (playwright.dev/docs/navigations).
test('Disclosure: find in page opens a closed panel in every engine, and never a disabled one', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'light')
  const nodes = await page.evaluate(() => {
    let n = 0
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ALL)
    while (walk.nextNode()) n += 1
    return n
  })
  expect(nodes, 'a page small enough for WebKit\'s text-fragment search').toBeLessThanOrEqual(1_000)
  const video = page.getByTestId('catalog.disclosure-video.trigger')
  const videoPanel = page.getByTestId('catalog.disclosure-video.panel')
  const audio = page.getByTestId('catalog.disclosure-audio.trigger')
  const audioPanel = page.getByTestId('catalog.disclosure-audio.panel')
  await expect(video).toHaveAttribute('aria-expanded', 'false')
  await expect(videoPanel).toHaveAttribute('hidden', 'until-found')
  await expect(audioPanel).toHaveAttribute('hidden', '')

  /** Adds a text fragment to the URL in place, then waits for the page's next frame, so the search has run. */
  const find = async (text: string): Promise<number> => {
    const started = Date.now()
    await page.evaluate((t) => {
      location.hash = 'disclosure:~:text=' + t
    }, text)
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    return Date.now() - started
  }

  // The disabled panel first: its text is only in a plain-hidden panel, so the engine scans the whole page for a
  // match it may reveal and finds none.
  const disabledMs = await find('Sample%20rate%2048')
  // Then an enabled panel's text: it opens. Fragments are handled in order, so once it is open the disabled one's
  // search is over too, and that panel is still closed, plain hidden, drawing nothing.
  await find('25%20fps')
  await expect(video).toHaveAttribute('aria-expanded', 'true')
  await expect(videoPanel).not.toHaveAttribute('hidden')
  await expect(audioPanel).toHaveAttribute('hidden', '', { timeout: 5_000 })
  await expect(audio).toHaveAttribute('aria-expanded', 'false')
  expect((await drawn(audioPanel)).height).toBe(0)
  info.annotations.push({ type: 'find in page', description: `${info.project.name}: ${nodes} nodes; the disabled panel's text searched in ${disabledMs} ms` })
  console.log(`find in page: ${info.project.name}: ${nodes} nodes; the disabled panel's text searched in ${disabledMs} ms`)
})

test('Disclosure: printed, every panel shows and the chevrons go', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'light')
  const panel = page.getByTestId('catalog.disclosure-video.panel')
  const chevron = page.getByTestId('catalog.disclosure-video.trigger').locator('span[aria-hidden="true"]')
  expect((await drawn(panel)).height, 'closed on screen').toBe(0)
  await expect(chevron).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  expect((await drawn(panel)).height, 'shown in print').toBeGreaterThan(20)
  await expect(chevron).toBeHidden()
})

test('Disclosure: the panel motion stops under reduced motion and in test mode, and runs otherwise', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const duration = () => page.getByTestId('catalog.disclosure-advanced.panel').evaluate((el) => getComputedStyle(el.firstElementChild!).animationDuration)
  const seconds = async () => parseFloat(await duration())
  // Neither: the panel's entrance runs on --motion-enter (the control: the measurement sees a real duration).
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await load(page, 'light', false)
  expect(await seconds()).toBeGreaterThan(0.05)
  // Reduced motion: stopped (1 ms at most).
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await load(page, 'light', false)
  expect(await seconds()).toBeLessThanOrEqual(0.001)
  // Test mode without reduced motion: stopped.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await load(page, 'light', true)
  expect(await seconds()).toBeLessThanOrEqual(0.001)
})

// The inline trigger on the built site's component page at 320: at least 44 x 44 (2.5.5). It
// measured 32 x 202 while the Disclosure collapsed in the page's justify-items: start tile.
test('Disclosure: on the site at 320 the "Why these?" trigger is at least 44 x 44', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto(SITE + '/components/disclosure/')
  await hydrated(page)
  // A phone shows the first states and folds the rest.
  await page.getByRole('button', { name: /^Show all \d+ states$/ }).click()
  const trigger = page.getByRole('button', { name: 'Why these?' })
  await expect(trigger).toHaveCount(1)
  await trigger.scrollIntoViewIfNeeded()
  const box = await trigger.boundingBox()
  if (box === null) throw new Error('"Why these?" has no box')
  expect(box.width, 'width').toBeGreaterThanOrEqual(44)
  expect(box.height, 'height').toBeGreaterThanOrEqual(44)
})

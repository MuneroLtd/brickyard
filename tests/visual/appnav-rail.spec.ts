// AppNav in an AppShell (layout auto): the shell decides rail or tab bar from its OWN width against the theme's
// breakpoints, so the rail starts at the medium size class, 600 px in the shipped themes, not at the 1000 px window
// query AppNav uses on its own. And on a long page the rail stays in view while the page scrolls, inside a nav column
// that runs the page's full height. Walked on the app page (?page=shell), light and dark.
//
// The shell's width is the window less any classic scrollbar, so the window is sized until the SHELL measures exactly
// 599 and 600 px: the claim is about the shell's width, and an engine's scrollbar must not move it.
//
// The current item carries a start-edge bar in the rail and in the More sheet, so it is not told by colour alone
// (WCAG 1.4.1), and railSize="compact" (?rail=compact on the app page) is a narrow column whose every item is at least
// 44 px with its label visible, icon over label.
import { expect, type Page, test } from '@playwright/test'

const SHELL = 'shell.app'
const NAV_NAME = 'Workspace sections'

async function open(page: Page, scheme: 'light' | 'dark', extra: Readonly<Record<string, string>> = {}) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'shell', test: '', brand: 'munero', theme: scheme, ...extra }).toString())
  await expect(page.getByTestId(SHELL)).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** Sizes the window until the shell itself is `width` px wide; returns the width it measured. */
async function sizeShell(page: Page, width: number, height: number): Promise<number> {
  let measured = -1
  for (let i = 0; i < 4 && measured !== width; i += 1) {
    const gutter = i === 0 ? 0 : await page.evaluate(() => innerWidth - document.documentElement.clientWidth)
    await page.setViewportSize({ width: width + gutter, height })
    await settle(page)
    measured = await page.getByTestId(SHELL).evaluate((el) => el.getBoundingClientRect().width)
  }
  return measured
}

/**
 * The current item's start-edge bar (its ::before) and the item itself, as painted: the bar must be a visible column
 * down the item's start edge in a colour that differs from the item's ground, so the current page is not told by
 * colour alone (WCAG 1.4.1).
 */
async function barOf(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const a = document.querySelector(sel)
    if (!a) return null
    const bar = getComputedStyle(a, '::before')
    const own = getComputedStyle(a)
    const r = a.getBoundingClientRect()
    return {
      content: bar.content,
      position: bar.position,
      width: parseFloat(bar.width),
      height: parseFloat(bar.height),
      left: parseFloat(bar.left),
      barColour: bar.backgroundColor,
      ground: own.backgroundColor,
      accent: own.color,
      // The bar runs the item's padding box (inset-block: 0), inside any border the row draws.
      itemHeight: r.height - parseFloat(own.borderTopWidth) - parseFloat(own.borderBottomWidth),
    }
  }, selector)
}

/** Waits until layout and scrolling have stopped moving for three frames. */
async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let last = ''
        let still = 0
        const tick = () => {
          const now = scrollY + ':' + document.documentElement.scrollHeight + ':' + document.documentElement.clientWidth
          still = now === last ? still + 1 : 0
          last = now
          if (still >= 3) done()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
}

for (const scheme of ['light', 'dark'] as const) {
  test(['AppNav in an AppShell: a tab bar at 599 px of shell, a rail at 600 px', scheme].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 600, height: 900 })
    await open(page, scheme)
    const shell = page.getByTestId(SHELL)
    const nav = page.getByRole('navigation', { name: NAV_NAME })

    expect(await sizeShell(page, 599, 900)).toBe(599)
    await expect(shell).toHaveAttribute('data-bp', 'compact')
    await expect(nav).toHaveAttribute('data-layout', 'tabbar')
    // Seen, not only said: the tab bar is a row across the bottom of the window.
    const bar = await nav.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { width: r.width, bottom: r.bottom, window: innerHeight }
    })
    expect(bar.width).toBeGreaterThan(590)
    expect(Math.abs(bar.bottom - bar.window)).toBeLessThan(1)
    await page.screenshot({ path: info.outputPath('599.png') })

    expect(await sizeShell(page, 600, 900)).toBe(600)
    await expect(shell).toHaveAttribute('data-bp', 'medium')
    await expect(nav).toHaveAttribute('data-layout', 'rail')
    // A column at the start edge, beside main, with its links stacked.
    const rail = await page.evaluate((name) => {
      const el = document.querySelector('nav[aria-label="' + name + '"]')
      const main = document.querySelector('main')
      if (!el || !main) return null
      const r = el.getBoundingClientRect()
      const links = Array.from(el.querySelectorAll('a')).map((a) => a.getBoundingClientRect())
      return { left: r.left, right: r.right, mainLeft: main.getBoundingClientRect().left, links: links.length, stacked: links.every((l, i) => i === 0 || l.top >= (links[i - 1]?.bottom ?? 0) - 0.5) }
    }, NAV_NAME)
    expect(rail).not.toBeNull()
    expect(rail?.left).toBeLessThan(1)
    expect(rail?.right ?? Infinity).toBeLessThanOrEqual((rail?.mainLeft ?? 0) + 0.5)
    expect(rail?.links).toBeGreaterThan(1)
    expect(rail?.stacked).toBe(true)
    await page.screenshot({ path: info.outputPath('600.png') })
  })

  for (const width of [1024, 1440]) {
    test(['AppNav in an AppShell: on a long page the rail stays in view and its column runs the full height', width + 'px', scheme].join(' · '), async ({ page }, info) => {
      await page.setViewportSize({ width, height: 720 })
      await open(page, scheme)
      // A long page: main three windows tall.
      await page.addStyleTag({ content: '[data-testid="' + SHELL + '.main"] { min-height: 300vh; }' })
      await settle(page)
      await expect(page.getByRole('navigation', { name: NAV_NAME })).toHaveAttribute('data-layout', 'rail')

      const measure = () =>
        page.evaluate(
          ({ name, slot }) => {
            const nav = document.querySelector('nav[aria-label="' + name + '"]')
            const column = document.querySelector('[data-testid="' + slot + '"]')
            const header = document.querySelector('header')
            if (!nav || !column || !header) return null
            const r = nav.getBoundingClientRect()
            const c = column.getBoundingClientRect()
            const links = Array.from(nav.querySelectorAll('a')).map((a) => a.getBoundingClientRect())
            const doc = document.documentElement
            return {
              scrolled: scrollY,
              maxScroll: doc.scrollHeight - innerHeight,
              railTop: r.top,
              railBottom: r.bottom,
              window: innerHeight,
              links: links.length,
              linksInView: links.filter((l) => l.top >= -0.5 && l.bottom <= innerHeight + 0.5).length,
              columnTop: c.top + scrollY,
              columnBottom: c.bottom + scrollY,
              headerBottom: header.getBoundingClientRect().bottom + scrollY,
              pageBottom: doc.scrollHeight,
              columnPaint: getComputedStyle(column).backgroundColor,
            }
          },
          { name: NAV_NAME, slot: SHELL + '.nav' },
        )

      const atTop = await measure()
      expect(atTop).not.toBeNull()
      expect(atTop?.links).toBeGreaterThan(1)
      expect(atTop?.linksInView).toBe(atTop?.links)
      expect(atTop?.maxScroll ?? 0).toBeGreaterThan(1000)

      for (const where of ['middle', 'end'] as const) {
        await page.evaluate((to) => window.scrollTo(0, to === 'end' ? document.documentElement.scrollHeight : document.documentElement.scrollHeight / 2), where)
        await settle(page)
        const m = await measure()
        expect(m, where).not.toBeNull()
        if (!m) continue
        expect(m.scrolled, where + ': the page scrolled').toBeGreaterThan(500)
        // The nav column runs from under the header to the end of the page, painted.
        expect(Math.abs(m.columnTop - m.headerBottom), where + ': column starts under the header').toBeLessThan(1)
        expect(Math.abs(m.columnBottom - m.pageBottom), where + ': column reaches the end of the page').toBeLessThan(1)
        expect(m.columnPaint, where + ': column painted').not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/)
        // The rail is in the window: stuck to its top, every link on screen.
        expect(m.railTop, where + ': rail top').toBeGreaterThanOrEqual(-0.5)
        expect(m.railBottom, where + ': rail bottom').toBeLessThanOrEqual(m.window + 0.5)
        expect(m.linksInView, where + ': links in view').toBe(m.links)
        await page.screenshot({ path: info.outputPath(where + '.png') })
      }
    })
  }
  for (const width of [600, 1024]) {
    test(['AppNav railSize="compact" in an AppShell: the rail is the compact column, every item at least 44 px with a visible label, the current one barred', width + 'px', scheme].join(' · '), async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, scheme, { rail: 'compact' })
      const nav = page.getByRole('navigation', { name: NAV_NAME })
      await expect(nav).toHaveAttribute('data-layout', 'rail')
      await expect(nav).toHaveAttribute('data-rail-size', 'compact')
      const m = await nav.evaluate((el) => {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        const items = Array.from(el.querySelectorAll('a')).map((a) => {
          const r = a.getBoundingClientRect()
          const label = a.lastElementChild
          const l = label ? label.getBoundingClientRect() : null
          return {
            name: a.textContent ?? '',
            width: r.width,
            height: r.height,
            labelShown: Boolean(l && l.width > 0 && l.height > 0 && l.left >= r.left - 0.5 && l.right <= r.right + 0.5 && l.bottom <= r.bottom + 0.5),
            labelFits: label ? label.scrollWidth <= label.clientWidth + 1 : false,
            stacked: Boolean(l && a.firstElementChild && a.firstElementChild.getBoundingClientRect().bottom <= l.top + 0.5),
          }
        })
        return { width: el.getBoundingClientRect().width, rem, items }
      })
      // 6rem in the Munero theme (--size-rail-compact): about 96 px, against the wide rail's label-driven width.
      expect(Math.abs(m.width - 6 * m.rem)).toBeLessThan(1.5)
      expect(m.items.length).toBeGreaterThan(1)
      for (const item of m.items) {
        expect(item.width, item.name + ': width').toBeGreaterThanOrEqual(44)
        expect(item.height, item.name + ': height').toBeGreaterThanOrEqual(44)
        expect(item.labelShown, item.name + ': label visible inside the item').toBe(true)
        expect(item.labelFits, item.name + ': label not cut off').toBe(true)
        expect(item.stacked, item.name + ': icon over label').toBe(true)
      }
      const bar = await barOf(page, 'nav[aria-label="' + NAV_NAME + '"] a[aria-current="page"]')
      expect(bar).not.toBeNull()
      expect(bar?.position).toBe('absolute')
      expect(bar?.left).toBe(0)
      expect(bar?.width).toBeCloseTo(3, 0)
      expect(Math.abs((bar?.height ?? 0) - (bar?.itemHeight ?? -1))).toBeLessThan(1)
      expect(bar?.barColour).toBe(bar?.accent)
      expect(bar?.barColour).not.toBe(bar?.ground)
      await page.screenshot({ path: info.outputPath('compact-' + width + '.png') })
    })
  }

  test(['AppNav wide rail in an AppShell: the current item has a start-edge bar', scheme].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    await open(page, scheme)
    const nav = page.getByRole('navigation', { name: NAV_NAME })
    await expect(nav).toHaveAttribute('data-rail-size', 'wide')
    const bar = await barOf(page, 'nav[aria-label="' + NAV_NAME + '"] a[aria-current="page"]')
    expect(bar?.position).toBe('absolute')
    expect(bar?.width).toBeCloseTo(3, 0)
    expect(Math.abs((bar?.height ?? 0) - (bar?.itemHeight ?? -1))).toBeLessThan(1)
    expect(bar?.barColour).toBe(bar?.accent)
    expect(bar?.barColour).not.toBe(bar?.ground)
    await page.screenshot({ path: info.outputPath('wide-bar.png') })
  })

  test(['AppNav More sheet: the current row has a start-edge bar and each row a detail line as its description', scheme].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'AppNav', test: '', brand: 'munero', theme: scheme }).toString())
    const nav = page.getByRole('navigation', { name: 'Demo tab bar with more' })
    await nav.scrollIntoViewIfNeeded()
    await nav.getByRole('button', { name: /^More/ }).click()
    const sheet = page.getByRole('dialog', { name: 'More' })
    await expect(sheet).toBeVisible()
    const current = sheet.getByRole('link', { name: 'Settings' })
    await expect(current).toHaveAttribute('aria-current', 'page')
    await expect(current).toHaveAccessibleDescription(/\S/)
    // The description is the visible detail line inside the row (the demo passes no testId, so it is found by id).
    const detailId = await current.getAttribute('aria-describedby')
    expect(detailId).toBeTruthy()
    const detail = current.locator('[id="' + (detailId ?? '') + '"]')
    await expect(detail).toBeVisible()
    await expect(detail).toHaveText(/\S/)
    const bar = await barOf(page, '[role="dialog"] a[aria-current="page"]')
    expect(bar?.position).toBe('absolute')
    expect(bar?.left).toBe(0)
    expect(bar?.width).toBeCloseTo(3, 0)
    expect(Math.abs((bar?.height ?? 0) - (bar?.itemHeight ?? -1))).toBeLessThan(1)
    expect(bar?.barColour).toBe(bar?.accent)
    expect(bar?.barColour).not.toBe(bar?.ground)
    await sheet.screenshot({ path: info.outputPath('sheet.png') })
  })
}

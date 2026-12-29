// AppShell on a phone: the tab bar sticks to the bottom of the window, so a control focused near the bottom edge must
// be scrolled clear of it with its whole focus ring showing (WCAG 2.4.11, and 2.4.12 at AAA: no part of the focused
// control or its indicator hidden by author content). The app page (?page=shell) is walked with Tab at phone widths,
// light and dark, plain and under 1.4.12 text spacing (the bar grows when its labels take more room), in a short
// window so most of the page passes the bar. On 29/11/26 the page kept 56 px clear (the nav item size token) under a
// 57 px bar and nothing for the focus ring, so a focused row's ring ran under the bar.
//
// The action bar, on the app page with its page action (?page=shell&actions=…): split, a sticky Split whose
// side holds the action while pinned; bar, a Split that does not stick, so the bar holds it at every width. At 390 the
// bar sits on the tab bar with no page between them and no focused control is even partly under either band; at 1440
// a pinned side means no bar in any painted frame; at 768 × 1024 the Split is stacked and the bar sticks; on a window
// under 30rem tall the bar is static at the end of the page and the scroll-padding stops counting it.
import { expect, type Page, test } from '@playwright/test'

const TEXT_SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'

for (const width of [320, 390]) {
  for (const scheme of ['light', 'dark'] as const) {
    for (const mode of ['plain', 'text spacing'] as const) {
      test(['tab bar never covers a focused control or its ring', width + 'px', scheme, mode].join(' · '), async ({ page }) => {
        await page.setViewportSize({ width, height: 560 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await page.goto('./?' + new URLSearchParams({ page: 'shell', test: '', brand: 'munero', theme: scheme }).toString())
        await expect(page.getByTestId('shell.app')).toHaveAttribute('data-layout', 'stacked')
        if (mode === 'text spacing') await page.addStyleTag({ content: TEXT_SPACING })
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        const covered: string[] = []
        let checked = 0
        for (let i = 0; i < 60; i += 1) {
          await page.keyboard.press('Tab')
          // Firefox and WebKit scroll the focused control into view on a later frame: wait until the page stops moving.
          await page.evaluate(
            () =>
              new Promise<void>((done) => {
                let last = -1
                let still = 0
                const tick = () => {
                  still = scrollY === last ? still + 1 : 0
                  last = scrollY
                  if (still >= 3) done()
                  else requestAnimationFrame(tick)
                }
                requestAnimationFrame(tick)
              }),
          )
          const r = await page.evaluate(() => {
            const el = document.activeElement
            const nav = document.querySelector('[data-testid="shell.app.nav"]')
            if (!el || el === document.body || !nav || nav.contains(el)) return null
            const s = getComputedStyle(el)
            const ring = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth) + Math.max(0, parseFloat(s.outlineOffset))
            const box = el.getBoundingClientRect()
            const bar = nav.getBoundingClientRect().top
            // A control taller than the room the page keeps clear (the window less the root's scroll-padding, top and
            // bottom) cannot be shown whole, so the browser shows its start: a row under 1.4.12 text spacing at 320 px.
            const root = getComputedStyle(document.documentElement)
            const room = innerHeight - parseFloat(root.scrollPaddingTop) - parseFloat(root.scrollPaddingBottom)
            return { name: (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40), bottom: box.bottom + ring, bar, tall: box.height + 2 * ring > room }
          })
          if (!r) continue
          checked += 1
          if (!r.tall && r.bottom > r.bar + 0.5) covered.push(r.name + ' · ring ends ' + Math.round(r.bottom - r.bar) + ' px under the bar')
        }
        expect(checked).toBeGreaterThan(5)
        expect(covered).toEqual([])
      })
    }
  }
}

type Frame = { readonly shell: boolean; readonly bars: number; readonly sideActions: number }

/** Opens the app page with its page action; every animation frame from the first is recorded (what each paint showed). */
async function openActions(page: Page, actions: 'split' | 'bar', width: number, height: number, scheme: 'light' | 'dark') {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const frames: Frame[] = []
    ;(window as unknown as { byFrames: Frame[] }).byFrames = frames
    const tick = () => {
      frames.push({
        shell: document.querySelector('[data-testid="shell.app"]') !== null,
        bars: document.querySelectorAll('[data-testid="shell.app.action-bar"]').length,
        sideActions: document.querySelectorAll('[data-testid="shell.split.side-action"]').length,
      })
      if (frames.length < 2000) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.goto('./?' + new URLSearchParams({ page: 'shell', actions, test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page.getByTestId('shell.app')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** The two bottom bands and the page's scroll-padding, as the window shows them now. */
function bands(page: Page) {
  return page.evaluate(() => {
    const read = (id: string) => {
      const el = document.querySelector(`[data-testid="${id}"]`)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, height: r.height, position: getComputedStyle(el).position }
    }
    return {
      bar: read('shell.app.action-bar'),
      nav: read('shell.app.nav'),
      publish: read('shell.send'),
      pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0,
      height: innerHeight,
    }
  })
}

const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        let last = -1
        let still = 0
        const tick = () => {
          still = scrollY === last ? still + 1 : 0
          last = scrollY
          if (still >= 3) done()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )

for (const scheme of ['light', 'dark'] as const) {
  for (const [width, height] of [[390, 760], [320, 568]] as const) {
    test(['action bar sits on the tab bar and never covers a focused control', `${width}×${height}`, scheme].join(' · '), async ({ page }) => {
      await openActions(page, 'split', width, height, scheme)
      await expect(page.getByTestId('shell.app')).toHaveAttribute('data-layout', 'stacked')
      await expect(page.getByTestId('shell.split.side-action')).toHaveCount(0)
      for (const where of ['top', 'middle', 'end'] as const) {
        await page.evaluate((w) => scrollTo(0, w === 'top' ? 0 : w === 'end' ? document.documentElement.scrollHeight : (document.documentElement.scrollHeight - innerHeight) / 2), where)
        await settle(page)
        const b = await bands(page)
        expect(b.bar?.position, where).toBe('sticky')
        // Its bottom edge on the tab bar's top edge: no page showing between the two bands (UX review U9).
        expect(Math.abs((b.bar?.bottom ?? 0) - (b.nav?.top ?? 0)), where).toBeLessThanOrEqual(0.5)
        expect(b.pad, where).toBeGreaterThanOrEqual((b.bar?.height ?? 0) + (b.nav?.height ?? 0))
      }
      await page.evaluate(() => scrollTo(0, 0))
      const covered: string[] = []
      let checked = 0
      for (let i = 0; i < 60; i += 1) {
        await page.keyboard.press('Tab')
        await settle(page)
        const r = await page.evaluate(() => {
          const el = document.activeElement
          const bar = document.querySelector('[data-testid="shell.app.action-bar"]')
          const nav = document.querySelector('[data-testid="shell.app.nav"]')
          if (!el || el === document.body || !bar || !nav || bar.contains(el) || nav.contains(el)) return null
          const s = getComputedStyle(el)
          const ring = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth) + Math.max(0, parseFloat(s.outlineOffset))
          const box = el.getBoundingClientRect()
          const root = getComputedStyle(document.documentElement)
          const room = innerHeight - parseFloat(root.scrollPaddingTop) - parseFloat(root.scrollPaddingBottom)
          return { name: (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40), bottom: box.bottom + ring, band: bar.getBoundingClientRect().top, tall: box.height + 2 * ring > room }
        })
        if (!r) continue
        checked += 1
        if (!r.tall && r.bottom > r.band + 0.5) covered.push(r.name + ' · ring ends ' + Math.round(r.bottom - r.band) + ' px under the action bar')
      }
      expect(checked).toBeGreaterThan(5)
      expect(covered).toEqual([])
    })
  }

  test(['a pinned side: no action bar in any painted frame at 1440, the side holds the action', scheme].join(' · '), async ({ page }) => {
    await openActions(page, 'split', 1440, 900, scheme)
    await expect(page.getByTestId('shell.split')).toHaveAttribute('data-pinned')
    await expect(page.getByTestId('shell.app.action-bar')).toHaveCount(0)
    await expect(page.getByTestId('shell.split.side-action')).toBeVisible()
    const frames = await page.evaluate(() => (window as unknown as { byFrames: Frame[] }).byFrames)
    const painted = frames.filter((f) => f.shell)
    expect(painted.length).toBeGreaterThan(0)
    expect(painted.filter((f) => f.bars > 0)).toEqual([])
    expect(painted.every((f) => f.sideActions === 1)).toBe(true)
  })

  test(['the Split stacked at 768 × 1024: the bar sticks to the bottom edge, the action on screen in it', scheme].join(' · '), async ({ page }) => {
    await openActions(page, 'split', 768, 1024, scheme)
    await expect(page.getByTestId('shell.app')).toHaveAttribute('data-layout', 'rail')
    await expect(page.getByTestId('shell.split')).not.toHaveAttribute('data-pinned')
    await expect(page.getByTestId('shell.split.side-action')).toHaveCount(0)
    const b = await bands(page)
    expect(b.bar?.position).toBe('sticky')
    expect(Math.abs((b.bar?.bottom ?? 0) - b.height)).toBeLessThanOrEqual(0.5)
    expect(b.publish !== null && b.publish.top >= 0 && b.publish.bottom <= b.height + 0.5).toBe(true)
    const frames = await page.evaluate(() => (window as unknown as { byFrames: Frame[] }).byFrames)
    expect(frames.filter((f) => f.shell).every((f) => f.bars === 1)).toBe(true)
  })

  test(['no sticky Split at 1440: the bar sticks at the bottom edge, the action on screen', scheme].join(' · '), async ({ page }) => {
    await openActions(page, 'bar', 1440, 900, scheme)
    await expect(page.getByTestId('shell.app')).toHaveAttribute('data-layout', 'rail')
    const b = await bands(page)
    expect(b.bar?.position).toBe('sticky')
    expect(Math.abs((b.bar?.bottom ?? 0) - b.height)).toBeLessThanOrEqual(0.5)
    expect(b.publish !== null && b.publish.top >= 0 && b.publish.bottom <= b.height + 0.5).toBe(true)
  })

  for (const [width, height, sticks] of [[390, 420, false], [320, 256, false], [320, 568, true], [390, 760, true]] as const) {
    test([sticks ? 'a window 30rem tall or more: the bar sticks' : 'a window under 30rem tall: the bar is static at the end of the page', `${width}×${height}`, scheme].join(' · '), async ({ page }) => {
      await openActions(page, 'split', width, height, scheme)
      const top = await bands(page)
      expect(top.bar?.position).toBe(sticks ? 'sticky' : 'static')
      expect(top.nav?.position).toBe('sticky')
      if (sticks) {
        expect(top.pad).toBeGreaterThanOrEqual((top.bar?.height ?? 0) + (top.nav?.height ?? 0))
        return
      }
      // The scroll-padding keeps the tab bar and the ring only.
      expect(top.pad).toBeGreaterThanOrEqual(top.nav?.height ?? 0)
      expect(top.pad).toBeLessThan((top.nav?.height ?? 0) + (top.bar?.height ?? 0))
      // At the top of the page the bar is not on screen; at the end it is, whole, above the tab bar.
      expect(top.bar?.top ?? 0).toBeGreaterThan(top.height)
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      await settle(page)
      const end = await bands(page)
      expect(end.bar !== null && end.nav !== null && end.bar.top >= 0 && end.bar.bottom <= end.nav.top + 0.5).toBe(true)
    })
  }
}

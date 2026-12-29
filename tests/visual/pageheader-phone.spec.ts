// PageHeader on a phone puts a header's actions on their own row under the identity whenever it has a sub-line, so the
// title and sub-line keep their measure. Until 0.6.1 the actions stayed beside the title whenever the
// identity's 16rem basis plus the actions just fitted the container: on a 390 px phone the identity was squeezed to
// about 220 px and the sub-line broke ("· in preview" alone on a second line), while a few pixels more action width
// wrapped them under the title. So one squeezed row or two clean rows depended on the action's exact width, not a rule.
// Every PageHeader the catalogue shows is checked, at 320 and 390 px, light and dark: no part overflows the header,
// and where a header has a sub-line and actions, the actions sit below the identity, start-aligned, and the sub-line
// is on one line wherever its own width fits the header.
import { expect, test } from '@playwright/test'

interface Box {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

interface Measured {
  readonly state: string
  readonly header: Box
  readonly overflow: readonly string[]
  readonly identity: Box | null
  readonly actions: Box | null
  readonly sub: { readonly lines: number; readonly natural: number } | null
}

for (const width of [320, 390]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['pageheader actions under the identity on a phone', width + 'px', scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'PageHeader', test: '', brand: 'munero', theme: scheme }).toString())
      const stage = page.getByTestId('catalog.pageheader.stage')
      await expect(stage).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const headers = await stage.evaluate((el): Measured[] => {
        const box = (r: DOMRect): Box => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right })
        return Array.from(el.querySelectorAll<HTMLElement>('figure')).flatMap((cell) => {
          const header = cell.querySelector<HTMLElement>('header[data-size]')
          if (!header) return []
          const state = cell.querySelector('figcaption')?.textContent ?? '(no caption)'
          const h = header.getBoundingClientRect()
          // Every element inside the header stays inside its box (WCAG 1.4.10: no two-way scrolling at 320 px).
          const overflow = Array.from(header.querySelectorAll<HTMLElement>('*'))
            .filter((n) => {
              const r = n.getBoundingClientRect()
              return r.width > 0 && (r.left < h.left - 0.5 || r.right > h.right + 0.5)
            })
            .map((n) => n.tagName.toLowerCase() + (n.className ? '.' + String(n.className) : ''))
          const title = header.querySelector<HTMLElement>('[data-page-title]')
          const identity = title?.parentElement ?? null
          const actions = identity?.nextElementSibling instanceof HTMLElement ? identity.nextElementSibling : null
          const subEl = title?.nextElementSibling instanceof HTMLElement ? title.nextElementSibling : null
          let sub: Measured['sub'] = null
          if (subEl) {
            // Lines: the distinct tops of the text's own line boxes (the span is a flex item, so it has one box).
            const range = document.createRange()
            range.selectNodeContents(subEl)
            const tops = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)))
            // Its width on one line: a clone with the same styles that may not wrap.
            const probe = subEl.cloneNode(true) as HTMLElement
            probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:max-content'
            subEl.parentElement?.appendChild(probe)
            const natural = probe.getBoundingClientRect().width
            probe.remove()
            sub = { lines: tops.size, natural }
          }
          return [{ state, header: box(h), overflow, identity: identity ? box(identity.getBoundingClientRect()) : null, actions: actions ? box(actions.getBoundingClientRect()) : null, sub }]
        })
      })
      // The walk found the catalogue's headers, and at least one with a sub-line and actions (the case this pins).
      expect(headers.length).toBeGreaterThanOrEqual(3)
      const both = headers.filter((m) => m.sub && m.actions)
      expect(both.length).toBeGreaterThanOrEqual(1)
      // Soft: every header and every check is reported in one run, not only the first that fails.
      for (const m of headers) {
        expect.soft(m.overflow, m.state + ': parts outside the header').toEqual([])
        if (!m.sub || !m.actions || !m.identity) continue
        expect.soft(m.actions.top, m.state + ': actions start below the identity').toBeGreaterThanOrEqual(m.identity.bottom - 0.5)
        expect.soft(Math.abs(m.actions.left - m.header.left), m.state + ': actions start-aligned').toBeLessThanOrEqual(0.5)
        if (m.sub.natural <= m.header.right - m.header.left) expect.soft(m.sub.lines, m.state + ': the sub-line fits, so it is on one line').toBe(1)
      }
    })
  }
}

// narrowTitle="label". Under 37.5rem of the header's own container the
// title takes the label role and wraps in full, nothing cut; above it, and without the prop, the header is today's;
// a size="display" headline keeps its hero role, at 12 % of the container's width where that is smaller and never under
// the xl step, so that no word breaks; the actions stay on the 30rem rule. Each role is read
// from a probe set in that role's own token beside the header, so the check follows the theme rather than a number.
interface Font {
  readonly size: string
  readonly family: string
  readonly weight: string
}

interface Titled {
  readonly state: string
  readonly width: number
  readonly label: boolean
  readonly display: boolean
  readonly title: Font
  readonly roles: { readonly label: Font; readonly page: Font; readonly hero: Font }
  /** The xl step in px, the smallest a headline gets. */
  readonly xl: number
  readonly cut: readonly string[]
  readonly header: Box
  readonly identity: Box | null
  readonly actions: Box | null
  readonly sub: boolean
}

for (const width of [320, 390, 480, 600, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['pageheader narrowTitle label', width + 'px', scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'PageHeader', test: '', brand: 'munero', theme: scheme }).toString())
      const stage = page.getByTestId('catalog.pageheader.stage')
      await expect(stage).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const measured = await stage.evaluate((el): Titled[] => {
        const box = (r: DOMRect): Box => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right })
        const fontOf = (n: Element): Font => {
          const cs = getComputedStyle(n)
          return { size: cs.fontSize, family: cs.fontFamily, weight: cs.fontWeight }
        }
        return Array.from(el.querySelectorAll<HTMLElement>('figure')).flatMap((cell) => {
          const header = cell.querySelector<HTMLElement>('header[data-size]')
          const title = header?.querySelector<HTMLElement>('[data-page-title]')
          if (!header || !title) return []
          const state = cell.querySelector('figcaption')?.textContent ?? '(no caption)'
          // A probe per role, inside the header so it inherits the same theme and container (the page title's role
          // depends on the container's width, so its probe carries the title's own class and drops the label switch).
          const probe = (font: string, stretch: string): Font => {
            const p = document.createElement('span')
            p.style.cssText = 'position:absolute;visibility:hidden;font:var(' + font + ');font-stretch:var(' + stretch + ')'
            p.textContent = 'x'
            header.appendChild(p)
            const f = fontOf(p)
            p.remove()
            return f
          }
          const step = document.createElement('span')
          step.style.cssText = 'position:absolute;visibility:hidden;font-size:var(--font-size-xl)'
          header.appendChild(step)
          const xl = parseFloat(getComputedStyle(step).fontSize)
          step.remove()
          const h = header.getBoundingClientRect()
          const pageRole = header.getBoundingClientRect().width >= 1000 ? ['--type-display-xl', '--type-display-xl-stretch'] : ['--type-display-l', '--type-display-l-stretch']
          // Cut: the h1 clips nothing (no clamp, no overflow) and no line of its text runs past the header sideways. Not
          // vertically: a tight display line-height draws glyphs past the line box by design, with nothing clipped.
          const cs = getComputedStyle(title)
          const cut: string[] = []
          if (cs.overflow !== 'visible') cut.push('overflow ' + cs.overflow)
          if (cs.textOverflow !== 'clip') cut.push('text-overflow ' + cs.textOverflow)
          const clamp = cs.getPropertyValue('-webkit-line-clamp')
          if (clamp !== '' && clamp !== 'none') cut.push('line-clamp ' + clamp)
          if (title.scrollHeight > title.clientHeight + 1 || title.scrollWidth > title.clientWidth + 1) cut.push('scroll box larger than the h1')
          const range = document.createRange()
          range.selectNodeContents(title)
          for (const r of Array.from(range.getClientRects())) {
            if (r.width > 0 && (r.left < h.left - 0.5 || r.right > h.right + 0.5)) cut.push('a line past the header sideways')
          }
          const identity = title.parentElement
          const actions = identity?.nextElementSibling instanceof HTMLElement ? identity.nextElementSibling : null
          return [
            {
              state,
              width: h.width,
              label: state.startsWith('narrowTitle label'),
              display: header.getAttribute('data-size') === 'display',
              title: fontOf(title),
              roles: { label: probe('--type-label', '--type-label-stretch'), page: probe(pageRole[0] ?? '', pageRole[1] ?? ''), hero: probe('--type-display-hero', '--type-display-hero-stretch') },
              xl,
              cut,
              header: box(h),
              identity: identity ? box(identity.getBoundingClientRect()) : null,
              actions: actions ? box(actions.getBoundingClientRect()) : null,
              sub: Boolean(title.nextElementSibling),
            },
          ]
        })
      })
      // The walk found the label states (a default-size one with a sub-line and actions, and a headline) and today's.
      const label = measured.filter((m) => m.label && !m.display)
      expect(label.length, 'default-size narrowTitle label states').toBeGreaterThanOrEqual(2)
      expect(label.filter((m) => m.sub && m.actions).length).toBeGreaterThanOrEqual(1)
      expect(measured.filter((m) => m.label && m.display).length, 'a headline with narrowTitle label').toBeGreaterThanOrEqual(1)
      expect(measured.filter((m) => !m.label && !m.display).length, "today's headers").toBeGreaterThanOrEqual(2)
      // Both sides of the breakpoint are exercised somewhere in the run: a phone header is narrow, a 1440 one is not.
      if (width <= 390) expect(label.every((m) => m.width <= 600)).toBe(true)
      if (width === 1440) expect(label.every((m) => m.width > 600)).toBe(true)
      const has = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      expect(has, 'no sideways scroll').toBe(true)
      for (const m of measured) {
        expect.soft(m.cut, m.state + ': nothing cut').toEqual([])
        const headline = Math.max(m.xl, Math.min(parseFloat(m.roles.hero.size), m.width * 0.12))
        const want = m.display ? { ...m.roles.hero, size: m.title.size } : m.label && m.width <= 600 ? m.roles.label : m.roles.page
        expect.soft(m.title, m.state + ' at ' + Math.round(m.width) + ' px of container: the title role').toEqual(want)
        if (m.display) expect.soft(parseFloat(m.title.size), m.state + ': the headline fits its container').toBeCloseTo(headline, 1)
        // The 30rem rule: a narrow header with a sub-line puts the actions under the identity at
        // the start edge; a wider one keeps them at the end.
        if (!m.sub || !m.actions || !m.identity || m.display) continue
        if (m.width <= 480) {
          expect.soft(m.actions.top, m.state + ': actions under the identity').toBeGreaterThanOrEqual(m.identity.bottom - 0.5)
          expect.soft(Math.abs(m.actions.left - m.header.left), m.state + ': actions start-aligned').toBeLessThanOrEqual(0.5)
        } else {
          expect.soft(Math.abs(m.actions.right - m.header.right), m.state + ': actions end-aligned').toBeLessThanOrEqual(0.5)
        }
      }
    })
  }
}

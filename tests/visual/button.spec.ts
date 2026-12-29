// Button's detail is part of the accessible name after a comma: "Harbour, Project" (README), in every engine, with the
// detail shown and with it hidden visually in a narrow container. jsdom lays nothing out, so only a browser can check
// this: a browser puts a space around the name of any child that is not inline, and the label and detail are flex
// items. On 29/11/26 the name was "Harbour , Project" because the hidden comma sat in the detail, after the label.
import { expect, type Locator, type Page, test } from '@playwright/test'

for (const width of [1024, 320]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['detail is in the name after a comma', width + 'px', scheme].join(' · '), async ({ page, browserName }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Button', test: '', brand: 'munero', theme: scheme }).toString())
      // The catalogue's switcher demo: label "Harbour", detail "Project". Found loosely, then held to the exact name.
      const button = page.getByRole('button', { name: /^Harbour\s*,\s*Project$/ })
      await expect(button).toHaveCount(1)
      await expect(button).toHaveAccessibleName('Harbour, Project')
      // Chromium's own accessibility tree, which screen readers read, as well as Playwright's computation.
      if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page)
        await button.evaluate((el) => el.setAttribute('data-probe-name', ''))
        const { root } = await cdp.send('DOM.getDocument')
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-probe-name]' })
        const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
        expect(nodes[0]?.name?.value).toBe('Harbour, Project')
      }
    })
  }
}

// Button's disabledReason, on the catalogue's Button demos, in every engine, at 390 and 1440, light and dark.
// jsdom lays nothing out and paints nothing, so only a browser can say where the reason line sits, how wide it is,
// whether it wraps, how big the refused button's target is and what contrast its words and label have. The look:
// the reason is a line of
// its own under the row, at the row's width, its words capped at the reading measure, in muted ink at AAA, and after
// a refused press "Not yet:" in body ink, semibold, at AAA too; the refused label stays at AAA.
interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

const box = async (l: Locator): Promise<Box> => {
  const b = await l.boundingBox()
  if (!b) throw new Error('not rendered')
  return { left: b.x, right: b.x + b.width, top: b.y, bottom: b.y + b.height, width: b.width, height: b.height }
}

/** The contrast of an element's text colour on the nearest opaque background behind it, read as painted RGBA bytes. */
async function textContrast(l: Locator): Promise<number> {
  return l.evaluate((el) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('no 2d context')
    const rgba = (c: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = 'rgba(0, 0, 0, 0)'
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      const d = ctx.getImageData(0, 0, 1, 1).data
      return [d[0]!, d[1]!, d[2]!, d[3]! / 255]
    }
    const ground = (n: Element | null): [number, number, number, number] => {
      for (let p = n; p; p = p.parentElement) {
        const s = getComputedStyle(p)
        const c = rgba(s.backgroundColor)
        // The catalogue's stage draws a 1 px dot grid over its ground colour: the ground is that colour. Any other
        // image (a photo, a gradient with no solid ground under it) cannot be read, so it fails the test.
        if (s.backgroundImage !== 'none' && !(/^radial-gradient\(circle at 1px 1px/.test(s.backgroundImage) && c[3] >= 0.99)) {
          throw new Error(`text over an image (${s.backgroundImage}): contrast cannot be read`)
        }
        if (c[3] >= 0.99) return c
      }
      return rgba(getComputedStyle(document.documentElement).backgroundColor)
    }
    const lum = ([r, g, b]: readonly number[]) => {
      const lin = (v: number) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!)
    }
    const ink = rgba(getComputedStyle(el).color)
    if (ink[3] < 0.99) throw new Error(`translucent text (${getComputedStyle(el).color}): contrast cannot be read`)
    // Nothing between the text and its ground may fade it: the refused button is never faded as a whole.
    for (let p: Element | null = el; p; p = p.parentElement) {
      if (Number(getComputedStyle(p).opacity) < 1) throw new Error(`${p.tagName.toLowerCase()}.${p.className} has opacity ${getComputedStyle(p).opacity}`)
    }
    const [hi, lo] = [lum(ink), lum(ground(el))].sort((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
  })
}

async function open(page: Page, width: number, scheme: 'light' | 'dark') {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Button', test: '', brand: 'munero', theme: scheme }).toString())
}

for (const width of [390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    const where = [width + 'px', scheme].join(' · ')

    test(['disabledReason: the reason wraps under the button at the row\'s width; 44 px target; AAA before and after a refused press', where].join(' · '), async ({ page }) => {
      await open(page, width, scheme)
      const row = page.getByTestId('catalog.button-reason.row')
      const publish = page.getByRole('button', { name: 'Publish report' }).and(page.getByTestId('catalog.button-reason.publish'))
      const reason = page.getByTestId('catalog.button-reason.publish.reason')
      await expect(publish).toHaveAttribute('aria-disabled', 'true')
      await expect(reason).toHaveText('Waits for Finance to approve: 2 of 3 approvals so far.')
      await row.scrollIntoViewIfNeeded()
      // The line is the row's full content width, under every button in it.
      const r = await box(row)
      const line = await box(reason.locator('xpath=..'))
      const [padStart, padEnd] = await row.evaluate((el) => {
        const s = getComputedStyle(el)
        return [parseFloat(s.paddingLeft), parseFloat(s.paddingRight)]
      })
      expect(Math.abs(line.left - (r.left + padStart))).toBeLessThanOrEqual(1)
      expect(Math.abs(line.right - (r.right - padEnd))).toBeLessThanOrEqual(1)
      for (const button of await row.getByRole('button').all()) expect(line.top).toBeGreaterThanOrEqual((await box(button)).bottom)
      // 44 px target, and the refused label read at AAA on its own fill.
      const target = await box(publish)
      // 44 px (min-height: --size-target); Firefox lays it out at 43.99997.
      expect(target.width).toBeGreaterThanOrEqual(43.99)
      expect(target.height).toBeGreaterThanOrEqual(43.99)
      expect(await textContrast(publish.locator('span').first())).toBeGreaterThanOrEqual(7)
      expect(await textContrast(reason)).toBeGreaterThanOrEqual(7)
      // A refused press: "Not yet:" before the reason, body ink and semibold, still at AAA, and the same words said politely.
      await publish.click({ force: true })
      await expect(reason).toHaveText('Not yet: Waits for Finance to approve: 2 of 3 approvals so far.')
      await expect(reason).toHaveAttribute('data-attention')
      expect(Number(await reason.evaluate((el) => getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600)
      expect(await reason.evaluate((el) => getComputedStyle(el).color)).toBe(await page.evaluate(() => getComputedStyle(document.body).color))
      expect(await textContrast(reason)).toBeGreaterThanOrEqual(7)
      await expect(row.getByRole('status')).toHaveText('Not yet: Waits for Finance to approve: 2 of 3 approvals so far.')
      // The reason is met: the line goes and Publish acts.
      await page.getByTestId('catalog.button-reason.approve').click()
      await expect(reason).toHaveCount(0)
      await publish.click()
      await expect(page.getByText('Published.', { exact: true })).toBeVisible()
    })

    test(['disabledReason: a long reason wraps in full, capped at the reading measure, never truncated', where].join(' · '), async ({ page }) => {
      await open(page, width, scheme)
      const row = page.getByTestId('catalog.button-reason-long.row')
      const reason = page.getByTestId('catalog.button-reason-long.delete.reason')
      await row.scrollIntoViewIfNeeded()
      const r = await box(row)
      const words = await box(reason)
      const measure = await reason.evaluate((el) => {
        const probe = document.createElement('div')
        probe.style.cssText = 'position:absolute;visibility:hidden;inline-size:var(--size-measure);font:var(--type-caption)'
        el.parentElement!.appendChild(probe)
        const w = probe.getBoundingClientRect().width
        probe.remove()
        return w
      })
      expect(measure).toBeGreaterThan(200)
      expect(words.width).toBeLessThanOrEqual(Math.min(r.width, measure) + 1)
      // More than one line, and every line shown: nothing clipped, nothing cut with an ellipsis.
      const lineHeight = await reason.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
      expect(words.height).toBeGreaterThan(lineHeight * 1.5)
      expect(await reason.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true)
      expect(await reason.evaluate((el) => getComputedStyle(el).textOverflow)).not.toBe('ellipsis')
      expect(await textContrast(reason)).toBeGreaterThanOrEqual(7)
      expect(await textContrast(page.getByTestId('catalog.button-reason-long.delete').locator('span').first())).toBeGreaterThanOrEqual(7)
    })

    test(['disabledReason: two refused buttons in a row put their reasons under the row, in the buttons\' order, each starting with its action\'s name', where].join(' · '), async ({ page }) => {
      await open(page, width, scheme)
      const row = page.getByTestId('catalog.button-reasons.row')
      await row.scrollIntoViewIfNeeded()
      const exportReason = page.getByTestId('catalog.button-reasons.export.reason')
      const publishReason = page.getByTestId('catalog.button-reasons.publish.reason')
      await expect(exportReason).toHaveText(/^Export PDF /)
      await expect(publishReason).toHaveText(/^Publish /)
      const buttonsBottom = Math.max(...(await Promise.all((await row.getByRole('button').all()).map(async (b) => (await box(b)).bottom))))
      const e = await box(exportReason)
      const p = await box(publishReason)
      expect(e.top).toBeGreaterThanOrEqual(buttonsBottom)
      expect(p.top).toBeGreaterThanOrEqual(e.bottom)
      for (const id of ['catalog.button-reasons.export', 'catalog.button-reasons.publish']) {
        const b = await box(page.getByTestId(id))
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(43.99)
        expect(await textContrast(page.getByTestId(id).locator('span').first())).toBeGreaterThanOrEqual(7)
        expect(await textContrast(page.getByTestId(id + '.reason'))).toBeGreaterThanOrEqual(7)
      }
    })
  }
}

test('disabledReason on a focused link: when the reason clears, the <a href> that replaces the span keeps the focus (2.4.3)', async ({ page }) => {
  await page.clock.install()
  await open(page, 1440, 'light')
  const publish = page.getByTestId('catalog.button-reason-link.publish')
  const final = page.getByTestId('catalog.button-reason-link.final')
  await final.scrollIntoViewIfNeeded()
  await expect(final).toHaveAttribute('role', 'link')
  await expect(final).not.toHaveAttribute('href')
  // An installed clock still runs in real time: stop it, so the reason clears at runFor and not on a slow machine's clock.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  await publish.click()
  await expect(publish).toHaveAttribute('data-state', 'pending')
  await page.keyboard.press('Tab')
  await expect(final).toBeFocused()
  expect(await final.evaluate((el) => el.tagName)).toBe('SPAN')
  await page.clock.runFor(2500)
  await expect(final).toHaveAttribute('href', '#button')
  expect(await final.evaluate((el) => el.tagName)).toBe('A')
  await expect(final).toBeFocused()
  // Keyboard users carry on from it: Enter follows the link.
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#button$/)
})

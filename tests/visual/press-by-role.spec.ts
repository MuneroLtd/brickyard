// A Switch, a Checkbox and a RadioGroup option are pressed by their role, by their label and by their words, in every
// catalogue state and in every engine. Playwright presses the middle of the element it found and refuses when another
// element is on top there. By role and by label that element is the native input, which lies over the control's mark; by
// text it is the words, which are the label's own and lie over the input (src/internal/pressInput.module.css). A
// segmented option has no mark: the input covers the segment, and its words are the label's own text, so a press found by
// them is a press on the label, input and all. Checked for each control of each state (the catalogue's single-state
// view): one press is one change, and the pressed control has the focus and no ring; a disabled, read-only or pending
// control does not change. Then what a press on each other place does: the explanation (nothing), a link among the words
// (its own press), a tap, a drag that scrolls the page; right to left, a label that wraps, and forced colours.
import { expect, type Locator, type Page, test } from '@playwright/test'
import index from '../../index.json' with { type: 'json' }

const ROLES = { Switch: 'switch', Checkbox: 'checkbox', RadioGroup: 'radio' } as const
type Name = keyof typeof ROLES

const STATES = (Object.keys(ROLES) as Name[]).flatMap((name) => {
  const entry = index.components.find((c) => c.name === name)
  if (!entry) throw new Error(name + ' is not in index.json')
  return entry.measured.states.map((s, n) => ({ name, n, state: s.name }))
})

interface Look {
  readonly brand?: 'munero' | 'harbour'
  readonly scheme?: 'light' | 'dark'
  readonly dir?: 'ltr' | 'rtl'
  readonly width?: number
}

async function open(page: Page, name: Name, n: number, { brand = 'munero', scheme = 'light', dir = 'ltr', width = 390 }: Look = {}) {
  await page.setViewportSize({ width, height: 844 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state: name.toLowerCase(), n: String(n), brand, theme: scheme, test: '' }).toString())
  await page.locator('main').getByRole(ROLES[name]).first().waitFor({ state: 'attached' })
  await page.evaluate((d) => {
    document.documentElement.dir = d
  }, dir)
}

/** The state's index by its name, so a state added before it does not move the test to another one. */
const at = (name: Name, state: string) => {
  const found = STATES.find((s) => s.name === name && s.state === state)
  if (!found) throw new Error(name + ' has no catalogue state "' + state + '"')
  return found.n
}

/** The label's words of each control of the state. */
async function labels(page: Page, name: Name): Promise<string[]> {
  const words = await page.locator('main').getByRole(ROLES[name]).evaluateAll((inputs) => inputs.map((i) => ((i as HTMLInputElement).labels?.[0]?.textContent ?? '').trim()))
  expect(words.filter((w) => w === '')).toEqual([])
  return words
}

const byRole = (page: Page, name: Name, words: string) => page.locator('main').getByRole(ROLES[name], { name: words, exact: true })
const byLabel = (page: Page, words: string) => page.locator('main').getByLabel(words, { exact: true })
const byText = (page: Page, words: string) => page.locator('main').getByText(words, { exact: true })

const checked = (control: Locator) => control.evaluate((i) => (i as HTMLInputElement).checked)

/** Runs a press and gives how many times the control's label was drawn on or off by it: a double toggle counts two. */
async function changesOf(control: Locator, press: () => Promise<void>): Promise<number> {
  await control.evaluate((i) => {
    const label = i.closest('label')!
    label.dataset.changes = '0'
    const seen = new MutationObserver((records) => {
      label.dataset.changes = String(Number(label.dataset.changes) + records.length)
    })
    seen.observe(label, { attributes: true, attributeFilter: ['data-selected'] })
    label.addEventListener('stop-counting', () => seen.disconnect(), { once: true })
  })
  await press()
  // React Aria presses again by itself 80 ms after a press that brought no click: wait past it.
  await control.page().waitForTimeout(120)
  return control.evaluate((i) => {
    const label = i.closest('label')!
    label.dispatchEvent(new Event('stop-counting'))
    return Number(label.dataset.changes)
  })
}

/** Presses that find the control in each of the three ways, each one change; a chosen radio is unchosen in between. */
async function pressEachWay(page: Page, name: Name, words: string) {
  const control = byRole(page, name, words)
  const ways: readonly (readonly [string, () => Promise<void>])[] = [
    ['by role', () => control.click()],
    ['by label', () => byLabel(page, words).click()],
    ['by text', () => byText(page, words).click()],
  ]
  for (const [way, press] of ways) {
    if (name === 'RadioGroup' && (await checked(control))) {
      const other = (await labels(page, name)).find((w) => w !== words)!
      await byRole(page, name, other).click()
      expect(await checked(control)).toBe(false)
    }
    const before = await checked(control)
    expect(await changesOf(control, press), words + ', ' + way).toBe(1)
    expect(await checked(control), words + ', ' + way).toBe(!before)
    await expect(control).toBeFocused()
    await expect(control.locator('xpath=ancestor::label')).not.toHaveAttribute('data-focus-visible')
  }
}

for (const { name, n, state } of STATES) {
  test([name, state, 'pressed by role, by label and by its words'].join(' · '), async ({ page }) => {
    await open(page, name, n)
    for (const words of await labels(page, name)) {
      const control = byRole(page, name, words)
      const { disabled, readOnly } = await control.evaluate((i) => ({ disabled: (i as HTMLInputElement).disabled, readOnly: i.closest('label')!.hasAttribute('data-readonly') }))
      if (!disabled && !readOnly) {
        await pressEachWay(page, name, words)
        continue
      }
      // A locked control: a press where a person would press, on the mark and on the words. (Playwright's own click()
      // waits for a disabled control to be enabled, and for a read-only or pending one to take the press.)
      const before = await checked(control)
      for (const place of [control, byText(page, words)]) {
        const box = (await place.boundingBox())!
        expect(await changesOf(control, () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2))).toBe(0)
        expect(await checked(control)).toBe(before)
      }
    }
  })
}

const VARIANTS = [
  ['Switch', 'off'],
  ['Checkbox', 'unchecked'],
  ['Checkbox', 'group'],
  ['RadioGroup', 'segmented'],
  ['RadioGroup', 'list with explanations'],
] as const

for (const [name, state] of VARIANTS) {
  for (const brand of ['munero'] as const) {
    test([name, state, brand, 'right to left, dark, and check()'].join(' · '), async ({ page }) => {
      await open(page, name, at(name, state), { brand, scheme: 'dark', dir: 'rtl' })
      for (const words of await labels(page, name)) {
        await pressEachWay(page, name, words)
        const control = byRole(page, name, words)
        await control.check()
        expect(await checked(control)).toBe(true)
        if (name === 'RadioGroup') continue
        await control.uncheck()
        expect(await checked(control)).toBe(false)
      }
    })
  }

  for (const dir of ['ltr', 'rtl'] as const) {
    test([name, state, dir, 'a label that wraps, and one with a link'].join(' · '), async ({ page }) => {
      await open(page, name, at(name, state), { dir, width: 320 })
      const long = 'Send me a summary of everything that changed in the workshop each morning, and one more on Friday'
      const last = page.locator('main label:has(input)').last()
      const height = (await last.boundingBox())!.height
      await last.evaluate((label, w) => {
        const text = document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode()!
        text.textContent = w
      }, long)
      expect((await last.boundingBox())!.height, 'the label wraps').toBeGreaterThan(height)
      await pressEachWay(page, name, long)

      // A segment's label is plain text (its type is string): nothing can put a link there.
      if (state === 'segmented') return
      const hit = await last.evaluate((label) => {
        const text = document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode()!
        const link = document.createElement('a')
        link.href = '#more'
        link.textContent = 'More'
        text.textContent = 'See '
        text.parentElement!.append(link)
        const r = link.getBoundingClientRect()
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === link
      })
      expect(hit, 'a press on the link lands on the link').toBe(true)
    })
  }
}

test('a press on the description or the explanation does nothing, and a link in it takes its own press', async ({ page }) => {
  for (const [name, state, text] of [
    ['Switch', 'read-only, on', 'Set by the owner.'],
    ['Checkbox', 'with a description', 'Kept for 30 days, then deleted.'],
    ['RadioGroup', 'list with explanations', 'Keeps the last month.'],
  ] as const) {
    await open(page, name, at(name, state))
    if (name === 'RadioGroup') await byRole(page, name, 'Everything').click()
    const control = page.locator('main').getByRole(ROLES[name]).first()
    const before = await checked(control)
    const line = page.locator('main').getByText(text, { exact: true })
    expect(await changesOf(control, () => line.click()), name).toBe(0)
    expect(await checked(control), name).toBe(before)
    const hit = await line.evaluate((el) => {
      const link = document.createElement('a')
      link.href = '#more'
      link.textContent = 'More'
      el.append(' ', link)
      const r = link.getBoundingClientRect()
      // Its top edge too: a short option's target reaches down over the first line of its explanation.
      return [r.top + 1, r.top + r.height / 2, r.bottom - 1].map((y) => document.elementFromPoint(r.left + r.width / 2, y) === link)
    })
    expect(hit, name).toEqual([true, true, true])
  }
})

for (const [brand, dir] of [['munero', 'ltr'], ['munero', 'rtl']] as const) {
  test(['segmented', brand, dir, 'a press at the very edge or corner of a segment chooses it'].join(' · '), async ({ page }) => {
    await open(page, 'RadioGroup', at('RadioGroup', 'segmented'), { brand, dir })
    // With motion: nothing of a pressed segment may move, or its edge leaves the pointer and the press is lost.
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const segments = page.locator('main label:has(input)')
    const boxes = await segments.evaluateAll((all) => all.map((s) => s.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number }))
    const under = (x: number, y: number) =>
      segments.evaluateAll((all, [px, py]) => {
        const hit = document.elementFromPoint(px!, py!)
        return all.findIndex((s) => s.contains(hit))
      }, [x, y])
    const chosen = () => segments.evaluateAll((all) => all.findIndex((s) => s.querySelector('input')!.checked))
    const lost: string[] = []
    let pressed = 0
    for (const box of boxes) {
      const { width: w, height: h } = box
      for (const dx of [0.5, 1.5, 6, w / 2, w - 6, w - 1.5, w - 0.5]) {
        for (const dy of [0.5, 1.5, 6, h / 2, h - 6, h - 1.5, h - 0.5]) {
          // Whole pixels, where a mouse is: Firefox and WebKit press at the whole pixel, while elementFromPoint takes a part of one.
          const [x, y] = [Math.floor(box.x + dx), Math.floor(box.y + dy)]
          // Neighbours share their divider, and the row's round corners are outside it: the segment that is there is asked.
          const wanted = await under(x, y)
          if (wanted === -1) continue
          const other = boxes[(wanted + 1) % boxes.length]!
          await page.mouse.click(other.x + other.width / 2, other.y + other.height / 2)
          await expect.poll(chosen).not.toBe(wanted)
          await page.mouse.move(x, y)
          await page.mouse.down()
          await page.waitForTimeout(60)
          await page.mouse.up()
          pressed += 1
          // The choice itself is waited for, up to a second. Read once more after that: on a busy machine one read can take
          // the whole second.
          const isChosen = await expect.poll(chosen, { timeout: 1000, intervals: [0, 10, 20, 50] }).toBe(wanted).then(() => true, () => false)
          if (!isChosen && (await chosen()) !== wanted) lost.push('segment ' + String(wanted) + ' at ' + dx.toFixed(1) + ', ' + dy.toFixed(1) + ' of ' + w.toFixed(1) + ' x ' + h.toFixed(1))
        }
      }
    }
    // Of the 147 points, those on the row's own border are no segment's: Firefox and WebKit clip more of them away.
    expect(pressed).toBeGreaterThan(70)
    expect(lost).toEqual([])
  })
}

test.describe('touch', () => {
  test.use({ hasTouch: true })

  for (const [name, state] of VARIANTS) {
    test([name, state, 'a tap changes it once'].join(' · '), async ({ page }) => {
      await open(page, name, at(name, state))
      const words = (await labels(page, name)).at(name === 'RadioGroup' ? 1 : 0)!
      const control = byRole(page, name, words)
      const before = await checked(control)
      expect(await changesOf(control, () => control.tap())).toBe(1)
      expect(await checked(control)).toBe(!before)
    })
  }

  test('a drag that starts on a control scrolls the page and does not press it', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium can be sent a touch drag')
    await open(page, 'Switch', at('Switch', 'off'))
    await page.evaluate(() => {
      const more = document.createElement('div')
      more.style.height = '3000px'
      document.body.append(more)
    })
    const control = page.getByRole('switch')
    const box = (await control.boundingBox())!
    const session = await page.context().newCDPSession(page)
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    // Up by 40 px in steps: past the slop, so the browser takes it for a scroll.
    for (let up = 4; up <= 40; up += 4) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - up }] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(10)
    await page.waitForTimeout(200)
    expect(await checked(control)).toBe(false)
  })
})

test('forced colours: the input stays unseen and is still what a press lands on', async ({ page }) => {
  for (const [name, state] of VARIANTS) {
    await open(page, name, at(name, state))
    await page.emulateMedia({ forcedColors: 'active' })
    const words = (await labels(page, name)).at(-1)!
    await expect(byRole(page, name, words)).toHaveCSS('opacity', '0')
    await pressEachWay(page, name, words)
  }
})

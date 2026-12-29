import { expect, type Locator, test, type Page } from '@playwright/test'

// Button's lineClamp on the account button in AppBar: a name of 200 characters stays on one line, ends in an ellipsis,
// never widens the page and never makes the bar taller than a short name does.
const SPACED = 'Alexandra Konstantinopoulou '.repeat(8).slice(0, 199) + 'a'
const UNBROKEN = 'Alexandrakonstantinopoulou'.repeat(8).slice(0, 200)
const SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }'

async function open(page: Page, width: number, dir: string): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('./?filter=AppBar&brand=munero&theme=light')
  await page.evaluate((d) => document.documentElement.setAttribute('dir', d), dir)
  await expect(page.getByTestId('catalog.appbar-name')).toBeVisible()
}

/** Puts a name in the button and measures it, its bar and the page. */
async function measure(root: Locator, name: string) {
  return root.evaluate((bar, text) => {
    const button = bar.querySelector<HTMLElement>('[data-line-clamp]')!
    const label = button.lastElementChild as HTMLElement
    label.textContent = text
    const b = button.getBoundingClientRect()
    const r = bar.getBoundingClientRect()
    // What stands before the button: the switcher, or the brand. The room between them, when they share a row.
    const slot = button.closest('[data-testid$=".actions"]')!.previousElementSibling!
    const before = (slot.matches('a') ? slot : slot.lastElementChild!).getBoundingClientRect()
    const isSameRow = before.bottom > b.top && before.top < b.bottom
    return {
      bar: r.height,
      button: b.height,
      letters: label.clientWidth / parseFloat(getComputedStyle(label).fontSize),
      gap: isSameRow ? Math.max(b.left - before.right, before.left - b.right) : r.width - 32 - b.width,
      isCut: label.scrollHeight > label.clientHeight + 1,
      lines: Math.round(label.clientHeight / parseFloat(getComputedStyle(label).lineHeight)),
      isInside: b.left >= r.left - 0.5 && b.right <= r.right + 0.5,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  }, name)
}

for (const dir of ['ltr', 'rtl']) {
  for (const width of [320, 390, 1440]) {
    test(`Button lineClamp: a 200-character name in AppBar · ${width}px · ${dir}`, async ({ page }) => {
      await open(page, width, dir)
      for (const isSpaced of [false, true]) {
        if (isSpaced) await page.addStyleTag({ content: SPACING })
        for (const id of ['catalog.appbar-name', 'catalog.appbar-name-switcher']) {
          const bar = page.getByTestId(id)
          const short = await measure(bar, 'Sam')
          expect(short.isCut, 'a short name is whole').toBe(false)
          for (const name of [SPACED, UNBROKEN]) {
            const long = await measure(bar, name)
            const says = JSON.stringify({ id, isSpaced, name: name.slice(0, 30), short, long })
            expect(long.lines, says).toBe(1)
            expect(long.isCut, says).toBe(true)
            expect(long.bar, says).toBeCloseTo(short.bar, 0)
            expect(long.button, says).toBeCloseTo(short.button, 0)
            expect(long.gap, says).toBeLessThanOrEqual(24)
            expect(long.letters, says).toBeGreaterThanOrEqual(2.45)
            expect(long.isInside, says).toBe(true)
            expect(long.page, says).toBeLessThanOrEqual(0)
            await expect(bar.locator('[data-line-clamp]')).toHaveAccessibleName(name.trim())
          }
        }
      }
    })
  }
}

test('Button lineClamp: a short name is centred, and nothing of a cut second line shows', async ({ page }) => {
  await open(page, 1440, 'ltr')
  const button = page.getByTestId('catalog.appbar-name').locator('[data-line-clamp]')
  const [before, after] = await button.evaluate((el) => {
    const label = el.lastElementChild as HTMLElement
    label.textContent = 'Li'
    const words = document.createRange()
    words.selectNodeContents(label)
    const a = words.getBoundingClientRect()
    const b = label.getBoundingClientRect()
    return [a.left - b.left, b.right - a.right]
  })
  expect(Math.abs(before! - after!)).toBeLessThanOrEqual(1)
  // Two names with the same first line; the second line is plain in one and tall accents in the other.
  const picture = async (rest: string) => {
    await button.evaluate((el, text) => {
      const label = el.lastElementChild as HTMLElement
      label.style.width = '120px'
      label.textContent = 'n'
      const words = document.createRange()
      words.selectNodeContents(label)
      label.textContent = 'n'.repeat(Math.floor(120 / words.getBoundingClientRect().width)) + text.repeat(200)
    }, rest)
    return button.screenshot()
  }
  const plain = await picture('n')
  expect((await picture('\u1EAE')).equals(plain), 'the second line shows').toBe(true)
})

test('Button lineClamp: beside a detail both keep some letters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=Button&brand=munero&theme=light')
  const button = page.getByTestId('catalog.button-one-line')
  await expect(button).toBeVisible()
  const [label, detail, over] = await button.evaluate((el) => {
    const part = el.querySelector('[data-testid$=".detail"]') as HTMLElement
    return [(part.previousElementSibling as HTMLElement).clientWidth, part.clientWidth, el.scrollWidth - el.clientWidth]
  })
  expect(label).toBeGreaterThan(35)
  expect(detail).toBeGreaterThan(20)
  expect(over).toBeLessThanOrEqual(0)
})

test('Button lineClamp: the account button opens the whole name', async ({ page }) => {
  await open(page, 320, 'ltr')
  const button = page.getByTestId('catalog.appbar-name').locator('[data-line-clamp]')
  const name = (await button.textContent()) ?? ''
  expect(name.length).toBeGreaterThan(80)
  await button.focus()
  await page.keyboard.press('Enter')
  const heading = page.getByRole('dialog').getByText(name)
  await expect(heading).toBeVisible()
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis')).toBe(true)
})

// SearchField and Select look like the field family (field.module.css), in every engine: SearchField's placeholder is
// at 7:1 or more and its disabled, invalid and read-only boxes are drawn as TextField's are; Select's closed box is
// 44 px in every state with the option's label alone, centred, and takes TextField's danger edge when invalid. jsdom
// lays nothing out and paints nothing, so only a browser can measure these. Walked on the catalogue's single-state
// page at 390 and 1440, light and dark, plus right to left and forced colours.
import { expect, type Locator, type Page, test } from '@playwright/test'

type Scheme = 'light' | 'dark'

// Each state's place in <Name>.catalogue.tsx.
const PLACES = {
  SearchField: { page: 0, disabled: 2, invalid: 3, 'read-only': 4 },
  Select: { closed: 0, chosen: 1, invalid: 3, disabled: 4, 'chosen, with a description': 5 },
  TextField: { invalid: 2, 'read-only': 4, disabled: 5 },
  NumberField: { 'unit and range': 0 },
} as const

// One catalogue state alone. The page's title names the state, so a state that moved fails here.
async function open<C extends keyof typeof PLACES>(page: Page, component: C, state: keyof (typeof PLACES)[C] & string, scheme: Scheme) {
  const n = String(PLACES[component][state])
  await page.goto('./?' + new URLSearchParams({ state: component.toLowerCase(), n, test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page).toHaveTitle(`Brickyard · ${component}, ${state}`)
}

// The element that draws the box: SearchField's is the group around its input.
const searchBox = (page: Page) => page.getByRole('searchbox').locator('xpath=..')
const textBox = (page: Page) => page.getByRole('textbox')
const selectBox = (page: Page) => page.locator('button[aria-haspopup="listbox"]')

const look = (l: Locator) =>
  l.evaluate((el) => {
    const s = getComputedStyle(el)
    return { edge: s.borderTopColor, edgeWidth: s.borderTopWidth, ground: s.backgroundColor, opacity: s.opacity }
  })

const height = async (l: Locator) => (await l.boundingBox())?.height

// The contrast of the placeholder on its box's ground.
const placeholderContrast = (page: Page) =>
  page.getByRole('searchbox').evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    const lum = (colour: string) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = colour
      ctx.fillRect(0, 0, 1, 1)
      const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data
      if (a < 252) throw new Error('translucent colour: ' + colour)
      const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    }
    const placeholder = getComputedStyle(el, '::placeholder')
    if (placeholder.opacity !== '1') throw new Error('the placeholder is faded: ' + placeholder.opacity)
    const [hi = 0, lo = 0] = [lum(placeholder.color), lum(getComputedStyle(el.parentElement as Element).backgroundColor)].sort((a, b) => b - a)
    return (hi + 0.05) / (lo + 0.05)
  })

// What the closed Select says, and how far the middle of the drawn words is from the middle of the box.
const words = (l: Locator) =>
  l.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el.firstElementChild as Element)
    const text = range.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    return { offCentre: Math.abs(text.top + text.height / 2 - (box.top + box.height / 2)), text: el.textContent }
  })

for (const width of [390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe([width + 'px', scheme].join(' · '), () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      })

      for (const state of ['page', 'invalid', 'read-only'] as const) {
        test(`SearchField, ${state}: the placeholder is at least 7:1`, async ({ page }) => {
          await open(page, 'SearchField', state, scheme)
          expect(await placeholderContrast(page)).toBeGreaterThanOrEqual(7)
        })
      }

      for (const state of ['disabled', 'invalid', 'read-only'] as const) {
        test(`SearchField, ${state}: drawn as TextField draws it, 44 px high`, async ({ page }) => {
          await open(page, 'TextField', state, scheme)
          const text = await look(textBox(page))
          await open(page, 'SearchField', state, scheme)
          expect(await look(searchBox(page))).toEqual(text)
          expect(await height(searchBox(page))).toBeCloseTo(44, 2)
        })
      }

      for (const [state, text] of [
        ['closed', 'Choose…'],
        ['chosen', 'Beacon'],
        ['chosen, with a description', 'Atlas'],
        ['invalid', 'Choose…'],
        ['disabled', 'Choose…'],
      ] as const) {
        test(`Select, ${state}: 44 px, the label alone, centred`, async ({ page }) => {
          await open(page, 'Select', state, scheme)
          const drawn = await words(selectBox(page))
          expect(drawn.text).toBe(text)
          expect(await height(selectBox(page))).toBeCloseTo(44, 2)
          expect(drawn.offCentre).toBeLessThanOrEqual(1)
        })
      }

      test('Select: the open list still shows the description', async ({ page }) => {
        await open(page, 'Select', 'chosen, with a description', scheme)
        await selectBox(page).click()
        await expect(page.getByRole('option', { name: 'Atlas' }).getByText('The main project')).toBeVisible()
      })

      test('Select, invalid: the edge TextField has', async ({ page }) => {
        await open(page, 'TextField', 'invalid', scheme)
        const text = await look(textBox(page))
        await open(page, 'Select', 'invalid', scheme)
        const select = await look(selectBox(page))
        expect([select.edge, select.edgeWidth]).toEqual([text.edge, text.edgeWidth])
        expect(select.edgeWidth).toBe('2px')
      })
    })
  }
}

// A parent that lets its child pick its own width (a flex column or a grid aligned to the start, a card in a grid
// track) asks for the field's smallest width, and the browser gives a text input one of its own. The field gives way.
const LONG_WORD = 'Rechtsschutzversicherungsgesellschaften'
const NARROW = {
  'a flex column aligned to the start': 'display: flex; flex-direction: column; align-items: flex-start',
  'a grid aligned to the start': 'display: grid; justify-items: start',
  'a grid track, one element down': 'display: grid; grid-template-columns: 1fr',
}

// `word`: the closed Select that says it, as rendered. Select looks at its options' words to choose which break, so a word
// written into the page behind its back would not be one it has seen.
async function pastItsParent(page: Page, word?: string) {
  return page.evaluate(({ layouts, said }) => {
    const control = said === undefined ? document.querySelector('input') : [...document.querySelectorAll('button[aria-haspopup="listbox"]')].find((b) => b.textContent?.trim() === said)
    const root = control?.parentElement?.closest('[role="search"], [data-state]')
    if (!control || !root) throw new Error('no field')
    return Object.entries(layouts).flatMap(([name, css]) => {
      const parent = document.createElement('div')
      parent.style.cssText = css + '; width: 130px'
      document.body.append(parent)
      const slot = name.includes('one element down') ? parent.appendChild(document.createElement('div')) : parent
      slot.append(root)
      const edge = parent.getBoundingClientRect().right
      const rights = [root, ...root.querySelectorAll('*')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1).map((r) => r.right - edge)
      const over = Math.max(...rights)
      return over > 0.5 ? [name + ': ' + Math.round(over) + ' px past it'] : []
    })
  }, { layouts: NARROW, said: word })
}

test('SearchField: never wider than a parent narrower than itself', async ({ page }) => {
  for (const state of ['page', 'invalid'] as const) {
    await open(page, 'SearchField', state, 'light')
    expect(await pastItsParent(page), state).toEqual([])
  }
})

test('TextField, NumberField and Select: never wider than a parent narrower than themselves', async ({ page }) => {
  await open(page, 'TextField', 'invalid', 'light')
  expect(await pastItsParent(page), 'TextField').toEqual([])
  await open(page, 'NumberField', 'unit and range', 'light')
  expect(await pastItsParent(page), 'NumberField').toEqual([])
  await open(page, 'Select', 'chosen', 'light')
  expect(await pastItsParent(page, (await selectBox(page).textContent())?.trim()), 'Select, ordinary words').toEqual([])
  // The stress page has a Select whose chosen option is one long word.
  await page.goto('./?' + new URLSearchParams({ page: 'stress', test: '', brand: 'munero', theme: 'light' }).toString())
  await expect(page.locator('button[aria-haspopup="listbox"]', { hasText: LONG_WORD }).first()).toBeVisible()
  expect(await pastItsParent(page, LONG_WORD), 'Select').toEqual([])
})

test('right to left: a chosen Select is 44 px, its words to the right of its chevron', async ({ page }) => {
  await open(page, 'Select', 'chosen, with a description', 'light')
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'))
  const box = selectBox(page)
  expect(await height(box)).toBeCloseTo(44, 2)
  const value = await box.locator('span').first().boundingBox()
  const chevron = await box.locator('svg').boundingBox()
  if (!value || !chevron) throw new Error('not rendered')
  expect(value.x).toBeGreaterThanOrEqual(chevron.x + chevron.width)
})

test('forced colours: an invalid SearchField and Select keep the thicker edge', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page, 'SearchField', 'invalid', 'light')
  expect((await look(searchBox(page))).edgeWidth).toBe('2px')
  await open(page, 'Select', 'invalid', 'light')
  expect((await look(selectBox(page))).edgeWidth).toBe('2px')
})

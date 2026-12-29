// Every component that opens something over the page, open: axe on the whole page, not only on what opened, with a button
// before and after it as an app would have. What is behind an open dialog, menu or list is hidden from assistive
// technology, and nothing hidden may take focus.
//
// Combobox is the one exception axe reports (aria-hidden-focus). Focus stays in its box while the list is open, so React
// Aria hides the rest of the page with aria-hidden and cannot make it inert: the page has to answer a press
// (react-aria, overlays/ariaHideOutside, called by useComboBox). The rule is about focus landing on a hidden element
// (https://dequeuniversity.com/rules/axe/4.14/aria-hidden-focus), so that is what is tested here in its place.
//
// A menu item or an option with a second line is named by its first and described by its second (aria-describedby), so
// axe's label-content-name-mismatch reports it: the rule compares the name with every word shown. The label is the first
// line, which is the whole name (WCAG 2.5.3), so a report is dropped only when name and description together are exactly
// the words shown, name first.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'
import { openState, statesOf } from './field-state'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const HIDDEN = '[aria-hidden="true"]'

/** How each is opened from its first catalogue state (some of those are open already), and the role of what opens. */
const OPENS: readonly { readonly component: string; readonly role: 'dialog' | 'alertdialog' | 'listbox' | 'menu' | 'tooltip'; readonly by: 'press' | 'focus' | 'arrow' }[] = [
  { component: 'Combobox', role: 'listbox', by: 'arrow' },
  { component: 'CommandPalette', role: 'dialog', by: 'press' },
  { component: 'DateTimeField', role: 'dialog', by: 'press' },
  { component: 'Dialog', role: 'alertdialog', by: 'press' },
  { component: 'Drawer', role: 'dialog', by: 'press' },
  { component: 'FilterBar', role: 'dialog', by: 'press' },
  { component: 'Menu', role: 'menu', by: 'press' },
  { component: 'Popover', role: 'dialog', by: 'press' },
  { component: 'ScheduleField', role: 'listbox', by: 'press' },
  { component: 'Select', role: 'listbox', by: 'press' },
  { component: 'Tooltip', role: 'tooltip', by: 'focus' },
]

async function open(page: Page, { component, role, by }: (typeof OPENS)[number]) {
  await openState(page, component, statesOf(component)[0]!, { scheme: 'light', width: 1440 })
  await page.evaluate(() => {
    const main = document.querySelector('main')!
    main.insertAdjacentHTML('beforebegin', '<nav aria-label="Before"><button id="before" style="min-height:44px;min-width:44px">Before</button></nav>')
    main.insertAdjacentHTML('afterend', '<footer><button id="after" style="min-height:44px;min-width:44px">After</button></footer>')
  })
  const trigger = page.locator('main :is([role=combobox], [aria-haspopup], button):not([disabled])').first()
  const opened = page.getByRole(role).last()
  if (!(await opened.isVisible())) {
    await trigger.focus()
    if (by === 'press') await page.keyboard.press('Enter')
    if (by === 'arrow') await page.keyboard.press('ArrowDown')
  }
  await expect(opened).toBeVisible()
  // Settled: axe reads a list that is still fading in as one without its words.
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    await frame()
    await Promise.allSettled(document.getAnimations().map((a) => a.finished))
    await frame()
  })
  return trigger
}

async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
    const { violations: found } = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    const words = (ids: string | null) => (ids ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
    const plain = (text: string) => text.replace(/\s+/g, ' ').trim()
    const described = (target: string) => {
      const el = document.querySelector<HTMLElement>(target)
      const name = plain(words(el?.getAttribute('aria-labelledby') ?? null))
      const more = plain(words(el?.getAttribute('aria-describedby') ?? null))
      return el !== null && name !== '' && more !== '' && plain(el.innerText) === name + ' ' + more
    }
    return found.flatMap((v) => v.nodes.filter((n) => !(v.id === 'label-content-name-mismatch' && described(n.target.join(' ')))).map((n) => v.id + ' · ' + n.target.join(' ')))
  })
}

for (const each of OPENS) {
  test(`${each.component}: open, the whole page passes axe`, async ({ page }) => {
    await open(page, each)
    const found = await violations(page)
    if (each.component !== 'Combobox') expect(found).toEqual([])
    // Only that rule, and only what is outside the list.
    else expect(found.filter((v) => !v.startsWith('aria-hidden-focus · '))).toEqual([])
  })
}

const COMBOBOX = OPENS[0]!

for (const [key, lands] of [
  ['Tab', 'after'],
  ['Shift+Tab', 'before'],
] as const) {
  test(`Combobox: with its list open, ${key} closes it and lands on nothing hidden`, async ({ page }) => {
    const box = await open(page, COMBOBOX)
    await page.evaluate((hidden) => {
      const seen: string[] = []
      Object.assign(window, { landedHidden: seen })
      document.addEventListener('focusin', (e) => {
        if ((e.target as Element).closest(hidden)) seen.push((e.target as Element).outerHTML.slice(0, 80))
      }, true)
    }, HIDDEN)
    await page.keyboard.press(key)
    await expect(page.locator('#' + lands)).toBeFocused()
    await expect(box).toHaveAttribute('aria-expanded', 'false')
    expect(await page.evaluate(() => (window as unknown as { landedHidden: string[] }).landedHidden)).toEqual([])
    expect(await page.locator('#before, #after').evaluateAll((all, hidden) => all.filter((e) => e.closest(hidden)).length, HIDDEN)).toBe(0)
  })
}

test('Combobox: with its list open, one press outside works, and focus is on nothing hidden', async ({ page }) => {
  const box = await open(page, COMBOBOX)
  await page.evaluate(() => document.querySelector('#before')!.addEventListener('click', () => document.body.setAttribute('data-pressed', '')))
  const at = (await page.locator('#before').boundingBox())!
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await expect(page.locator('body')).toHaveAttribute('data-pressed', '')
  await expect(box).toHaveAttribute('aria-expanded', 'false')
  expect(await page.evaluate((hidden) => document.activeElement!.closest(hidden) !== null, HIDDEN)).toBe(false)
})

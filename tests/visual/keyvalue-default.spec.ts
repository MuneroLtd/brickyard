// KeyValue's default grid follows its own width, whatever surrounds it, in every engine: two columns from 22rem, one
// below, and a divider under every row but the last at both. Each parent here is one an app uses; none may change the
// count, and none may collapse the list (it is a size container, so its content gives it no width).
import { expect, test } from '@playwright/test'

const PARENTS: readonly (readonly [name: string, css: string])[] = [
  ['a plain block', ''],
  ['a flex row', 'display: flex'],
  ['a flex column, children at the start', 'display: flex; flex-direction: column; align-items: flex-start'],
  ['a grid, children at the start', 'display: grid; justify-items: start'],
  ['a size container', 'container-type: inline-size'],
]

for (const brand of ['munero'] as const) {
  for (const dir of ['ltr', 'rtl'] as const) {
    test(['the default grid follows its own width in any parent', brand, dir].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('./?' + new URLSearchParams({ state: 'keyvalue', n: '0', brand, theme: 'light', test: '' }).toString())
      await page.locator('main dl').waitFor()
      const measured = await page.evaluate(
        ([parents, d]) => {
          const source = document.querySelector('main dl')!
          const main = document.querySelector('main')!
          // A container query's rem is the root element's own font size, which each theme sets.
          const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
          const out: { where: string; two: boolean; columns: number; slack: number; divided: boolean[] }[] = []
          for (const [name, css] of parents) {
            for (const [width, two] of [[21, false], [23, true], [60, true]] as const) {
              // An ancestor container wider than the list must not answer for it.
              const outer = document.createElement('div')
              outer.style.cssText = 'container-type: inline-size; width: 1200px'
              const parent = document.createElement('div')
              parent.dir = d
              parent.style.cssText = css + '; width: ' + width * rem + 'px'
              const list = source.cloneNode(true) as HTMLElement
              parent.append(list)
              outer.append(parent)
              main.replaceChildren(outer)
              const items = Array.from(list.children) as HTMLElement[]
              out.push({
                where: name + ', ' + width + 'rem of ' + rem + 'px',
                two,
                columns: new Set(items.map((i) => Math.round(i.getBoundingClientRect().left))).size,
                slack: list.getBoundingClientRect().width - width * rem,
                divided: items.map((i) => getComputedStyle(i).borderBottomWidth !== '0px'),
              })
            }
          }
          return out
        },
        [PARENTS, dir] as const,
      )
      expect(measured).toHaveLength(PARENTS.length * 3)
      for (const m of measured) {
        expect(m.columns, m.where).toBe(m.two ? 2 : 1)
        expect(m.divided, m.where + ': dividers').toEqual(m.two ? [false, false] : [true, false])
        expect(Math.abs(m.slack), m.where + ': as wide as its parent').toBeLessThanOrEqual(1)
      }
    })
  }
}

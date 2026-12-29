// @vitest-environment node
// no-internal-class through ESLint's RuleTester: a selector or a class name of Brickyard's own, wherever it is written.
import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readIndex } from './interactiveNeedsHandle'
import { noInternalClass, SHARED } from './noInternalClass'
import { ruleTester, screen } from '../test/ruleTester'

ruleTester.run('no-internal-class', noInternalClass, {
  valid: [
    { code: "page.getByRole('button', { name: 'Save' })" },
    { code: "page.locator('[data-testid=\"orders.page\"]')" },
    { code: "page.locator('.orders-by-Date, .stand-by-Me')" },
    { code: "document.querySelector('[data-by-theme=\"munero\"]')" },
    { code: screen('<p>Sorted by-name, by-Law and side by side</p>') },
    { code: "import x from './by-Button-root'" },
    // An app's own classes on the same pattern.
    { code: "document.querySelector('.by-Checkout-total, [class*=\"by-Checkout\"]')" },
  ],
  invalid: [
    { code: "page.locator('.by-Button-root')", errors: [{ messageId: 'internal', data: { found: 'by-Button-root', component: 'Button' } }] },
    { code: "page.locator('main > .by-Card-title:first-child')", errors: [{ messageId: 'internal', data: { found: 'by-Card-title', component: 'Card' } }] },
    { code: 'page.locator(`.by-Card-${part}`)', errors: [{ messageId: 'internal' }] },
    { code: "document.querySelector('[class^=\"by-\"]')", errors: [{ messageId: 'internal' }] },
    { code: "document.querySelector(\"[class*='by-Dialog']\")", errors: [{ messageId: 'internal' }] },
    { code: "page.locator('.by-Checkout-total .by-field-input')", errors: [{ messageId: 'internal', data: { found: 'by-field-input', component: 'the component' } }] },
    { code: "el.classList.contains('by-Tag-dot')", errors: [{ messageId: 'internal' }] },
    { code: 'const Wide = styled.div`.by-Table-cell { padding: 0 }`', errors: [{ messageId: 'internal' }] },
    { code: screen('<div className="by-Card-card" />'), errors: [{ messageId: 'internal' }] },
  ],
})

it('knows every stylesheet the components share', () => {
  const sheets = readdirSync(new URL('..', import.meta.url), { recursive: true, encoding: 'utf8' }).flatMap((f) => /([^/]+)\.module\.css$/.exec(f)?.[1] ?? [])
  const components = readIndex(undefined)
  expect([...SHARED].sort()).toEqual([...new Set(sheets.filter((name) => !Object.hasOwn(components, name)))].sort())
})

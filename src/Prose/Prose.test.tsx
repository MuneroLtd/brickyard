import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { Row, RowList } from '../RowList/RowList'
import { Table } from '../Table/Table'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Prose } from './Prose'

/** Every style rule in Prose's stylesheet, with its declarations, through @layer and @media blocks. */
function proseRules(): CSSStyleRule[] {
  const out: CSSStyleRule[] = []
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if ('selectorText' in r) out.push(r as CSSStyleRule)
      else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
    }
  }
  for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules)
  return out.filter((r) => r.selectorText.includes('by-Prose-prose'))
}
const props = (r: CSSStyleRule) => Array.from({ length: r.style.length }, (_, i) => r.style.item(i))
const COMPONENT = '[class^="by-"], [class*=" by-"]'

describe('Prose', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('plain HTML inside keeps its semantics; size and element are props; passes axe', async () => {
    render(
      <Prose as="article" size="lg" testId="post.body">
        <h2>Getting started</h2>
        <p>
          Install it, then read <a href="/docs">the docs</a>.
        </p>
        <ul>
          <li>One</li>
          <li>Two</li>
        </ul>
        <blockquote>Quoted.</blockquote>
      </Prose>,
    )
    const body = screen.getByTestId('post.body')
    expect(body.tagName).toBe('ARTICLE')
    expect(body).toHaveAttribute('data-size', 'lg')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Getting started')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    await expectNoAxeViolations()
  })

  it('its rules style the plain HTML and never a component inside it (a primary Button link, a RowList, a Table)', () => {
    render(
      <Prose testId="test.doc">
        <p>
          Read <a href="/plain">the plain link</a>.
        </p>
        <ul>
          <li>first</li>
          <li>second</li>
        </ul>
        <table>
          <tbody>
            <tr>
              <th>Key</th>
              <td>Value</td>
            </tr>
          </tbody>
        </table>
        <Button href="/orders/new" variant="primary">New order</Button>
        <RowList label="Recent orders">
          <Row id="1041" title="Order 1041" meta="2 items" href="/orders/1041" />
          <Row id="1042" title="Order 1042" meta="1 item" href="/orders/1042" />
        </RowList>
        <Table caption="Articles" columns={[{ key: 'title', header: 'Title', cell: (r: { readonly title: string }) => r.title, isRowHeader: true }]} rows={[{ title: 'Spring notes' }]} rowKey={(r) => r.title} />
      </Prose>,
    )
    const root = screen.getByTestId('test.doc')
    const rules = proseRules()
    expect(rules.length).toBeGreaterThan(10)
    const isComponent = (el: Element) => el.matches(COMPONENT) || el.parentElement?.closest(COMPONENT) !== root
    const all = Array.from(root.querySelectorAll('*'))
    const inComponents = all.filter(isComponent)
    // the fixture really has component links, list items and table cells for the rules to get wrong
    for (const tag of ['a', 'li', 'table', 'th']) expect(inComponents.some((el) => el.tagName.toLowerCase() === tag)).toBe(true)
    const leaks: string[] = []
    for (const el of inComponents) {
      for (const r of rules) {
        if (!el.matches(r.selectorText)) continue
        // the flow rules space Prose's direct children, components included, by their block margins only
        const flow = r.selectorText.startsWith('.by-Prose-prose >') && el.parentElement === root && props(r).every((p) => p.startsWith('margin-block'))
        if (!flow) leaks.push(`${r.selectorText} → <${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}">`)
      }
    }
    expect(leaks).toEqual([])
    // and the same rules do reach the plain HTML
    const styled = (el: Element, prop: string) => rules.some((r) => el.matches(r.selectorText) && props(r).some((p) => p.startsWith(prop)))
    expect(styled(screen.getByRole('link', { name: 'the plain link' }), 'color')).toBe(true)
    expect(styled(screen.getByText('second'), 'margin-block-start')).toBe(true)
    expect(styled(screen.getByText('Value'), 'padding')).toBe(true)
    expect(styled(screen.getByRole('link', { name: 'New order' }), 'color')).toBe(false)
    expect(styled(screen.getByRole('link', { name: /Order 1041/ }), 'text-decoration')).toBe(false)
  })

  it('a paragraph break is at least 1.5 × the line spacing (P25, WCAG 1.4.8)', () => {
    render(<Prose testId="test.doc"><p>One</p><p>Two</p></Prose>)
    const rules = proseRules()
    const base = rules.find((r) => r.selectorText === '.by-Prose-prose')
    const leading = Number(base?.style.getPropertyValue('--by-prose-leading'))
    expect(leading).toBeGreaterThanOrEqual(1.5)
    expect(base?.style.getPropertyValue('line-height')).toBe('var(--by-prose-leading)')
    // the gap between blocks is never less than half the line height (in em), so line + gap >= 1.5 × line
    const gap = rules.find((r) => r.selectorText === '.by-Prose-prose > * + *')?.style.getPropertyValue('margin-block-start')
    expect(gap?.replace(/\s+/g, '')).toBe('max(var(--space-paragraph),calc(var(--by-prose-leading)*0.5em))')
  })

  it('a table that starts to overflow when the web fonts arrive (its box unchanged) takes focus then', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    // The box does not resize when a wider web font replaces the fallback, so only the font event can tell
    const fonts = new EventTarget()
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    let scroll = 300
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => scroll)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 300)
    try {
      render(
        <Prose>
          <table data-testid="code">
            <tbody>
              <tr>
                <td>https://registry.example.org/api/packages/scope/npm/</td>
              </tr>
            </tbody>
          </table>
        </Prose>,
      )
      const pre = screen.getByTestId('code')
      expect(pre).not.toHaveAttribute('tabindex')
      scroll = 520
      act(() => {
        fonts.dispatchEvent(new Event('loadingdone'))
      })
      expect(pre).toHaveAttribute('tabindex', '0')
    } finally {
      Reflect.deleteProperty(document, 'fonts')
    }
  })

  it('a table that overflows takes focus, with a ring, only while it overflows; a code block always can; component scrollers are left alone', () => {
    const observed = new Set<Element>()
    let notify: (targets: Element[]) => void = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entries: { target: Element }[]) => void) {
          notify = (targets) => cb(targets.map((target) => ({ target })))
        }
        observe(el: Element) {
          observed.add(el)
        }
        disconnect() {
          observed.clear()
        }
        unobserve() {}
      },
    )
    const widths = new Map<Element, { scroll: number; client: number }>()
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return widths.get(this)?.scroll ?? 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return widths.get(this)?.client ?? 0
    })
    render(
      <Prose testId="test.doc">
        <pre data-testid="code">const a = 1</pre>
        <table data-testid="wide">
          <tbody>
            <tr>
              <td>a long row</td>
            </tr>
          </tbody>
        </table>
        <pre data-testid="short">ok</pre>
        <Table caption="Articles" columns={[{ key: 'title', header: 'Title', cell: (r: { readonly title: string }) => r.title }]} rows={[{ title: 'Spring notes' }]} rowKey={(r) => r.title} testId="test.articles" />
      </Prose>,
    )
    // jsdom measures nothing: give the two scrollers widths, then let the observer report them
    const pre = screen.getByTestId('code')
    const table = screen.getByTestId('wide')
    widths.set(pre, { scroll: 900, client: 300 })
    widths.set(table, { scroll: 1200, client: 300 })
    act(() => notify([pre, table, screen.getByTestId('short')]))
    expect(pre).toHaveAttribute('tabindex', '0')
    expect(table).toHaveAttribute('tabindex', '0')
    // a code block takes focus even when it fits now: its text can widen with nothing to observe (a font fallback
    // shaping Arabic in WebKit, a reader's own 1.4.12 text spacing), and then a keyboard user could not scroll it
    expect(screen.getByTestId('short')).toHaveAttribute('tabindex', '0')
    // the Table component's own table is not Prose's to change (its region is the focusable scroller)
    expect(observed.has(screen.getByTestId('test.articles').querySelector('table') as Element)).toBe(false)
    // the ring: a :focus-visible rule with an outline reaches both
    const ring = proseRules().filter((r) => r.selectorText.includes(':focus-visible') && props(r).some((p) => p.startsWith('outline')))
    for (const el of [pre, table]) expect(ring.some((r) => el.matches(r.selectorText.replace(':focus-visible', '')))).toBe(true)
    // a table wide enough again: no tab stop; a code block keeps its own
    widths.set(table, { scroll: 300, client: 300 })
    widths.set(pre, { scroll: 300, client: 300 })
    act(() => notify([pre, table]))
    expect(table).not.toHaveAttribute('tabindex')
    expect(pre).toHaveAttribute('tabindex', '0')
  })

  it("keeps room inside a table's scroller for the focus ring of a link in it: padding and scroll-padding from the focus tokens", () => {
    render(
      <Prose>
        <table data-testid="refs">
          <tbody>
            <tr>
              <td>
                <a href="/x">Source</a>
              </td>
            </tr>
          </tbody>
        </table>
      </Prose>,
    )
    // P28 draws the ring outside the control (width plus offset); a scroll container clips at its padding box, so
    // the padding holds the ring at the edges and scroll-padding brings a focused link in with its ring
    const room = 'calc(var(--focus-width) + var(--focus-offset))'
    const table = screen.getByTestId('refs')
    expect(declared(table, 'Prose', 'padding').at(-1)).toBe(room)
    expect(declared(table, 'Prose', 'scroll-padding').at(-1)).toBe(room)
  })

  it('scrolls a link that takes focus while partly out of sight in a table into view sideways, and leaves one in view alone', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    render(
      <Prose>
        <table data-testid="refs">
          <tbody>
            <tr>
              <td>
                <a href="/near">Near</a>
              </td>
              <td>
                <a href="/far">Far</a>
              </td>
            </tr>
          </tbody>
        </table>
      </Prose>,
    )
    // jsdom lays nothing out: the table's box is 16..304 (288 wide); Near shows whole, Far runs on to 359.23
    const table = screen.getByTestId('refs')
    const near = screen.getByRole('link', { name: 'Near' })
    const far = screen.getByRole('link', { name: 'Far' })
    const rect = (left: number, right: number) => ({ left, right, width: right - left, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) })
    vi.spyOn(table, 'getBoundingClientRect').mockReturnValue(rect(16, 304))
    vi.spyOn(table, 'clientWidth', 'get').mockReturnValue(288)
    vi.spyOn(near, 'getBoundingClientRect').mockReturnValue(rect(40, 100))
    vi.spyOn(far, 'getBoundingClientRect').mockReturnValue(rect(268.67, 359.23))
    let scrollLeft = 0
    vi.spyOn(table, 'scrollLeft', 'get').mockImplementation(() => scrollLeft)
    vi.spyOn(table, 'scrollLeft', 'set').mockImplementation((v: number) => {
      scrollLeft = v
    })
    act(() => near.focus())
    expect(scrollLeft).toBe(0)
    // Far's end edge comes to the table's end edge (jsdom resolves no scroll-padding, so the room here is 0), rounded
    // up to a whole pixel: Firefox and WebKit keep scrollLeft in whole pixels, so 55.23 would leave its ring 1 px cut
    act(() => far.focus())
    expect(scrollLeft).toBe(56)
  })

  it('a code block, which is a tab stop, is a group with a name; one the content names keeps it; passes axe', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
    const page = (codeLabel?: string) => (
      <Prose {...(codeLabel ? { codeLabel } : {})}>
        <pre>npm install</pre>
        <pre aria-label="The test">npx playwright test</pre>
      </Prose>
    )
    const { rerender } = render(page())
    expect(screen.getByRole('group', { name: 'Code' })).toHaveTextContent('npm install')
    expect(screen.getByRole('group', { name: 'The test' })).toHaveTextContent('npx playwright test')
    await expectNoAxeViolations()
    rerender(page('Quellcode'))
    expect(screen.getByRole('group', { name: 'Quellcode' })).toHaveTextContent('npm install')
    expect(screen.getByRole('group', { name: 'The test' })).toBeInTheDocument()
  })

  it('never removes a tabindex the content set itself', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    render(
      <Prose>
        <pre tabIndex={-1} data-testid="own">x</pre>
      </Prose>,
    )
    expect(screen.getByTestId('own')).toHaveAttribute('tabindex', '-1')
  })
})

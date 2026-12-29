import { act, render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { useLayoutEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppNav } from '../AppNav'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, type ConditionCheck, declared, ruleWith, styleRules } from '../test/css'
import { BrickyardProvider } from '../BrickyardProvider'
import { harbour } from '../../examples/harbour/harbour'
import { withWidth } from '../test/width'
import { Button } from '../Button'
import { Grid } from '../Grid'
import { Split } from '../Split'
import { AppShell } from './AppShell'
import { useAppShell } from './context'

const items = [
  { id: 'home', label: 'Home', href: '/', icon: <svg aria-hidden="true" /> },
  { id: 'orders', label: 'Orders', href: '/orders', icon: <svg aria-hidden="true" /> },
]

function Shell({ aside = true }: { readonly aside?: boolean }) {
  return (
    <AppShell header={<p>Atlas</p>} nav={<AppNav items={items} currentId="home" testId="app.nav" />} aside={aside ? <p>Help</p> : undefined} asideLabel="Help" testId="app.shell">
      <h1>Dashboard</h1>
    </AppShell>
  )
}

describe('AppShell', () => {
  it('landmarks: banner, navigation, main, complementary; a skip link that targets main; passes axe (page rules on)', async () => {
    withWidth(1366)
    render(<Shell />)
    expect(screen.getByRole('banner')).toHaveTextContent('Atlas')
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(screen.getByRole('complementary', { name: 'Help' })).toBeInTheDocument()
    const skip = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skip).toHaveAttribute('href', `#${main.id}`)
    expect(main).toHaveAttribute('tabindex', '-1')
    await expectNoAxeViolations()
  })

  it('the skip link is the first tab stop', async () => {
    withWidth(1366)
    const user = setupUser()
    render(<Shell />)
    await user.tab()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveFocus()
  })

  it('Enter on the skip link goes to main', async () => {
    const user = setupUser()
    render(<Shell />)
    await user.tab()
    const main = screen.getByRole('main')
    expect(window.location.hash).not.toBe(`#${main.id}`)
    await user.keyboard('{Enter}')
    expect(window.location.hash).toBe(`#${main.id}`)
    window.history.replaceState(null, '', window.location.pathname)
  })

  it('large with an aside: rail-aside, and AppNav (auto) renders as a rail', () => {
    withWidth(1366)
    render(<Shell />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'rail-aside')
    expect(screen.getByTestId('app.nav')).toHaveAttribute('data-layout', 'rail')
  })

  it('headerSpan: full by default (a top bar over rail and main), or main only beside a full-height rail', () => {
    // The areas come from the stylesheet: the most specific AppShell rule with grid-template-areas that matches the shell.
    const areas = (shell: HTMLElement) => {
      const rules: CSSStyleRule[] = []
      const walk = (list: CSSRuleList) => {
        for (const r of Array.from(list)) {
          if ('selectorText' in r) rules.push(r as CSSStyleRule)
          else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
        }
      }
      for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules)
      const hits = rules.filter((r) => r.selectorText.includes('by-AppShell-shell') && r.style.getPropertyValue('grid-template-areas') && shell.matches(r.selectorText))
      const weight = (r: CSSStyleRule) => (r.selectorText.match(/\[/g) ?? []).length
      return hits.sort((a, b) => weight(a) - weight(b)).at(-1)?.style.getPropertyValue('grid-template-areas').replace(/\s+/g, ' ').replaceAll("'", '"')
    }
    withWidth(1366)
    const { unmount } = render(<Shell aside={false} />)
    const full = screen.getByTestId('app.shell')
    expect(full).toHaveAttribute('data-header-span', 'full')
    expect(areas(full)).toBe(`"header header" "nav main" "nav aside"`)
    unmount()
    render(
      <AppShell header={<p>Atlas</p>} headerSpan="main" nav={<AppNav items={items} currentId="home" />} testId="app.shell">
        <h1>Home</h1>
      </AppShell>,
    )
    const beside = screen.getByTestId('app.shell')
    expect(beside).toHaveAttribute('data-header-span', 'main')
    expect(areas(beside)).toBe(`"nav header" "nav main" "nav aside"`)
  })

  it('a full-width header shortens the sticky rail by its height, so the rail ends inside the window', () => {
    withWidth(1366)
    const { unmount } = render(<Shell />)
    // withWidth reports every box 400 px tall: the header's height
    expect(screen.getByTestId('app.shell').style.getPropertyValue('--by-shell-header')).toBe('400px')
    unmount()
    // beside a full-height rail, or on a phone (tab bar), there is nothing to take off
    render(
      <AppShell header={<p>Atlas</p>} headerSpan="main" nav={<AppNav items={items} currentId="home" />} testId="app.shell">
        <h1>Home</h1>
      </AppShell>,
    )
    expect(screen.getByTestId('app.shell').style.getPropertyValue('--by-shell-header')).toBe('')
  })

  it('medium: rail beside main, aside below', () => {
    withWidth(700)
    render(<Shell />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'rail')
    expect(screen.getByTestId('app.nav')).toHaveAttribute('data-layout', 'rail')
  })

  it('stacked with a tab bar: the page scroll-pads by the measured bar and the focus ring, so focus never lands under the bar (2.4.11, 2.4.12)', () => {
    withWidth(390)
    const { unmount } = render(<Shell aside={false} />)
    const shell = screen.getByTestId('app.shell')
    expect(shell).toHaveAttribute('data-layout', 'stacked')
    expect(shell).toHaveAttribute('data-has-nav')
    const found = ruleWith('by-AppShell-shell', 'scroll-padding-bottom')
    expect(found?.rule.selectorText).toMatch(/^html:has\(.*\[data-layout=.?stacked.?\]\[data-has-nav\]/)
    expect(found?.rule.style.getPropertyValue('scroll-padding-bottom')).toMatch(/^var\(--by-shell-tabbar, calc\(var\(--size-nav-item\) \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--focus-width\) \+ var\(--focus-offset\)\)\)$/)
    // jsdom draws no theme, so the ring is 0 here; withWidth makes the bar 400 px tall.
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('400px')
    unmount()
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('')
  })

  it('with a rail there is no tab bar, so the page keeps nothing clear for one', () => {
    withWidth(1366)
    render(<Shell aside={false} />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'rail')
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('')
  })

  it('compact: stacked, and AppNav becomes the tab bar', () => {
    withWidth(390)
    render(<Shell aside={false} />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'stacked')
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-bp', 'compact')
    expect(screen.getByTestId('app.nav')).toHaveAttribute('data-layout', 'tabbar')
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('mainTheme: main (and what is opened from it) wears another theme; the frame keeps the app theme', () => {
    withWidth(1366)
    render(
      <BrickyardProvider themes={[harbour]}>
        <AppShell header={<p>Atlas</p>} mainTheme="harbour" testId="app.shell">
          <p>Section page</p>
        </AppShell>
      </BrickyardProvider>,
    )
    expect(screen.getByRole('main')).toHaveAttribute('data-by-theme', 'harbour')
    expect(screen.getByRole('banner')).not.toHaveAttribute('data-by-theme')
  })

  it("mainTheme: the app's own theme from the provider's list, its breakpoints in force in main only", () => {
    withWidth(870)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const page = (mainTheme: string) => (
      <BrickyardProvider theme="munero" themes={[harbour]}>
        <AppShell mainTheme={mainTheme} testId="app.shell">
          <Grid columns={{ compact: 1 }} testId="app.grid">Section page</Grid>
        </AppShell>
      </BrickyardProvider>
    )
    const { rerender } = render(page('harbour'))
    expect(screen.getByRole('main')).toHaveAttribute('data-by-theme', 'harbour')
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-bp', 'expanded')
    expect(screen.getByTestId('app.grid')).toHaveAttribute('data-bp', 'medium')
    expect(warn).not.toHaveBeenCalled()
    rerender(page('harbor'))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('app.grid')).toHaveAttribute('data-bp', 'compact')
  })

  it('stacked with a tab bar: a control focused under the bar is scrolled clear of it (a browser that leaves a partly visible control where it is)', async () => {
    withWidth(390)
    render(
      <AppShell nav={<AppNav items={items} currentId="home" testId="app.nav" />} testId="app.shell">
        <button type="button">Above the bar</button>
        <button type="button">Under the bar</button>
      </AppShell>,
    )
    const bar = screen.getByTestId('app.shell.nav')
    const above = screen.getByRole('button', { name: 'Above the bar' })
    const under = screen.getByRole('button', { name: 'Under the bar' })
    const rect = (top: number, bottom: number) => ({ x: 0, y: top, top, left: 0, right: 390, bottom, width: 390, height: bottom - top, toJSON: () => ({}) }) as DOMRect
    // Own methods on each element (withWidth's prototype spy would hand all three the same mock).
    bar.getBoundingClientRect = () => rect(500, 560)
    above.getBoundingClientRect = () => rect(400, 444)
    under.getBoundingClientRect = () => rect(470, 514)
    const scrolled = vi.spyOn(HTMLElement.prototype, 'scrollIntoView')
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)))
    above.focus()
    await frame()
    expect(scrolled).not.toHaveBeenCalled()
    under.focus()
    await frame()
    expect(scrolled).toHaveBeenCalledTimes(1)
    expect(scrolled.mock.contexts[0]).toBe(under)
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' })
  })
  it('the skip link is a full target once focused: at least the 44 px target size tall (WCAG 2.5.5)', () => {
    withWidth(1366)
    render(<Shell />)
    expect(declared(screen.getByTestId('app.shell.skip'), 'AppShell', 'min-block-size').at(-1)).toBe('var(--size-target)')
  })
})

// ---- The action bar ----
// jsdom does no layout, so these tests give each box its own rectangle: the shell its width (its size class), and a
// Split's side and main part either side by side (no horizontal overlap) or stacked (both the full width).
type Box = { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }
const box = ({ left, right, top, bottom }: Box) => ({ x: left, y: top, left, right, top, bottom, width: right - left, height: bottom - top, toJSON: () => ({}) }) as DOMRect

function withLayout(width: number, split: { current: 'beside' | 'stacked' }, sizes: Readonly<Record<string, number>> = {}) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const id = this.getAttribute('data-testid') ?? ''
    const beside = split.current === 'beside'
    if (id.endsWith('split.main')) return box({ left: 0, right: beside ? width - 340 : width, top: 0, bottom: 600 })
    if (id.endsWith('split.side')) return box({ left: beside ? width - 320 : 0, right: width, top: beside ? 0 : 600, bottom: beside ? 300 : 900 })
    const height = Object.entries(sizes).find(([suffix]) => id.endsWith(suffix))?.[1] ?? 400
    return box({ left: 0, right: width, top: 0, bottom: height })
  })
}

// A ResizeObserver the test fires by hand (jsdom has none): every observer made, so a test can tell them all a size changed.
const observers: Array<() => void> = []
function stubResizeObserver() {
  observers.length = 0
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        observers.push(callback)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
}

// jsdom resolves no cascade for position, and applies no @media rule, so a test that needs the bar's computed position
// (AppShell reads it: the bar counts in the scroll-padding only while it sticks) takes it from the stylesheet's own
// cascade (cascaded), with the one media condition the bar has decided by the window height the test models.
function withWindowHeight(short: boolean) {
  const holds: ConditionCheck = (kind, condition) => {
    if (kind === 'media' && condition.replace(/\s+/g, ' ') === '(height < 30rem)') return short
    throw new Error('withWindowHeight: no model for @' + kind + ' ' + condition)
  }
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const style = real(el, pseudo)
    if (!(el instanceof HTMLElement) || !(el.getAttribute('data-testid') ?? '').endsWith('.action-bar')) return style
    const position = cascaded(el, 'AppShell', 'position', holds) ?? 'static'
    return new Proxy(style, {
      get: (target, key) => {
        if (key === 'position') return position
        const value: unknown = Reflect.get(target, key, target)
        return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value
      },
    })
  })
}

function Publish({ onMount }: { readonly onMount?: () => void }) {
  useLayoutEffect(() => onMount?.(), [onMount])
  return <Button variant="primary">Publish</Button>
}

function Page({ sticky = true, split = true, label, onMount }: { readonly sticky?: boolean; readonly split?: boolean; readonly label?: string; readonly onMount?: () => void }) {
  return (
    <AppShell header={<p>Ledger</p>} nav={<AppNav items={items} currentId="home" testId="app.nav" />} aside={<p>Help</p>} asideLabel="Help" actionBar={<Publish onMount={onMount} />} actionBarLabel={label} testId="app.shell">
      <h1>Report</h1>
      {split ? (
        <Split side={<p>Before you publish</p>} sideAction={<Button variant="primary">Publish</Button>} sideSticky={sticky} testId="report.split">
          <p>The report</p>
        </Split>
      ) : null}
    </AppShell>
  )
}

describe('AppShell actionBar', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('a region named "Page actions" by default (actionBarLabel names it otherwise), the last part of the shell, after the aside in the DOM; axe clean', async () => {
    withLayout(390, { current: 'stacked' })
    const { unmount } = render(<Page split={false} />)
    const bar = screen.getByRole('region', { name: 'Page actions' })
    expect(bar.tagName).toBe('SECTION')
    expect(bar).toBe(screen.getByTestId('app.shell.action-bar'))
    expect(screen.getByTestId('app.shell').lastElementChild).toBe(bar)
    expect(screen.getByTestId('app.shell.aside').compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(bar).toContainElement(screen.getByRole('button', { name: 'Publish' }))
    await expectNoAxeViolations()
    unmount()
    render(<Page split={false} label="Report actions" />)
    expect(screen.getByRole('region', { name: 'Report actions' })).toBe(screen.getByTestId('app.shell.action-bar'))
  })

  it('a page with no sticky Split keeps its bar in every layout, desktop included (stacked, rail, rail beside the aside)', () => {
    for (const [width, layout] of [[390, 'stacked'], [700, 'rail'], [1366, 'rail-aside']] as const) {
      for (const page of [<Page key="none" split={false} />, <Page key="plain" sticky={false} />]) {
        withLayout(width, { current: width === 390 ? 'stacked' : 'beside' })
        const { unmount } = render(page)
        expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', layout)
        expect(screen.getByTestId('app.shell.action-bar')).toBeInTheDocument()
        unmount()
        vi.restoreAllMocks()
      }
    }
  })

  it('present first: the bar is in the first render, and AppShell removes it in a layout effect once a sticky Split reports its side pinned; the side then holds the action', () => {
    withLayout(1366, { current: 'beside' })
    const mounted = vi.fn()
    render(<Page onMount={mounted} />)
    // Rendered, then gone before render() returned: a layout effect, so before the browser's first paint.
    expect(mounted).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('app.shell.action-bar')).toBeNull()
    expect(screen.getByTestId('report.split')).toHaveAttribute('data-pinned')
    expect(screen.getByTestId('report.split.side-action')).toContainElement(screen.getByRole('button', { name: 'Publish' }))
    expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1)
  })

  it('stacked, the sticky Split is not pinned: the bar stays and the side renders no side-action (the action in one place)', () => {
    withLayout(390, { current: 'stacked' })
    render(<Page />)
    expect(screen.getByTestId('app.shell.action-bar')).toBeInTheDocument()
    expect(screen.getByTestId('report.split')).not.toHaveAttribute('data-pinned')
    expect(screen.queryByTestId('report.split.side-action')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1)
  })

  it('with a ResizeObserver: the bar leaves when the Split goes side by side and comes back when it stacks again', () => {
    stubResizeObserver()
    const split = { current: 'stacked' as 'beside' | 'stacked' }
    withLayout(1024, split)
    render(<Page />)
    expect(screen.getByTestId('app.shell.action-bar')).toBeInTheDocument()
    split.current = 'beside'
    act(() => observers.forEach((fire) => fire()))
    expect(screen.queryByTestId('app.shell.action-bar')).toBeNull()
    expect(screen.getByTestId('report.split.side-action')).toBeInTheDocument()
    split.current = 'stacked'
    act(() => observers.forEach((fire) => fire()))
    expect(screen.getByTestId('app.shell.action-bar')).toBeInTheDocument()
    expect(screen.queryByTestId('report.split.side-action')).toBeNull()
  })

  it('the Split measures again when the shell changes its layout: side by side under the first (stacked) frame, stacked once the rail takes its room, so the bar comes back before the first paint', () => {
    // The shell's first frame is stacked (its size class starts compact and is measured in a layout effect); at 768 its
    // rail then narrows main, and this Split wraps. The geometry follows the shell's layout as the browser's would.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(768)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const id = this.getAttribute('data-testid') ?? ''
      const beside = this.closest('[data-testid="app.shell"]')?.getAttribute('data-layout') === 'stacked'
      if (id.endsWith('split.main')) return box({ left: 0, right: beside ? 400 : 700, top: 0, bottom: 600 })
      if (id.endsWith('split.side')) return box({ left: beside ? 420 : 0, right: 700, top: beside ? 0 : 600, bottom: 900 })
      return box({ left: 0, right: 768, top: 0, bottom: 400 })
    })
    render(<Page />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'rail')
    expect(screen.getByTestId('report.split')).not.toHaveAttribute('data-pinned')
    expect(screen.getByTestId('app.shell.action-bar')).toBeInTheDocument()
    expect(screen.queryByTestId('report.split.side-action')).toBeNull()
  })

  it('useAppShell tells the page whether the side is pinned and whether the bar is shown', () => {
    const seen: Array<string> = []
    function Probe() {
      const shell = useAppShell()
      seen.push(`${shell?.sidePinned} ${shell?.actionBarShown}`)
      return null
    }
    withLayout(1366, { current: 'beside' })
    render(
      <AppShell actionBar={<p>Act</p>} testId="app.shell">
        <Probe />
        <Split side={<p>Side</p>} sideSticky testId="report.split">
          <p>Main</p>
        </Split>
      </AppShell>,
    )
    expect(seen[0]).toBe('false true')
    expect(seen.at(-1)).toBe('true false')
  })

  it('stuck on the tab bar at its exact measured height (never rounded); the scroll-padding adds the bar to the tab bar and the ring, rounded up', () => {
    withLayout(390, { current: 'stacked' }, { 'app.shell.nav': 56.78, 'app.shell.action-bar': 69.2 })
    withWindowHeight(false)
    const { unmount } = render(<Page split={false} />)
    const shell = screen.getByTestId('app.shell')
    expect(shell).toHaveAttribute('data-has-action-bar')
    expect(shell.style.getPropertyValue('--by-shell-tabbar-height')).toBe('56.78px')
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('126px')
    const bar = screen.getByTestId('app.shell.action-bar')
    expect(window.getComputedStyle(bar).position).toBe('sticky')
    expect(declared(bar, 'AppShell', 'bottom').at(-1)).toBe('var(--by-shell-tabbar-height, 0px)')
    expect(declared(bar, 'AppShell', 'container-type').at(-1)).toBe('inline-size')
    // A grid item by design, so it stretches across its area rather than shrinking to its (empty) width.
    expect(declared(bar, 'AppShell', 'justify-self').at(-1)).toBe('stretch')
    unmount()
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('')
  })

  it('on a window under 30rem tall the scroll-padding stops counting the bar (static at the end of the page): the tab bar and the ring only', () => {
    withLayout(390, { current: 'stacked' }, { 'app.shell.nav': 56.78, 'app.shell.action-bar': 69.2 })
    withWindowHeight(true)
    render(<Page split={false} />)
    expect(window.getComputedStyle(screen.getByTestId('app.shell.action-bar')).position).toBe('static')
    expect(screen.getByTestId('app.shell').style.getPropertyValue('--by-shell-tabbar-height')).toBe('56.78px')
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('57px')
  })

  it('a shell with no tab bar keeps the scroll-padding for the bar alone (a rail layout, or no nav)', () => {
    withLayout(700, { current: 'beside' }, { 'app.shell.action-bar': 69.2 })
    withWindowHeight(false)
    render(<Page split={false} />)
    expect(screen.getByTestId('app.shell')).toHaveAttribute('data-layout', 'rail')
    expect(document.documentElement.style.getPropertyValue('--by-shell-tabbar')).toBe('70px')
    const found = ruleWith('by-AppShell-shell', 'scroll-padding-bottom')
    expect(found?.rule.selectorText).toMatch(/\[data-has-action-bar\]/)
  })

  it('on a window under 30rem tall the bar is static in its DOM place, by one media query on the window height (the tab bar keeps sticking)', () => {
    // jsdom applies no @media rule, so the block is read from the stylesheet: the rule exists, under that condition only.
    const statics = styleRules().filter((r) => r.selectorText.includes('by-AppShell-actionBar') && r.style.getPropertyValue('position') === 'static')
    expect(statics).toHaveLength(1)
    const condition = (statics[0]?.parentRule as (CSSRule & { conditionText?: string }) | null)?.conditionText ?? ''
    expect(condition.replace(/\s+/g, ' ')).toBe('(height < 30rem)')
    expect(styleRules().filter((r) => r.selectorText.includes('by-AppShell-nav') && r.style.getPropertyValue('position') === 'static').every((r) => !(r.parentRule as CSSRule & { conditionText?: string })?.conditionText?.includes('height'))).toBe(true)
  })

  it('the bar has its own grid row after the aside in every layout', () => {
    const areas = styleRules()
      .filter((r) => r.selectorText.includes('by-AppShell-shell') && r.selectorText.includes('data-has-action-bar') && r.style.getPropertyValue('grid-template-areas'))
      .map((r) => r.style.getPropertyValue('grid-template-areas').replace(/\s+/g, ' ').replaceAll("'", '"'))
    expect(areas).toEqual(
      expect.arrayContaining([
        `"header" "main" "aside" "bar" "nav"`,
        `"header header" "nav main" "nav aside" "nav bar"`,
        `"nav header" "nav main" "nav aside" "nav bar"`,
        `"header header" "main aside" "bar aside"`,
        `"header header header" "nav main aside" "nav bar aside"`,
        `"nav header header" "nav main aside" "nav bar aside"`,
      ]),
    )
  })

  it('the focusin fallback measures from the bar top: a control under the sticky bar is scrolled clear of it', async () => {
    withLayout(390, { current: 'stacked' })
    withWindowHeight(false)
    render(
      <AppShell nav={<AppNav items={items} currentId="home" testId="app.nav" />} actionBar={<Button>Publish</Button>} testId="app.shell">
        <button type="button">Above the bar</button>
        <button type="button">Under the bar</button>
      </AppShell>,
    )
    const bar = screen.getByTestId('app.shell.action-bar')
    const nav = screen.getByTestId('app.shell.nav')
    const above = screen.getByRole('button', { name: 'Above the bar' })
    const under = screen.getByRole('button', { name: 'Under the bar' })
    const rect = (top: number, bottom: number) => box({ left: 0, right: 390, top, bottom })
    nav.getBoundingClientRect = () => rect(500, 560)
    bar.getBoundingClientRect = () => rect(431, 500)
    above.getBoundingClientRect = () => rect(380, 424)
    // clear of the tab bar, under the action bar
    under.getBoundingClientRect = () => rect(440, 484)
    const scrolled = vi.spyOn(HTMLElement.prototype, 'scrollIntoView')
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)))
    above.focus()
    await frame()
    expect(scrolled).not.toHaveBeenCalled()
    under.focus()
    await frame()
    expect(scrolled).toHaveBeenCalledTimes(1)
    expect(scrolled.mock.contexts[0]).toBe(under)
    // a control inside the bar is never scrolled for it
    screen.getByRole('button', { name: 'Publish' }).focus()
    await frame()
    expect(scrolled).toHaveBeenCalledTimes(1)
  })
})

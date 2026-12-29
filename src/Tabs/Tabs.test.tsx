import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { setupUser } from '../test-kit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Tabs } from './Tabs'

const TABS = [
  { id: 'frames', label: 'Frames', content: <p>Frame strip</p> },
  { id: 'notes', label: 'Notes', badge: 3, content: <p>Three notes</p> },
  { id: 'history', label: 'History', content: <p>Renders</p>, isDisabled: true },
] as const

const LINK_TABS = [
  { id: 'overview', label: 'Overview', href: '/projects/atlas', content: <p>The overview</p> },
  { id: 'activity', label: 'Activity', href: '/projects/atlas/activity', content: <p>The activity</p> },
  { id: 'notes', label: 'Notes', href: '/projects/atlas/notes', content: <p>The notes</p> },
] as const

describe('Tabs', () => {
  it('a named tablist of tabs keyed by id, with the selected panel; passes axe', async () => {
    render(<Tabs label="Review views" tabs={TABS} testId="review.tabs" />)
    expect(screen.getByRole('tablist', { name: 'Review views' })).toBeInTheDocument()
    expect(screen.getAllByTestId('review.tabs.tab').map((t) => t.getAttribute('data-key'))).toEqual(['frames', 'notes', 'history'])
    expect(screen.getByRole('tab', { name: 'Frames' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Frame strip')
    expect(screen.getByRole('tab', { name: 'Notes 3' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  // The scroller is a size container, as wide as if it were empty, so in a shrink-to-fit parent (justify-items:
  // start) the whole Tabs would be 0 px wide; the root and the scroller take their width from their context.
  it('Tabs fill their container: the root and the inline-size scroller declare inline-size 100%', () => {
    render(<Tabs label="Review views" tabs={TABS} testId="review.tabs" />)
    const root = screen.getByTestId('review.tabs')
    const scroller = screen.getByTestId('review.tabs.list').parentElement!
    expect(declared(root, 'Tabs', 'inline-size').at(-1)).toBe('100%')
    expect(declared(scroller, 'Tabs', 'container-type').at(-1)).toBe('inline-size')
    expect(declared(scroller, 'Tabs', 'inline-size').at(-1)).toBe('100%')
  })

  it('arrow keys move and select; a disabled tab is skipped; onSelectionChange gets the id', async () => {
    const user = setupUser()
    const onSelectionChange = vi.fn()
    render(<Tabs label="Views" tabs={TABS} onSelectionChange={onSelectionChange} />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Notes 3' })).toHaveAttribute('aria-selected', 'true')
    expect(onSelectionChange).toHaveBeenLastCalledWith('notes')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Three notes')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Frames' })).toHaveAttribute('aria-selected', 'true')
  })

  it('Arrow Left wraps to the last tab, Home and End select the ends, Tab moves into the panel', async () => {
    const user = setupUser()
    const onSelectionChange = vi.fn()
    const three = [
      { id: 'frames', label: 'Frames', content: <p>Frame strip</p> },
      { id: 'notes', label: 'Notes', content: <p>Three notes</p> },
      { id: 'renders', label: 'Renders', content: <p>Two renders</p> },
    ]
    render(<Tabs label="Views" tabs={three} onSelectionChange={onSelectionChange} />)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Renders' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: 'Frames' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Renders' })).toHaveAttribute('aria-selected', 'true')
    expect(onSelectionChange.mock.calls.map(([id]) => id).slice(-3)).toEqual(['renders', 'frames', 'renders'])
    await user.tab()
    expect(screen.getByRole('tabpanel')).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Two renders')
  })

  it.each(['en-GB', 'ar'])('link tabs: Home and End open the first and last tab that can be opened, as the arrow keys do (%s)', async (locale) => {
    const user = setupUser()
    const opened = vi.fn()
    const four = [...LINK_TABS, { id: 'closed', label: 'Closed', href: '/projects/atlas/closed', isDisabled: true, content: <p>Closed</p> }]
    function App() {
      const [path, setPath] = useState('/projects/atlas/activity')
      const go = (to: string) => {
        opened(to)
        setPath(to)
      }
      return (
        <BrickyardProvider navigate={go} locale={locale}>
          <Tabs label="Project pages" tabs={four} selectedKey={four.find((t) => t.href === path)?.id ?? 'overview'} />
        </BrickyardProvider>
      )
    }
    render(<App />)
    await user.tab()
    await user.keyboard('{End}')
    expect(opened.mock.calls).toEqual([['/projects/atlas/notes']])
    expect(screen.getByRole('tab', { name: 'Notes' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Notes' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('The notes')
    await user.keyboard('{Home}')
    expect(opened.mock.calls.slice(1)).toEqual([['/projects/atlas']])
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('The overview')
    // Already there: nothing to open again.
    await user.keyboard('{Home}')
    expect(opened).toHaveBeenCalledTimes(2)
  })

  it('controlled selectedKey (from ?tab=) wins: a click reports the id but the selection stays', async () => {
    const user = setupUser()
    const onSelectionChange = vi.fn()
    render(<Tabs label="Views" tabs={TABS} selectedKey="notes" onSelectionChange={onSelectionChange} testId="test.t" />)
    expect(screen.getByRole('tab', { name: 'Notes 3' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Frames' }))
    expect(onSelectionChange).toHaveBeenCalledWith('frames')
    expect(screen.getByRole('tab', { name: 'Notes 3' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('test.t.list')).toBe(screen.getByRole('tablist'))
  })

  it('link tabs: each tab is a link to its href; pressing or arrowing to one navigates through the provider', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Tabs label="Project views" tabs={LINK_TABS} selectedKey="overview" testId="project.tabs" />
      </BrickyardProvider>,
    )
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => [tab.tagName, tab.getAttribute('href')])).toEqual([
      ['A', '/projects/atlas'],
      ['A', '/projects/atlas/activity'],
      ['A', '/projects/atlas/notes'],
    ])
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Activity' }))
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenLastCalledWith('/projects/atlas/activity', undefined)
    await user.keyboard('{ArrowRight}')
    expect(navigate).toHaveBeenLastCalledWith('/projects/atlas/notes', undefined)
    await expectNoAxeViolations()
  })

  it('link tabs need selectedKey: the router owns the selection, so leaving it out throws outside production', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // @ts-expect-error -- link tabs without selectedKey are refused by the types too
    expect(() => render(<Tabs label="Project views" tabs={LINK_TABS} />)).toThrow(/selectedKey/)
    vi.restoreAllMocks()
  })

  it('panelState: idle by default with no aria-busy', () => {
    render(<Tabs label="Views" tabs={TABS} testId="test.t" />)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByRole('tabpanel')).not.toHaveAttribute('aria-busy')
  })

  it.each(['loading', 'empty', 'error'] as const)('panelState %s: data-state on the root, aria-busy on the panel only while loading; passes axe', async (panelState) => {
    render(<Tabs label="Views" tabs={TABS} testId="test.t" panelState={panelState} />)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', panelState)
    const panel = screen.getByRole('tabpanel')
    if (panelState === 'loading') expect(panel).toHaveAttribute('aria-busy', 'true')
    else expect(panel).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('tablist')).not.toHaveAttribute('aria-busy')
    await expectNoAxeViolations()
  })
})

// followSelected and edgeFade. jsdom does no layout, so each test lays the row out: a scroller 250 px
// wide holding tabs 100 px wide one after another (from the right in right-to-left), each moved left by the scroller's
// scrollLeft, which clamps as a browser's does. The scroller's scroll-padding-inline is the fade's width (44 px) and each
// tab has 12 px of inline padding, as Tabs.module.css gives them. The real geometry is proved in tests/visual/tabs-scroll.spec.ts.
describe('Tabs followSelected and edgeFade', () => {
  const ROW = 250
  let tabWidth = 100
  const PAD = 44
  const TAB_PAD = 12
  const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
  const isScroller = (el: Element) => el.classList.contains('by-Tabs-scroller')
  const scrolls = new WeakMap<Element, number>()
  let observers: { callback: ResizeObserverCallback; targets: Element[] }[] = []
  let width = ROW

  const tabsIn = (scroller: Element) => Array.from(scroller.querySelectorAll('[role="tab"]'))
  const maxScroll = (scroller: Element) => Math.max(0, tabsIn(scroller).length * tabWidth - width)
  const rtl = (el: Element) => el.closest('[dir="rtl"]') !== null

  beforeEach(() => {
    width = ROW
    tabWidth = 100
    observers = []
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (isScroller(this)) return rect(0, width)
      const scroller = this.closest('.by-Tabs-scroller')
      if (this.getAttribute('role') === 'tab' && scroller) {
        const i = tabsIn(scroller).indexOf(this)
        const at = rtl(this) ? width - (i + 1) * tabWidth : i * tabWidth
        return rect(at - (scrolls.get(scroller) ?? 0), tabWidth)
      }
      return rect(0, 0)
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollLeft', {
      configurable: true,
      get(this: HTMLElement) {
        return scrolls.get(this) ?? 0
      },
      set(this: HTMLElement, v: number) {
        const max = isScroller(this) ? maxScroll(this) : 0
        scrolls.set(this, rtl(this) ? Math.min(0, Math.max(-max, v)) : Math.max(0, Math.min(max, v)))
      },
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return isScroller(this) ? width : 0
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return isScroller(this) ? Math.max(width, tabsIn(this).length * tabWidth) : 0
    })
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
      const style = real(el, pseudo)
      const extra: Record<string, string> = isScroller(el)
        ? { scrollPaddingLeft: `${PAD}px`, scrollPaddingRight: `${PAD}px` }
        : el.getAttribute('role') === 'tab'
          ? { paddingLeft: `${TAB_PAD}px`, paddingRight: `${TAB_PAD}px` }
          : {}
      return new Proxy(style, {
        get(target, prop) {
          if (typeof prop === 'string' && prop in extra) return extra[prop]
          const v: unknown = Reflect.get(target, prop, target)
          return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v
        },
      })
    })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly entry: { callback: ResizeObserverCallback; targets: Element[] }
        constructor(callback: ResizeObserverCallback) {
          this.entry = { callback, targets: [] }
          observers.push(this.entry)
        }
        observe(target: Element) {
          this.entry.targets.push(target)
        }
        unobserve() {}
        disconnect() {
          this.entry.targets = []
        }
      },
    )
  })

  afterEach(() => {
    delete (HTMLElement.prototype as { scrollLeft?: unknown }).scrollLeft
    delete (document as { fonts?: unknown }).fonts
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** The row's width changes, as a window narrowing or a phone turning does: every ResizeObserver hears it. */
  const resize = (to: number) => {
    width = to
    act(() => {
      for (const o of observers) if (o.targets.length) o.callback([], {} as ResizeObserver)
    })
  }

  const ELEVEN = ['overview', 'activity', 'files', 'drawings', 'budget', 'schedule', 'suppliers', 'contracts', 'risks', 'reports', 'settings'] as const
  const linkTabs = ELEVEN.map((id) => ({ id, label: id, href: `/projects/atlas/${id}`, content: <p>The {id} page</p> }))
  const buttonTabs = ELEVEN.map((id) => ({ id, label: id, content: <p>The {id} page</p> }))

  const scroller = () => screen.getByRole('tablist').parentElement as HTMLElement
  const list = () => screen.getByTestId('project.tabs.list')
  const tab = (id: string) => screen.getByRole('tab', { name: id })
  /** Where a tab lies against the scroller: wholly in view, and clear of the fades. */
  const place = (id: string) => {
    const s = scroller().getBoundingClientRect()
    const t = tab(id).getBoundingClientRect()
    return { inView: t.left >= s.left && t.right <= s.right, clearOfFades: t.left >= s.left + PAD && t.right <= s.right - PAD }
  }
  const marks = () => [list().hasAttribute('data-more-start'), list().hasAttribute('data-more-end')]
  const userScrolls = (to: number) =>
    act(() => {
      scroller().scrollLeft = to
      fireEvent.scroll(scroller())
    })

  it('followSelected (default): loaded on the last of many link tabs, the row alone scrolls it into view; the page and focus never move', () => {
    const page = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const into = vi.fn()
    Element.prototype.scrollIntoView = into
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="settings" testId="project.tabs" />)
    // The instrument sees a row that really overflows: 11 tabs of 100 px in 250 px.
    expect(maxScroll(scroller())).toBe(850)
    expect(scroller().scrollLeft).toBe(850)
    expect(place('settings').inView).toBe(true)
    expect(document.activeElement).toBe(document.body)
    expect(into).not.toHaveBeenCalled()
    expect(page).not.toHaveBeenCalled()
  })

  it('on load the selected tab is centred as far as the row allows', () => {
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="budget" testId="project.tabs" />)
    // budget spans 400..500; centred in 250 px is scrollLeft 325.
    expect(scroller().scrollLeft).toBe(325)
  })

  it("a new selectedKey (the router, the app) moves the row only as far as needed, stopping a fade's width in from the edge", () => {
    const { rerender } = render(<Tabs label="Project views" tabs={linkTabs} selectedKey="overview" testId="project.tabs" />)
    expect(scroller().scrollLeft).toBe(0)
    rerender(<Tabs label="Project views" tabs={linkTabs} selectedKey="drawings" testId="project.tabs" />)
    // drawings spans 300..400: its end comes to 250 - 44, so scrollLeft 194.
    expect(scroller().scrollLeft).toBe(194)
    expect(place('drawings').clearOfFades).toBe(true)
  })

  it('button tabs follow too: defaultSelectedKey on load, and an arrow key that selects a tab past the fade; Home and End unchanged', async () => {
    const user = setupUser()
    render(<Tabs label="Report views" tabs={buttonTabs} defaultSelectedKey="schedule" testId="project.tabs" />)
    // schedule spans 500..600: centred, scrollLeft 425.
    expect(scroller().scrollLeft).toBe(425)
    await user.tab()
    expect(tab('schedule')).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(tab('contracts')).toHaveAttribute('aria-selected', 'true')
    expect(tab('contracts')).toHaveFocus()
    expect(place('contracts').clearOfFades).toBe(true)
    await user.keyboard('{End}')
    expect(tab('settings')).toHaveAttribute('aria-selected', 'true')
    expect(place('settings').inView).toBe(true)
    await user.keyboard('{Home}')
    expect(tab('overview')).toHaveAttribute('aria-selected', 'true')
    expect(scroller().scrollLeft).toBe(0)
  })

  it('pressing the selected tab after scrolling it under a fade brings it back clear of the fade', async () => {
    const user = setupUser()
    render(<Tabs label="Report views" tabs={buttonTabs} defaultSelectedKey="overview" testId="project.tabs" />)
    userScrolls(60)
    await user.click(tab('overview'))
    expect(scroller().scrollLeft).toBe(0)
  })

  it('a width change follows again (centred), unless the user has scrolled the row since', () => {
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="budget" testId="project.tabs" />)
    resize(ROW)
    resize(400)
    // budget 400..500 centred in 400 px: scrollLeft 250.
    expect(scroller().scrollLeft).toBe(250)
    userScrolls(0)
    resize(300)
    expect(scroller().scrollLeft).toBe(0)
  })

  it('a late layout that widens the tabs (a webfont swapping in after fonts.ready) follows again, unless the user has scrolled since', () => {
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="settings" testId="project.tabs" />)
    resize(ROW)
    expect(scroller().scrollLeft).toBe(850)
    // Every tab widens to 120 px: Settings now spans 1200..1320 and the row can scroll to 1070.
    tabWidth = 120
    resize(ROW)
    expect(scroller().scrollLeft).toBe(1070)
    expect(place('settings').inView).toBe(true)
    userScrolls(0)
    tabWidth = 130
    resize(ROW)
    expect(scroller().scrollLeft).toBe(0)
  })

  it('follows again once the webfonts have loaded, unless the user has scrolled meanwhile', async () => {
    let loaded: () => void = () => undefined
    const ready = new Promise<void>((done) => {
      loaded = done
    })
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } })
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="budget" testId="project.tabs" />)
    // The row first has a size.
    resize(ROW)
    expect(scroller().scrollLeft).toBe(325)
    // A late layout (the fonts swapping in) leaves the row somewhere else; the follow is not the user's scroll.
    scrolls.set(scroller(), 0)
    await act(async () => {
      loaded()
      await ready
    })
    expect(scroller().scrollLeft).toBe(325)
  })

  it('right to left: the follow gives a negative scrollLeft, the selected tab in view and the start (on the right) marked', () => {
    render(
      <div dir="rtl">
        <Tabs label="Project views" tabs={linkTabs} selectedKey="settings" testId="project.tabs" />
      </div>,
    )
    expect(scroller().scrollLeft).toBe(-850)
    expect(place('settings').inView).toBe(true)
    expect(marks()).toEqual([true, false])
  })

  it.each([true, false])('a tab nearly as wide as the row is shown whole when it takes focus (followSelected %s)', (followSelected) => {
    // 230 px fits the 250 px row but not between its two fades (162 px). Firefox then lines its end up with the far
    // fade as it takes focus, which cuts its start, and the focus ring with it.
    tabWidth = 230
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="files" followSelected={followSelected} testId="project.tabs" />)
    userScrolls(3 * tabWidth - (ROW - PAD))
    expect(place('files').inView).toBe(false)
    act(() => tab('files').focus())
    expect(place('files').inView).toBe(true)
    expect(document.activeElement).toBe(tab('files'))
  })

  it("followSelected={false} keeps today's Tabs: the row stays at its start", () => {
    const { rerender } = render(
      <Tabs
        label="Project views"
        tabs={linkTabs}
        selectedKey="settings"
        followSelected={false}
        testId="project.tabs"
      />,
    )
    expect(scroller().scrollLeft).toBe(0)
    rerender(
      <Tabs
        label="Project views"
        tabs={linkTabs}
        selectedKey="reports"
        followSelected={false}
        testId="project.tabs"
      />,
    )
    expect(scroller().scrollLeft).toBe(0)
  })

  it('edgeFade (default): data-more-start / data-more-end on the list part match the hidden ends at the start, middle and end', () => {
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="overview" testId="project.tabs" />)
    expect(marks()).toEqual([false, true])
    userScrolls(400)
    expect(marks()).toEqual([true, true])
    userScrolls(850)
    expect(marks()).toEqual([true, false])
  })

  it("an end is marked only while its tab is hidden by more than the tab's own inline padding", () => {
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="overview" testId="project.tabs" />)
    userScrolls(TAB_PAD)
    expect(marks()).toEqual([false, true])
    userScrolls(TAB_PAD + 1)
    expect(marks()).toEqual([true, true])
  })

  it('no mark when every tab fits, and none with edgeFade={false}; passes axe with the marks set', async () => {
    const { unmount } = render(<Tabs label="Project views" tabs={linkTabs.slice(0, 2)} selectedKey="overview" testId="project.tabs" />)
    expect(marks()).toEqual([false, false])
    unmount()
    const { unmount: gone } = render(
      <Tabs
        label="Project views"
        tabs={linkTabs}
        selectedKey="budget"
        edgeFade={false}
        testId="project.tabs"
      />,
    )
    expect(marks()).toEqual([false, false])
    gone()
    render(<Tabs label="Project views" tabs={linkTabs} selectedKey="budget" testId="project.tabs" />)
    expect(marks()).toEqual([true, true])
    await expectNoAxeViolations()
  })
})

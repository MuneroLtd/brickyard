// Disclosure and DisclosureGroup behaviour. jsdom has no layout: foldBelow is driven by a stubbed
// ResizeObserver and a stubbed width (as Grid.test does), and "keeps its place" by stubbing the trigger's position.
import { act, render, screen } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tag } from '../Tag'
import { expectNoAxeViolations } from '../test/a11y'
import baseCss from '../styles/base.css?raw'
import { declared, focusVisibleOutline, styleRules } from '../test/css'
import { setupUser } from '../test-kit'
import { Disclosure, DisclosureGroup } from './Disclosure'

const REASON = 'this preset exports video without sound'

/** A ResizeObserver whose callbacks the test fires, and a width every element reports, so a crossing can be staged. */
function stageWidths(initial: number): { readonly resize: (width: number) => void } {
  let width = initial
  const callbacks = new Set<() => void>()
  class StagedResizeObserver {
    private readonly cb: () => void
    constructor(cb: () => void) {
      this.cb = cb
    }
    observe() {
      callbacks.add(this.cb)
    }
    unobserve() {
      callbacks.delete(this.cb)
    }
    disconnect() {
      callbacks.delete(this.cb)
    }
  }
  vi.stubGlobal('ResizeObserver', StagedResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: 100, width, height: 100, toJSON: () => ({}) }) as DOMRect,
  )
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width)
  return {
    resize(next: number) {
      width = next
      act(() => {
        for (const cb of [...callbacks]) cb()
      })
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function trigger(testId: string): HTMLElement {
  return screen.getByTestId(`${testId}.trigger`)
}

function panel(testId: string): HTMLElement {
  return screen.getByTestId(`${testId}.panel`)
}

describe('Disclosure', () => {
  it('section: a button in a heading that controls its panel; Enter and Space toggle and focus stays; open is data-expanded, never data-state; passes axe', async () => {
    const user = setupUser()
    render(
      <Disclosure title="Video" testId="export.video">
        <p>MP4, H.264, 1920 × 1080</p>
      </Disclosure>,
    )
    const root = screen.getByTestId('export.video')
    const button = screen.getByRole('button', { name: 'Video' })
    expect(button).toBe(trigger('export.video'))
    expect(screen.getByRole('heading', { level: 3, name: 'Video' })).toContainElement(button)
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveAttribute('aria-controls', panel('export.video').id)
    expect(panel('export.video')).toHaveAttribute('hidden', 'until-found')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(root).toHaveAttribute('data-variant', 'section')
    expect(root).not.toHaveAttribute('data-expanded')
    await expectNoAxeViolations()

    button.focus()
    await user.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(root).toHaveAttribute('data-expanded', 'true')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(panel('export.video')).not.toHaveAttribute('hidden')
    expect(screen.getByRole('group', { name: 'Video' })).toBe(panel('export.video'))
    expect(button).toHaveFocus()
    await user.keyboard(' ')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(root).not.toHaveAttribute('data-expanded')
    expect(button).toHaveFocus()
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    await expectNoAxeViolations()
  })

  it('headingLevel sets the heading of section and row (2, 3 or 4); inline has no heading, its button in the text flow', () => {
    render(
      <>
        <Disclosure title="Audio" headingLevel={2} testId="a.section">
          <p>AAC</p>
        </Disclosure>
        <Disclosure title="Main website" variant="row" headingLevel={4} testId="a.row">
          <p>Address</p>
        </Disclosure>
        <Disclosure title="Why these?" variant="inline" headingLevel={2} testId="a.inline">
          <p>They match words in the title.</p>
        </Disclosure>
      </>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Audio' })).toContainElement(trigger('a.section'))
    expect(screen.getByRole('heading', { level: 4, name: 'Main website' })).toContainElement(trigger('a.row'))
    expect(screen.queryByRole('heading', { name: 'Why these?' })).toBeNull()
    expect(trigger('a.inline').closest('h1, h2, h3, h4, h5, h6')).toBeNull()
    expect(screen.getByTestId('a.row')).toHaveAttribute('data-variant', 'row')
    expect(screen.getByTestId('a.inline')).toHaveAttribute('data-variant', 'inline')
  })

  it('the summary sits outside the button and is read after the name, through aria-describedby; it takes text and Tags', async () => {
    render(
      <Disclosure
        title="Main website"
        variant="row"
        summary={
          <>
            <Tag tone="success">On</Tag> Sent 14 Dec 2026
          </>
        }
        testId="export.site"
      >
        <p>Address</p>
      </Disclosure>,
    )
    const button = trigger('export.site')
    const summary = screen.getByTestId('export.site.summary')
    expect(button).not.toContainElement(summary)
    expect(button).toHaveAccessibleName('Main website')
    expect(button.getAttribute('aria-describedby')?.split(' ')).toContain(summary.id)
    expect(button).toHaveAccessibleDescription('On Sent 14 Dec 2026')
    await expectNoAxeViolations()
  })

  it('controlled: isExpanded decides, every press goes to onExpandedChange', async () => {
    const user = setupUser()
    const onExpandedChange = vi.fn()
    const { rerender } = render(
      <Disclosure title="Video" isExpanded={false} onExpandedChange={onExpandedChange} testId="c.video">
        <p>MP4</p>
      </Disclosure>,
    )
    await user.click(trigger('c.video'))
    expect(onExpandedChange).toHaveBeenLastCalledWith(true)
    expect(trigger('c.video')).toHaveAttribute('aria-expanded', 'false')
    rerender(
      <Disclosure title="Video" isExpanded onExpandedChange={onExpandedChange} testId="c.video">
        <p>MP4</p>
      </Disclosure>,
    )
    expect(trigger('c.video')).toHaveAttribute('aria-expanded', 'true')
    await user.click(trigger('c.video'))
    expect(onExpandedChange).toHaveBeenLastCalledWith(false)
  })

  it('defaultExpanded opens it at first; find in page (beforematch) opens a closed panel and tells a controlled one', () => {
    const onExpandedChange = vi.fn()
    render(
      <>
        <Disclosure title="Video" defaultExpanded testId="f.video">
          <p>MP4</p>
        </Disclosure>
        <Disclosure title="Audio" testId="f.audio">
          <p>AAC keyframe</p>
        </Disclosure>
        <Disclosure title="Subtitles" isExpanded={false} onExpandedChange={onExpandedChange} testId="f.subs">
          <p>Burned in</p>
        </Disclosure>
      </>,
    )
    expect(trigger('f.video')).toHaveAttribute('aria-expanded', 'true')
    act(() => {
      panel('f.audio').dispatchEvent(new Event('beforematch'))
    })
    expect(trigger('f.audio')).toHaveAttribute('aria-expanded', 'true')
    act(() => {
      panel('f.subs').dispatchEvent(new Event('beforematch'))
    })
    expect(onExpandedChange).toHaveBeenCalledWith(true)
  })

  it('a panel the app closes while focus is inside it hands focus to its trigger', () => {
    const { rerender } = render(
      <Disclosure title="Advanced" isExpanded testId="p.adv">
        <button type="button">Reset to defaults</button>
      </Disclosure>,
    )
    screen.getByRole('button', { name: 'Reset to defaults' }).focus()
    rerender(
      <Disclosure title="Advanced" isExpanded={false} testId="p.adv">
        <button type="button">Reset to defaults</button>
      </Disclosure>,
    )
    expect(trigger('p.adv')).toHaveFocus()
  })

  describe('disabled (a reason given)', () => {
    it('keeps its tab stop with aria-disabled, keeps its summary, and its reason after "Not available:" is read by aria-describedby; data-state disabled', async () => {
      const user = setupUser()
      render(
        <>
          <Disclosure title="Video" testId="d.video">
            <p>MP4</p>
          </Disclosure>
          <Disclosure title="Audio" summary="AAC · normalised to −16 LUFS" reason={REASON} testId="d.audio">
            <p>AAC</p>
          </Disclosure>
        </>,
      )
      const button = trigger('d.audio')
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).not.toBeDisabled()
      expect(screen.getByTestId('d.audio')).toHaveAttribute('data-state', 'disabled')
      const reason = screen.getByTestId('d.audio.reason')
      expect(reason).toHaveTextContent(`Not available: ${REASON}`)
      expect(screen.getByTestId('d.audio.summary')).toHaveTextContent('AAC · normalised to −16 LUFS')
      expect(button.getAttribute('aria-describedby')?.split(' ')).toEqual([screen.getByTestId('d.audio.summary').id, reason.id])
      expect(button).toHaveAccessibleDescription(`AAC · normalised to −16 LUFS Not available: ${REASON}`)
      trigger('d.video').focus()
      await user.tab()
      expect(button).toHaveFocus()
      await expectNoAxeViolations()
    })

    it('a press, Enter or Space opens nothing, turns the reason line to ink (data-refused) and says it in a polite live region', async () => {
      const user = setupUser()
      const onExpandedChange = vi.fn()
      render(
        <Disclosure title="Audio" reason={REASON} onExpandedChange={onExpandedChange} testId="d.audio">
          <p>AAC</p>
        </Disclosure>,
      )
      const button = trigger('d.audio')
      const reason = screen.getByTestId('d.audio.reason')
      const live = screen.getByRole('status')
      expect(live).toHaveAttribute('aria-live', 'polite')
      expect(live).toBeEmptyDOMElement()
      expect(reason).not.toHaveAttribute('data-refused')
      await user.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(reason).toHaveAttribute('data-refused')
      expect(live).toHaveTextContent(`Audio: Not available: ${REASON}`)
      const first = live.firstElementChild
      button.focus()
      await user.keyboard('{Enter}')
      expect(live.firstElementChild).not.toBe(first)
      await user.keyboard(' ')
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(panel('d.audio')).toHaveAttribute('hidden')
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('its closed panel is plain hidden, never until-found, so find in page cannot open it', () => {
      render(
        <Disclosure title="Audio" reason={REASON} testId="d.audio">
          <p>AAC keyframe</p>
        </Disclosure>,
      )
      expect(panel('d.audio')).toHaveAttribute('hidden', '')
      act(() => {
        panel('d.audio').dispatchEvent(new Event('beforematch'))
      })
      expect(trigger('d.audio')).toHaveAttribute('aria-expanded', 'false')
      expect(panel('d.audio')).toHaveAttribute('hidden', '')
    })

    it('the reason met: the same trigger, enabled, its panel until-found again', async () => {
      const user = setupUser()
      const { rerender } = render(
        <Disclosure title="Audio" reason={REASON} testId="d.audio">
          <p>AAC</p>
        </Disclosure>,
      )
      const button = trigger('d.audio')
      rerender(
        <Disclosure title="Audio" testId="d.audio">
          <p>AAC</p>
        </Disclosure>,
      )
      expect(trigger('d.audio')).toBe(button)
      expect(button).not.toHaveAttribute('aria-disabled')
      expect(screen.queryByTestId('d.audio.reason')).toBeNull()
      expect(panel('d.audio')).toHaveAttribute('hidden', 'until-found')
      await user.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('foldBelow', () => {
    function Folding({ foldBelow, children }: { readonly foldBelow: 'medium' | 'expanded'; readonly children?: ReactNode }) {
      return (
        <Disclosure title="Advanced" foldBelow={foldBelow} testId="fold.adv">
          {children ?? <p>Two-pass encoding</p>}
        </Disclosure>
      )
    }

    it('closed under its class and open from it, measured on its own width, aria-expanded matching (medium 600, expanded 840)', () => {
      const stage = stageWidths(599)
      render(<Folding foldBelow="medium" />)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      stage.resize(600)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByTestId('fold.adv')).toHaveAttribute('data-expanded', 'true')
      stage.resize(390)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
    })

    it('expanded: open from 840, closed at 839', () => {
      const stage = stageWidths(840)
      render(<Folding foldBelow="expanded" />)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      stage.resize(700)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
    })

    it('once wide, it reads as narrow again only 24 px under the class start, so its own scrollbar never toggles it back', () => {
      const stage = stageWidths(610)
      render(<Folding foldBelow="medium" />)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      // Opening it adds a 15 px scrollbar to its column: 610 to 595. Still open.
      stage.resize(595)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      stage.resize(577)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      stage.resize(575)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      // Narrow, it reads as wide again only at the class start.
      stage.resize(599)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      stage.resize(600)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
    })

    it('after the reader presses, their choice holds across later crossings', async () => {
      const user = setupUser()
      const stage = stageWidths(520)
      render(<Folding foldBelow="medium" />)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      await user.click(trigger('fold.adv'))
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      stage.resize(610)
      stage.resize(520)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
      await user.click(trigger('fold.adv'))
      stage.resize(610)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
    })

    it('controlled: each crossing calls onExpandedChange with the class state, and the app decides', () => {
      const stage = stageWidths(390)
      const calls: boolean[] = []
      function App() {
        const [open, setOpen] = useState(true)
        return (
          <Disclosure
            title="Advanced"
            foldBelow="medium"
            isExpanded={open}
            onExpandedChange={(next: boolean) => {
              calls.push(next)
              setOpen(next)
            }}
            testId="fold.adv"
          >
            <p>Two-pass encoding</p>
          </Disclosure>
        )
      }
      render(<App />)
      // The first measurement is narrow: the app is told, and closes it.
      expect(calls).toEqual([false])
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      stage.resize(900)
      expect(calls).toEqual([false, true])
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'true')
    })

    it('a fold that closes the panel while focus is inside it hands focus to the trigger', () => {
      const stage = stageWidths(700)
      render(
        <Folding foldBelow="medium">
          <button type="button">Reset to defaults</button>
        </Folding>,
      )
      screen.getByRole('button', { name: 'Reset to defaults' }).focus()
      stage.resize(390)
      expect(trigger('fold.adv')).toHaveAttribute('aria-expanded', 'false')
      expect(trigger('fold.adv')).toHaveFocus()
    })
  })
})

describe('DisclosureGroup', () => {
  function Rows({ allowsMultipleExpanded }: { readonly allowsMultipleExpanded?: boolean }) {
    return (
      <DisclosureGroup allowsMultipleExpanded={allowsMultipleExpanded} testId="export.destinations">
        <Disclosure id="site" title="Main website" variant="row" testId="export.site">
          <p>Address</p>
        </Disclosure>
        <Disclosure id="feed" title="Partner feed" variant="row" testId="export.feed">
          <p>Feed URL</p>
        </Disclosure>
      </DisclosureGroup>
    )
  }

  it('opens several at once by default, and adds no role of its own; passes axe', async () => {
    const user = setupUser()
    render(<Rows />)
    await user.click(trigger('export.site'))
    await user.click(trigger('export.feed'))
    expect(trigger('export.site')).toHaveAttribute('aria-expanded', 'true')
    expect(trigger('export.feed')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('export.destinations')).not.toHaveAttribute('role')
    await expectNoAxeViolations()
  })

  it('allowsMultipleExpanded={false}: opening one closes the other', async () => {
    const user = setupUser()
    render(<Rows allowsMultipleExpanded={false} />)
    await user.click(trigger('export.site'))
    await user.click(trigger('export.feed'))
    expect(trigger('export.site')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('export.feed')).toHaveAttribute('aria-expanded', 'true')
  })

  it('expandedKeys and defaultExpandedKeys decide which members are open, by their ids', () => {
    render(
      <DisclosureGroup defaultExpandedKeys={['feed']} testId="export.destinations">
        <Disclosure id="site" title="Main website" variant="row" testId="export.site">
          <p>Address</p>
        </Disclosure>
        <Disclosure id="feed" title="Partner feed" variant="row" testId="export.feed">
          <p>Feed URL</p>
        </Disclosure>
      </DisclosureGroup>,
    )
    expect(trigger('export.site')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('export.feed')).toHaveAttribute('aria-expanded', 'true')
  })

  it('in a one-open group the pressed trigger keeps its place: its own scroll container scrolls by what closed above it', async () => {
    const user = setupUser()
    render(
      <div data-testid="pane" style={{ overflowY: 'auto' }}>
        <Rows allowsMultipleExpanded={false} />
      </div>,
    )
    const pane = screen.getByTestId('pane')
    // jsdom has no layout: the pane can scroll, and the lower trigger sits 120 px higher while the upper panel is closed.
    Object.defineProperty(pane, 'scrollHeight', { configurable: true, value: 2000 })
    Object.defineProperty(pane, 'clientHeight', { configurable: true, value: 500 })
    const scrollBy = vi.fn()
    pane.scrollBy = scrollBy as unknown as typeof pane.scrollBy
    const upperPanel = panel('export.site')
    const lower = trigger('export.feed')
    vi.spyOn(lower, 'getBoundingClientRect').mockImplementation(() => {
      const top = upperPanel.hasAttribute('hidden') ? 300 : 420
      return { x: 0, y: top, top, left: 0, right: 390, bottom: top + 44, width: 390, height: 44, toJSON: () => ({}) } as DOMRect
    })
    await user.click(trigger('export.site'))
    expect(scrollBy).not.toHaveBeenCalled()
    await user.click(lower)
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    expect(trigger('export.site')).toHaveAttribute('aria-expanded', 'false')
    expect(scrollBy).toHaveBeenCalledWith({ top: -120, behavior: 'instant' })
  })

  it('foldBelow, defaultExpanded and isExpanded on a member are unsupported: a development warning, and the group decides', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    stageWidths(900)
    render(
      <DisclosureGroup testId="export.destinations">
        <Disclosure id="site" title="Main website" variant="row" foldBelow="medium" defaultExpanded testId="export.site">
          <p>Address</p>
        </Disclosure>
      </DisclosureGroup>,
    )
    expect(trigger('export.site')).toHaveAttribute('aria-expanded', 'false')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Disclosure "Main website": foldBelow, defaultExpanded and isExpanded have no effect inside a DisclosureGroup'))
  })
})

describe('Disclosure styles', () => {
  it('the panel sets no display, so a closed panel draws nothing in every engine; printed, every panel shows and the chevrons go', () => {
    render(
      <Disclosure title="Video" testId="s.video">
        <p>MP4</p>
      </Disclosure>,
    )
    const onScreen = styleRules().filter((r) => r.selectorText.includes('by-Disclosure-') && (r.parentRule as CSSMediaRule | null)?.conditionText !== 'print')
    expect(onScreen.filter((r) => r.selectorText.includes('panel')).length, 'the instrument sees the panel rules').toBeGreaterThan(0)
    expect(onScreen.filter((r) => r.style.getPropertyValue('display') !== '' && panel('s.video').matches(r.selectorText)).map((r) => r.selectorText)).toEqual([])
    const print = styleRules().filter((r) => r.selectorText.includes('by-Disclosure-') && (r.parentRule as CSSMediaRule | null)?.conditionText === 'print')
    expect(print.some((r) => r.selectorText.includes('panel') && r.style.getPropertyValue('display') === 'block')).toBe(true)
    expect(print.some((r) => r.selectorText.includes('chevron') && r.style.getPropertyValue('display') === 'none')).toBe(true)
  })

  it('motion only through the --motion-* tokens, on transform and opacity', () => {
    render(
      <Disclosure title="Video" defaultExpanded testId="s.video">
        <p>MP4</p>
      </Disclosure>,
    )
    const moving = styleRules().filter((r) => r.selectorText.includes('by-Disclosure-') && (r.style.getPropertyValue('transition') || r.style.getPropertyValue('animation')))
    expect(moving.length).toBeGreaterThan(0)
    for (const r of moving) {
      const value = r.style.getPropertyValue('transition') || r.style.getPropertyValue('animation')
      expect(value, r.selectorText).toMatch(/var\(--motion-/)
      expect(value, r.selectorText).not.toMatch(/height|width|margin|padding/)
    }
  })

  it('the root is its own size container', () => {
    render(
      <Disclosure title="Video" testId="s.video">
        <p>MP4</p>
      </Disclosure>,
    )
    expect(declared(screen.getByTestId('s.video'), 'Disclosure', 'container-type')).toContain('inline-size')
  })

  // A size container is as wide as if it were empty, so in a shrink-to-fit parent (justify-items: start) it
  // was 0 px wide; it takes its width from its context.
  it('the root fills its container: inline-size 100%, in every variant', () => {
    render(
      <>
        <Disclosure title="Video" testId="s.section"><p>MP4</p></Disclosure>
        <Disclosure variant="row" title="Site" testId="s.row"><p>Videos</p></Disclosure>
        <Disclosure variant="inline" title="Why these?" testId="s.inline"><p>Because.</p></Disclosure>
      </>,
    )
    for (const id of ['s.section', 's.row', 's.inline']) expect(declared(screen.getByTestId(id), 'Disclosure', 'inline-size').at(-1), id).toBe('100%')
  })

  // The group is no container, but its Disclosures fill it, so sized to fit it took their empty width and
  // every name wrapped a letter to a line; it fills its own parent too.
  it('a DisclosureGroup fills its container: inline-size 100%', () => {
    render(
      <DisclosureGroup testId="s.group">
        <Disclosure id="a" title="Video"><p>MP4</p></Disclosure>
        <Disclosure id="b" title="Audio"><p>AAC</p></Disclosure>
      </DisclosureGroup>,
    )
    expect(declared(screen.getByTestId('s.group'), 'Disclosure', 'inline-size').at(-1)).toBe('100%')
  })

  // After Tab and then a pointer press the browser still matches :focus-visible (a press that moves no focus
  // keeps it, Selectors 4 §9.4), while React Aria drops data-focus-visible on pointerdown. The trigger draws nothing
  // then, in every variant and disabled; a key press brings the ring back.
  it.each([
    ['section', <Disclosure title="Video" summary="MP4" testId="f.x"><p>MP4</p></Disclosure>],
    ['section, disabled', <Disclosure title="Audio" reason={REASON} testId="f.x"><p>AAC</p></Disclosure>],
    ['row', <Disclosure title="Main website" variant="row" testId="f.x"><p>Videos</p></Disclosure>],
    ['inline', <Disclosure title="Why these?" variant="inline" testId="f.x"><p>Because</p></Disclosure>],
  ] as const)('%s: no outline on the trigger after a pointer press; the next key brings the ring back', async (variant, node) => {
    const user = setupUser()
    render(node)
    const button = trigger('f.x')
    // The library rule keys on React Aria's own marker; the test fails if an upgrade drops it.
    expect(button).toHaveAttribute('data-rac')
    await user.click(button)
    expect(button).toHaveFocus()
    expect(button).not.toHaveAttribute('data-focus-visible')
    const screenOnly = () => false
    expect(focusVisibleOutline(button, 'Disclosure', baseCss, screenOnly), variant).toBe('none')
    await user.keyboard('{ArrowLeft}')
    expect(button).toHaveAttribute('data-focus-visible')
    if (variant === 'inline') expect(focusVisibleOutline(button, 'Disclosure', baseCss, screenOnly)).toBe('var(--focus-width) solid var(--focus)')
    else {
      // Section and row draw the ring on the whole head (the trigger's ::after), not on the button's own box. It is
      // inset, so it is one pixel wider than the theme's ring: a 2 px inset ring falls short of 2.4.13's area,
      // and its offset keeps all of it inside the head.
      expect(focusVisibleOutline(button, 'Disclosure', baseCss, screenOnly)).toBe('none')
      const ring = styleRules().filter((r) => r.selectorText.includes('by-Disclosure-trigger[data-focus-visible]::after') && r.style.getPropertyValue('outline') !== '')
      expect(ring.map((r) => [r.style.getPropertyValue('outline'), r.style.getPropertyValue('outline-offset')])).toEqual([
        ['calc(var(--focus-width) + 1px) solid var(--focus)', 'calc(-1 * (var(--focus-width) + 1px))'],
      ])
    }
  })
})

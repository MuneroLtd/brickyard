import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import baseCss from '../styles/base.css?raw'
import { declared, focusVisibleOutline } from '../test/css'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { type Chapter, ChapterList } from './ChapterList'

const STILL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#2f6f8f"/></svg>')

const CHAPTERS: readonly Chapter[] = [
  { id: 'shot-1', label: 'Cold open', start: 0, end: 41, thumbnail: STILL, markers: [{ label: 'retake', tone: 'warning' }, { label: 'note', tone: 'info' }] },
  { id: 'shot-2', label: 'Title card', start: 41, end: 53, thumbnail: STILL, markers: [{ label: 'approved', tone: 'success' }] },
  { id: 'shot-3', label: 'Rooftop chase', start: 53, end: 117, thumbnail: STILL },
  { id: 'shot-4', label: 'Rain begins', start: 117, end: 152 },
  { id: 'shot-5', label: 'End credits', start: 3590, end: 3700 },
]

// jsdom's name computation (dom-accessibility-api) trims every element's text, so the spaces inside the hidden
// separators are lost there though a browser reads them ("0:41 to 0:53"); names are compared without whitespace here,
// and with it in a real browser (tests/visual/chapter-list.spec.ts).
const named = (expected: string) => (name: string) => name.replace(/\s+/g, '') === expected.replace(/\s+/g, '')

const focusedKey = () => document.activeElement?.closest('[role="option"]')?.getAttribute('data-key')
const option = (key: string) => {
  const found = document.querySelector(`[role="option"][data-key="${key}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`no option ${key}`)
  return found
}

describe('ChapterList keys', () => {
  it('Right/Left move focus, Home/End jump, typeahead finds a label; arrows never call onSelect', async () => {
    const user = setupUser()
    const onSelect = vi.fn()
    render(<ChapterList chapters={CHAPTERS} currentId="shot-2" onSelect={onSelect} testId="review.chapters" />)
    await user.tab()
    expect(focusedKey()).toBe('shot-1')
    await user.keyboard('{ArrowRight}')
    expect(focusedKey()).toBe('shot-2')
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{ArrowLeft}')
    expect(focusedKey()).toBe('shot-2')
    await user.keyboard('{End}')
    expect(focusedKey()).toBe('shot-5')
    await user.keyboard('{Home}')
    expect(focusedKey()).toBe('shot-1')
    await user.keyboard('Ra')
    expect(focusedKey()).toBe('shot-4')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('Enter or a press calls onSelect once with the chapter id, the current chapter included', async () => {
    const user = setupUser()
    const onSelect = vi.fn()
    render(<ChapterList chapters={CHAPTERS} currentId="shot-2" onSelect={onSelect} />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenLastCalledWith('shot-2')
    await user.click(option('shot-3'))
    expect(onSelect).toHaveBeenCalledTimes(2)
    expect(onSelect).toHaveBeenLastCalledWith('shot-3')
  })

  it('right to left: Left moves to the next chapter, Right back', async () => {
    const user = setupUser()
    render(
      <BrickyardProvider locale="ar">
        <ChapterList chapters={CHAPTERS} onSelect={() => undefined} />
      </BrickyardProvider>,
    )
    await user.tab()
    expect(focusedKey()).toBe('shot-1')
    await user.keyboard('{ArrowLeft}')
    expect(focusedKey()).toBe('shot-2')
    await user.keyboard('{ArrowRight}')
    expect(focusedKey()).toBe('shot-1')
  })
})

describe('ChapterList current chapter', () => {
  let scrollTo: ReturnType<typeof vi.fn>
  const hadScrollTo = Object.prototype.hasOwnProperty.call(Element.prototype, 'scrollTo')
  const before = (Element.prototype as { scrollTo?: unknown }).scrollTo
  beforeEach(() => {
    // jsdom does no layout and cannot scroll: record what the strip asks for.
    scrollTo = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollTo', { configurable: true, writable: true, value: scrollTo })
  })
  afterEach(() => {
    if (hadScrollTo) Object.defineProperty(Element.prototype, 'scrollTo', { configurable: true, writable: true, value: before })
    else delete (Element.prototype as { scrollTo?: unknown }).scrollTo
  })
  const strip = () => screen.getByTestId('review.chapters.list').parentElement

  it('exactly one aria-current, and its accessible name says current', () => {
    render(<ChapterList chapters={CHAPTERS} currentId="shot-2" testId="review.chapters" />)
    const current = document.querySelectorAll('[aria-current]')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveAttribute('aria-current', 'true')
    expect(current[0]).toHaveAttribute('data-key', 'shot-2')
    expect(screen.getAllByRole('option', { name: /current/ })).toEqual([current[0]])
  })

  it('a new currentId moves aria-current and never moves focus', async () => {
    const user = setupUser()
    const { rerender } = render(<ChapterList chapters={CHAPTERS} currentId="shot-2" followCurrent />)
    await user.tab()
    expect(focusedKey()).toBe('shot-1')
    rerender(<ChapterList chapters={CHAPTERS} currentId="shot-4" followCurrent />)
    expect(option('shot-4')).toHaveAttribute('aria-current', 'true')
    expect(option('shot-2')).not.toHaveAttribute('aria-current')
    expect(focusedKey()).toBe('shot-1')
  })

  it('followCurrent scrolls the strip (smoothly) when the current chapter changes; without it nothing scrolls', () => {
    const { rerender } = render(<ChapterList chapters={CHAPTERS} currentId="shot-1" testId="review.chapters" />)
    rerender(<ChapterList chapters={CHAPTERS} currentId="shot-3" testId="review.chapters" />)
    expect(scrollTo).not.toHaveBeenCalled()
    rerender(<ChapterList chapters={CHAPTERS} currentId="shot-4" followCurrent testId="review.chapters" />)
    expect(scrollTo).toHaveBeenCalled()
    expect(scrollTo.mock.contexts.at(-1)).toBe(strip())
    expect(scrollTo.mock.calls.at(-1)?.[0]).toMatchObject({ behavior: 'smooth' })
  })

  it('followCurrent pauses while focus or the pointer is in the strip, and catches up when they leave', async () => {
    const user = setupUser()
    const { rerender } = render(
      <>
        <button type="button">Play</button>
        <ChapterList chapters={CHAPTERS} currentId="shot-1" followCurrent testId="review.chapters" />
      </>,
    )
    const at = (id: string) => (
      <>
        <button type="button">Play</button>
        <ChapterList chapters={CHAPTERS} currentId={id} followCurrent testId="review.chapters" />
      </>
    )
    await user.tab()
    await user.tab()
    expect(focusedKey()).toBe('shot-1')
    scrollTo.mockClear()
    rerender(at('shot-3'))
    expect(scrollTo).not.toHaveBeenCalled()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    scrollTo.mockClear()
    const list = screen.getByTestId('review.chapters.list')
    act(() => {
      fireEvent.pointerEnter(list)
    })
    rerender(at('shot-4'))
    expect(scrollTo).not.toHaveBeenCalled()
    act(() => {
      fireEvent.pointerLeave(list)
    })
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the strip jumps (behavior auto)', () => {
    const { rerender } = render(
      <BrickyardProvider reduceMotion>
        <ChapterList chapters={CHAPTERS} currentId="shot-1" followCurrent testId="review.chapters" />
      </BrickyardProvider>,
    )
    rerender(
      <BrickyardProvider reduceMotion>
        <ChapterList chapters={CHAPTERS} currentId="shot-4" followCurrent testId="review.chapters" />
      </BrickyardProvider>,
    )
    expect(scrollTo.mock.calls.at(-1)?.[0]).toMatchObject({ behavior: 'auto' })
  })
})

describe('ChapterList names', () => {
  it('a named listbox; each option named by its label, current, times and markers; thumbnails alt=""; axe clean', async () => {
    render(<ChapterList chapters={CHAPTERS} currentId="shot-2" onSelect={() => undefined} testId="review.chapters" />)
    expect(screen.getByRole('listbox', { name: 'Chapters' })).toHaveAttribute('aria-orientation', 'horizontal')
    expect(screen.getByRole('option', { name: named('Cold open, 0:00 to 0:41, markers: retake, note') })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: named('Title card, current, 0:41 to 0:53, markers: approved') })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: named('Rain begins, 1:57 to 2:32') })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: named('End credits, 59:50 to 1:01:40') })).toBeInTheDocument()
    const images = document.querySelectorAll('img')
    expect(images).toHaveLength(3)
    for (const img of images) expect(img).toHaveAttribute('alt', '')
    await expectNoAxeViolations()
  })

  it('the words it writes come from props (label, current, to, markers)', () => {
    render(<ChapterList chapters={CHAPTERS.slice(0, 2)} currentId="shot-2" label="الفصول" currentText="الحالي" toText="إلى" markersText="علامات" />)
    expect(screen.getByRole('listbox', { name: 'الفصول' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: named('Title card, الحالي, 0:41 إلى 0:53, علامات: approved') })).toBeInTheDocument()
  })
})

describe('ChapterList states', () => {
  it('idle: chapters, parts on the scheme, markers as Tags keyed by chapter', () => {
    render(<ChapterList chapters={CHAPTERS} currentId="shot-2" testId="review.chapters" />)
    const root = screen.getByTestId('review.chapters')
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('review.chapters.list')).toHaveAttribute('role', 'listbox')
    expect(screen.getByTestId('review.chapters.list')).not.toHaveAttribute('aria-busy')
    expect(screen.getAllByTestId('review.chapters.chapter').map((c) => c.getAttribute('data-key'))).toEqual(['shot-1', 'shot-2', 'shot-3', 'shot-4', 'shot-5'])
    const first = within(option('shot-1')).getAllByTestId('review.chapters.chapter.marker')
    expect(first.map((m) => m.textContent)).toEqual(['retake', 'note'])
    expect(first[0]).toHaveAttribute('data-tone', 'warning')
    expect(screen.queryByTestId('review.chapters.empty')).toBeNull()
    expect(screen.queryByTestId('review.chapters.loading')).toBeNull()
  })

  // The strip is a size container, as wide as if it were empty, so a shrink-to-fit parent (justify-items:
  // start) left it 0 px wide and every chapter 18 px (its padding and border); it takes its width from its context.
  it('the strip fills its container: an inline-size container with inline-size 100%', () => {
    render(<ChapterList chapters={CHAPTERS} testId="review.chapters" />)
    const strip = screen.getByTestId('review.chapters')
    expect(declared(strip, 'ChapterList', 'container-type').at(-1)).toBe('inline-size')
    expect(declared(strip, 'ChapterList', 'inline-size').at(-1)).toBe('100%')
  })

  // The list is as wide as all its chapters, so a ring on the listbox ran past the strip and the window. With
  // keyboard focus on the listbox itself (an empty list), the scroller draws the ring inside its own padding.
  it('the listbox\'s own ring is drawn on the scroller, inset into its padding, never on the list', async () => {
    const user = setupUser()
    render(<ChapterList chapters={[]} testId="review.chapters" />)
    await user.tab()
    const list = screen.getByTestId('review.chapters.list')
    expect(list).toHaveFocus()
    expect(list).toHaveAttribute('data-focus-visible')
    const scroller = list.parentElement!
    // What the list draws, its own rules over base.css's :focus-visible ring (the reset layer): nothing.
    expect(focusVisibleOutline(list, 'ChapterList', baseCss, () => false)).toBe('none')
    expect(declared(scroller, 'ChapterList', 'outline').at(-1)).toBe('var(--focus-width) solid var(--focus)')
    expect(declared(scroller, 'ChapterList', 'outline-offset').at(-1)).toBe('calc(-1 * var(--focus-width))')
    // The scroller's padding holds the ring and a gap: the ring is never covered by a chapter scrolled under it.
    expect(declared(scroller, 'ChapterList', 'padding').at(-1)).toBe('var(--strip-ring)')
    expect(declared(scroller, 'ChapterList', '--strip-ring').at(-1)).toBe('max(var(--space-1), var(--focus-width) + var(--focus-offset))')
  })

  it('empty: says so in words (a default the app can replace)', async () => {
    const { rerender } = render(<ChapterList chapters={[]} testId="review.chapters" />)
    expect(screen.getByTestId('review.chapters')).toHaveAttribute('data-state', 'empty')
    expect(screen.getByTestId('review.chapters.empty')).toHaveTextContent('No chapters yet.')
    expect(document.querySelector('[aria-current]')).toBeNull()
    await expectNoAxeViolations()
    rerender(<ChapterList chapters={[]} emptyText="No shots in this episode." testId="review.chapters" />)
    expect(screen.getByTestId('review.chapters.empty')).toHaveTextContent('No shots in this episode.')
  })

  it('loading: aria-busy on the list, skeleton chapters, words for assistive tech', async () => {
    const { rerender } = render(<ChapterList chapters={[]} isBusy testId="review.chapters" />)
    expect(screen.getByTestId('review.chapters')).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId('review.chapters.list')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('review.chapters.loading')).toHaveTextContent('Loading chapters…')
    expect(screen.queryByTestId('review.chapters.empty')).toBeNull()
    await expectNoAxeViolations()
    rerender(<ChapterList chapters={CHAPTERS} isBusy testId="review.chapters" />)
    expect(screen.getByTestId('review.chapters')).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId('review.chapters.list')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByTestId('review.chapters.chapter')).toHaveLength(5)
  })

  it('renders no data-testid without a testId', () => {
    render(<ChapterList chapters={CHAPTERS} currentId="shot-1" />)
    expect(document.querySelector('[data-testid]')).toBeNull()
  })

  it('a failed load: says what failed in place of the empty words, offers retry, and waits in place while it retries; passes axe', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    const show = (busy: boolean) => (<ChapterList chapters={[]} isBusy={busy} error={<LoadFailure title="The notes could not be loaded." onRetry={onRetry}>The server did not answer.</LoadFailure>} testId="test.l" />)
    const { rerender } = render(show(false))
    const root = screen.getByTestId('test.l')
    expect(root).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('test.l.error.title')).toHaveTextContent('The notes could not be loaded.')
    expect(screen.getByTestId('test.l.error.body')).toHaveTextContent('The server did not answer.')
    expect(screen.queryByTestId('test.l.empty')).toBeNull()
    const retry = screen.getByTestId('test.l.error.retry')
    await user.click(retry)
    expect(onRetry).toHaveBeenCalledTimes(1)
    rerender(show(true))
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId('test.l.error.retry')).toBe(retry)
    expect(retry).toHaveFocus()
    expect(retry).toHaveAttribute('data-pending')
    await expectNoAxeViolations()
  })

  it('a failed refresh keeps what is on screen, in the same elements, with the failure before it', () => {
    const show = (failed: boolean) => (<ChapterList chapters={[{ id: 'a', label: 'Intro', start: 0, end: 5 }]} error={failed ? <LoadFailure title="The notes could not be refreshed." /> : undefined} testId="test.l" />)
    const { rerender } = render(show(false))
    const kept = screen.getByRole('option')
    rerender(show(true))
    expect(screen.getByRole('option')).toBe(kept)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'error')
    const failure = screen.getByTestId('test.l.error')
    expect(failure.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

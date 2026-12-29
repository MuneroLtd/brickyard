// Avatar: a decorative mark, hidden from assistive tech, showing at most two graphemes of initials or, once
// loaded, a picture; data-state says which: idle, loading or error.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as pkg from '../index'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, declared } from '../test/css'
import { Avatar } from './Avatar'

const always = () => true
const PICTURE = 'https://example.test/harbour.png'

/** Makes every image report `complete` and `naturalWidth` as a browser does for one already settled at mount. */
function settledImages(naturalWidth: number) {
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(naturalWidth)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Avatar', () => {
  it('is decorative: aria-hidden, no role, no name, nothing focusable, out of the accessibility tree', async () => {
    const { container } = render(
      <p>
        <Avatar initials="MF" src={PICTURE} testId="people.avatar" /> Meadow Farm
      </p>,
    )
    const root = screen.getByTestId('people.avatar')
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root).not.toHaveAttribute('role')
    expect(root).not.toHaveAttribute('aria-label')
    expect(root.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
    // Nothing of the mark reaches the tree: the paragraph's only content is the name.
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByTestId('people.avatar.image')).toHaveAttribute('alt', '')
    expect(container.querySelector('p')).toHaveTextContent('MF Meadow Farm')
    await expectNoAxeViolations()
  })

  it('clamps the initials to two graphemes: a combining mark and an emoji sequence each count as one', () => {
    const cases: [string, string][] = [
      ['M', 'M'],
      ['TW', 'TW'],
      ['NJL', 'NJ'],
      ['E\u0301O\u0304', 'E\u0301O\u0304'],
      ['E\u0301O\u0304X', 'E\u0301O\u0304'],
      ['\u{1F469}\u{1F3FD}\u200D\u{1F527}', '\u{1F469}\u{1F3FD}\u200D\u{1F527}'],
      ['\u{1F469}\u{1F3FD}\u200D\u{1F527}AB', '\u{1F469}\u{1F3FD}\u200D\u{1F527}A'],
      ['  hl ', 'hl'],
    ]
    for (const [given, shown] of cases) {
      const { unmount } = render(<Avatar initials={given} testId="people.avatar" />)
      expect(screen.getByTestId("people.avatar.initials").textContent, JSON.stringify(given)).toBe(shown)
      unmount()
    }
  })

  it('reads only the start of a very long value, so its cost and the text in the page stay small', () => {
    const { rerender } = render(<Avatar initials={'é'.repeat(200_000)} testId="people.avatar" />)
    expect(screen.getByTestId('people.avatar.initials').textContent).toBe('éé')
    rerender(<Avatar initials={'a' + '\u0301'.repeat(200_000)} testId="people.avatar" />)
    expect(screen.getByTestId('people.avatar.initials').textContent?.length).toBeLessThanOrEqual(64)
  })

  it('asks for the picture without telling its host which page it is on', () => {
    render(<Avatar initials="HL" src={PICTURE} testId="people.avatar" />)
    expect(screen.getByTestId('people.avatar.image')).toHaveAttribute('referrerpolicy', 'no-referrer')
  })

  it('without src: idle, the initials and no image part', async () => {
    render(<Avatar initials="TW" testId="people.avatar" />)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId("people.avatar.initials")).toHaveTextContent('TW')
    expect(screen.queryByTestId("people.avatar.image")).toBeNull()
    await expectNoAxeViolations()
  })

  it('with src: alt="", hidden while it loads with the initials showing (loading), then shown once loaded (idle)', async () => {
    render(<Avatar initials="HL" src={PICTURE} testId="people.avatar" />)
    const root = screen.getByTestId("people.avatar")
    const image = screen.getByTestId("people.avatar.image")
    expect(image.tagName).toBe('IMG')
    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('src', PICTURE)
    expect(root).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId("people.avatar.initials")).toHaveTextContent('HL')
    expect(cascaded(image, 'Avatar', 'visibility', always)).toBe('hidden')
    fireEvent.load(image)
    expect(root).toHaveAttribute('data-state', 'idle')
    expect(cascaded(image, 'Avatar', 'visibility', always)).toBeUndefined()
    await expectNoAxeViolations()
  })

  it('an error keeps the initials and hides the picture (error)', () => {
    render(<Avatar initials="OK" src={PICTURE} testId="people.avatar" />)
    const image = screen.getByTestId("people.avatar.image")
    fireEvent.error(image)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId("people.avatar.initials")).toHaveTextContent('OK')
    expect(cascaded(image, 'Avatar', 'visibility', always)).toBe('hidden')
  })

  it('a picture that failed before hydration (complete, naturalWidth 0) gives error after mount', () => {
    settledImages(0)
    render(<Avatar initials="OK" src={PICTURE} testId="people.avatar" />)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'error')
  })

  it('a picture already loaded at mount (complete, naturalWidth > 0) is shown at once (idle)', () => {
    settledImages(64)
    render(<Avatar initials="HL" src={PICTURE} testId="people.avatar" />)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'idle')
  })

  it('a new src starts loading again, and an empty src counts as none', () => {
    const { rerender } = render(<Avatar initials="HL" src={PICTURE} testId="people.avatar" />)
    fireEvent.error(screen.getByTestId("people.avatar.image"))
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'error')
    rerender(<Avatar initials="HL" src="https://example.test/other.png" testId="people.avatar" />)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'loading')
    act(() => {
      fireEvent.load(screen.getByTestId("people.avatar.image"))
    })
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'idle')
    rerender(<Avatar initials="HL" src="" testId="people.avatar" />)
    expect(screen.getByTestId("people.avatar")).toHaveAttribute('data-state', 'idle')
    expect(screen.queryByTestId("people.avatar.image")).toBeNull()
  })

  it('draws its look: chip height and square, control radius, ink-muted on surface-raised with a hairline in border, the label type, no margin', () => {
    render(<Avatar initials="TW" testId="people.avatar" />)
    const root = screen.getByTestId("people.avatar")
    expect(declared(root, 'Avatar', 'inline-size')).toEqual(['var(--size-chip)'])
    expect(declared(root, 'Avatar', 'block-size')).toEqual(['var(--size-chip)'])
    expect(declared(root, 'Avatar', 'border-radius')).toEqual(['var(--radius-control)'])
    expect(cascaded(root, 'Avatar', 'color', always)).toBe('var(--ink-muted)')
    expect(cascaded(root, 'Avatar', 'background-color', always)).toBe('var(--surface-raised)')
    expect(declared(root, 'Avatar', 'border')).toEqual(['var(--border-width-1) solid var(--border)'])
    expect(declared(root, 'Avatar', 'font')).toEqual(['var(--type-label)'])
    expect(declared(root, 'Avatar', 'margin')).toEqual([])
    expect(declared(root, 'Avatar', 'margin-inline-end')).toEqual([])
    // The initials never grow past half the mark, so they still fit at 200% text size.
    expect(declared(screen.getByTestId("people.avatar.initials"), 'Avatar', 'font-size')).toEqual(['min(1em, calc(var(--size-chip) / 2))'])
  })

  it('is exported from the package index', () => {
    expect(pkg.Avatar).toBe(Avatar)
  })
})

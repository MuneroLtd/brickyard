import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { withWidth } from '../test/width'
import { Compare } from './Compare'

const FRAMES = {
  before: { src: '/sketch.png', alt: 'Storyboard sketch of shot 12: the boat leaving the pier' },
  after: { src: '/render.png', alt: 'Render of shot 12: the boat leaving the pier' },
}

describe('Compare', () => {
  it('two images named by their alts, Before and After visible by default; passes axe', async () => {
    render(<Compare {...FRAMES} testId="review.compare" />)
    expect(screen.getByRole('img', { name: FRAMES.before.alt })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: FRAMES.after.alt })).toBeInTheDocument()
    expect(screen.getByTestId('review.compare.before.caption')).toHaveTextContent('Before')
    expect(screen.getByTestId('review.compare.after.caption')).toHaveTextContent('After')
    expect(screen.getByText('Before')).toBeVisible()
    expect(screen.getByText('After')).toBeVisible()
    await expectNoAxeViolations()
  })

  it("labels are props, each its frame's figcaption, with that frame's picture (a browser names the figure by it: tests/visual/compare.spec.ts)", () => {
    render(<Compare {...FRAMES} beforeLabel="Reference" afterLabel="Render" testId="review.compare" />)
    const frame = (label: string) => screen.getByText(label).closest('figure')
    expect(screen.getByText('Reference').tagName).toBe('FIGCAPTION')
    expect(frame('Reference')).toContainElement(screen.getByRole('img', { name: FRAMES.before.alt }))
    expect(frame('Render')).toContainElement(screen.getByRole('img', { name: FRAMES.after.alt }))
    expect(frame('Reference')).not.toContainElement(screen.getByRole('img', { name: FRAMES.after.alt }))
  })

  it("the pair's caption is the root figure's figcaption (part caption); no caption, no part", () => {
    const { unmount } = render(<Compare {...FRAMES} caption="Similarity 0.94" testId="review.compare" />)
    const root = screen.getByTestId('review.compare')
    expect(root.tagName).toBe('FIGURE')
    expect(screen.getByTestId('review.compare.caption')).toHaveTextContent('Similarity 0.94')
    expect(screen.getByTestId('review.compare.caption').parentElement).toBe(root)
    unmount()
    render(<Compare {...FRAMES} testId="review.compare" />)
    expect(screen.queryByTestId('review.compare.caption')).toBeNull()
  })

  it('one shared ratio, fit and ground on both frames', () => {
    render(<Compare {...FRAMES} ratio="1/1" fit="cover" ground="checker-light" testId="review.compare" />)
    for (const part of ['before', 'after']) {
      const media = screen.getByTestId(`review.compare.${part}.media`)
      expect(media).toHaveAttribute('data-ratio', '1/1')
      expect(media).toHaveAttribute('data-fit', 'cover')
      expect(media).toHaveAttribute('data-ground', 'checker-light')
    }
  })

  it('defaults: 16/9, contain, surface, idle', () => {
    render(<Compare {...FRAMES} testId="review.compare" />)
    expect(screen.getByTestId('review.compare')).toHaveAttribute('data-state', 'idle')
    const media = screen.getByTestId('review.compare.after.media')
    expect(media).toHaveAttribute('data-ratio', '16/9')
    expect(media).toHaveAttribute('data-fit', 'contain')
    expect(media).toHaveAttribute('data-ground', 'surface')
  })

  describe('layout follows its own measured width', () => {
    it('auto: stacked below the medium breakpoint (390 px)', () => {
      withWidth(390)
      render(<Compare {...FRAMES} testId="review.compare" />)
      expect(screen.getByTestId('review.compare')).toHaveAttribute('data-layout', 'stacked')
    })

    it('auto: side by side at the medium breakpoint and wider (600 px, 1440 px)', () => {
      withWidth(600)
      const { unmount } = render(<Compare {...FRAMES} testId="review.compare" />)
      expect(screen.getByTestId('review.compare')).toHaveAttribute('data-layout', 'side')
      unmount()
      withWidth(1440)
      render(<Compare {...FRAMES} testId="review.compare" />)
      expect(screen.getByTestId('review.compare')).toHaveAttribute('data-layout', 'side')
    })

    it('the layout prop overrides the measurement', () => {
      withWidth(320)
      const { unmount } = render(<Compare {...FRAMES} layout="side" testId="review.compare" />)
      expect(screen.getByTestId('review.compare')).toHaveAttribute('data-layout', 'side')
      unmount()
      withWidth(1440)
      render(<Compare {...FRAMES} layout="stacked" testId="review.compare" />)
      expect(screen.getByTestId('review.compare')).toHaveAttribute('data-layout', 'stacked')
    })
  })

  it('parts resolve on the scheme: before.media, before.caption, after.media, after.caption', () => {
    render(<Compare {...FRAMES} caption="Shot 12" testId="review.compare" />)
    for (const id of ['review.compare.before', 'review.compare.before.media', 'review.compare.before.caption', 'review.compare.after', 'review.compare.after.media', 'review.compare.after.caption', 'review.compare.caption']) {
      expect(screen.getByTestId(id)).toBeInTheDocument()
    }
  })

  it('a picture without alt fails the types', () => {
    // @ts-expect-error: each picture needs alt (CompareImage)
    void (<Compare before={{ src: '/a.png' }} after={FRAMES.after} />)
    // @ts-expect-error: a ratio of auto would let the frames differ in size
    void (<Compare {...FRAMES} ratio="auto" />)
  })

  it('an image without alt is refused at run time for untyped callers', () => {
    const untyped = { before: { src: '/a.png' }, after: FRAMES.after } as unknown as typeof FRAMES
    expect(() => render(<Compare {...untyped} />)).toThrow(/needs alt/)
  })
})

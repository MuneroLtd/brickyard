import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { Figure } from './Figure'

describe('Figure', () => {
  it('an image named by alt, in a 16:9 box on the surface ground, with its caption; passes axe', async () => {
    render(<Figure src="/f.jpg" alt="The bridge at low tide" caption="Before" testId="note.frame" />)
    expect(screen.getByRole('img', { name: 'The bridge at low tide' })).toHaveAttribute('loading', 'lazy')
    expect(screen.getByRole('figure')).toContainElement(screen.getByText('Before'))
    const media = screen.getByTestId('note.frame.media')
    expect(media).toHaveAttribute('data-ratio', '16/9')
    expect(media).toHaveAttribute('data-ground', 'surface')
    expect(screen.getByTestId('note.frame.caption')).toHaveTextContent('Before')
    await expectNoAxeViolations()
  })

  it('a fixed ground, another ratio and cover fit', () => {
    render(<Figure src="/l.png" alt="Logo" ground="dark" ratio="4/3" fit="cover" testId="test.logo" />)
    const media = screen.getByTestId('test.logo.media')
    expect(media).toHaveAttribute('data-ground', 'dark')
    expect(media).toHaveAttribute('data-ratio', '4/3')
    expect(media).toHaveAttribute('data-fit', 'cover')
  })

  it('other media as children', () => {
    render(
      <Figure caption="Preview" testId="test.p">
        <iframe title="Preview of the article" src="about:blank" />
      </Figure>,
    )
    expect(screen.getByTitle('Preview of the article')).toBeInTheDocument()
  })

  it('an image without alt fails the types, and is refused at run time for untyped callers', () => {
    // @ts-expect-error: src needs alt (FigureImageProps)
    expect(() => render(<Figure src="/x.png" />)).toThrow(/needs alt/)
    // @ts-expect-error: an image and children are two different Figures
    void (<Figure src="/x.png" alt="" children={<span />} />)
    // @ts-expect-error: alt without src says nothing
    void (<Figure alt="A view">{<canvas aria-label="Chart" />}</Figure>)
  })
  describe('an embed whose height the app knows (an iframe that reports its content height)', () => {
    const rules = () => {
      const out: CSSStyleRule[] = []
      const walk = (list: CSSRuleList) => {
        for (const r of Array.from(list)) {
          if ('selectorText' in r) out.push(r as CSSStyleRule)
          else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
        }
      }
      for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules)
      return out
    }

    it('ratio auto + mediaHeight: the media box carries the height as a custom property; the iframe has no style of its own', () => {
      render(
        <Figure ratio="auto" mediaHeight={480} testId="review.player">
          <iframe title="Preview of episode 005" src="about:blank" />
        </Figure>,
      )
      const media = screen.getByTestId('review.player.media')
      expect(media.style.getPropertyValue('--by-figure-media-height')).toBe('480px')
      // (no axe here: axe-core cannot reach into a frame under jsdom; the visual suite and catalogue axe run cover it)
      expect(screen.getByTitle('Preview of episode 005')).not.toHaveAttribute('style')
    })

    it('a CSS length passes through as it is', () => {
      render(
        <Figure ratio="auto" mediaHeight="30rem" testId="test.e">
          <iframe title="Embed" src="about:blank" />
        </Figure>,
      )
      expect(screen.getByTestId('test.e.media').style.getPropertyValue('--by-figure-media-height')).toBe('30rem')
    })

    it('without mediaHeight nothing is set, so an app can set --by-figure-media-height in its own CSS', () => {
      render(
        <Figure ratio="auto" testId="test.e">
          <iframe title="Embed" src="about:blank" />
        </Figure>,
      )
      expect(screen.getByTestId('test.e.media')).not.toHaveAttribute('style')
    })

    it('the stylesheet sizes an auto-ratio iframe: full width, no border, height from --by-figure-media-height', () => {
      render(
        <Figure ratio="auto" mediaHeight={300} testId="test.e">
          <iframe title="Embed" src="about:blank" />
        </Figure>,
      )
      const frame = screen.getByTitle('Embed')
      const mine = rules().filter((r) => r.selectorText.includes('by-Figure') && frame.matches(r.selectorText))
      const value = (p: string) => mine.map((r) => r.style.getPropertyValue(p)).filter(Boolean).at(-1)
      expect(value('display')).toBe('block')
      expect(value('width')).toBe('100%')
      expect(value('border')).toMatch(/^0/)
      expect(value('height')).toMatch(/^var\(--by-figure-media-height/)
    })
  })
  it('an iframe is never treated as an opaque occluder under the rounded clip (will-change: opacity), so nothing beneath its corners goes unpainted', () => {
    render(
      <Figure ratio="auto" testId="review.player">
        <iframe title="Preview" src="about:blank" />
      </Figure>,
    )
    expect(declared(screen.getByTitle('Preview'), 'Figure', 'will-change').at(-1)).toBe('opacity')
  })
})

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { styleRules } from '../test/css'
import { Skeleton } from './Skeleton'
import skeletonCss from './Skeleton.module.css?raw'

describe('Skeleton', () => {
  it('shapes are hidden from assistive tech; the label is read; data-state=loading; passes axe', async () => {
    render(
      <div aria-busy="true">
        <Skeleton variant="text" lines={4} label="Loading orders…" testId="dashboard.loading" />
      </div>,
    )
    const sk = screen.getByTestId('dashboard.loading')
    expect(sk).toHaveAttribute('data-state', 'loading')
    expect(screen.getByText('Loading orders…')).toBeInTheDocument()
    expect(sk.querySelector('[aria-hidden="true"]')?.children).toHaveLength(4)
    await expectNoAxeViolations()
  })

  it('block takes width and height', () => {
    render(<Skeleton variant="block" width="12rem" height="6rem" testId="test.b" />)
    const bar = screen.getByTestId('test.b').querySelector('[aria-hidden="true"] > span') as HTMLElement
    expect(bar.style.width).toBe('12rem')
    expect(bar.style.height).toBe('6rem')
  })

  // Static by design (P33, WCAG 2.2.2): nothing moves on its own, so no shimmer. Read two ways, since jsdom runs no
  // animation: the stylesheet as written, and the rules vitest loaded from it.
  describe('has no animation, transition or keyframes', () => {
    const MOTION_PROPERTY = /(?:^|[;{\s])(?:-[a-z]+-)?(?:animation|transition)(?:-[a-z-]+)?\s*:/
    const written = skeletonCss.replace(/\/\*[\s\S]*?\*\//g, '')

    it('in the stylesheet as written', () => {
      expect(typeof skeletonCss).toBe('string')
      expect(written).toMatch(/\.skeleton\s*\{/)
      expect(written).toMatch(/\.bar\s*\{/)
      expect(written).not.toMatch(MOTION_PROPERTY)
      expect(written).not.toMatch(/@(?:-[a-z]+-)?keyframes\b/)
    })

    it('in the rules vitest loaded, which every class on a rendered Skeleton comes from', () => {
      render(
        <>
          <Skeleton variant="text" lines={3} label="Loading orders…" testId="test.text" />
          <Skeleton variant="block" testId="test.block" />
          <Skeleton testId="test.line" />
        </>,
      )
      const own = styleRules().filter((r) => r.selectorText.includes('by-Skeleton-'))
      expect(own.length).toBeGreaterThanOrEqual(3)
      for (const rule of own) {
        const declared = Array.from({ length: rule.style.length }, (_, i) => rule.style.item(i))
        expect(declared.filter((p) => /(?:animation|transition)/.test(p)), rule.selectorText).toEqual([])
      }
      const classes = ['test.text', 'test.block', 'test.line'].flatMap((id) => {
        const root = screen.getByTestId(id)
        return [root, ...root.querySelectorAll('*')].flatMap((el) => [...el.classList])
      })
      expect(classes.length).toBeGreaterThan(0)
      // A class borrowed from elsewhere could bring motion the checks above never read.
      expect(classes.filter((c) => !c.startsWith('by-Skeleton-') && c !== 'by-visually-hidden')).toEqual([])
    })
  })
})

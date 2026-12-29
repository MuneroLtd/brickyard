import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { harbour } from '../../examples/harbour/harbour'
import { expectNoAxeViolations } from '../test/a11y'
import { withWidth } from '../test/width'
import { Grid, GridItem } from './Grid'

function Page() {
  return (
    <Grid testId="dash.grid">
      <GridItem span={{ compact: 4, medium: 4, expanded: 8 }} testId="dash.main">Main</GridItem>
      <GridItem span={{ compact: 4, medium: 4, expanded: 4 }} testId="dash.side">Side</GridItem>
      <GridItem testId="dash.full">Full</GridItem>
    </Grid>
  )
}

describe('Grid', () => {
  it('span mode on a phone-wide container: 4 columns, items span per the compact entry', async () => {
    withWidth(390)
    render(<Page />)
    const g = screen.getByTestId('dash.grid')
    expect(g).toHaveAttribute('data-bp', 'compact')
    expect(g).toHaveAttribute('data-columns', '4')
    expect(screen.getByTestId('dash.main')).toHaveAttribute('data-span', '4')
    expect(screen.getByTestId('dash.full')).toHaveAttribute('data-span', '4')
    await expectNoAxeViolations()
  })

  it('span mode on a desktop-wide container: 12 columns, 8 + 4, a missing span means all columns', () => {
    withWidth(1366)
    render(<Page />)
    const g = screen.getByTestId('dash.grid')
    expect(g).toHaveAttribute('data-bp', 'large')
    expect(g).toHaveAttribute('data-columns', '12')
    expect(screen.getByTestId('dash.main')).toHaveAttribute('data-span', '8')
    expect(screen.getByTestId('dash.side')).toHaveAttribute('data-span', '4')
    expect(screen.getByTestId('dash.full')).toHaveAttribute('data-span', '12')
  })

  it('the size class comes from the theme in force (its breakpoints)', () => {
    withWidth(580)
    const { unmount } = render(
      <BrickyardProvider theme="harbour" themes={[harbour]}>
        <Page />
      </BrickyardProvider>,
    )
    expect(screen.getByTestId('dash.grid')).toHaveAttribute('data-bp', 'medium')
    expect(screen.getByTestId('dash.grid')).toHaveAttribute('data-columns', '8')
    unmount()
    render(<BrickyardProvider theme="munero"><Page /></BrickyardProvider>)
    expect(screen.getByTestId('dash.grid')).toHaveAttribute('data-bp', 'compact')
  })

  it('auto-fit mode: no columns attribute, the minimum width as a token step; as a list', async () => {
    render(
      <Grid minItemWidth="md" as="ul" label="Brand files" testId="brand.tiles">
        <GridItem as="li" itemKey="logo" testId="brand.tile">a</GridItem>
        <GridItem as="li">b</GridItem>
      </Grid>,
    )
    const g = screen.getByRole('list', { name: 'Brand files' })
    expect(g).toHaveAttribute('data-mode', 'auto')
    expect(g).toHaveAttribute('data-min', 'md')
    expect(g).not.toHaveAttribute('data-columns')
    expect(screen.getByTestId('brand.tile')).toHaveAttribute('data-key', 'logo')
    await expectNoAxeViolations()
  })

  it('the same Grid changing element (as="div" to as="ul") measures the new element and observes it, not the detached one', () => {
    const observing = new Set<Element>()
    class RecordingResizeObserver {
      private readonly mine = new Set<Element>()
      observe(el: Element) {
        this.mine.add(el)
        observing.add(el)
      }
      unobserve(el: Element) {
        this.mine.delete(el)
        observing.delete(el)
      }
      disconnect() {
        for (const el of this.mine) observing.delete(el)
        this.mine.clear()
      }
    }
    vi.stubGlobal('ResizeObserver', RecordingResizeObserver)
    try {
      withWidth(390)
      const { rerender } = render(
        <Grid testId="files.grid">
          <GridItem>a</GridItem>
        </Grid>,
      )
      const before = screen.getByTestId('files.grid')
      expect(before.tagName).toBe('DIV')
      expect(before).toHaveAttribute('data-bp', 'compact')
      expect(observing.has(before)).toBe(true)

      withWidth(1366)
      rerender(
        <Grid as="ul" label="Files" testId="files.grid">
          <GridItem as="li">a</GridItem>
        </Grid>,
      )
      const after = screen.getByTestId('files.grid')
      expect(after.tagName).toBe('UL')
      expect(after).toHaveAttribute('data-bp', 'large')
      expect(after).toHaveAttribute('data-columns', '12')
      expect(observing.has(after)).toBe(true)
      expect(observing.has(before)).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

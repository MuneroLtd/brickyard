import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, type ConditionCheck, declared, styleRules } from '../test/css'
import { focusPageTitle, PageHeader } from './PageHeader'

describe('PageHeader', () => {
  it('page: one h1, sub-line, actions, back link, with test IDs; passes axe', async () => {
    render(
      <PageHeader title="Order 1041" sub="2 items · placed today" back={{ href: '/orders', label: 'Orders' }} actions={<Button variant="primary">Approve</Button>} testId="order.header" />,
    )
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Order 1041')
    expect(screen.getByTestId('order.header.sub')).toHaveTextContent('2 items')
    expect(screen.getByTestId('order.header.back')).toHaveAttribute('href', '/orders')
    expect(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument()
    expect(screen.getByTestId('order.header.actions')).toContainElement(screen.getByRole('button', { name: 'Approve' }))
    expect(screen.getByTestId('order.header')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  // A size container is as wide as if it were empty, so in a shrink-to-fit parent (justify-items: start) it
  // would be 0 px wide; the header takes its width from its context.
  it('the header fills its container: an inline-size container with inline-size 100%', () => {
    render(<PageHeader title="Order 1041" testId="order.header" />)
    const header = screen.getByTestId('order.header')
    expect(declared(header, 'PageHeader', 'container-type').at(-1)).toBe('inline-size')
    expect(declared(header, 'PageHeader', 'inline-size').at(-1)).toBe('100%')
  })

  it('with a sub-line, a narrow container puts the actions on their own row under the identity, start-aligned', () => {
    render(
      <>
        <PageHeader title="Proofs" sub="Spring catalogue · in preview" actions={<Button variant="primary">Edit</Button>} testId="test.sub" />
        <PageHeader title="Orders" actions={<Button variant="primary">New order</Button>} testId="test.nosub" />
      </>,
    )
    // The rules under the header's narrow-container condition that match an element (jsdom matches, it does not lay out).
    const narrow = (el: Element, prop: string) =>
      styleRules()
        .filter((r) => (r.parentRule as (CSSRule & { conditionText?: string }) | null)?.conditionText === '(max-width: 30rem)')
        .filter((r) => r.selectorText.includes('by-PageHeader-') && r.style.getPropertyValue(prop) !== '' && el.matches(r.selectorText))
        .map((r) => r.style.getPropertyValue(prop))
    const identity = (id: string) => screen.getByTestId(id + '.title').parentElement as HTMLElement
    expect(narrow(identity('test.sub'), 'flex-basis')).toEqual(['100%'])
    expect(narrow(screen.getByTestId('test.sub.actions'), 'margin-inline-start')).toEqual(['0'])
    // Without a sub-line the title and actions keep sharing a row where they fit.
    expect(narrow(identity('test.nosub'), 'flex-basis')).toEqual([])
    expect(narrow(screen.getByTestId('test.nosub.actions'), 'margin-inline-start')).toEqual([])
  })

  it('focusPageTitle moves focus to the h1 after a client-side navigation', () => {
    expect(focusPageTitle()).toBe(false)
    render(<PageHeader title="Orders" testId="orders.header" />)
    expect(focusPageTitle()).toBe(true)
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('entity: kind label and tags', () => {
    render(<PageHeader variant="entity" kind="Article" title="Notes from the spring fair" tags={<span>published</span>} testId="article.header" />)
    expect(screen.getByTestId('article.header.kind')).toHaveTextContent('Article')
    expect(screen.getByTestId('article.header.tags')).toHaveTextContent('published')
  })

  it('entity: the kind is inside the h1, so the heading reads kind then identity (WCAG 1.3.1, 2.4.6); passes axe', async () => {
    render(<PageHeader variant="entity" kind="Project" title="Atlas" tags={<span>on track</span>} testId="project.header" />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const h1 = screen.getByRole('heading', { level: 1, name: 'Project Atlas' })
    expect(h1).toBe(screen.getByTestId('project.header.title'))
    expect(h1).toContainElement(screen.getByTestId('project.header.kind'))
    expect(h1).toHaveTextContent('Project Atlas')
    // focusPageTitle still lands on the whole heading, kind included.
    expect(focusPageTitle()).toBe(true)
    expect(h1).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('entity: same look; the kind keeps its small mono caps above the identity, the h1 stacks them as before', () => {
    render(<PageHeader variant="entity" kind="Project" title="Atlas" testId="project.header" />)
    const h1 = screen.getByTestId('project.header.title')
    const kind = screen.getByTestId('project.header.kind')
    // The kind's own type, not the h1's display face.
    expect(declared(kind, 'PageHeader', 'font').at(-1)).toBe('var(--font-weight-semibold) var(--font-size-xs) var(--font-mono)')
    expect(declared(kind, 'PageHeader', 'text-transform').at(-1)).toBe('uppercase')
    // The h1 stacks kind over the name, start-aligned, with the gap the identity column used between them.
    expect(declared(h1, 'PageHeader', 'flex-direction').at(-1)).toBe('column')
    expect(declared(h1, 'PageHeader', 'align-items').at(-1)).toBe('flex-start')
    expect(declared(h1, 'PageHeader', 'gap').at(-1)).toBe(declared(h1.parentElement as HTMLElement, 'PageHeader', 'gap').at(-1))
  })

  it('page: the heading is the title alone', () => {
    render(<PageHeader title="Orders" testId="orders.header" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Orders' })).toBeInTheDocument()
  })

  it('page variant ignores kind and tags', () => {
    render(<PageHeader title="Settings" kind="x" tags="y" testId="test.h" />)
    expect(screen.queryByTestId('test.h.kind')).toBeNull()
    expect(screen.queryByTestId('test.h.tags')).toBeNull()
  })
  it('size="display": the expressive headline for a landing or marketing page; data-size on the header; the h1 in the display-hero role', () => {
    render(
      <>
        <PageHeader title="Components that agents can drive" size="display" testId="test.hero" />
        <PageHeader title="Orders" testId="test.plain" />
      </>,
    )
    expect(screen.getByTestId('test.hero')).toHaveAttribute('data-size', 'display')
    expect(screen.getByTestId('test.plain')).toHaveAttribute('data-size', 'default')
    expect(declared(screen.getByTestId('test.hero.title'), 'PageHeader', 'font').at(-1)).toBe('var(--type-display-hero)')
    // The identity has the role too, so 1em in the h1's own font-size is the role's size, held to the header's width.
    expect(declared(screen.getByTestId('test.hero.title').parentElement!, 'PageHeader', 'font').at(-1)).toBe('var(--type-display-hero)')
    expect(declared(screen.getByTestId('test.plain.title'), 'PageHeader', 'font').at(-1)).not.toBe('var(--type-display-hero)')
  })

  // narrowTitle. jsdom does not lay out, so the cascade is resolved by
  // `cascaded` for a header container of a given width, at the default text size (1rem = 16px). Every container
  // condition PageHeader declares is evaluated here; an unknown one throws, so a new breakpoint cannot slip past.
  describe('narrowTitle', () => {
    const at =
      (width: number): ConditionCheck =>
      (kind, condition) => {
        if (kind !== 'container') throw new Error('PageHeader declares no ' + kind + ' condition; got ' + condition)
        const m = /^\((max|min)-width: ([\d.]+)(rem|px)\)$/.exec(condition)
        if (!m) throw new Error('container condition not modelled: ' + condition)
        const bound = Number(m[2]) * (m[3] === 'rem' ? 16 : 1)
        return m[1] === 'max' ? width <= bound : width >= bound
      }
    const font = (testId: string, width: number) => cascaded(screen.getByTestId(testId + '.title'), 'PageHeader', 'font', at(width))
    const stretch = (testId: string, width: number) => cascaded(screen.getByTestId(testId + '.title'), 'PageHeader', 'font-stretch', at(width))
    const longTitle = 'Quarterly review of supplier contracts for the northern distribution centres'

    it('label: the title takes the label role at 37.5rem of the container and under, and keeps the page-title role above', () => {
      render(<PageHeader title={longTitle} sub="12 contracts · due Friday" actions={<Button variant="primary">Export</Button>} narrowTitle="label" testId="test.label" />)
      for (const width of [320, 390, 480, 599, 600]) {
        expect(font('test.label', width), width + 'px').toBe('var(--type-label)')
        expect(stretch('test.label', width), width + 'px').toBe('var(--type-label-stretch)')
      }
      expect(font('test.label', 601)).toBe('var(--type-display-l)')
      expect(font('test.label', 999)).toBe('var(--type-display-l)')
      expect(font('test.label', 1000)).toBe('var(--type-display-xl)')
    })

    it('unset and "display": today\'s header at every width (the default unchanged)', () => {
      render(
        <>
          <PageHeader title={longTitle} sub="12 contracts" testId="test.unset" />
          <PageHeader title={longTitle} sub="12 contracts" narrowTitle="display" testId="test.display" />
        </>,
      )
      for (const id of ['test.unset', 'test.display']) {
        for (const width of [320, 390, 600]) expect(font(id, width), id + ' ' + width + 'px').toBe('var(--type-display-l)')
        expect(font(id, 1000)).toBe('var(--type-display-xl)')
      }
    })

    it('size="display" keeps its hero role under either value (the switch is for the default size only)', () => {
      render(
        <>
          <PageHeader size="display" title="Components that agents can drive" narrowTitle="label" testId="test.hero" />
          <PageHeader size="display" title="Components that agents can drive" testId="test.hero-unset" />
        </>,
      )
      for (const id of ['test.hero', 'test.hero-unset']) {
        for (const width of [320, 600, 1440]) expect(font(id, width), id + ' ' + width + 'px').toBe('var(--type-display-hero)')
      }
    })

    it('entity: the label role reaches the name inside the h1; the kind keeps its own small mono caps', () => {
      render(<PageHeader variant="entity" kind="Project" title={longTitle} narrowTitle="label" testId="test.entity" />)
      expect(font('test.entity', 390)).toBe('var(--type-label)')
      expect(cascaded(screen.getByTestId('test.entity.kind'), 'PageHeader', 'font', at(390))).toBe('var(--font-weight-semibold) var(--font-size-xs) var(--font-mono)')
    })

    it('nothing is cut: the h1 is named by the full title, no clamp, no new part or data-state', () => {
      render(<PageHeader title={longTitle} sub="12 contracts · due Friday" actions={<Button variant="primary">Export</Button>} narrowTitle="label" testId="test.full" />)
      const h1 = screen.getByRole('heading', { level: 1, name: longTitle })
      expect(h1).toBe(screen.getByTestId('test.full.title'))
      expect(h1).not.toHaveAttribute('aria-label')
      expect(h1).toHaveTextContent(longTitle)
      const root = screen.getByTestId('test.full')
      expect(root).toHaveAttribute('data-state', 'idle')
      expect(root.querySelector('[data-line-clamp]')).toBeNull()
      // The same parts as without the prop: title, sub, actions.
      const parts = Array.from(root.querySelectorAll('[data-testid]')).map((n) => n.getAttribute('data-testid'))
      expect(parts).toEqual(['test.full.title', 'test.full.sub', 'test.full.actions'])
      // No clamp, overflow cut or ellipsis anywhere in PageHeader's rules (the title and sub-line wrap in full).
      const own = styleRules().filter((r) => r.selectorText.includes('by-PageHeader-'))
      expect(own.length).toBeGreaterThan(0)
      for (const r of own) {
        for (const prop of ['-webkit-line-clamp', 'line-clamp', 'text-overflow', 'overflow', 'overflow-x', 'overflow-y', 'max-height']) {
          expect(r.style.getPropertyValue(prop), r.selectorText + ' ' + prop).toBe('')
        }
        expect(r.style.getPropertyValue('display'), r.selectorText).not.toContain('-webkit-box')
      }
    })

    it('the 30rem narrow case is unchanged: the actions move under the identity at 30rem, not at 37.5rem', () => {
      render(<PageHeader title={longTitle} sub="12 contracts · due Friday" actions={<Button variant="primary">Export</Button>} narrowTitle="label" testId="test.ig5" />)
      const identity = screen.getByTestId('test.ig5.title').parentElement as HTMLElement
      const actions = screen.getByTestId('test.ig5.actions')
      expect(cascaded(identity, 'PageHeader', 'flex-basis', at(480))).toBe('100%')
      expect(cascaded(actions, 'PageHeader', 'margin-inline-start', at(480))).toBe('0')
      expect(cascaded(identity, 'PageHeader', 'flex-basis', at(481))).toBeUndefined()
      expect(cascaded(actions, 'PageHeader', 'margin-inline-start', at(481))).toBe('auto')
      expect(cascaded(actions, 'PageHeader', 'margin-inline-start', at(600))).toBe('auto')
    })

    it('label, at 390 px of container: passes axe', async () => {
      render(<PageHeader title={longTitle} sub="12 contracts · due Friday" back={{ href: '/contracts', label: 'Contracts' }} actions={<Button variant="primary">Export</Button>} narrowTitle="label" testId="test.axe" />)
      await expectNoAxeViolations()
    })

    it('the prop takes only its documented values', () => {
      // @ts-expect-error -- no clamp value: the values are 'display' and 'label' only
      const clamp = <PageHeader title="x" narrowTitle="clamp" />
      expect(clamp).toBeTruthy()
    })
  })
})

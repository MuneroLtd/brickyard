import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Button } from '../Button'
import { Row, RowList } from '../RowList'
import { Table } from '../Table'
import { Tag } from '../Tag'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, declared } from '../test/css'
import { Card, CardSection } from '.'

describe('Card', () => {
  it('a section with its heading, sub-line, actions and body parts; passes axe', async () => {
    render(
      <Card title="Orders" sub="12 · newest first" actions={<Button variant="quiet" size="sm">Refresh</Button>} testId="dashboard.orders">
        <p>Body</p>
      </Card>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Orders' })).toBeInTheDocument()
    expect(screen.getByTestId('dashboard.orders')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByTestId('dashboard.orders.sub')).toHaveTextContent('12 · newest first')
    expect(screen.getByTestId('dashboard.orders.actions')).toContainElement(screen.getByRole('button', { name: 'Refresh' }))
    expect(screen.getByTestId('dashboard.orders.body')).toHaveTextContent('Body')
    await expectNoAxeViolations()
  })

  it('headingLevel sets the heading level', () => {
    render(<Card title="Brand kit" headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument()
  })

  it('href: the whole card is one link named by its title, routed by the provider', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Card title="North" sub="workspace" href="/w/north" testId="picker.workspace" actions={<Button>ignored</Button>}>
          <p>The northern stores.</p>
        </Card>
      </BrickyardProvider>,
    )
    const link = screen.getByRole('link', { name: 'North' })
    expect(screen.queryByRole('button')).toBeNull()
    await user.click(link)
    expect(navigate).toHaveBeenCalledWith('/w/north', undefined)
    await expectNoAxeViolations()
  })

  it('href: Enter on the focused card link goes to its page', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Card title="North" href="/w/north" testId="picker.workspace" />
      </BrickyardProvider>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: 'North' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/w/north', undefined)
  })

  it('busy: aria-busy and data-state=loading', () => {
    render(<Card title="Stats" isBusy testId="test.s" />)
    expect(screen.getByTestId('test.s')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.s')).toHaveAttribute('data-state', 'loading')
  })

  it('as article', () => {
    render(<Card as="article" title="Note" />)
    expect(screen.getByRole('article')).toBeInTheDocument()
  })

  it('a card is landmark-free by default: a section with no name, so a page of cards does not flood the landmark list', () => {
    render(<Card title="Orders" testId="test.c"><p>Body</p></Card>)
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.getByTestId('test.c')).not.toHaveAttribute('aria-labelledby')
  })

  it('region: the section is named by its heading, so it is a region landmark a test finds by name; passes axe', async () => {
    render(
      <Card
        title="Members"
        region
        testId="settings.members"
      >
        <p>Four people can edit.</p>
      </Card>,
    )
    const region = screen.getByRole('region', { name: 'Members' })
    expect(region).toBe(screen.getByTestId('settings.members'))
    const heading = screen.getByRole('heading', { name: 'Members' })
    expect(region).toHaveAttribute('aria-labelledby', heading.id)
    expect(heading.id).not.toBe('')
    await expectNoAxeViolations()
  })

  it('headingId: the heading takes the id, so a Table inside is named by it; the table\'s scroll region is then the one region of that name; passes axe', async () => {
    render(
      <Card title="Health checks" headingId="system.health-heading" padding="none" testId="system.health">
        <Table
          labelledBy="system.health-heading"
          columns={[{ key: 'name', header: 'Check', cell: (r: { id: string }) => r.id, isRowHeader: true }]}
          rows={[{ id: 'db' }]}
          rowKey={(r) => r.id}
          testId="system.health.table"
        />
      </Card>,
    )
    expect(screen.getByRole('heading', { name: 'Health checks' })).toHaveAttribute('id', 'system.health-heading')
    expect(screen.getByTestId('system.health')).not.toHaveAttribute('aria-labelledby')
    expect(screen.getByRole('region', { name: 'Health checks' })).toBe(screen.getByTestId('system.health.table'))
    expect(screen.getByRole('table', { name: 'Health checks' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('region with headingId: a list inside is named by the same heading as the card; passes axe', async () => {
    render(
      <Card title="Saved searches" region headingId="saved.searches-heading" padding="none" testId="saved.searches">
        <RowList labelledBy="saved.searches-heading">
          <Row id="s1" title="Spring launch" />
        </RowList>
      </Card>,
    )
    expect(screen.getByRole('region', { name: 'Saved searches' })).toBe(screen.getByTestId('saved.searches'))
    expect(screen.getByRole('list', { name: 'Saved searches' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('region without a title is refused (the heading is its name)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() =>
      render(
        <Card
          region
        />,
      ),
    ).toThrow(/region needs a title/)
    spy.mockRestore()
  })

  it('a card inside a card is refused in development: cards never nest', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() =>
      render(
        <Card title="Outer">
          <Card title="Inner" />
        </Card>,
      ),
    ).toThrow(/never nest/)
    spy.mockRestore()
  })

  it('two cards side by side are not nested', () => {
    render(
      <>
        <Card title="One" />
        <Card title="Two" />
      </>,
    )
    expect(screen.getAllByRole('heading')).toHaveLength(2)
  })

  it('body paragraphs: no stray margins, at most the reading measure, and the paragraph gap between them', () => {
    render(
      <Card title="About" testId="test.c">
        <p>One.</p>
        <p>Two.</p>
      </Card>,
    )
    const [first, second] = screen.getByTestId('test.c.body').querySelectorAll('p')
    expect(declared(first!, 'Card', 'margin').at(-1)).toMatch(/^0(px)?$/)
    expect(declared(first!, 'Card', 'max-width').at(-1)).toBe('var(--size-measure)')
    // The body's gap plus this margin is exactly the paragraph gap, whatever the theme's two tokens are.
    expect(declared(second!, 'Card', 'margin-top').at(-1)).toBe('calc(var(--space-paragraph) - var(--space-2-5))')
    expect(declared(screen.getByTestId('test.c.body'), 'Card', 'gap').at(-1)).toBe('var(--space-2-5)')
  })

  it('href without a title is refused (the title is the link)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Card href="/x" />)).toThrow(/href needs a title/)
    spy.mockRestore()
  })

  describe('footer and sections', () => {
    const partsOf = (root: HTMLElement) => Array.from(root.children).map((c) => (c.getAttribute('data-testid') ?? '').replace('test.c.', ''))
    // The card's own width, as the footer's container query reads it: at or over 30rem, or under.
    const wide = (kind: string, cond: string) => kind === 'container' && /min-width: 30rem/.test(cond)
    const narrow = () => false

    it('footer and sections resolve, in the order header, body, sections, footer; each section has its data-key; passes axe', async () => {
      render(
        <Card title="Invoice" testId="test.c" footer={<><Button variant="quiet">Download PDF</Button><Button variant="primary">Mark as paid</Button></>}>
          <p>Joinery, second fix.</p>
          <CardSection id="address" title="Billing address"><p>12 Canal Wharf</p></CardSection>
          <CardSection id="payment" title="Payment"><p>Card ending 4421</p></CardSection>
        </Card>,
      )
      const root = screen.getByTestId('test.c')
      expect(partsOf(root)).toEqual(['header', 'body', 'section', 'section', 'footer'])
      expect(screen.getAllByTestId('test.c.section').map((s) => s.getAttribute('data-key'))).toEqual(['address', 'payment'])
      expect(screen.getByTestId('test.c.body')).toHaveTextContent('Joinery, second fix.')
      expect(screen.getByTestId('test.c.body')).not.toHaveTextContent('Canal Wharf')
      expect(screen.getByTestId('test.c.footer')).toContainElement(screen.getByRole('button', { name: 'Mark as paid' }))
      await expectNoAxeViolations()
    })

    it('sections inside a fragment are still sections; a card of only sections has no body', () => {
      render(
        <Card title="Storage" testId="test.c">
          <>
            <CardSection id="used" title="Used"><p>4 GB</p></CardSection>
            <CardSection id="free"><p>6 GB free</p></CardSection>
          </>
        </Card>,
      )
      expect(partsOf(screen.getByTestId('test.c'))).toEqual(['header', 'section', 'section'])
    })

    it('a section title is a heading one level below the card\'s; an untitled section has no heading', () => {
      const { unmount } = render(
        <Card title="Order" testId="test.c">
          <CardSection id="items" title="Items"><p>Two chairs</p></CardSection>
          <CardSection id="note"><p>Leave at the door.</p></CardSection>
        </Card>,
      )
      expect(screen.getByRole('heading', { level: 3, name: 'Items' })).toBeInTheDocument()
      expect(screen.getAllByRole('heading')).toHaveLength(2)
      unmount()
      render(
        <Card title="Order" headingLevel={4} testId="test.c">
          <CardSection id="items" title="Items"><p>Two chairs</p></CardSection>
        </Card>,
      )
      expect(screen.getByRole('heading', { level: 5, name: 'Items' })).toBeInTheDocument()
    })

    it('a section is a plain div, never a named section landmark; its own testId replaces the derived one', () => {
      render(
        <Card title="Order" testId="test.c">
          <CardSection id="items" title="Items" testId="test.c.items"><p>Two chairs</p></CardSection>
        </Card>,
      )
      const section = screen.getByTestId('test.c.items')
      expect(section.tagName).toBe('DIV')
      expect(section).toHaveAttribute('data-key', 'items')
      expect(screen.queryByRole('region')).toBeNull()
    })

    it('isBusy: aria-busy and data-state=loading on the root that holds the sections and the footer; no new data-state', () => {
      render(
        <Card title="Invoice" isBusy testId="test.c" footer={<Button variant="primary" isDisabled>Mark as paid</Button>}>
          <p>Loading</p>
          <CardSection id="address" title="Billing address"><p>Loading</p></CardSection>
        </Card>,
      )
      const root = screen.getByTestId('test.c')
      expect(root).toHaveAttribute('aria-busy', 'true')
      expect(root).toHaveAttribute('data-state', 'loading')
      expect(root).toContainElement(screen.getByTestId('test.c.footer'))
      expect(root).toContainElement(screen.getByTestId('test.c.section'))
      expect(screen.getByTestId('test.c.footer')).not.toHaveAttribute('data-state')
      expect(screen.getByTestId('test.c.section')).not.toHaveAttribute('data-state')
      // The app's own button state is left as it set it.
      expect(screen.getByRole('button', { name: 'Mark as paid' })).toHaveAttribute('data-state', 'disabled')
    })

    it('href: a footer is not rendered, as actions are not; sections stay', () => {
      render(
        <Card title="Harbour Lane" href="/p/harbour" testId="test.c" footer={<Button>Never drawn</Button>}>
          <p>Shopfront refit.</p>
          <CardSection id="next" title="Next step"><p>Glazing quote due Friday.</p></CardSection>
        </Card>,
      )
      expect(screen.queryByTestId('test.c.footer')).toBeNull()
      expect(screen.queryByRole('button')).toBeNull()
      expect(screen.getByTestId('test.c.section')).toBeInTheDocument()
    })

    it.each(['section', 'article', 'div'] as const)('as="%s": the footer adds no contentinfo landmark and no footer element; passes axe', async (as) => {
      const { container } = render(
        <Card as={as} title="Notifications" testId="test.c" footer={<Button variant="primary">Save</Button>}>
          <p>Weekly summary.</p>
        </Card>,
      )
      expect(screen.queryByRole('contentinfo')).toBeNull()
      expect(container.querySelector('footer')).toBeNull()
      expect(screen.getByTestId('test.c.footer').tagName).toBe('DIV')
      await expectNoAxeViolations()
    })

    it('an empty footer (null, false) draws nothing', () => {
      render(<Card title="Notes" testId="test.c" footer={false}><p>None.</p></Card>)
      expect(screen.queryByTestId('test.c.footer')).toBeNull()
    })

    it('the footer: a top rule in border, the header\'s inline padding, its actions a wrapping Cluster', () => {
      render(<Card title="Team" testId="test.c" footer={<><Button>Resend invite</Button><Button variant="primary">Invite someone</Button></>}><p>Four seats.</p></Card>)
      const el = screen.getByTestId('test.c.footer')
      expect(declared(el, 'Card', 'border-top').at(-1)).toBe('var(--border-width-1) solid var(--border)')
      expect(declared(el, 'Card', 'padding').at(-1)).toBe('var(--space-2) var(--space-4)')
      expect(declared(el, 'Card', 'min-height').at(-1)).toBe('var(--size-target)')
      const row = el.firstElementChild as HTMLElement
      expect(row.className).toMatch(/by-Cluster-cluster/)
      expect(row).toContainElement(screen.getByRole('button', { name: 'Invite someone' }))
    })

    it('the footer row is start-aligned while the card is under 30rem and end-aligned at 30rem and wider (a container query on the card)', () => {
      render(<Card title="Team" testId="test.c" footer={<><Button>Resend invite</Button><Button variant="primary">Invite someone</Button></>}><p>Four seats.</p></Card>)
      const row = screen.getByTestId('test.c.footer').firstElementChild!
      expect(cascaded(row, 'Card', 'justify-content', narrow)).toBeUndefined()
      expect(cascaded(row, 'Cluster', 'justify-content', narrow)).toBeUndefined()
      expect(cascaded(row, 'Card', 'justify-content', wide)).toBe('flex-end')
      // The card is the container the query reads.
      expect(declared(screen.getByTestId('test.c'), 'Card', 'container-type').at(-1)).toBe('inline-size')
    })

    // A size container is as wide as if it were empty, so a shrink-to-fit parent (justify-items: start) left
    // every card 2 px wide (its borders); the card takes its width from its context, a link card included.
    it('the card fills its container: inline-size 100%, a link card included', () => {
      render(
        <>
          <Card title="Team" testId="test.c"><p>Four seats.</p></Card>
          <Card title="Atlas" href="#atlas" testId="test.link"><p>Planning.</p></Card>
        </>,
      )
      for (const id of ['test.c', 'test.link']) expect(declared(screen.getByTestId(id), 'Card', 'inline-size').at(-1), id).toBe('100%')
    })

    it('a fullWidth Button takes the whole row under 30rem and keeps its natural width at 30rem and wider', () => {
      render(<Card title="Team" testId="test.c" footer={<Button variant="primary" fullWidth>Invite someone</Button>}><p>Four seats.</p></Card>)
      const button = screen.getByRole('button', { name: 'Invite someone' })
      expect(cascaded(button, 'Button', 'width', narrow)).toBe('100%')
      expect(cascaded(button, 'Card', 'width', narrow)).toBeUndefined()
      expect(cascaded(button, 'Card', 'width', wide)).toBe('auto')
    })

    it('padding="none": the body runs to the edges and the sections and footer keep their padding', () => {
      render(
        <Card title="Members" padding="none" testId="test.c" footer={<Button>See all</Button>}>
          <p>List</p>
          <CardSection id="plan" title="Plan"><p>Team, yearly</p></CardSection>
        </Card>,
      )
      expect(declared(screen.getByTestId('test.c.body'), 'Card', 'padding').at(-1)).toMatch(/^0(px)?$/)
      expect(declared(screen.getByTestId('test.c.section'), 'Card', 'padding').at(-1)).toBe('var(--space-3) var(--space-4)')
      expect(declared(screen.getByTestId('test.c.footer'), 'Card', 'padding').at(-1)).toBe('var(--space-2) var(--space-4)')
    })

    it('a section carries a top rule, except straight under a header with no body (no double rule)', () => {
      const { unmount } = render(
        <Card title="A" testId="test.c">
          <p>Body</p>
          <CardSection id="s"><p>S</p></CardSection>
        </Card>,
      )
      const rule = (el: Element) => cascaded(el, 'Card', 'border-top', narrow)
      expect(rule(screen.getByTestId('test.c.section'))).toBe('var(--border-width-1) solid var(--border)')
      unmount()
      render(
        <Card title="A" testId="test.c" footer={<Button>Go</Button>}>
          <CardSection id="s"><p>S</p></CardSection>
        </Card>,
      )
      expect(rule(screen.getByTestId('test.c.section'))).toMatch(/^0(px)?$/)
      expect(rule(screen.getByTestId('test.c.footer'))).toBe('var(--border-width-1) solid var(--border)')
    })

    it('a footer straight under a header (no body, no sections) draws one rule, not two', () => {
      render(<Card title="A" testId="test.c" footer={<Button>Go</Button>} />)
      expect(cascaded(screen.getByTestId('test.c.footer'), 'Card', 'border-top', narrow)).toMatch(/^0(px)?$/)
    })

    it('a card inside a section is refused in development: never a nested card', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(() =>
        render(
          <Card title="Outer">
            <CardSection id="s"><Card title="Inner" /></CardSection>
          </Card>,
        ),
      ).toThrow(/never nest/)
      spy.mockRestore()
    })

    it('a section wrapped inside the body, or outside any card, is refused in development', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const Wrapped = () => <CardSection id="s"><p>S</p></CardSection>
      expect(() => render(<Card title="A"><Wrapped /></Card>)).toThrow(/direct child of a Card/)
      expect(() => render(<CardSection id="s"><p>S</p></CardSection>)).toThrow(/direct child of a Card/)
      spy.mockRestore()
    })
  })

  describe('status', () => {
    const narrow = () => false
    const before = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

    it('sits in the header right after the heading and outside it, before sub and actions; the heading keeps the title as its name; passes axe', async () => {
      render(
        <Card title="Northfield Joinery" status={<Tag tone="warning">overdue</Tag>} sub="3 invoices" actions={<Button variant="quiet">Export</Button>} testId="clients.card">
          <p>Body</p>
        </Card>,
      )
      const header = screen.getByTestId('clients.card.header')
      const heading = screen.getByRole('heading', { level: 2, name: 'Northfield Joinery' })
      const status = screen.getByTestId('clients.card.status')
      expect(status).toHaveTextContent('overdue')
      expect(header).toContainElement(status)
      expect(heading).not.toContainElement(status)
      expect(heading.nextElementSibling).toBe(status)
      expect(before(status, screen.getByTestId('clients.card.sub'))).toBe(true)
      expect(before(status, screen.getByTestId('clients.card.actions'))).toBe(true)
      await expectNoAxeViolations()
    })

    it('a region and a Table named by the heading keep the title alone as their name', async () => {
      const { unmount } = render(
        <Card title="Storage" region status={<Tag>full</Tag>} testId="settings.storage">
          <p>Body</p>
        </Card>,
      )
      expect(screen.getByRole('region', { name: 'Storage' })).toBe(screen.getByTestId('settings.storage'))
      await expectNoAxeViolations()
      unmount()
      render(
        <Card title="Health checks" headingId="system.health-heading" status={<Tag tone="danger">failing</Tag>} padding="none" testId="system.health">
          <Table
            labelledBy="system.health-heading"
            columns={[{ key: 'name', header: 'Check', cell: (r: { id: string }) => r.id, isRowHeader: true }]}
            rows={[{ id: 'db' }]}
            rowKey={(r) => r.id}
            testId="system.health.table"
          />
        </Card>,
      )
      expect(screen.getByRole('heading', { name: 'Health checks' })).toBeInTheDocument()
      expect(screen.getByRole('table', { name: 'Health checks' })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Health checks' })).toBe(screen.getByTestId('system.health.table'))
      await expectNoAxeViolations()
    })

    it('with href: the status renders outside the link, which is named by the title and described by the status; actions still not rendered; passes axe', async () => {
      render(
        <Card title="Harbour Lane" href="/p/harbour" status={<Tag tone="success">linked</Tag>} sub="project" actions={<Button>ignored</Button>} testId="picker.project">
          <p>Shopfront refit.</p>
        </Card>,
      )
      const link = screen.getByRole('link', { name: 'Harbour Lane' })
      const status = screen.getByTestId('picker.project.status')
      expect(link).not.toContainElement(status)
      expect(status.id).not.toBe('')
      expect(link).toHaveAttribute('aria-describedby', status.id)
      expect(link).toHaveAccessibleDescription('linked')
      expect(screen.queryByTestId('picker.project.actions')).toBeNull()
      expect(screen.queryByRole('button')).toBeNull()
      await expectNoAxeViolations()
    })

    it('without a status: no status part and no description on the link', () => {
      render(<Card title="Atlas" href="/p/atlas" sub="project" testId="picker.atlas" />)
      expect(screen.queryByTestId('picker.atlas.status')).toBeNull()
      expect(screen.getByRole('link', { name: 'Atlas' })).not.toHaveAttribute('aria-describedby')
    })

    it('a status alone still draws the header row', () => {
      render(<Card status={<Tag>draft</Tag>} testId="test.c"><p>Body</p></Card>)
      expect(screen.getByTestId('test.c.header')).toContainElement(screen.getByTestId('test.c.status'))
    })

    it('sub and actions sit in one end group pushed to the end, so they wrap together and actions never wrap alone to the start', () => {
      render(<Card title="Northfield Joinery" status={<Tag>overdue</Tag>} sub="3 invoices" actions={<Button variant="quiet">Export</Button>} testId="test.c" />)
      const sub = screen.getByTestId('test.c.sub')
      const actions = screen.getByTestId('test.c.actions')
      const group = sub.parentElement!
      expect(actions.parentElement).toBe(group)
      expect(group.parentElement).toBe(screen.getByTestId('test.c.header'))
      expect(group).toBe(screen.getByTestId('test.c.header').lastElementChild)
      expect(cascaded(group, 'Card', 'margin-inline-start', narrow)).toBe('auto')
      expect(cascaded(group, 'Card', 'flex-wrap', narrow)).toBe('wrap')
      expect(cascaded(group, 'Card', 'justify-content', narrow)).toBe('flex-end')
      for (const el of [sub, actions]) expect(cascaded(el, 'Card', 'margin-inline-start', narrow)).toBeUndefined()
    })

    it('a status alone with actions, or with sub alone: the one item is still pushed to the end', () => {
      const { unmount } = render(<Card title="A" status={<Tag>draft</Tag>} actions={<Button>Go</Button>} testId="test.c" />)
      expect(cascaded(screen.getByTestId('test.c.actions').parentElement!, 'Card', 'margin-inline-start', narrow)).toBe('auto')
      unmount()
      render(<Card title="A" sub="2 open" testId="test.c" />)
      expect(cascaded(screen.getByTestId('test.c.sub').parentElement!, 'Card', 'margin-inline-start', narrow)).toBe('auto')
    })

    it('a link or a button in the status is refused in development: the status is never interactive', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(() => render(<Card title="A" status={<Button>Fix</Button>} />)).toThrow(/never interactive/)
      expect(() => render(<Card title="A" status={<a href="/x">x</a>} />)).toThrow(/never interactive/)
      spy.mockRestore()
    })
  })
})

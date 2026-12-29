import { renderToString } from 'react-dom/server'
import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { Link } from '../Link'
import { Popover } from '../Popover'
import { Row, RowList } from '../RowList'
import { Tag } from '../Tag'
import { expectNoAxeViolations } from '../test/a11y'
import { declared } from '../test/css'
import { StatusLine } from '../StatusLine'
import { AppBar } from './AppBar'

describe('AppBar', () => {
  it('the brand is one link home named by the product; context and actions in their slots; passes axe', async () => {
    render(
      <header>
        <AppBar name="Atlas" logo={<img src="/mark.svg" alt="" />} homeHref="/home" actions={<Button>Sam</Button>} testId="app.bar">
          <Button variant="quiet">Acme</Button>
        </AppBar>
      </header>,
    )
    const home = screen.getByRole('link', { name: 'Atlas' })
    expect(home).toHaveAttribute('href', '/home')
    expect(home).toHaveAttribute('data-testid', 'app.bar.home')
    expect(screen.getByTestId('app.bar.context')).toContainElement(screen.getByRole('button', { name: 'Acme' }))
    expect(screen.getByTestId('app.bar.actions')).toContainElement(screen.getByRole('button', { name: 'Sam' }))
    await expectNoAxeViolations()
  })

  it('Enter on the focused brand link goes home', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <AppBar name="Atlas" homeHref="/home" testId="app.bar" />
      </BrickyardProvider>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: 'Atlas' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/home', undefined)
  })

  it('the name is hidden on a narrow bar only when a logo stands for it', () => {
    const hides = (name: HTMLElement) => {
      const rules: CSSStyleRule[] = []
      const walk = (list: CSSRuleList) => {
        for (const r of Array.from(list)) {
          if ('selectorText' in r) rules.push(r as CSSStyleRule)
          else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
        }
      }
      for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules)
      return rules.some((r) => r.selectorText.includes('by-AppBar') && r.style.getPropertyValue('clip-path') === 'inset(50%)' && name.matches(r.selectorText))
    }
    const { unmount } = render(
      <AppBar name="Atlas" logo={<img src="/mark.svg" alt="" />} testId="test.a">
        <Button variant="quiet">Acme</Button>
      </AppBar>,
    )
    expect(hides(screen.getByText('Atlas'))).toBe(true)
    unmount()
    // no logo: the name is all the link shows, so it stays
    render(
      <AppBar name="Atlas" testId="test.b">
        <Button variant="quiet">Acme</Button>
      </AppBar>,
    )
    expect(hides(screen.getByText('Atlas'))).toBe(false)
    expect(screen.getByRole('link', { name: 'Atlas' })).toBeVisible()
  })

  it('status: after the actions on a compact bar, before them on a wider one; passes axe', async () => {
    let width = 390
    const layout = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width)
    try {
      const bar = (key: string) => (
        <AppBar key={key} name="Atlas" status={<StatusLine message="3 of 8 photos ready" />} actions={<Button>Sam</Button>} testId="app.bar" />
      )
      const parts = () => [...screen.getByTestId('app.bar').children].map((e) => e.getAttribute('data-testid'))
      const { rerender } = render(bar('phone'))
      expect(parts()).toEqual(['app.bar.home', 'app.bar.actions', 'app.bar.status'])
      expect(screen.getByTestId('app.bar')).toHaveAttribute('data-status-row')
      await expectNoAxeViolations()
      width = 1000
      rerender(bar('desk'))
      expect(parts()).toEqual(['app.bar.home', 'app.bar.status', 'app.bar.actions'])
      expect(screen.getByTestId('app.bar')).not.toHaveAttribute('data-status-row')
    } finally {
      layout.mockRestore()
    }
  })

  it('status in a server render: not measured, so the stylesheet decides the row', () => {
    const html = renderToString(<AppBar name="Atlas" status="Offline" actions={<Button>Sam</Button>} />)
    expect(html).toContain('data-status-row="auto"')
    expect(html.indexOf('Offline')).toBeLessThan(html.indexOf('Sam'))
    expect(renderToString(<AppBar name="Atlas" />)).not.toContain('data-status-row')
  })

  it('actions: a button held to one line (lineClamp) grows from its smallest width to its own text; other buttons do not', () => {
    render(<AppBar name="Atlas" homeHref="/" actions={<><Button testId="t.help">Help</Button><Button lineClamp={1} testId="t.name">Alexandra Konstantinopoulou</Button></>} testId="t.bar" />)
    const read = (el: HTMLElement) => ['flex-grow', 'flex-basis', 'max-width'].map((prop) => declared(el, 'AppBar', prop).at(-1))
    expect(read(screen.getByTestId('t.bar.actions'))).toEqual(['1000', '0px', 'max-content'])
    expect(read(screen.getByTestId('t.name'))).toEqual(['1', '0px', 'max-content'])
    expect(read(screen.getByTestId('t.help'))).toEqual([undefined, undefined, undefined])
  })

  it('brand only: no empty slots', () => {
    render(<AppBar name="Docs" testId="test.b" />)
    expect(screen.getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/')
    expect(screen.queryByTestId('test.b.context')).toBeNull()
    expect(screen.queryByTestId('test.b.actions')).toBeNull()
    expect(screen.queryByTestId('test.b.status')).toBeNull()
  })

  // The bar is a size container, as wide as if it were empty, so a shrink-to-fit parent (justify-items:
  // start) left it 32 px wide (its padding); it takes its width from its context.
  it('the bar fills its container: an inline-size container with inline-size 100%', () => {
    render(<AppBar name="Docs" testId="test.b" />)
    const bar = screen.getByTestId('test.b')
    expect(declared(bar, 'AppBar', 'container-type').at(-1)).toBe('inline-size')
    expect(declared(bar, 'AppBar', 'inline-size').at(-1)).toBe('100%')
  })
  it('the switcher pattern: a Popover whose trigger shows the image, name, kind and a trailing chevron; the name says both, aria-expanded follows the popover', async () => {
    const user = setupUser()
    render(
      <header>
        <AppBar name="Atlas" logo={<img src="/mark.svg" alt="" />} testId="app.bar">
          <Popover trigger={<Button variant="quiet" icon={<img src="/harbour.svg" alt="" />} detail="Project" iconEnd={<Icon name="chevron-down" size="sm" />} testId="app.switcher">Harbour</Button>} title="Workspaces">
            <RowList label="Workspaces">
              <Row id="harbour" href="/w/harbour" title="Harbour" meta="Project" end={<Tag tone="warning">2 waiting</Tag>} />
              <Row id="beacon" href="/w/beacon" title="Beacon" meta="Campaign" />
            </RowList>
            <Link href="/workspaces" variant="standalone">All workspaces</Link>
          </Popover>
        </AppBar>
      </header>,
    )
    const trigger = screen.getByRole('button', { name: 'Harbour, Project' })
    expect(screen.getByTestId('app.bar.context')).toContainElement(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger.lastElementChild).toBe(screen.getByTestId('app.switcher.icon-end'))
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('dialog', { name: 'Workspaces' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All workspaces' })).toHaveAttribute('href', '/workspaces')
    await expectNoAxeViolations()
  })
  it('width lines the bar up with a Container of the same width: data-width, and a padding that centres the row in that measure', () => {
    render(
      <>
        <AppBar name="Docs" width="text" testId="test.text-width" />
        <AppBar name="Docs" testId="test.full-width" />
      </>,
    )
    expect(screen.getByTestId('test.text-width')).toHaveAttribute('data-width', 'text')
    expect(screen.getByTestId('test.full-width')).toHaveAttribute('data-width', 'full')
    const pad = (el: Element) => declared(el, 'AppBar', 'padding-inline').at(-1)
    expect(pad(screen.getByTestId('test.text-width'))).toBe('max(var(--space-gutter), (100% - var(--size-measure)) / 2)')
    expect(pad(screen.getByTestId('test.full-width'))).toBe('var(--space-gutter)')
  })
})

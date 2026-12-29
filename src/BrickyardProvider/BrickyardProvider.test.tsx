import { render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { Link as AriaLink, useLocale } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'
import baseCss from '../styles/base.css?raw'
import { BrickyardProvider, useBrickyard } from './BrickyardProvider'

function Clock() {
  const { now, random, testMode } = useBrickyard()
  return (
    <p>
      <span data-testid="now">{now().toISOString()}</span>
      <span data-testid="r">{random().toFixed(6)}</span>
      <span data-testid="mode">{String(testMode)}</span>
    </p>
  )
}

describe('BrickyardProvider', () => {
  it('follows the system scheme by default: no data-theme on <html>', () => {
    render(<BrickyardProvider>x</BrickyardProvider>)
    expect(document.documentElement).not.toHaveAttribute('data-theme')
    expect(document.documentElement).not.toHaveAttribute('data-test-mode')
  })

  it('sets light or dark on <html>, so portalled overlays share it', () => {
    const { rerender } = render(<BrickyardProvider colorScheme="dark">x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    rerender(<BrickyardProvider colorScheme="light">x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })

  it('test mode: data-test-mode on <html>, a fixed clock and a seeded random', () => {
    render(
      <BrickyardProvider testMode={{ now: '2026-03-04T05:06:07Z', seed: 7 }}>
        <Clock />
      </BrickyardProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-test-mode')
    expect(screen.getByTestId('now')).toHaveTextContent('2026-03-04T05:06:07.000Z')
    expect(screen.getByTestId('mode')).toHaveTextContent('true')
    const first = screen.getByTestId('r').textContent
    render(
      <BrickyardProvider testMode={{ seed: 7 }}>
        <Clock />
      </BrickyardProvider>,
    )
    expect(screen.getAllByTestId('r')[1]).toHaveTextContent(first ?? '')
  })

  it('an app-level reduce-motion setting marks <html>', () => {
    render(<BrickyardProvider reduceMotion>x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('data-reduce-motion')
  })

  it('locale: lang and dir on <html>, right-to-left for Arabic', () => {
    const { rerender } = render(<BrickyardProvider locale="ar">x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('lang', 'ar')
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    rerender(<BrickyardProvider locale="de-DE">x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('lang', 'de-DE')
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
  })

  it('locale: gives <html> back its own lang and dir when the locale goes away', () => {
    document.documentElement.setAttribute('lang', 'en-GB')
    document.documentElement.removeAttribute('dir')
    const { rerender } = render(<BrickyardProvider locale="ar">x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    rerender(<BrickyardProvider>x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('lang', 'en-GB')
    expect(document.documentElement).not.toHaveAttribute('dir')
  })

  it('locale: components read the direction (a right-to-left locale reaches React Aria)', () => {
    function Dir() {
      return <span data-testid="dir">{useLocale().direction}</span>
    }
    render(
      <BrickyardProvider locale="ar">
        <Dir />
      </BrickyardProvider>,
    )
    expect(screen.getByTestId('dir')).toHaveTextContent('rtl')
  })

  it('test mode the page set before the app loaded (a Playwright init script) is kept, and is test mode for components', () => {
    document.documentElement.setAttribute('data-test-mode', '')
    const { rerender } = render(
      <BrickyardProvider>
        <Clock />
      </BrickyardProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-test-mode')
    expect(screen.getByTestId('mode')).toHaveTextContent('true')
    expect(screen.getByTestId('now')).toHaveTextContent('2026-01-01T12:00:00.000Z')
    rerender(
      <BrickyardProvider colorScheme="dark">
        <Clock />
      </BrickyardProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-test-mode')
  })

  it('test mode the provider set is taken off again when the app turns it off', () => {
    const { rerender } = render(<BrickyardProvider testMode>x</BrickyardProvider>)
    expect(document.documentElement).toHaveAttribute('data-test-mode')
    rerender(<BrickyardProvider>x</BrickyardProvider>)
    expect(document.documentElement).not.toHaveAttribute('data-test-mode')
  })

  it('test mode stops every transition and animation and makes scrolling instant, the page itself included', () => {
    const style = document.createElement('style')
    style.textContent = baseCss.replace(/@import[^;]+;/g, '')
    document.head.append(style)
    try {
      document.documentElement.setAttribute('data-test-mode', '')
      const inner = document.createElement('div')
      document.body.append(inner)
      const rules: CSSStyleRule[] = []
      const walk = (list: CSSRuleList) => {
        for (const r of Array.from(list)) {
          if ('selectorText' in r) rules.push(r as CSSStyleRule)
          else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
        }
      }
      if (style.sheet) walk(style.sheet.cssRules)
      const declaring = (el: Element, prop: string) => rules.filter((r) => r.style.getPropertyValue(prop) !== '' && el.matches(r.selectorText)).map((r) => r.style.getPropertyValue(prop))
      for (const el of [document.documentElement, inner]) {
        expect(declaring(el, 'scroll-behavior'), el.tagName).toContain('auto')
        expect(declaring(el, 'transition'), el.tagName).toContain('none')
        expect(declaring(el, 'animation'), el.tagName).toContain('none')
      }
      inner.remove()
    } finally {
      style.remove()
    }
  })

  it('a relative href (?tab=x, ../x) is resolved against where the app is before the router gets it', async () => {
    const navigate = vi.fn()
    render(
      <BrickyardProvider
        navigate={navigate}
        currentHref={() => '/orders/1041?tab=items#top'}
      >
        <AriaLink href="?tab=history">History</AriaLink>
        <AriaLink href="../1042">Next order</AriaLink>
        <AriaLink href="/settings">Settings</AriaLink>
      </BrickyardProvider>,
    )
    const user = setupUser()
    await user.click(screen.getByRole('link', { name: 'History' }))
    await user.click(screen.getByRole('link', { name: 'Next order' }))
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    expect(navigate.mock.calls.map((c) => c[0])).toEqual(['/orders/1041?tab=history', '/1042', '/settings'])
  })

  it('without currentHref, a relative href is resolved against the page address', async () => {
    window.history.replaceState(null, '', '/projects/atlas?tab=notes')
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <AriaLink href="?tab=files">Files</AriaLink>
      </BrickyardProvider>,
    )
    await setupUser().click(screen.getByRole('link', { name: 'Files' }))
    expect(navigate).toHaveBeenCalledWith('/projects/atlas?tab=files', undefined)
    window.history.replaceState(null, '', '/')
  })
})

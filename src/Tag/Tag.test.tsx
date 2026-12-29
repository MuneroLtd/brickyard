import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { expectNoAxeViolations } from '../test/a11y'
import { setupUser } from '../test-kit'
import { Tag } from './Tag'

describe('Tag', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('a chip in words, neutral by default, with test ID, data-state and data-tone; passes axe', async () => {
    render(<Tag testId="order.status">draft</Tag>)
    const tag = screen.getByTestId('order.status')
    expect(tag).toHaveTextContent('draft')
    expect(tag).toHaveAttribute('data-tone', 'neutral')
    expect(tag).toHaveAttribute('data-state', 'idle')
    expect(tag).toHaveClass('by-Tag-chip')
    await expectNoAxeViolations()
  })

  it.each(['neutral', 'info', 'success', 'warning', 'danger', 'special'] as const)('tone %s is exposed as data-tone', (tone) => {
    render(<Tag tone={tone} testId="test.t">x</Tag>)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-tone', tone)
  })

  it('pill: a decorative dot by default; hollow and none are possible', () => {
    const { rerender } = render(
      <Tag shape="pill" testId="test.p">
        2 workers online
      </Tag>,
    )
    const dot = screen.getByTestId('test.p').querySelector('[aria-hidden="true"]')
    expect(dot).not.toBeNull()
    expect(screen.getByTestId('test.p')).toHaveTextContent('2 workers online')
    rerender(
      <Tag shape="pill" dot="hollow" testId="test.p">
        idle
      </Tag>,
    )
    expect(screen.getByTestId('test.p').querySelector('.by-Tag-hollow')).not.toBeNull()
    rerender(
      <Tag shape="pill" dot={false} testId="test.p">
        idle
      </Tag>,
    )
    expect(screen.getByTestId('test.p').querySelector('[aria-hidden="true"]')).toBeNull()
  })

  it('a chip never shows a dot; hatched marks a share', () => {
    render(
      <Tag pattern="hatched" dot testId="test.c">
        duty 25%
      </Tag>,
    )
    expect(screen.getByTestId('test.c').querySelector('[aria-hidden="true"]')).toBeNull()
    expect(screen.getByTestId('test.c')).toHaveClass('by-Tag-hatched')
  })

  it('pulse marks only the dot', () => {
    render(
      <Tag shape="pill" pulse testId="test.p">
        listening
      </Tag>,
    )
    expect(screen.getByTestId('test.p').querySelector('.by-Tag-pulse')).toHaveAttribute('aria-hidden', 'true')
  })
  it('tone danger is data-state="error"; every other tone is idle', () => {
    const { rerender } = render(<Tag tone="danger" testId="test.t">failed</Tag>)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'error')
    rerender(<Tag shape="pill" tone="danger" testId="test.t">offline</Tag>)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'error')
    for (const tone of ['neutral', 'info', 'success', 'warning', 'special'] as const) {
      rerender(<Tag tone={tone} testId="test.t">x</Tag>)
      expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'idle')
    }
  })

  it.each([
    ['empty', ''],
    ['whitespace', '   '],
    ['nothing', null],
    ['blank pieces', ['', ' ', false]],
  ] as const)('blank words (%s) throw outside production, so colour is never the only signal', (_name, words) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Tag tone="danger">{words}</Tag>)).toThrow(/Tag: .*words/)
  })

  it('words given as a number or an element are not blank', () => {
    render(
      <>
        <Tag testId="test.n">{0}</Tag>
        <Tag testId="test.e">
          <b>ads-b</b>
        </Tag>
      </>,
    )
    expect(screen.getByTestId('test.n')).toHaveTextContent('0')
    expect(screen.getByTestId('test.e')).toHaveTextContent('ads-b')
  })

  it('blank words are not checked in a production build', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(() => render(<Tag testId="test.b">{' '}</Tag>)).not.toThrow()
  })

  it('the pill dot is the part <testId>.dot', () => {
    render(
      <Tag shape="pill" testId="test.p">
        2 workers online
      </Tag>,
    )
    const dot = screen.getByTestId('test.p.dot')
    expect(dot).toHaveAttribute('aria-hidden', 'true')
    expect(dot).toHaveClass('by-Tag-dot')
  })

  it('announce + label: a pill that is role=status named by its label, announcing its words as they change; passes axe', async () => {
    const { rerender } = render(
      <Tag shape="pill" announce label="Connection" testId="test.s">
        online
      </Tag>,
    )
    const pill = screen.getByRole('status', { name: 'Connection' })
    expect(pill).toBe(screen.getByTestId('test.s'))
    expect(pill).toHaveTextContent('online')
    rerender(
      <Tag shape="pill" tone="danger" announce label="Connection" testId="test.s">
        offline
      </Tag>,
    )
    expect(screen.getByRole('status', { name: 'Connection' })).toHaveTextContent('offline')
    await expectNoAxeViolations()
  })

  it('without announce a tag is plain text: no role and no name', () => {
    render(<Tag shape="pill" testId="test.q">online</Tag>)
    expect(screen.getByTestId('test.q')).not.toHaveAttribute('role')
    expect(screen.getByTestId('test.q')).not.toHaveAttribute('aria-label')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each([
    ['announce with no label', () => <Tag shape="pill" announce>online</Tag>, /announce needs a label/],
    ['announce on a chip', () => <Tag announce label="Connection">online</Tag>, /announce is a pill's/],
    ['label with no announce', () => <Tag shape="pill" label="Connection">online</Tag>, /label names a status pill/],
  ])('%s throws outside production', (_name, make, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(make())).toThrow(message)
  })
  it('href: a pill that is a link named by its words, the part <testId>.link around the pill; passes axe', async () => {
    render(
      <Tag shape="pill" href="#devices" testId="test.l">Live · 3 devices</Tag>,
    )
    const link = screen.getByRole('link', { name: 'Live · 3 devices' })
    expect(link).toBe(screen.getByTestId('test.l.link'))
    expect(link).toHaveAttribute('href', '#devices')
    expect(link).toHaveClass('by-Tag-link')
    expect(link).toContainElement(screen.getByTestId('test.l'))
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-tone', 'neutral')
    await expectNoAxeViolations()
  })

  it('href: Enter on the focused link pill goes to its page', async () => {
    const user = setupUser()
    const navigate = vi.fn()
    render(
      <BrickyardProvider navigate={navigate}>
        <Tag shape="pill" href="/devices" testId="test.l">Live · 3 devices</Tag>
      </BrickyardProvider>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: 'Live · 3 devices' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(navigate).toHaveBeenCalledWith('/devices', undefined)
  })

  it('href: pressing the link gives data-pressed at once, for the pressed scale', () => {
    render(
      <Tag shape="pill" href="#devices" testId="test.l">Live</Tag>,
    )
    const link = screen.getByTestId('test.l.link')
    fireEvent.pointerDown(link, { pointerType: 'mouse', button: 0, pointerId: 1 })
    expect(link).toHaveAttribute('data-pressed', 'true')
    fireEvent.pointerUp(link, { pointerType: 'mouse', button: 0, pointerId: 1 })
  })

  it.each([
    [
      'href with announce',
      () => <Tag shape="pill" href="#c" announce label="Connection">online</Tag>,
      /href .*announce|announce .*href/,
    ],
    [
      'href on a chip',
      () => <Tag href="#c">ads-b</Tag>,
      /href is a pill's/,
    ],
  ])('%s throws outside production', (_name, make, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(make())).toThrow(message)
  })

  it.each(['info', 'success', 'warning', 'danger', 'special'] as const)('pulse on a %s pill throws outside production: only the neutral dot pulses', (tone) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Tag shape="pill" tone={tone} pulse>busy</Tag>)).toThrow(/pulse .*neutral/)
  })

  it('the pulse is paused while the page is hidden and runs again when it is shown', () => {
    let state: DocumentVisibilityState = 'hidden'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    try {
      render(
        <Tag shape="pill" pulse testId="test.p">
          live
        </Tag>,
      )
      const dot = screen.getByTestId('test.p.dot')
      expect(dot).toHaveClass('by-Tag-pulse')
      expect(dot).toHaveClass('by-Tag-paused')
      act(() => {
        state = 'visible'
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(dot).not.toHaveClass('by-Tag-paused')
      act(() => {
        state = 'hidden'
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(dot).toHaveClass('by-Tag-paused')
    } finally {
      // The prototype's getter answers again.
      Reflect.deleteProperty(document, 'visibilityState')
    }
  })
})

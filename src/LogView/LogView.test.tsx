import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { type LogLine, LogView, type LogViewProps } from './LogView'

const line = (n: number, more: Partial<LogLine> = {}): LogLine => ({ id: n, text: `step ${n}`, ...more })
const many = (count: number, from = 1): readonly LogLine[] => Array.from({ length: count }, (_, i) => line(from + i))

const LINES: readonly LogLine[] = [
  line(1, { time: '09:00:01', level: 'info', text: 'Build started' }),
  line(2, { time: '09:00:02', level: 'debug', text: 'Cache read' }),
  line(3, { time: '09:00:03', level: 'warning', text: 'An old package is used' }),
  line(4, { time: '09:00:04', level: 'error', text: 'The build stopped' }),
]

const App = (props: Partial<LogViewProps>) => <LogView label="Build log" lines={LINES} testId="build.log" {...props} />
const region = () => screen.getByRole('region', { name: 'Build log' })
const drawn = () => screen.queryAllByRole('listitem')
const texts = () => drawn().map((el) => el.querySelector('[data-part="text"]')?.textContent)
const box = () => screen.getByRole('searchbox', { name: 'Search this log' })
const status = () => screen.getByTestId('build.log.status')

// jsdom lays nothing out: each line is 20 px high and the log shows 400 px.
const LINE = 20
const SHOWN = 400
function layOut() {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(SHOWN)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    const list = this.querySelector('ol')
    return list ? Number.parseFloat(list.style.blockSize) || list.children.length * LINE : 0
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, 600, this.tagName === 'LI' ? LINE : 0)
  })
}
const scrollTo = (top: number) => {
  act(() => {
    region().scrollTop = top
    fireEvent.scroll(region())
  })
}
const atEnd = () => region().scrollTop + SHOWN === region().scrollHeight

beforeEach(layOut)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('LogView', () => {
  it('takes focus once its lines are taller than its box, though no resize is reported', () => {
    const { rerender } = render(<App />)
    expect(region()).toHaveAttribute('tabindex', '-1')
    rerender(<App lines={Array.from({ length: 100 }, (_, i) => line(i, { text: 'Line ' + String(i) }))} />)
    expect(region()).toHaveAttribute('tabindex', '0')
  })

  it('draws each line with its time and its level in words, and passes axe', async () => {
    const { container } = render(<App />)
    expect(drawn()).toHaveLength(4)
    expect(drawn()[3]).toHaveTextContent('09:00:04 Error The build stopped')
    expect(drawn()[2]).toHaveTextContent('Warning')
    expect(screen.getByTestId('build.log')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations(container)
  })

  it('draws script and markup in a line as text, also around a word that is searched', async () => {
    const user = setupUser()
    const nasty = '<script>window.hit = true</script><img src=x onerror="window.hit = true"> <b>bold</b> &amp;'
    render(<App lines={[line(1, { text: nasty, time: '<i>now</i>' })]} />)
    expect(texts()).toEqual([nasty])
    await user.type(box(), 'onerror')
    await waitFor(() => expect(drawn()[0]?.querySelectorAll('mark')).toHaveLength(1))
    expect(texts()).toEqual([nasty])
    expect(region().querySelector('script, img, b, i')).toBeNull()
    expect(window).not.toHaveProperty('hit')
  })

  it('has no live region on the lines, or around them', () => {
    render(<App isStreaming />)
    expect(screen.queryByRole('log')).toBeNull()
    for (const live of document.querySelectorAll('[aria-live], [role="status"], [role="alert"], [role="log"], output')) {
      expect(live.contains(region())).toBe(false)
      expect(region().contains(live)).toBe(false)
    }
  })

  describe('very many lines', () => {
    it('draws a few of 100,000, and each says its place among all', () => {
      render(<App lines={many(100_000)} />)
      expect(drawn().length).toBeLessThan(100)
      expect(drawn()[0]).toHaveAttribute('aria-posinset', '1')
      expect(drawn()[0]).toHaveAttribute('aria-setsize', '100000')
      expect(region().scrollHeight).toBeGreaterThan(1_000_000)
    })

    it('draws the lines scrolled to', () => {
      render(<App lines={many(100_000)} />)
      const middle = region().scrollHeight / 2
      scrollTo(middle)
      expect(drawn().length).toBeLessThan(100)
      const first = Number(drawn()[0]?.getAttribute('aria-posinset'))
      expect(first).toBeGreaterThan(40_000)
      expect(texts()[0]).toBe(`step ${first}`)
    })

    it('another log in the same place opens at its first line', () => {
      const { rerender } = render(<App lines={many(1000)} />)
      scrollTo(300 * LINE)
      rerender(<App lines={many(1000, 5001)} />)
      expect(region().scrollTop).toBe(0)
      expect(texts()[0]).toBe('step 5001')
    })

    it('draws every one of a short log, so the browser can find words in it', () => {
      render(<App lines={many(500)} />)
      expect(drawn()).toHaveLength(500)
    })
  })

  describe('following', () => {
    it('opens at the end of a stream, and stays there as lines come', () => {
      const { rerender } = render(<App lines={many(1000)} isStreaming />)
      expect(atEnd()).toBe(true)
      expect(texts().at(-1)).toBe('step 1000')
      expect(status()).toHaveTextContent('Following new lines')
      rerender(<App lines={many(1200)} isStreaming />)
      expect(atEnd()).toBe(true)
      expect(texts().at(-1)).toBe('step 1200')
    })

    it('stops when the person scrolls up, says so, keeps their place and counts the new lines in words', () => {
      const onFollowingChange = vi.fn()
      const { rerender } = render(<App lines={many(1000)} isStreaming onFollowingChange={onFollowingChange} />)
      const up = region().scrollTop - 300
      scrollTo(up)
      expect(onFollowingChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(status()).toHaveTextContent('Paused')
      rerender(<App lines={many(1012)} isStreaming onFollowingChange={onFollowingChange} />)
      expect(region().scrollTop).toBe(up)
      expect(screen.getByTestId('build.log.new')).toHaveTextContent('New lines: 12')
      expect(status()).toHaveTextContent(/^Paused$/)
    })

    it('stops for a scroll of a few pixels', () => {
      render(<App lines={many(1000)} isStreaming />)
      scrollTo(region().scrollTop - 4)
      expect(status()).toHaveTextContent('Paused')
    })

    it('goes on when the person scrolls back to the end', () => {
      render(<App lines={many(1000)} isStreaming />)
      scrollTo(region().scrollTop - 300)
      scrollTo(region().scrollHeight - SHOWN)
      expect(status()).toHaveTextContent('Following new lines')
      expect(screen.queryByTestId('build.log.new')).toBeNull()
    })

    it('stops and goes on by its button, which keeps focus', async () => {
      const user = setupUser()
      const { rerender } = render(<App lines={many(1000)} isStreaming />)
      await user.click(screen.getByRole('button', { name: 'Pause' }))
      expect(status()).toHaveTextContent('Paused')
      const place = region().scrollTop
      rerender(<App lines={many(1100)} isStreaming />)
      expect(region().scrollTop).toBe(place)
      const follow = screen.getByRole('button', { name: 'Follow' })
      expect(follow).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(atEnd()).toBe(true)
      expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus()
    })

    it('keeps the line being read when the app drops the oldest ones', () => {
      const { rerender } = render(<App lines={many(2000)} isStreaming defaultFollowing={false} />)
      scrollTo(1000 * LINE)
      rerender(<App lines={many(2000, 301)} isStreaming defaultFollowing={false} />)
      expect(region().scrollTop).toBe(700 * LINE)
      expect(screen.getByTestId('build.log.new')).toHaveTextContent('New lines: 300')
    })

    it('does not drift when the browser rounds the place it is given', () => {
      const { rerender } = render(<App lines={many(2000)} isStreaming defaultFollowing={false} />)
      let top = 0
      vi.spyOn(region(), 'scrollTop', 'get').mockImplementation(() => top)
      vi.spyOn(region(), 'scrollTop', 'set').mockImplementation((next) => {
        top = Math.floor(next)
      })
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        return new DOMRect(0, 0, 600, this.tagName === 'LI' ? 20.7 : 0)
      })
      scrollTo(20_000)
      // How far line 1000 is from the top of the view.
      const place = () => {
        const above = drawn().findIndex((el) => el.dataset.key === '1000')
        expect(above).toBeGreaterThan(0)
        return Number.parseFloat(region().querySelector('ol')?.style.paddingBlockStart ?? '') + above * 20.7 - top
      }
      const start = place()
      for (let from = 2; from <= 40; from += 1) {
        rerender(<App lines={many(2000, from)} isStreaming defaultFollowing={false} />)
        fireEvent.scroll(region())
      }
      expect(Math.abs(place() - start)).toBeLessThan(2)
    })

    it('can be controlled', () => {
      const onFollowingChange = vi.fn()
      const { rerender } = render(<App lines={many(1000)} isStreaming isFollowing onFollowingChange={onFollowingChange} />)
      scrollTo(region().scrollTop - 300)
      expect(onFollowingChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(status()).toHaveTextContent('Following new lines')
      rerender(<App lines={many(1000)} isStreaming isFollowing={false} onFollowingChange={onFollowingChange} />)
      expect(status()).toHaveTextContent('Paused')
    })

    it('a log that has ended has no Pause button, and focus on it goes to the lines', async () => {
      const user = setupUser()
      const { rerender } = render(<App lines={many(1000)} isStreaming />)
      await user.tab()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus()
      rerender(<App lines={many(1000)} />)
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull()
      await waitFor(() => expect(region()).toHaveFocus())
      expect(status()).toBeEmptyDOMElement()
    })
  })

  describe('search', () => {
    it('leaves the lines with the words, marks them, and announces how many', async () => {
      const user = setupUser()
      const { container } = render(<App />)
      await user.type(box(), 'BUILD')
      await waitFor(() => expect(texts()).toEqual(['Build started', 'The build stopped']))
      expect([...region().querySelectorAll('mark')].map((el) => el.textContent)).toEqual(['Build', 'build'])
      expect(screen.getByTestId('build.log.found')).toHaveTextContent('Lines found: 2')
      expect(screen.getByTestId('build.log.found-status')).toHaveTextContent('Lines found: 2')
      await expectNoAxeViolations(container)
    })

    it('finds a level by its word, and a time', async () => {
      const user = setupUser()
      render(<App />)
      await user.type(box(), 'warning')
      await waitFor(() => expect(texts()).toEqual(['An old package is used']))
      await user.clear(box())
      await user.type(box(), '09:00:02')
      await waitFor(() => expect(texts()).toEqual(['Cache read']))
    })

    it('reads signs as they are, not as a pattern', async () => {
      const user = setupUser()
      render(<App lines={[line(1, { text: 'a.c (x) [y] \\d+ $' }), line(2, { text: 'abc' })]} />)
      await user.type(box(), 'a.c (x) [[y] \\d+ $')
      await waitFor(() => expect(drawn()).toHaveLength(1))
      expect(region().querySelector('mark')).toHaveTextContent('a.c (x) [y] \\d+ $')
    })

    it('announces a second search that finds as many', async () => {
      render(<App />)
      const announced = () => screen.getByTestId('build.log.found-status').firstElementChild
      fireEvent.change(box(), { target: { value: 'cache' } })
      await waitFor(() => expect(texts()).toEqual(['Cache read']))
      const first = announced()
      fireEvent.change(box(), { target: { value: 'package' } })
      await waitFor(() => expect(texts()).toEqual(['An old package is used']))
      expect(announced()).toHaveTextContent('Lines found: 1')
      expect(announced()).not.toBe(first)
    })

    it('stays by the line being read when only lines before it have the words', async () => {
      render(<App lines={many(3000)} />)
      scrollTo(2900 * LINE)
      fireEvent.change(box(), { target: { value: 'step 1' } })
      await waitFor(() => expect(screen.getByTestId('build.log.found')).toHaveTextContent('Lines found: 1111'))
      expect(atEnd()).toBe(true)
    })

    it('does not announce each line found while a stream runs', async () => {
      const user = setupUser()
      const { rerender } = render(<App lines={many(20)} isStreaming />)
      await user.type(box(), 'step')
      await waitFor(() => expect(screen.getByTestId('build.log.found-status')).toHaveTextContent('Lines found: 20'))
      rerender(<App lines={many(25)} isStreaming />)
      expect(screen.getByTestId('build.log.found')).toHaveTextContent('Lines found: 25')
      expect(screen.getByTestId('build.log.found-status')).toHaveTextContent('Lines found: 20')
    })

    it('says when no line has the words, and shows all again when cleared', async () => {
      const user = setupUser()
      render(<App />)
      await user.type(box(), 'zzz')
      await waitFor(() => expect(screen.getByTestId('build.log.none')).toHaveTextContent('No line has these words.'))
      expect(screen.getByTestId('build.log.found-status')).toHaveTextContent('Lines found: 0')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(drawn()).toHaveLength(4))
    })

    it('cleared, it stays at the line being read, now among its neighbours', async () => {
      const user = setupUser()
      render(<App lines={many(5000)} />)
      await user.type(box(), 'step 4321')
      await waitFor(() => expect(texts()).toEqual(['step 4321']))
      await user.clear(box())
      await waitFor(() => expect(region().scrollTop).toBe(4320 * LINE))
      expect(texts()).toContain('step 4322')
    })

    it('puts what is typed in no id and no attribute but the box', async () => {
      const user = setupUser()
      render(<App />)
      await user.type(box(), 'qzjx')
      for (const el of document.querySelectorAll('*')) if (el !== box()) for (const { value } of el.attributes) expect(value).not.toContain('qzjx')
    })
  })

  describe('loading, failed and empty', () => {
    it('says it has no lines yet', () => {
      render(<App lines={[]} emptyText="The build has not started." />)
      expect(screen.getByTestId('build.log')).toHaveAttribute('data-state', 'empty')
      expect(screen.getByTestId('build.log.empty')).toHaveTextContent('The build has not started.')
    })

    it('loads', () => {
      render(<App lines={[]} isBusy />)
      expect(screen.getByTestId('build.log')).toHaveAttribute('data-state', 'loading')
      expect(screen.getByTestId('build.log.loading')).toHaveTextContent('Loading…')
      expect(region()).toHaveAttribute('aria-busy', 'true')
    })

    it('fails, in place of the lines or over the ones it has', async () => {
      const failure = <LoadFailure title="The log could not be loaded.">The server did not answer.</LoadFailure>
      const { container, rerender } = render(<App lines={[]} error={failure} />)
      expect(screen.getByTestId('build.log')).toHaveAttribute('data-state', 'error')
      expect(screen.getByText('The log could not be loaded.')).toBeVisible()
      rerender(<App error={failure} />)
      expect(drawn()).toHaveLength(4)
      expect(screen.getByText('The log could not be loaded.')).toBeVisible()
      await expectNoAxeViolations(container)
    })
  })

  it('the lines are one tab stop while they scroll, and the browser keeps the keys that scroll', async () => {
    const user = setupUser()
    render(<App lines={many(1000)} />)
    await user.tab()
    await user.tab()
    expect(region()).toHaveFocus()
    const seen: string[] = []
    region().addEventListener('keydown', (e) => seen.push(e.key + (e.defaultPrevented ? ' taken' : '')))
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowUp}')
    await user.keyboard('{PageDown}')
    await user.keyboard('{PageUp}')
    await user.keyboard('{End}')
    await user.keyboard('{Home}')
    expect(seen).toEqual(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home'])
  })

  it('a log that fits is no tab stop', async () => {
    const user = setupUser()
    render(<App />)
    await user.tab()
    await user.tab()
    expect(region()).not.toHaveFocus()
  })

  it('can be named by a heading; one of the two names is asked for', () => {
    render(
      <>
        <h2 id="title">Import log</h2>
        <LogView labelledBy="title" lines={LINES} />
      </>,
    )
    expect(screen.getByRole('region', { name: 'Import log' })).toBeInTheDocument()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<LogView lines={LINES} />)).toThrow(/label or labelledBy/)
  })

  it('takes the app’s own actions beside the search, and other words', () => {
    render(<App isStreaming actions={<Button>Copy the log</Button>} words={{ search: 'Protokoll durchsuchen', pause: 'Anhalten', following: 'Neue Zeilen folgen', error: 'Fehler' }} />)
    expect(screen.getByRole('button', { name: 'Copy the log' })).toBeVisible()
    expect(screen.getByRole('searchbox', { name: 'Protokoll durchsuchen' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Anhalten' })).toBeVisible()
    expect(status()).toHaveTextContent('Neue Zeilen folgen')
    expect(within(region()).getByText('Fehler')).toBeVisible()
  })

  it('is drawn by a server: the first lines, or the last of a stream', () => {
    const still = renderToString(<App lines={many(5000)} />)
    expect(still).toContain('>step 1<')
    expect(still).not.toContain('>step 5000<')
    expect(renderToString(<App lines={many(5000)} isStreaming />)).toContain('>step 5000<')
  })
})

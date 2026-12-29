import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { CutContext } from '../internal/cutContent'
import { withWidth } from '../test/width'
import { DiffView, type DiffViewProps } from './DiffView'
import { compare, linesOf, partsOf } from './diff'

vi.mock('./diff', async (load) => {
  const real = await load<typeof import('./diff')>()
  return { ...real, partsOf: vi.fn(real.partsOf) }
})

const LINES = Array.from({ length: 30 }, (_, i) => 'line ' + String(i + 1))
const BEFORE = LINES.join('\n')
const AFTER = LINES.flatMap((l, i) => (i === 14 ? ['line fifteen', 'one more'] : i === 20 ? [] : [l])).join('\n')
const Diff = (props: Partial<DiffViewProps>) => <DiffView label="Changes" before={BEFORE} after={AFTER} testId="test.diff" {...props} />
// By selector, not by role: Testing Library works out the role of every element, which takes seconds for hundreds of rows.
const lines = () => [...document.querySelectorAll<HTMLElement>('[data-testid="test.diff.line"]')]
const cells = (row: HTMLElement | undefined) => [...(row?.children ?? [])].map((c) => c.textContent)
const summary = () => screen.getByTestId('test.diff.summary').textContent
/** Every attribute of every element that is drawn, as text. */
const attributes = () => [...document.body.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value)).join('\n')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DiffView', () => {
  it('a named table of lines: each changed one with its sign and its word, and the number of them; passes axe', async () => {
    render(<Diff />)
    const table = screen.getByRole('table', { name: 'Changes' })
    expect(table).toHaveAccessibleDescription('2 lines added, 2 lines removed')
    expect(summary()).toBe('2 lines added, 2 lines removed')
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Line before', 'Line after', 'Change', 'Text'])
    const changed = lines().filter((l) => l.hasAttribute('data-change'))
    expect(changed.map(cells)).toEqual([
      ['15', '', '−Removed', 'line 15'],
      ['', '15', '+Added', 'line fifteen'],
      ['', '16', '+Added', 'one more'],
      ['21', '', '−Removed', 'line 21'],
    ])
    // The sign is for the eye, the word for the ear.
    expect(screen.getByRole('row', { name: '15 Removed line 15' })).toHaveAttribute('data-change', 'removed')
    expect(screen.getByRole('row', { name: '15 Added line fifteen' })).toHaveAttribute('data-change', 'added')
    await expectNoAxeViolations()
  })

  it('folds what did not change, but not the lines round a change; opens it by keyboard and moves to it', async () => {
    const user = setupUser()
    render(<Diff />)
    expect(cells(lines()[0])).toEqual(['12', '12', '', 'line 12'])
    await user.tab()
    expect(screen.getByRole('button', { name: 'Show 11 unchanged lines' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(cells(lines()[0])).toEqual(['1', '1', '', 'line 1'])
    expect(lines()[0]).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Show 11 unchanged lines' })).toBeNull()
  })

  it('the space bar opens a fold too', async () => {
    const user = setupUser()
    render(<Diff contextLines={0} />)
    await user.tab()
    await user.keyboard(' ')
    expect(lines()[0]).toHaveFocus()
    expect(lines()[0]).toHaveTextContent('line 1')
  })

  it('the last press for more lines goes to a fold, when that is what comes next, and counts only lines', async () => {
    const user = setupUser()
    const rows = (word: string, n: number) => Array.from({ length: n }, (_, i) => word + ' ' + String(i))
    render(<Diff contextLines={0} before={[...rows('shared', 50), ...rows('old', 20)].join('\n')} after={[...rows('new', 500), ...rows('shared', 50)].join('\n')} />)
    const more = screen.getByTestId('test.diff.more')
    expect(more).toHaveTextContent('Show 20 more lines')
    more.focus()
    await user.keyboard('{Enter}')
    expect(lines()).toHaveLength(520)
    expect(screen.queryByTestId('test.diff.more')).toBeNull()
    expect(screen.getByRole('button', { name: 'Show 50 unchanged lines' })).toHaveFocus()
  })

  it('contextLines that is not a number is the default', () => {
    render(<Diff contextLines={Number.NaN} />)
    expect(screen.getByRole('button', { name: 'Show 11 unchanged lines' })).toBeInTheDocument()
    expect(cells(lines()[0])).toEqual(['12', '12', '', 'line 12'])
  })

  it('contextLines says how many lines stay round a change', () => {
    render(<Diff contextLines={0} />)
    expect(screen.getByRole('button', { name: 'Show 14 unchanged lines' })).toBeInTheDocument()
    // Too few to fold: they are drawn.
    expect(lines().filter((l) => !l.hasAttribute('data-change')).map((l) => cells(l)[3])).toEqual([...LINES.slice(15, 20), ...LINES.slice(21)])
  })

  it('draws markup as text, and puts no line into an id or an attribute', () => {
    render(<Diff before={'<b>secret-one</b>'} after={'<script>secret-two</script>'} />)
    expect(document.querySelector('b, script')).toBeNull()
    expect(lines().map((l) => cells(l)[3])).toEqual(['<b>secret-one</b>', '<script>secret-two</script>'])
    expect(attributes()).not.toContain('secret')
  })

  it('draws a character that cannot be seen as its code', () => {
    render(<Diff before="a" after={'admin\u202E\u200B'} />)
    expect(cells(lines()[1])[3]).toBe('adminU+202EU+200B')
  })

  it.each([0xad, 0x34f, 0x115f, 0x1160, 0x180e, 0x200c, 0x200d, 0x2028, 0x2029, 0x3164, 0xfe0f, 0xfff9, 0xfffb, 0xe0001, 0xe0061, 0xe007f, 0xe0100, 0x17b4, 0x17b5, 0x180b, 0x2065, 0x2800, 0xffa0, 0xfff0, 0xfffc, 0x1bca0, 0x1bca3, 0x1d159, 0x1d173, 0x1d17a, 0xe0fff])('draws U+%x in a word as its code', (code) => {
    render(<Diff before="a" after={'pay' + String.fromCodePoint(code) + 'ee'} />)
    expect(cells(lines()[1])[3]).toBe('payU+' + code.toString(16).toUpperCase().padStart(4, '0') + 'ee')
  })

  it('a character that cannot be seen is not taken for the letter or the mark a joiner stands after', () => {
    render(<Diff before="a" after={'\u17B4\u200C \u180B\u200D \u0645\u034F\u200C'} />)
    expect(cells(lines()[1])[3]).toBe('U+17B4U+200C U+180BU+200D \u0645U+034FU+200C')
  })

  it('leaves a joiner or a variation selector where an emoji or a script needs it, in a changed word too', () => {
    const needed = '👩🏽‍💻 ❤️‍🔥 1️⃣ می‌خواهم क्‍ष ᠠ\u180B 葛\u{E0100}'
    render(<Diff before={needed + ' 👩‍🔬 one'} after={needed + ' 👩‍💻 two'} />)
    expect(lines().map((l) => cells(l)[3])).toEqual([needed + ' 👩‍🔬 one', needed + ' 👩‍💻 two'])
    expect([...document.querySelectorAll('del, ins')].map((el) => el.textContent)).toEqual(['👩‍🔬', 'one', '👩‍💻', 'two'])
  })

  it('marks the words that changed in a line, when enough of it stayed', () => {
    render(<Diff before={'total = price * 2;\nabc'} after={'total = price * count;\nxyz'} />)
    expect([...document.querySelectorAll('del, ins')].map((el) => el.outerHTML.replace(/ class="[^"]*"/, ''))).toEqual(['<del>2</del>', '<ins>count</ins>'])
    expect(document.querySelectorAll('[class*="changed"]')).toHaveLength(2)
  })

  it.each(['unified', 'split'] as const)('compares the words of a pair of lines once, %s', (layout) => {
    withWidth(1000)
    vi.mocked(partsOf).mockClear()
    render(<Diff layout={layout} before="total = price * 2;" after="total = price * count;" />)
    expect(document.querySelectorAll('del, ins')).toHaveLength(2)
    expect(partsOf).toHaveBeenCalledOnce()
  })

  it('side by side where there is room: a removed line beside the one in its place', async () => {
    withWidth(1000)
    render(<Diff layout="split" />)
    expect(screen.getByTestId('test.diff')).toHaveAttribute('data-layout', 'split')
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Line before', 'Change', 'Before', 'Line after', 'Change', 'After'])
    const changed = lines().filter((l) => l.hasAttribute('data-change'))
    expect(changed.map(cells)).toEqual([
      ['15', '−Removed', 'line 15', '15', '+Added', 'line fifteen'],
      ['', '', '', '16', '+Added', 'one more'],
      ['21', '−Removed', 'line 21', '', '', ''],
    ])
    expect(changed.map((l) => l.getAttribute('data-change'))).toEqual(['changed', 'added', 'removed'])
    await expectNoAxeViolations()
  })

  it('asked to stand side by side with little room, it is one column', () => {
    withWidth(390)
    render(<Diff layout="split" />)
    expect(screen.getByTestId('test.diff')).toHaveAttribute('data-layout', 'unified')
    expect(cells(lines()[0])).toHaveLength(4)
  })

  it('says that nothing changed, or that only the line breaks did, and draws no table', async () => {
    const { rerender } = render(<Diff after={BEFORE} />)
    expect(screen.getByRole('group', { name: 'Changes' })).toHaveAttribute('data-state', 'empty')
    expect(summary()).toBe('No changes')
    expect(screen.queryByRole('table')).toBeNull()
    await expectNoAxeViolations()
    rerender(<Diff after={BEFORE.replaceAll('\n', '\r\n')} />)
    expect(summary()).toBe('Only the line breaks differ')
    rerender(<Diff after={BEFORE + '\n'} />)
    expect(summary()).toBe('Only the line breaks differ')
  })

  it('a new text is all added, and a deleted one all removed', () => {
    const { rerender } = render(<Diff before="" after={'one\n\ntwo\n'} />)
    expect(summary()).toBe('3 lines added')
    rerender(<Diff before="one" after="" />)
    expect(summary()).toBe('1 line removed')
  })

  it('10,000 changed lines: 500 are drawn, and a press brings 500 more and moves to the first of them', async () => {
    const user = setupUser()
    const many = Array.from({ length: 10_000 }, (_, i) => 'row ' + String(i))
    render(<Diff before="" after={many.join('\n')} />)
    expect(summary()).toBe('10,000 lines added')
    expect(lines()).toHaveLength(500)
    const button = screen.getByTestId('test.diff.more')
    expect(button).toHaveTextContent('Show 500 of 9,500 more lines')
    await user.click(button)
    expect(lines()).toHaveLength(1000)
    expect(lines()[500]).toHaveFocus()
    expect(screen.getByTestId('test.diff.more')).toHaveTextContent('Show 500 of 9,000 more lines')
  })

  it('a long fold opens 200 lines at a time, and hides nothing that was drawn', async () => {
    const user = setupUser()
    const many = Array.from({ length: 1000 }, (_, i) => 'row ' + String(i))
    render(<Diff before={many.join('\n')} after={[...many, 'last'].join('\n')} />)
    await user.click(screen.getByRole('button', { name: 'Show 200 of 997 unchanged lines' }))
    expect(lines()).toHaveLength(204)
    expect(lines()[0]).toHaveFocus()
    expect(lines().at(-1)).toHaveTextContent('last')
    await user.click(screen.getByRole('button', { name: 'Show 200 of 797 unchanged lines' }))
    expect(lines()[200]).toHaveFocus()
  })

  it('other texts start folded again', async () => {
    const user = setupUser()
    const { rerender } = render(<Diff />)
    await user.click(screen.getByRole('button', { name: 'Show 11 unchanged lines' }))
    rerender(<Diff after={AFTER + '\nmore'} />)
    expect(screen.getByRole('button', { name: 'Show 11 unchanged lines' })).toBeInTheDocument()
  })

  it('cuts a very long line, draws more of it on request, and never parts a character', async () => {
    const user = setupUser()
    render(<Diff before="" after={'x'.repeat(1999) + '😀'.repeat(500)} />)
    const text = () => cells(lines()[0])[3] ?? ''
    expect(text().startsWith('x'.repeat(1999) + 'Show')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Show 1,000 more characters' }))
    expect(text()).toBe('x'.repeat(1999) + '😀'.repeat(500))
    // At the first of what it brought, not at the start of the line again.
    expect(document.activeElement).toHaveTextContent(/^(?:😀){500}$/u)
  })

  it('a long line that was opened is cut again in another text', async () => {
    const user = setupUser()
    const { rerender } = render(<Diff before="" after={'x'.repeat(30_000)} />)
    await user.click(screen.getByRole('button', { name: 'Show 20,000 of 28,000 more characters' }))
    expect(cells(lines()[0])[3]).toContain('x'.repeat(22_000))
    rerender(<Diff before="" after={'y'.repeat(30_000)} />)
    expect(screen.getByRole('button', { name: 'Show 20,000 of 28,000 more characters' })).toBeInTheDocument()
    expect(cells(lines()[0])[3]).not.toContain('y'.repeat(2001))
  })

  it('lines run the way their own text is read, whatever the page does', () => {
    const { rerender } = render(<Diff before="" after="  const a = 1" />)
    expect(screen.getByRole('table')).toHaveAttribute('dir', 'ltr')
    rerender(<Diff before="" after="1. مرحبا" />)
    expect(screen.getByRole('table')).toHaveAttribute('dir', 'rtl')
  })

  it('each line has its own direction, and a code drawn in it has no part in that', () => {
    render(<Diff before="" after={'// שלום\nconst a = 1\n\u200Fשלום'} />)
    expect(lines().map((l) => l.lastElementChild?.firstElementChild?.getAttribute('dir'))).toEqual(['auto', 'auto', 'auto'])
    // The browser passes over an element with a direction of its own.
    expect(screen.getByText('U+200F')).toHaveAttribute('dir', 'ltr')
  })

  it('every word it says can be replaced', () => {
    render(<Diff words={{ added: 'Neu', removed: 'Entfernt', linesAdded: '{count} neue Zeilen', linesRemoved: '{count} entfernte Zeilen', showUnchanged: '{count} gleiche Zeilen zeigen' }} />)
    expect(summary()).toBe('2 neue Zeilen, 2 entfernte Zeilen')
    expect(screen.getByRole('row', { name: '15 Neu line fifteen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '11 gleiche Zeilen zeigen' })).toBeInTheDocument()
  })

  it('is named by a heading on the page, and needs one name', () => {
    render(
      <>
        <h2 id="heading">What changed</h2>
        <DiffView labelledBy="heading" before="a" after="b" />
      </>,
    )
    expect(screen.getByRole('table', { name: 'What changed' })).toBeInTheDocument()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<DiffView before="a" after="b" />)).toThrow('DiffView: name it with a label or labelledBy, one of the two.')
  })

  it('draws every line of a short difference on the server', () => {
    const html = renderToString(<Diff layout="split" />)
    expect(html).toContain('line fifteen')
    expect(html).toContain('data-layout="unified"')
  })
})

describe('DiffView: tells what holds it that a part is not drawn', () => {
  const held = (before: string, after: string) => {
    const gone = vi.fn()
    const listen = vi.fn(() => gone)
    render(
      <CutContext value={listen}>
        <DiffView label="Changes" before={before} after={after} testId="test.diff" />
      </CutContext>,
    )
    return { listen, gone }
  }

  it('says nothing when all that changed is drawn, though unchanged lines are folded', () => {
    expect(held(BEFORE, AFTER).listen).not.toHaveBeenCalled()
  })

  it('while characters of a long line wait, and says when they do not', async () => {
    const user = setupUser()
    const { listen, gone } = held('', 'x'.repeat(2_500))
    expect(listen).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 9 && screen.queryByTestId('test.diff.more-characters'); i += 1) {
      expect(gone).not.toHaveBeenCalled()
      await user.click(screen.getByTestId('test.diff.more-characters'))
    }
    expect(gone).toHaveBeenCalledTimes(1)
  })

  it('while lines wait', () => {
    expect(held('', Array.from({ length: 3_000 }, (_, i) => String(i)).join('\n')).listen).toHaveBeenCalled()
  })
})

describe('the comparison', () => {
  /** What the runs say, played back: the second list, made from the first. */
  const replay = (a: readonly string[], b: readonly string[]) => {
    const runs = compare(a, b)
    let at = 0
    const made = runs.flatMap((r) => {
      expect(r.a).toBe(at)
      at = r.aEnd
      return r.same ? a.slice(r.a, r.aEnd) : b.slice(r.b, r.bEnd)
    })
    expect(at).toBe(a.length)
    return made
  }

  it('turns the first list into the second, for any two lists', () => {
    let seed = 7
    const next = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n
    const list = (letters: number) => Array.from({ length: next(12) }, () => String(next(letters)))
    for (let i = 0; i < 2000; i += 1) {
      const letters = 1 + next(5)
      const a = list(letters)
      const b = list(letters)
      expect(replay(a, b)).toEqual(b)
    }
  })

  /** The fewest entries that have to change, by the slow method: every entry against every other. */
  const fewest = (a: readonly string[], b: readonly string[]) => {
    let below = new Uint32Array(b.length + 1)
    for (const entry of [...a].reverse()) {
      const row = new Uint32Array(b.length + 1)
      for (let j = b.length - 1; j >= 0; j -= 1) row[j] = entry === b[j] ? below[j + 1]! + 1 : Math.max(below[j]!, row[j + 1]!)
      below = row
    }
    return a.length + b.length - 2 * below[0]!
  }
  const marked = (a: readonly string[], b: readonly string[]) => compare(a, b).reduce((n, r) => n + (r.same ? 0 : r.aEnd - r.a + r.bEnd - r.b), 0)

  it('what it calls the same is the same, and where every line repeats it is the shortest answer', () => {
    let seed = 11
    const next = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n
    for (let i = 0; i < 60; i += 1) {
      const letters = 2 + next(4)
      const a = Array.from({ length: next(300) }, () => String(next(letters)))
      const b = a.flatMap((l) => (next(10) === 0 ? [] : next(10) === 0 ? [l, String(next(letters))] : [l]))
      if (i % 3 === 0) b.unshift(...Array.from({ length: next(300) }, () => String(next(letters))))
      for (const r of compare(a, b)) if (r.same) expect(a.slice(r.a, r.aEnd)).toEqual(b.slice(r.b, r.bEnd))
      expect(replay(a, b)).toEqual(b)
      // Every value is in both more than once.
      const all = Array.from({ length: letters * 2 }, (_, n) => String(n % letters))
      expect(marked([...all, ...a], [...b, ...all])).toBe(fewest([...all, ...a], [...b, ...all]))
    }
  })

  it('a long block put into lines that all repeat is the only thing marked', () => {
    const a = Array.from({ length: 3000 }, (_, i) => String((i * i * 7) % 5))
    for (const put of [450, 2500]) {
      const b = [...Array.from({ length: put }, (_, i) => 'new ' + String(i % 5)), ...a.slice(0, -1), 'end']
      expect(marked(a, b)).toBe(put + 2)
    }
    const record = (kind: string) => ['{', '  "kind": "' + kind + '",', '  "size": ' + String(kind.length), '},']
    const records = Array.from({ length: 800 }, () => record('mug')).flat()
    expect(marked(records, [...Array.from({ length: 150 }, () => record('bowl')).flat(), ...records.slice(0, -1), ']'])).toBe(602)
  })

  it('past its bound the answer is still right', () => {
    const a = Array.from({ length: 9000 }, (_, i) => String((i * i) % 7))
    const b = Array.from({ length: 8000 }, (_, i) => String((i * i * i) % 11))
    expect(replay(a, b)).toEqual(b)
  })

  it('finds a few changes among thousands of lines that repeat', () => {
    const a = Array.from({ length: 5000 }, (_, i) => String((i * i) % 23))
    const b = a.map((l, i) => (i % 500 === 250 ? 'new ' + String(i) : l))
    expect(replay(a, b)).toEqual(b)
    expect(compare(a, b).filter((r) => !r.same)).toHaveLength(10)
  })

  it('a line break at the end closes a line and starts none', () => {
    expect(linesOf('')).toEqual([])
    expect(linesOf('a\r\nb\rc\n')).toEqual(['a', 'b', 'c'])
    expect(linesOf('\n')).toEqual([''])
  })

  it('says nothing of the words when two lines have little in common, or are very long', () => {
    expect(partsOf('one two', 'three four')).toBeUndefined()
    expect(partsOf('a'.repeat(3000), 'a'.repeat(3001))).toBeUndefined()
    expect(partsOf('Hello,', 'Hello Mira,')).toEqual({
      before: [{ text: 'Hello', changed: false }, { text: ',', changed: false }],
      after: [{ text: 'Hello', changed: false }, { text: ' Mira', changed: true }, { text: ',', changed: false }],
    })
  })

  it('does not compare the words of lines that have very many of them, short as the lines are', () => {
    const numbers = (n: number) => Array.from({ length: n }, (_, i) => String(i % 97))
    expect(partsOf(numbers(100).join(), [...numbers(100), 'x'].join())?.after.at(-1)).toEqual({ text: ',x', changed: true })
    expect(partsOf(numbers(660).join(), [...numbers(660), 'x'].join())).toBeUndefined()
  })
})

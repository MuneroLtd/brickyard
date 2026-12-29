// The library's focus ring after a pointer press. The browser keeps :focus-visible on an element
// a press moves no focus to (after Tab, say: Selectors 4 §9.4 leaves the heuristics to the browser), while React Aria
// drops data-focus-visible on every pointerdown (react-aria useFocusVisible). One rule in base.css's reset layer,
// [data-rac]:focus-visible:not([data-focus-visible]), removes the browser's ring from every React Aria element then;
// each component's own [data-focus-visible] ring, in the later components layer, still draws from the keyboard. Text
// fields, the Select trigger and TypedConfirm keep the ring they draw on :focus-visible on purpose.
import { act, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AppBar } from '../AppBar'
import { AppNav } from '../AppNav'
import { Button } from '../Button'
import { ChapterList } from '../ChapterList'
import { IconButton } from '../IconButton'
import { Link } from '../Link'
import { Row, RowList } from '../RowList'
import { Select } from '../Select'
import { Tabs } from '../Tabs'
import { TagGroup } from '../TagGroup'
import { TextField } from '../TextField'
import { ToggleGroup } from '../ToggleGroup'
import { TypedConfirm } from '../TypedConfirm'
import { focusVisibleOutline } from '../test/css'
import { setupUser } from '../test-kit'
import baseCss from './base.css?raw'

const RING = 'var(--focus-width) solid var(--focus)'
// Drawn inside its box, where a list's edge would clip one outside: a pixel wider, for the area 2.4.13 asks for.
const INSET_RING = 'calc(var(--focus-width) + 1px) solid var(--focus)'
const screenOnly = () => false
type Part = readonly [testId: string, item?: string]
const icon = <svg aria-hidden="true" />

/**
 * Each case: the part a press lands on (its test ID, and its data-key in a collection), and the stylesheet whose rules
 * (class prefix by-<name>) draw its ring; IconButton's ring is Button's.
 */
const CASES: readonly (readonly [string, ReactNode, Part, string])[] = [
  ['Button', <Button testId="ring.x">Save</Button>, ['ring.x'], 'Button'],
  ['IconButton', <IconButton label="Close" icon={icon} testId="ring.x" />, ['ring.x'], 'Button'],
  ['Link', <Link href="#a" variant="standalone" testId="ring.x">Order 1042</Link>, ['ring.x'], 'Link'],
  ['ToggleGroup item', <ToggleGroup label="View" items={[{ id: 'list', label: 'List' }, { id: 'map', label: 'Map' }]} defaultValue="map" testId="ring.x" />, ['ring.x.item', 'list'], 'ToggleGroup'],
  ['TagGroup remove', <TagGroup label="Filters" items={[{ id: 'a', label: 'Open' }]} onRemove={vi.fn()} testId="ring.x" />, ['ring.x.remove', 'a'], 'TagGroup'],
  // These modules reset outline on their own base selector; the library rule now does it for them.
  ['TagGroup tag', <TagGroup label="Filters" items={[{ id: 'a', label: 'Open' }]} testId="ring.x" />, ['ring.x.tag', 'a'], 'TagGroup'],
  ['AppBar home', <AppBar name="Atlas" testId="ring.x" />, ['ring.x.home'], 'AppBar'],
  ['AppNav item', <AppNav items={[{ id: 'a', label: 'Dashboard', href: '#a', icon }, { id: 'b', label: 'Review', href: '#b', icon }]} currentId="a" testId="ring.x" />, ['ring.x.item', 'b'], 'AppNav'],
  ['RowList link', <RowList label="Notes"><Row id="a" title="Note" href="#a" testId="ring.x" /></RowList>, ['ring.x.link'], 'RowList'],
  ['Tabs tab', <Tabs label="Views" tabs={[{ id: 'a', label: 'Frames', content: <p>Strip</p> }, { id: 'b', label: 'Notes', content: <p>Three</p> }]} testId="ring.x" />, ['ring.x.tab', 'b'], 'Tabs'],
  ['ChapterList chapter', <ChapterList chapters={[{ id: 'a', label: 'Cold open', start: 0, end: 41 }, { id: 'b', label: 'Title card', start: 41, end: 53 }]} onSelect={vi.fn()} testId="ring.x" />, ['ring.x.chapter', 'b'], 'ChapterList'],
]

describe('focus ring after a pointer press', () => {
  it.each(CASES)('%s: no outline after a press; its own ring from the keyboard', async (_name, node, part, component) => {
    const user = setupUser()
    render(node)
    const [testId, item] = part
    const el = item === undefined ? screen.getByTestId(testId) : screen.getAllByTestId(testId).find((e) => e.getAttribute('data-key') === item)
    if (el === undefined) throw new Error(testId + ' ' + item + ' not rendered')
    // The library rule keys on React Aria's own marker; this fails if an upgrade drops it.
    expect(el).toHaveAttribute('data-rac')
    await user.click(el)
    expect(el).toHaveFocus()
    expect(el).not.toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(el, component, baseCss, screenOnly)).toBe('none')
    await user.keyboard('{Shift>}{Tab}{/Shift}{Tab}')
    expect(el).toHaveFocus()
    expect(el).toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(el, component, baseCss, screenOnly)).toBe(component === 'RowList' ? INSET_RING : RING)
  })

  it.each([
    ['TextField', <TextField label="Note" testId="ring.x" />, 'ring.x.input'],
    ['Select trigger', <Select label="Workspace" options={[{ id: 'n', label: 'North' }]} testId="ring.x" />, 'ring.x.button'],
  ] as const)('%s keeps its ring on :focus-visible without keyboard focus', async (_name, node, testId) => {
    const user = setupUser()
    render(node)
    const el = screen.getByTestId(testId)
    // A press elsewhere puts React Aria in pointer mode; the focus itself is moved without a press, so the Select's
    // popover stays shut.
    await user.click(document.body)
    act(() => el.focus())
    expect(el).toHaveFocus()
    expect(el).not.toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(el, 'field', baseCss, screenOnly)).toBe(RING)
  })

  it('Select option: no outline when the list opens from a press; its own ring from the keyboard', async () => {
    const user = setupUser()
    render(<Select label="Workspace" options={[{ id: 'n', label: 'North' }, { id: 's', label: 'South' }]} value="s" onChange={vi.fn()} testId="ring.x" />)
    await user.click(screen.getByTestId('ring.x.button'))
    const option = screen.getAllByTestId('ring.x.option').find((e) => e.getAttribute('data-key') === 's')
    if (option === undefined) throw new Error('option s not rendered')
    expect(option).toHaveAttribute('data-rac')
    expect(option).toHaveFocus()
    expect(option).not.toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(option, 'Select', baseCss, screenOnly)).toBe('none')
    await user.keyboard('{ArrowUp}')
    const north = screen.getAllByTestId('ring.x.option').find((e) => e.getAttribute('data-key') === 'n')
    expect(north).toHaveFocus()
    expect(north).toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(north!, 'Select', baseCss, screenOnly)).toBe(RING)
  })

  it('TypedConfirm keeps its ring on :focus-visible after a press', async () => {
    const user = setupUser()
    render(
      <TypedConfirm word="PURGE" actionLabel="Purge" pendingLabel="Purging…" pending={false} onConfirm={vi.fn()} onCancel={vi.fn()} testId="ring.x">
        <p>Gone for good.</p>
      </TypedConfirm>,
    )
    const el = screen.getByTestId('ring.x.input')
    await user.click(el)
    expect(el).toHaveFocus()
    expect(el).not.toHaveAttribute('data-focus-visible')
    expect(focusVisibleOutline(el, 'TypedConfirm', baseCss, screenOnly)).toBe(RING)
  })
})

// The key-layer engine: a binding table's keys are dispatched to the handlers screens register, typing is left alone,
// Esc reaches the top-most layer, and without a KeymapProvider every hook does nothing. The table here is a media
// player's, written out so the tests read the engine and not one app's choices. Every key goes through the real
// document listener the provider installs, as a screen's would.
import { fireEvent, render, screen } from '@testing-library/react'
import { setupUser } from '../test-kit'
import { type ReactNode, StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createKeymap, EscapeLayer, isTextEntry, type KeyBinding, KeymapProvider, useKeyBinding } from '.'

/** A table with every kind of binding: seeking that repeats, Enter, letters, Esc, digits and slash. */
const BINDINGS = [
  { id: 'seek-back', key: 'ArrowLeft', shift: false, repeat: true, description: 'Back five seconds' },
  { id: 'seek-forward', key: 'ArrowRight', shift: false, repeat: true, description: 'Forward five seconds' },
  { id: 'seek-back-far', key: 'ArrowLeft', shift: true, repeat: true, description: 'Back a minute' },
  { id: 'seek-forward-far', key: 'ArrowRight', shift: true, repeat: true, description: 'Forward a minute' },
  { id: 'play', key: 'Enter', shift: false, repeat: false, description: 'Play' },
  { id: 'mute', key: 'm', shift: false, repeat: false, description: 'Mute' },
  { id: 'bookmark', key: 'b', shift: false, repeat: false, description: 'Bookmark' },
  { id: 'stop', key: 'Escape', shift: 'any', repeat: false, description: 'Stop' },
  { id: 'view-1', key: '1', shift: 'any', repeat: false, description: 'First view' },
  { id: 'view-2', key: '2', shift: 'any', repeat: false, description: 'Second view' },
  { id: 'view-3', key: '3', shift: 'any', repeat: false, description: 'Third view' },
  { id: 'view-4', key: '4', shift: 'any', repeat: false, description: 'Fourth view' },
  { id: 'search', key: '/', shift: 'any', repeat: false, description: 'Search' },
] as const satisfies readonly KeyBinding[]

type BindingId = (typeof BINDINGS)[number]['id']

// Each binding's keys, written out rather than read back from the table, so a binding dispatched on the wrong key
// fails. The keystrokes are user-event's keyboard syntax.
const KEYS: ReadonlyArray<readonly [BindingId, string]> = [
  ['seek-back', '{ArrowLeft}'],
  ['seek-forward', '{ArrowRight}'],
  ['seek-back-far', '{Shift>}{ArrowLeft}{/Shift}'],
  ['seek-forward-far', '{Shift>}{ArrowRight}{/Shift}'],
  ['play', '{Enter}'],
  ['mute', 'm'],
  ['bookmark', 'b'],
  ['stop', '{Escape}'],
  ['view-1', '1'],
  ['view-2', '2'],
  ['view-3', '3'],
  ['view-4', '4'],
  ['search', '/'],
]

type Handler = ReturnType<typeof vi.fn<(event: KeyboardEvent) => void>>
type Handlers = Record<BindingId, Handler>

function handlersFor(ids: readonly BindingId[]): Partial<Handlers> {
  return Object.fromEntries(ids.map((id) => [id, vi.fn<(event: KeyboardEvent) => void>()]))
}

function allHandlers(): Handlers {
  return handlersFor(KEYS.map(([id]) => id)) as Handlers
}

function Bind({ id, onKey, enabled }: { readonly id: BindingId; readonly onKey: (event: KeyboardEvent) => void; readonly enabled?: boolean }) {
  useKeyBinding(id, onKey, enabled === undefined ? undefined : { enabled })
  return null
}

function Bindings({ handlers }: { readonly handlers: Partial<Handlers> }) {
  return (
    <>
      {Object.entries(handlers).map(([id, onKey]) => (
        <Bind key={id} id={id as BindingId} onKey={onKey as Handler} />
      ))}
    </>
  )
}

function withKeymap(ui: ReactNode) {
  return (
    <StrictMode>
      <KeymapProvider bindings={BINDINGS}>{ui}</KeymapProvider>
    </StrictMode>
  )
}

function renderWithKeymap(ui: ReactNode) {
  const view = render(withKeymap(ui))
  return { ...view, again: (next: ReactNode) => view.rerender(withKeymap(next)) }
}

/** Which handlers ran, by binding id, with how many calls each. */
function calls(handlers: Partial<Handlers>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(handlers)
      .filter(([, fn]) => (fn as Handler).mock.calls.length > 0)
      .map(([id, fn]) => [id, (fn as Handler).mock.calls.length]),
  )
}

function resetAll(handlers: Partial<Handlers>): void {
  for (const fn of Object.values(handlers)) (fn as Handler).mockClear()
}

/** Whether the keymap claimed the last keydown, read after every other listener has run. */
function watchDefaultPrevented(): { readonly last: () => boolean | undefined; readonly stop: () => void } {
  let last: boolean | undefined
  const listener = (event: KeyboardEvent) => {
    last = event.defaultPrevented
  }
  window.addEventListener('keydown', listener)
  return { last: () => last, stop: () => window.removeEventListener('keydown', listener) }
}

describe('Keymap: the bindings', () => {
  it('calls each binding’s handler, and only that one, for its key pressed on the page', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    for (const [id, keys] of KEYS) {
      resetAll(handlers)
      await user.keyboard(keys)
      expect(calls(handlers), keys + ' should call ' + id).toEqual({ [id]: 1 })
    }
  })

  it('takes a letter typed with Caps Lock on, and a digit or slash a layout types with Shift', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    fireEvent.keyDown(document.body, { key: 'M' })
    fireEvent.keyDown(document.body, { key: 'B' })
    // AZERTY types its digits with Shift; German types / as Shift+7.
    fireEvent.keyDown(document.body, { key: '1', shiftKey: true })
    fireEvent.keyDown(document.body, { key: '/', shiftKey: true })
    expect(calls(handlers)).toEqual({ mute: 1, bookmark: 1, 'view-1': 1, search: 1 })
  })

  it('leaves Shift with a letter or Enter unbound', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    fireEvent.keyDown(document.body, { key: 'M', shiftKey: true })
    fireEvent.keyDown(document.body, { key: 'B', shiftKey: true })
    fireEvent.keyDown(document.body, { key: 'Enter', shiftKey: true })
    expect(calls(handlers)).toEqual({})
  })

  it('leaves every key pressed with Ctrl, Alt or Meta to the browser', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    // Alt+← is the browser's Back; Ctrl+1 picks a tab; Meta+B and Ctrl+/ belong to the system.
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}{Control>}1/m{/Control}{Meta>}b{Enter}{/Meta}')
    expect(calls(handlers)).toEqual({})
  })

  it('still takes a key typed with AltGr, which reports Ctrl and Alt on Windows', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    fireEvent.keyDown(document.body, { key: '/', ctrlKey: true, altKey: true, modifierAltGraph: true })
    expect(calls(handlers)).toEqual({ search: 1 })
  })

  it('repeats seeking while an arrow is held, and nothing else', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    for (const key of ['ArrowRight', 'ArrowRight', 'Enter', 'm', 'b', '1', '/', 'Escape']) {
      fireEvent.keyDown(document.body, { key, repeat: true })
    }
    fireEvent.keyDown(document.body, { key: 'ArrowLeft', shiftKey: true, repeat: true })
    expect(calls(handlers)).toEqual({ 'seek-forward': 2, 'seek-back-far': 1 })
  })

  it('ignores a key while an input method is composing text', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    fireEvent.keyDown(document.body, { key: 'm', isComposing: true })
    fireEvent.keyDown(document.body, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(document.body, { key: 'Enter', keyCode: 229 })
    expect(calls(handlers)).toEqual({})
  })
})

describe('Keymap: typing', () => {
  it('dispatches only Esc while focus is in a field that takes text, and the field gets the keys', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <input aria-label="Title" />
        <input aria-label="Volume" type="number" />
        <textarea aria-label="Notes" />
        <select aria-label="Quality">
          <option>Low</option>
          <option>High</option>
        </select>
        <div aria-label="Caption" contentEditable suppressContentEditableWarning tabIndex={0} />
        <div aria-label="Speed" role="slider" aria-valuenow={3} tabIndex={0} />
      </>,
    )
    const fields = [
      screen.getByRole('textbox', { name: 'Title' }),
      screen.getByRole('spinbutton', { name: 'Volume' }),
      screen.getByRole('textbox', { name: 'Notes' }),
      screen.getByRole('combobox', { name: 'Quality' }),
      screen.getByLabelText('Caption'),
      screen.getByRole('slider', { name: 'Speed' }),
    ]
    for (const field of fields) {
      field.focus()
      expect(field).toHaveFocus()
      resetAll(handlers)
      for (const [, keys] of KEYS) await user.keyboard(keys)
      expect(calls(handlers), 'typing in ' + (field.getAttribute('aria-label') ?? '?')).toEqual({ stop: 1 })
    }
    // The keys reached the field: the text typed into the title is all there.
    const title = screen.getByRole('textbox', { name: 'Title' })
    await user.clear(title)
    await user.type(title, 'mb1234/')
    expect(title).toHaveValue('mb1234/')
  })

  it('lets Enter on a focused button, link or tab activate it, and the other bindings still fire from them', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    const onPress = vi.fn()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <button type="button" onClick={onPress}>
          Save
        </button>
        <a href="#top">Top</a>
        <div role="tab" tabIndex={0} aria-selected="true">
          Queue
        </div>
      </>,
    )
    screen.getByRole('button', { name: 'Save' }).focus()
    await user.keyboard('{Enter}')
    expect(onPress).toHaveBeenCalledTimes(1)
    screen.getByRole('link', { name: 'Top' }).focus()
    await user.keyboard('{Enter}')
    screen.getByRole('tab', { name: 'Queue' }).focus()
    await user.keyboard('{Enter}')
    expect(calls(handlers)).toEqual({})
    screen.getByRole('button', { name: 'Save' }).focus()
    await user.keyboard('m')
    expect(calls(handlers)).toEqual({ mute: 1 })
  })

  it('leaves a key a control has already handled', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <div
          role="listbox"
          aria-label="Views"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') event.preventDefault()
          }}
        />
      </>,
    )
    screen.getByRole('listbox', { name: 'Views' }).focus()
    await user.keyboard('{ArrowRight}b')
    expect(calls(handlers)).toEqual({ bookmark: 1 })
  })

  // React Aria's ComboBox and SearchField, a NumberField's spin button and a hand-built text box take keys in an
  // element whose role, not its tag, says so (WAI-ARIA 1.2 roles).
  it.each([
    ['a combobox', <div key="f" role="combobox" aria-label="Field" aria-expanded="false" aria-controls="none" tabIndex={0} />],
    ['a searchbox', <div key="f" role="searchbox" aria-label="Field" tabIndex={0} />],
    ['a textbox', <div key="f" role="textbox" aria-label="Field" tabIndex={0} />],
    ['a spin button', <div key="f" role="spinbutton" aria-label="Field" aria-valuenow={1} tabIndex={0} />],
    [
      'an element inside an editable region',
      <div key="f" contentEditable suppressContentEditableWarning>
        <span aria-label="Field" tabIndex={0}>
          text
        </span>
      </div>,
    ],
  ])('dispatches only Esc from %s', async (_label, field) => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        {field}
      </>,
    )
    const element = screen.getByLabelText('Field')
    element.focus()
    expect(element).toHaveFocus()
    for (const [, keys] of KEYS) await user.keyboard(keys)
    expect(calls(handlers)).toEqual({ stop: 1 })
  })

  it('treats a region marked not editable as the page', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <div aria-label="Read-only notes" contentEditable={false} tabIndex={0} />
      </>,
    )
    screen.getByLabelText('Read-only notes').focus()
    await user.keyboard('m')
    expect(calls(handlers)).toEqual({ mute: 1 })
  })

  it('treats every pressed or ticked input as a control: the bindings fire, and Enter is the control’s own', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <input aria-label="Enabled" type="checkbox" />
        <input aria-label="Apply" type="button" />
        <input aria-label="Send" type="submit" />
        <input aria-label="Clear" type="reset" />
        <input aria-label="Go" type="image" alt="Go" />
      </>,
    )
    for (const name of ['Enabled', 'Apply', 'Send', 'Clear', 'Go']) {
      screen.getByLabelText(name).focus()
      resetAll(handlers)
      await user.keyboard(name === 'Enabled' ? 'm' : 'm{Enter}')
      expect(calls(handlers), name).toEqual({ mute: 1 })
    }
  })

  // The controls Enter activates (HTML for summary; WAI-ARIA APG keyboard interaction for the roles).
  it.each([
    ['a disclosure summary', <details key="c"><summary aria-label="Control">More</summary></details>],
    ['a button role', <div key="c" role="button" aria-label="Control" tabIndex={0} />],
    ['a link role', <div key="c" role="link" aria-label="Control" tabIndex={0} />],
    ['a menu item', <div key="c" role="menuitem" aria-label="Control" tabIndex={0} />],
    ['a checkable menu item', <div key="c" role="menuitemcheckbox" aria-checked="false" aria-label="Control" tabIndex={0} />],
    ['a radio menu item', <div key="c" role="menuitemradio" aria-checked="false" aria-label="Control" tabIndex={0} />],
    ['a list option', <div key="c" role="option" aria-selected="false" aria-label="Control" tabIndex={0} />],
    ['a tree item', <div key="c" role="treeitem" aria-selected="false" aria-label="Control" tabIndex={0} />],
    ['a grid cell', <div key="c" role="gridcell" aria-label="Control" tabIndex={0} />],
    ['a grid row', <div key="c" role="row" aria-label="Control" tabIndex={0} />],
  ])('leaves Enter to %s', async (_label, control) => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        {control}
      </>,
    )
    screen.getByLabelText('Control').focus()
    await user.keyboard('{Enter}m')
    expect(calls(handlers)).toEqual({ mute: 1 })
  })

  it('takes Enter as the page’s binding from an anchor with no href, which is not a link', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    renderWithKeymap(
      <>
        <Bindings handlers={handlers} />
        <a aria-label="Placeholder" tabIndex={0}>
          Placeholder
        </a>
      </>,
    )
    screen.getByLabelText('Placeholder').focus()
    await user.keyboard('{Enter}')
    expect(calls(handlers)).toEqual({ play: 1 })
  })

  it('sees a field inside a shadow root, where the document only sees its host', () => {
    const handlers = allHandlers()
    renderWithKeymap(<Bindings handlers={handlers} />)
    const host = document.createElement('div')
    document.body.append(host)
    const field = document.createElement('input')
    host.attachShadow({ mode: 'open' }).append(field)
    let seenAt: EventTarget | null = null
    const watch = (event: Event) => {
      seenAt = event.target
    }
    document.addEventListener('keydown', watch)
    try {
      field.focus()
      for (const key of ['m', 'Enter', '1', 'Escape']) {
        field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true }))
      }
      // The case this covers: the event reaches the document retargeted to the host, not the input.
      expect(seenAt).toBe(host)
      expect(calls(handlers)).toEqual({ stop: 1 })
    } finally {
      document.removeEventListener('keydown', watch)
      host.remove()
    }
  })

  it('isTextEntry: fields that take typing or own their keys, not controls that are pressed or ticked', () => {
    const make = (html: string): Element => {
      const box = document.createElement('div')
      box.innerHTML = html
      document.body.append(box)
      return box.firstElementChild as Element
    }
    expect(isTextEntry(make('<input>'))).toBe(true)
    expect(isTextEntry(make('<input type="search">'))).toBe(true)
    expect(isTextEntry(make('<textarea></textarea>'))).toBe(true)
    expect(isTextEntry(make('<select></select>'))).toBe(true)
    expect(isTextEntry(make('<div role="slider" tabindex="0"></div>'))).toBe(true)
    expect(isTextEntry(make('<input type="checkbox">'))).toBe(false)
    expect(isTextEntry(make('<button type="button">Save</button>'))).toBe(false)
    expect(isTextEntry(make('<div contenteditable="false" tabindex="0"></div>'))).toBe(false)
    document.body.replaceChildren()
  })
})

describe('Keymap: registration', () => {
  it('does nothing for a binding no screen has registered, and leaves the key’s default alone', async () => {
    const user = setupUser()
    const handlers = handlersFor(['play'])
    const watch = watchDefaultPrevented()
    try {
      renderWithKeymap(<Bindings handlers={handlers} />)
      await user.keyboard('b')
      expect(calls(handlers)).toEqual({})
      expect(watch.last()).toBe(false)
      await user.keyboard('{Enter}')
      expect(calls(handlers)).toEqual({ play: 1 })
      expect(watch.last()).toBe(true)
    } finally {
      watch.stop()
    }
  })

  it('gives a binding to the component that registered it last, and back when that one unmounts', async () => {
    const user = setupUser()
    const first = vi.fn()
    const second = vi.fn()
    const view = renderWithKeymap(
      <>
        <Bind id="bookmark" onKey={first} />
        <Bind id="bookmark" onKey={second} />
      </>,
    )
    await user.keyboard('b')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    view.again(<Bind id="bookmark" onKey={first} />)
    await user.keyboard('b')
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    view.unmount()
    fireEvent.keyDown(document.body, { key: 'b' })
    expect(first).toHaveBeenCalledTimes(1)
  })

  it('runs the handler from the latest render, and none while the binding is disabled', async () => {
    const user = setupUser()
    const before = vi.fn()
    const after = vi.fn()
    const view = renderWithKeymap(<Bind id="mute" onKey={before} />)
    view.again(<Bind id="mute" onKey={after} />)
    await user.keyboard('m')
    expect(before).not.toHaveBeenCalled()
    expect(after).toHaveBeenCalledTimes(1)
    view.again(<Bind id="mute" onKey={after} enabled={false} />)
    await user.keyboard('m')
    expect(after).toHaveBeenCalledTimes(1)
    view.again(<Bind id="mute" onKey={after} enabled />)
    await user.keyboard('m')
    expect(after).toHaveBeenCalledTimes(2)
  })

  it('hands the handler the key event it answers', async () => {
    const user = setupUser()
    const onKey = vi.fn<(event: KeyboardEvent) => void>()
    renderWithKeymap(<Bind id="seek-forward-far" onKey={onKey} />)
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(onKey).toHaveBeenCalledTimes(1)
    expect(onKey.mock.calls[0]?.[0]).toMatchObject({ type: 'keydown', key: 'ArrowRight', shiftKey: true })
  })

  it('removes a registration once, however often its remover is called, and stops listening when detached', () => {
    const keymap = createKeymap(BINDINGS)
    const source = new EventTarget()
    const detach = keymap.attach(source)
    const first = vi.fn()
    const second = vi.fn()
    keymap.bind('bookmark', first)
    const removeSecond = keymap.bind('bookmark', second)
    removeSecond()
    removeSecond()
    source.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', cancelable: true }))
    expect(second).not.toHaveBeenCalled()
    expect(first).toHaveBeenCalledTimes(1)
    detach()
    source.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', cancelable: true }))
    expect(first).toHaveBeenCalledTimes(1)
  })
})

describe('Keymap: a new table', () => {
  // WCAG 2.2 SC 2.1.4 Character Key Shortcuts (Level A): a shortcut of a single character can be turned off or
  // remapped. The app does that by giving the provider another table; screens keep their registrations.
  it('replaces the old one: a binding left out stops, a binding moved to another key follows it, the rest keep working', async () => {
    const user = setupUser()
    const onMute = vi.fn()
    const onBookmark = vi.fn()
    const onSearch = vi.fn()
    const Page = () => (
      <>
        <Bind id="mute" onKey={onMute} />
        <Bind id="bookmark" onKey={onBookmark} />
        <Bind id="search" onKey={onSearch} />
      </>
    )
    const view = render(
      <KeymapProvider bindings={BINDINGS}>
        <Page />
      </KeymapProvider>,
    )
    await user.keyboard('mb/')
    expect([onMute, onBookmark, onSearch].map((fn) => fn.mock.calls.length)).toEqual([1, 1, 1])
    const remapped = [
      { id: 'bookmark', key: 'k', shift: false, repeat: false, description: 'Bookmark' },
      { id: 'search', key: '/', shift: 'any', repeat: false, description: 'Search' },
    ] as const satisfies readonly KeyBinding[]
    view.rerender(
      <KeymapProvider bindings={remapped}>
        <Page />
      </KeymapProvider>,
    )
    await user.keyboard('mbk/')
    expect([onMute, onBookmark, onSearch].map((fn) => fn.mock.calls.length)).toEqual([1, 2, 2])
  })
})

describe('Keymap: Esc and layers', () => {
  const escapes = { outer: vi.fn(), inner: vi.fn() }

  function Layers({ outer, inner, stop }: { readonly outer?: boolean; readonly inner?: boolean; readonly stop: () => void }) {
    return (
      <>
        <Bind id="stop" onKey={stop} />
        <EscapeLayer onEscape={escapes.outer} active={outer ?? false}>
          <p>Details panel</p>
          <EscapeLayer onEscape={escapes.inner} active={inner ?? false}>
            <input aria-label="Filter" />
          </EscapeLayer>
        </EscapeLayer>
      </>
    )
  }

  function setUp(state: { readonly outer?: boolean; readonly inner?: boolean }) {
    escapes.outer.mockClear()
    escapes.inner.mockClear()
    const stop = vi.fn()
    const view = renderWithKeymap(<Layers {...state} stop={stop} />)
    return { stop, update: (next: { readonly outer?: boolean; readonly inner?: boolean }) => view.again(<Layers {...next} stop={stop} />) }
  }

  it('gives Esc to the top-most open layer, then the one beneath, then the page’s own Esc binding', async () => {
    const user = setupUser()
    const { stop, update } = setUp({ outer: true, inner: true })
    await user.keyboard('{Escape}')
    expect(escapes.inner).toHaveBeenCalledTimes(1)
    expect(escapes.outer).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
    update({ outer: true, inner: false })
    await user.keyboard('{Escape}')
    expect(escapes.inner).toHaveBeenCalledTimes(1)
    expect(escapes.outer).toHaveBeenCalledTimes(1)
    expect(stop).not.toHaveBeenCalled()
    update({})
    await user.keyboard('{Escape}')
    expect(escapes.outer).toHaveBeenCalledTimes(1)
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('reaches the top-most layer from inside a text field, where nothing else is dispatched', async () => {
    const user = setupUser()
    const { stop } = setUp({ outer: true, inner: true })
    await user.click(screen.getByRole('textbox', { name: 'Filter' }))
    await user.keyboard('mb{Escape}')
    expect(escapes.inner).toHaveBeenCalledTimes(1)
    expect(escapes.outer).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
  })

  it('puts the nested layer on top when both open in the same render (nesting decides, not effect order)', async () => {
    const user = setupUser()
    setUp({ outer: true, inner: true })
    await user.keyboard('{Escape}')
    expect(escapes.inner).toHaveBeenCalledTimes(1)
    expect(escapes.outer).not.toHaveBeenCalled()
  })

  it('puts the later of two side-by-side layers on top', async () => {
    const user = setupUser()
    const first = vi.fn()
    const second = vi.fn()
    const Pair = ({ open }: { readonly open: readonly ('first' | 'second')[] }) => (
      <>
        <EscapeLayer onEscape={first} active={open.includes('first')} />
        <EscapeLayer onEscape={second} active={open.includes('second')} />
      </>
    )
    const view = renderWithKeymap(<Pair open={['second']} />)
    view.again(<Pair open={['second', 'first']} />)
    await user.keyboard('{Escape}')
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it('holds every other binding while a modal layer is open, but not under a non-modal one', async () => {
    const user = setupUser()
    const handlers = allHandlers()
    const onEscape = vi.fn()
    const Page = ({ modal }: { readonly modal: boolean }) => (
      <>
        <Bindings handlers={handlers} />
        <EscapeLayer onEscape={onEscape} modal={modal} />
      </>
    )
    const view = renderWithKeymap(<Page modal />)
    for (const [, keys] of KEYS) await user.keyboard(keys)
    expect(calls(handlers)).toEqual({})
    expect(onEscape).toHaveBeenCalledTimes(1)
    view.again(<Page modal={false} />)
    resetAll(handlers)
    for (const [, keys] of KEYS) await user.keyboard(keys)
    const { stop, ...rest } = calls(handlers)
    expect(stop).toBeUndefined()
    expect(Object.keys(rest).sort()).toEqual(KEYS.map(([id]) => id).filter((id) => id !== 'stop').sort())
    expect(onEscape).toHaveBeenCalledTimes(2)
  })

  it('claims the Esc a layer took, so nothing else acts on it', async () => {
    const user = setupUser()
    const watch = watchDefaultPrevented()
    try {
      renderWithKeymap(<EscapeLayer onEscape={() => undefined} />)
      await user.keyboard('{Escape}')
      expect(watch.last()).toBe(true)
    } finally {
      watch.stop()
    }
  })

  it('takes Esc for a layer even when the app’s table binds no Esc', async () => {
    const user = setupUser()
    const onEscape = vi.fn()
    render(
      <KeymapProvider bindings={[]}>
        <EscapeLayer onEscape={onEscape}>
          <p>Panel</p>
        </EscapeLayer>
      </KeymapProvider>,
    )
    await user.keyboard('{Escape}')
    expect(onEscape).toHaveBeenCalledTimes(1)
  })
})

describe('Keymap: without a KeymapProvider', () => {
  it('every hook does nothing: a binding registers nothing, a layer renders its children and takes no key', async () => {
    const user = setupUser()
    const onKey = vi.fn()
    const onEscape = vi.fn()
    const watch = watchDefaultPrevented()
    try {
      render(
        <StrictMode>
          <Bind id="mute" onKey={onKey} />
          <EscapeLayer onEscape={onEscape}>
            <p>Panel content</p>
          </EscapeLayer>
        </StrictMode>,
      )
      expect(screen.getByText('Panel content')).toBeInTheDocument()
      await user.keyboard('m{Escape}')
      expect(onKey).not.toHaveBeenCalled()
      expect(onEscape).not.toHaveBeenCalled()
      expect(watch.last()).toBe(false)
    } finally {
      watch.stop()
    }
  })
})

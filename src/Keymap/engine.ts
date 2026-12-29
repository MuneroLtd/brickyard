// The key-layer engine: one keydown listener that turns a key into the binding the app's table declares for it and
// calls the handler a component registered for that binding. The table is the app's (KeymapProvider takes it); this
// file owns three rules, so no screen repeats them:
//
// - Typing is left alone. While focus is in a field that takes text or owns its keys (an input, a textarea, a select,
//   an editable region, a combobox, slider or spin button), only Esc is dispatched; Enter on a button, link, tab or
//   menu item activates that control, not the page's binding.
// - Esc always reaches the top-most layer, whether or not the table binds Esc. An overlay opens a layer (EscapeLayer;
//   Dialog, Drawer and Popover open one themselves) and takes Esc before the page's own Esc binding does; the layer
//   nested deepest, then the one opened last, is top-most. While a modal layer is open no other binding fires: the
//   page behind a modal dialog is inert (WAI-ARIA APG, Dialog (Modal) pattern), so its keys must not act on it either.
// - The browser and the controls keep their keys. A key pressed with Ctrl, Alt or Meta (Alt+Left is Back, Ctrl+1 a
//   tab) is never taken, AltGr aside, since it types characters such as "/" on many layouts; nor is a key a control
//   already handled (defaultPrevented: React Aria's controls prevent the keys they act on), one typed while an input
//   method is composing, or a held key whose binding does not repeat (Esc never repeats). A key that reaches a handler
//   is claimed (preventDefault), so an arrow does not also scroll the page and / does not open Firefox's quick find;
//   a binding nobody registered is not.
//
// The listener is on the document in the bubble phase, so every control on the page sees a key first.
import { isInputMethodKey } from '../internal/inputMethod'

/** One key the app binds. */
export interface KeyBinding {
  readonly id: string
  /** The key, as KeyboardEvent.key reports it. A letter is written in lower case and matches either case, so Caps Lock does not change what it does. */
  readonly key: string
  /** Whether Shift must be held (true), must not be (false), or does not matter ('any': for a key some layouts type only with Shift, such as AZERTY's digits). */
  readonly shift: boolean | 'any'
  /** Whether holding the key down keeps acting (seeking or nudging a value does; nothing else should fire twice). */
  readonly repeat: boolean
  /** What the binding does, for the screen's keyboard help. */
  readonly description: string
}

/** A binding table: each id once. */
export type KeyBindingTable = readonly KeyBinding[]

/**
 * Where an app registers its table's type, so useKeyBinding takes only the ids its table declares (declaration
 * merging, like TanStack Router's Register). Beside its table the app writes:
 * `declare module '@munero/brickyard/Keymap' { interface Register { readonly bindings: typeof KEY_BINDINGS } }`.
 * Unregistered, any id is taken.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- empty on purpose: an app fills it by declaration merging, which only an interface allows
export interface Register {}

/** The registered table's type, or any table. */
export type RegisteredBindings = Register extends { readonly bindings: infer Table extends KeyBindingTable } ? Table : KeyBindingTable

/** The ids of the registered table (any string when no table is registered). */
export type BindingId = RegisteredBindings[number]['id']

export type KeyHandler = (event: KeyboardEvent) => void

export interface LayerOptions {
  /** How deep the layer is nested in other layers: 1 for one opened on the page. */
  readonly depth: number
  /** Whether the page behind the layer is inert, which holds every binding but Esc. */
  readonly modal: boolean
  /** Closes the layer; called for Esc while it is top-most. */
  readonly onEscape: () => void
}

/** Where the keymap listens: the document in an app, any event target in a test. */
export type KeyEventSource = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

export interface Keymap {
  /**
   * Registers what a binding does. The handler registered last wins, and the one before it takes over again when it
   * is removed, so a panel can take a binding from its screen while it is open. Returns the function that removes it.
   */
  bind(id: string, handler: KeyHandler): () => void
  /** Opens a layer that takes Esc while it is top-most. Returns the function that closes it. */
  openLayer(options: LayerOptions): () => void
  /** Starts listening for keydown on the source. Returns the function that stops listening. */
  attach(source: KeyEventSource): () => void
}

const ESCAPE = 'Escape'

// Fields whose own keys win over the page's: everything that takes text or moves a value with the arrows. Inputs are
// fields unless they are a kind that is pressed or ticked rather than typed into.
const PRESSABLE_INPUT_TYPES = new Set(['button', 'submit', 'reset', 'image', 'checkbox', 'file', 'color'])
const FIELD_ROLES = '[role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"], [role="slider"]'
const EDITABLE = '[contenteditable]:not([contenteditable="false"])'

// Controls that Enter activates (HTML for the elements; WAI-ARIA APG keyboard interaction for the roles).
const ACTIVATED_BY_ENTER = [
  'button',
  'a[href]',
  'summary',
  'input[type="button"]',
  'input[type="submit"]',
  'input[type="reset"]',
  'input[type="image"]',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="treeitem"]',
  '[role="gridcell"]',
  '[role="row"]',
].join(', ')

/** Whether the element takes typing or owns its keys, so only Esc may be dispatched from it. */
export function isTextEntry(element: Element): boolean {
  if (element instanceof HTMLInputElement) return !PRESSABLE_INPUT_TYPES.has(element.type)
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true
  return element.matches(FIELD_ROLES) || element.closest(EDITABLE) !== null
}

function activatesOnEnter(element: Element): boolean {
  return element.matches(ACTIVATED_BY_ENTER)
}

/** Ctrl, Alt or Meta held: the browser's or the system's shortcut. AltGr reports Ctrl+Alt on Windows. */
function hasCommandModifier(event: KeyboardEvent): boolean {
  if (!event.ctrlKey && !event.altKey && !event.metaKey) return false
  return !event.getModifierState('AltGraph')
}

function focusedElement(event: KeyboardEvent): Element | null {
  // The first entry of the composed path is the focused element, even inside a shadow root.
  const origin = event.composedPath()[0] ?? event.target
  return origin instanceof Element ? origin : null
}

function normalisedKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key
}

/** The binding of a table a key event asks for, or null. Modifiers other than Shift are the caller's to judge. */
export function bindingFor<Table extends KeyBindingTable>(table: Table, event: Pick<KeyboardEvent, 'key' | 'shiftKey'>): Table[number] | null {
  const key = normalisedKey(event.key)
  for (const binding of table) {
    if (binding.key !== key) continue
    if (binding.shift === 'any' || binding.shift === event.shiftKey) return binding
  }
  return null
}

interface Registration {
  readonly handler: KeyHandler
}

interface OpenLayer extends LayerOptions {
  /** Opening order, for layers at the same depth. */
  readonly order: number
}

/** The engine for one binding table. */
export function createKeymap(table: KeyBindingTable): Keymap {
  const registrations = new Map<string, Registration[]>()
  const layers = new Set<OpenLayer>()
  let opened = 0

  function topLayer(): OpenLayer | null {
    let top: OpenLayer | null = null
    for (const layer of layers) {
      if (top === null || layer.depth > top.depth || (layer.depth === top.depth && layer.order > top.order)) top = layer
    }
    return top
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isInputMethodKey(event) || hasCommandModifier(event)) return
    if (event.key === ESCAPE) {
      if (event.repeat) return
      const layer = topLayer()
      if (layer !== null) {
        event.preventDefault()
        layer.onEscape()
        return
      }
    }
    const binding = bindingFor(table, event)
    if (binding === null) return
    if (event.repeat && !binding.repeat) return

    if (binding.key !== ESCAPE) {
      for (const layer of layers) if (layer.modal) return
      const focused = focusedElement(event)
      if (focused !== null && (isTextEntry(focused) || (binding.key === 'Enter' && activatesOnEnter(focused)))) return
    }

    const registration = registrations.get(binding.id)?.at(-1)
    if (registration === undefined) return
    event.preventDefault()
    registration.handler(event)
  }

  return {
    bind(id, handler) {
      const registration: Registration = { handler }
      const list = registrations.get(id) ?? []
      list.push(registration)
      registrations.set(id, list)
      return () => {
        const index = list.indexOf(registration)
        if (index !== -1) list.splice(index, 1)
      }
    },
    openLayer(options) {
      opened += 1
      const layer: OpenLayer = { ...options, order: opened }
      layers.add(layer)
      return () => {
        layers.delete(layer)
      }
    },
    attach(source) {
      const listener = (event: Event) => {
        if (event instanceof KeyboardEvent) onKeyDown(event)
      }
      source.addEventListener('keydown', listener)
      return () => {
        source.removeEventListener('keydown', listener)
      }
    },
  }
}

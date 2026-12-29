'use client'
// CommandPalette: the app's actions in a dialog, found by typing (Dialog, RAC Autocomplete and the list Combobox opens).
// Focus stays in the box: typing narrows the list, the arrows move through it, Enter runs one. A shortcut is written
// once, in the app's Keymap table: the palette opens by a binding of that table, and shows each action's keys from it.
// It is a second way to an action, never the only one: a person who does not know its name must find it on a screen.
import { type ReactElement, useContext, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Autocomplete, Input, TextField } from 'react-aria-components'
import { Button } from '../Button/Button'
import { Dialog, DialogTrigger } from '../Dialog/Dialog'
import { fieldStyles as f } from '../internal/FieldParts'
import { SearchIcon } from '../internal/icons'
import { keepInputMethodKeys } from '../internal/inputMethod'
import { KeyTableContext } from '../internal/keyTable'
import { OptionList, OptionListStatus, optionListStyles } from '../internal/OptionList'
import { useOverflows } from '../internal/useOverflows'
import { Kbd } from '../Kbd/Kbd'
import { type BindingId, type KeyBinding, useKeyBinding } from '../Keymap'
import { cx, type TestIdProps, tid } from '../utils'
import styles from './CommandPalette.module.css'

export interface CommandAction {
  readonly id: string
  /** What it does, as its button says it: "New invoice". */
  readonly label: string
  /** A second line under the label. */
  readonly description?: string
  /** Other words that find it: "bill". Not shown. */
  readonly words?: readonly string[]
  /** The id of its binding in the app's Keymap table, whose keys are shown. The palette registers no handler for it. */
  readonly binding?: BindingId
  /** Why it cannot run yet, in one sentence. Given, the action shows the reason, can still be reached, and refuses the press. */
  readonly disabledReason?: string
}

export interface CommandPaletteProps extends TestIdProps {
  /** The heading, which also names the box: "Search actions". */
  readonly title: string
  /** The actions, in the order they are shown. */
  readonly actions: readonly CommandAction[]
  /** Called with the id of the action to run. The palette is closed and focus is back where it was. */
  readonly onAction: (id: string) => void
  /** The button that opens it. Leave it out only when a control elsewhere on the page sets `isOpen`. */
  readonly trigger?: ReactElement
  /** The id of the binding in the app's Keymap table that opens it. */
  readonly shortcut?: BindingId
  /** Open state when controlled. */
  readonly isOpen?: boolean
  /** Called when it opens or closes. */
  readonly onOpenChange?: (isOpen: boolean) => void
  /** An example inside the empty box. */
  readonly placeholder?: string
  /** What the list says when nothing matches; announced too. @default No action found. */
  readonly emptyText?: string
  /** Announced before the number of actions that match. @default Actions found */
  readonly foundLabel?: string
  /** The words of the button that closes it. @default Close */
  readonly closeLabel?: string
  /** Names of keys in the app's words, by their `key`: { Shift: 'Umschalt', ArrowLeft: 'Pfeil links' }. */
  readonly keyNames?: Readonly<Record<string, string>>
}

const KEY_NAMES: Readonly<Record<string, string>> = {
  ' ': 'Space',
  ArrowDown: 'Down arrow',
  ArrowLeft: 'Left arrow',
  ArrowRight: 'Right arrow',
  ArrowUp: 'Up arrow',
  Escape: 'Esc',
  PageDown: 'Page down',
  PageUp: 'Page up',
}

/** What to press. Shift is left out before a sign ("?"): whether it takes Shift depends on the keyboard. */
function keysOf({ key, shift }: KeyBinding, names: Readonly<Record<string, string>>): string | readonly string[] {
  const name = names[key] ?? KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key)
  const isSign = key.length === 1 && key !== ' ' && key.toUpperCase() === key.toLowerCase()
  return shift === true && !isSign ? [names['Shift'] ?? 'Shift', name] : name
}

export function CommandPalette({ title, trigger, shortcut, isOpen, onOpenChange, testId, ...props }: CommandPaletteProps) {
  const [own, setOwn] = useState(false)
  const open = isOpen ?? own
  const setOpen = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  // With no shortcut the empty id is never registered.
  useKeyBinding(shortcut ?? ('' as BindingId), () => setOpen(true), { enabled: shortcut !== undefined })
  const content = <Palette {...props} title={title} testId={testId} onClose={() => setOpen(false)} />
  if (trigger === undefined) {
    return (
      <Dialog title={title} isOpen={open} onOpenChange={setOpen} closesOnScrim testId={testId}>
        {content}
      </Dialog>
    )
  }
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      {trigger}
      <Dialog title={title} closesOnScrim testId={testId}>
        {content}
      </Dialog>
    </DialogTrigger>
  )
}

const NONE: Readonly<Record<string, string>> = {}

type PaletteProps = Omit<CommandPaletteProps, 'trigger' | 'shortcut' | 'isOpen' | 'onOpenChange'> & { readonly onClose: () => void }

/** Mounted while the dialog is open, so each opening starts with an empty box. */
function Palette({ title, actions, onAction, placeholder, emptyText = 'No action found.', foundLabel = 'Actions found', closeLabel = 'Close', keyNames = NONE, testId, onClose }: PaletteProps) {
  const table = useContext(KeyTableContext)
  const [typed, setTyped] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const scrolls = useOverflows(scroller)
  // Read before the box takes focus.
  const [before] = useState(() => (typeof document === 'undefined' ? null : document.activeElement))
  const asked = typed.toLowerCase().split(/\s+/)
  const found = actions.filter(({ label, description = '', disabledReason = '', words = [] }) => {
    const text = [label, description, disabledReason, ...words].join(' ').toLowerCase()
    return asked.every((word) => text.includes(word))
  })
  const byId = new Map(actions.map((action) => [action.id, action]))
  const run = (id: string) => {
    if (byId.get(id)?.disabledReason) return
    // Closed in the page, not only asked to close, with focus put back: a dialog the action opens then remembers a place
    // that is still there.
    flushSync(onClose)
    if (before instanceof HTMLElement) before.focus()
    onAction(id)
  }
  return (
    <div className={styles.palette} onKeyDownCapture={keepInputMethodKeys}>
      <Autocomplete inputValue={typed} onInputChange={setTyped}>
        <div className={styles.top}>
          <TextField aria-label={title} autoFocus className={cx(f.group, styles.box)}>
            <SearchIcon size={18} className={styles.icon} />
            <Input placeholder={placeholder} autoComplete="off" data-testid={tid(testId, 'input')} />
          </TextField>
          <Button variant="quiet" onPress={onClose} {...(testId === undefined ? {} : { testId: `${testId}.close` })}>
            {closeLabel}
          </Button>
        </div>
        {/* A list too long for its place can be scrolled by keyboard on its own, as a dialog's body can. */}
        <div ref={scroller} className={cx(optionListStyles.scroller, styles.list)} {...(scrolls ? { tabIndex: 0, role: 'group', 'aria-label': title } : {})}>
          <OptionList
            options={found.map(({ id, label, description, disabledReason }) => ({ id, label, description: [description, disabledReason].filter(Boolean).join(' ') }))}
            testId={testId}
            state={found.length === 0 ? 'empty' : 'idle'}
            isNamedByAll
            onAction={run}
            isRefused={({ id }) => Boolean(byId.get(id)?.disabledReason)}
            end={({ id }) => {
              const binding = table?.find((one) => one.id === byId.get(id)?.binding)
              return binding ? <Kbd keys={keysOf(binding, keyNames)} {...(testId === undefined ? {} : { testId: `${testId}.keys` })} /> : null
            }}
            empty={
              <p className={styles.empty} data-testid={tid(testId, 'empty')}>
                {emptyText}
              </p>
            }
          />
        </div>
      </Autocomplete>
      <OptionListStatus testId={testId}>{found.length === 0 ? emptyText : `${foundLabel}: ${found.length}`}</OptionListStatus>
    </div>
  )
}

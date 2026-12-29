'use client'
// Combobox: one choice from a long list, found by typing (RAC ComboBox, the combobox pattern). Focus stays in the box:
// typing narrows the list, the arrows move through it, Enter chooses. Escape closes the list, then clears the box.
// Loading, nothing found and failed are different words. A failure stands under the box, not in the list: the list is
// not a tab stop, so a Try again button in it could not be reached by keyboard. Brickyard holds the words in the box:
// React Aria looks a choice's words up in the options on screen, so a choice that a later search does not bring would
// lose them. A few fixed choices are a RadioGroup or a Select; free search is a SearchField.
import { type KeyboardEvent, type ReactNode, type Ref, type RefObject, useContext, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import {
  Button as AriaButton,
  ButtonContext,
  ComboBox as AriaComboBox,
  type ComboBoxProps as AriaComboBoxProps,
  ComboBoxStateContext,
  Group,
  Input,
  type Key,
  OverlayTriggerStateContext,
  Popover,
} from 'react-aria-components'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { ChevronDownIcon, CloseIcon } from '../internal/icons'
import { useGroupDisabled } from '../internal/groupDisabled'
import { isInputMethodKey, keepInputMethodKeys } from '../internal/inputMethod'
import { OptionList, OptionListStatus, optionListStyles } from '../internal/OptionList'
import { useOnFormReset } from '../internal/useOnFormReset'
import type { SelectOption } from '../Select/Select'
import { useThemeAttributes } from '../Theme/context'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Combobox.module.css'

type Handled =
  | 'allowsCustomValue'
  | 'allowsEmptyCollection'
  | 'children'
  | 'className'
  | 'defaultFilter'
  | 'defaultInputValue'
  | 'defaultItems'
  | 'defaultSelectedKey'
  | 'defaultValue'
  | 'disabledKeys'
  | 'formValue'
  | 'inputValue'
  | 'items'
  | 'menuTrigger'
  | 'onChange'
  | 'onInputChange'
  | 'onSelectionChange'
  | 'selectedKey'
  | 'selectionMode'
  | 'style'
  | 'validate'
  | 'value'

export interface ComboboxProps<K extends string = string> extends Omit<AriaComboBoxProps<SelectOption<K>, 'single'>, Handled>, TestIdProps {
  /** The visible label. */
  readonly label: string
  /** The choices, in order. With `filter="none"`, the ones the last search brought. */
  readonly options: readonly SelectOption<K>[]
  /** The chosen option's id, or null for none (controlled). */
  readonly value?: K | null
  /** The id of the option chosen at first (uncontrolled). */
  readonly defaultValue?: K
  /** The words for `value` or `defaultValue` while its option is not in `options`: a choice saved before, from records a server searches. */
  readonly valueLabel?: string
  /** Called with the id of the option chosen, and with null when the choice is cleared. */
  readonly onChange?: (id: K | null) => void
  /** The words in the box (controlled). */
  readonly inputValue?: string
  /** The words in the box at first, when they are not an option's: a value typed before, with `allowsCustomValue`. */
  readonly defaultInputValue?: string
  /** Called with the words in the box each time they change, by typing or by a choice. */
  readonly onInputChange?: (text: string) => void
  /** contains: shows the options whose label holds what is typed. none: shows `options` as they come; the app or its server filters. @default contains */
  readonly filter?: 'contains' | 'none'
  /** Options are loading. Those on screen stay. @default false */
  readonly isBusy?: boolean
  /** What the list says while the first options load: "Looking for people…". @default Loading… */
  readonly loadingText?: string
  /** What the list says when no option matches: "Nobody has that name." @default Nothing found. */
  readonly emptyText?: string
  /** The options could not be loaded: a `<LoadFailure>` (from EmptyState), shown under the box in place of the list. */
  readonly error?: ReactNode
  /** Words that are no option are kept, and are what is submitted. @default false */
  readonly allowsCustomValue?: boolean
  /** The hint, read with the box. */
  readonly description?: string
  /** The error in words: what to choose. A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** The name of the button that opens the list; the label is read after it. @default Show options */
  readonly openLabel?: string
  /** The clear button's name. @default Clear, then the label */
  readonly clearLabel?: string
  /** full: as wide as its container. m, l: a fixed width for short or longer options. @default full */
  readonly width?: 'full' | 'm' | 'l'
  /** The input element, for a caller that moves focus to it. */
  readonly inputRef?: Ref<HTMLInputElement>
}

/** What is typed, while it is not the choice's own words. `id` is the choice it was typed over: when the app sets another, it goes. */
interface Draft {
  readonly id: string | null
  readonly text: string | null
}

const everything = () => true
const NONE: readonly never[] = []

export function Combobox<K extends string = string>({
  label,
  options,
  value,
  defaultValue,
  valueLabel = '',
  onChange,
  inputValue,
  defaultInputValue,
  onInputChange,
  filter = 'contains',
  isBusy = false,
  loadingText = 'Loading…',
  emptyText = 'Nothing found.',
  error,
  allowsCustomValue = false,
  description,
  errorMessage,
  markOptional,
  openLabel = 'Show options',
  clearLabel = `Clear ${label}`,
  width = 'full',
  inputRef,
  testId,
  ...props
}: ComboboxProps<K>) {
  const inputId = useId()
  const isOff = useGroupDisabled() || props.isDisabled === true
  const themeAttrs = useThemeAttributes()
  const box = useRef<HTMLInputElement>(null)
  useImperativeHandle(inputRef, () => box.current as HTMLInputElement, [])
  const failed = hasFailure(error)

  const [own, setOwn] = useState<K | null>(defaultValue ?? null)
  const id = value === undefined ? own : value
  // The choice's words, kept from the last options that had it.
  const [known, setKnown] = useState<{ readonly id: K; readonly label: string } | null>(null)
  const option = options.find((o) => o.id === id)
  if (option && (known?.id !== option.id || known.label !== option.label)) setKnown({ id: option.id, label: option.label })
  const given = value === undefined ? defaultValue : value
  const wordsOf = (key: K | null) => options.find((o) => o.id === key)?.label ?? (known !== null && known.id === key ? known.label : key !== null && key === given ? valueLabel : '')

  const [draft, setDraft] = useState<Draft>({ id, text: defaultInputValue ?? null })
  if (draft.id !== id) setDraft({ id, text: null })
  const text = inputValue ?? draft.text ?? wordsOf(id)
  // The app's choice is in no options yet and came with no words, so nobody can see it: the box is empty. React Aria is told of none, so it is
  // neither submitted nor enough for a required field. The app keeps it until the person chooses, or clears words.
  const isUnseen = id !== null && !option && wordsOf(id) === ''
  // React Aria opens the list whenever the words change. Only typing should: not a choice, a clear or a reset.
  const [isTyping, setTyping] = useState(false)

  const settle = (next: K | null, words: string | null) => {
    setTyping(false)
    setDraft({ id: next, text: words })
    if (next !== id) {
      if (value === undefined) setOwn(next)
      onChange?.(next)
    }
    const now = words ?? wordsOf(next)
    if (now !== text) onInputChange?.(now)
  }
  // A form's reset is under way. React Aria would put back what it had at first: no choice and no words, if the option
  // came later.
  const isResetting = useRef(false)
  const type = (words: string) => {
    if (isResetting.current) return
    if (words === '') {
      settle(null, '')
    } else if (isUnseen && allowsCustomValue) {
      settle(null, words)
    } else {
      setDraft({ id, text: words === wordsOf(id) ? null : words })
      onInputChange?.(words)
    }
    setTyping(true)
  }
  // Where focus goes as the box is left. To the failure under it, the words stay: they are what Try again looks for.
  const failure = useRef<HTMLDivElement>(null)
  const goingTo = useRef<Element | null>(null)
  // The failure went while its button had focus: a retry is under way, or worked.
  const tookFocus = useRef(false)
  /** React Aria settles on an option, on none, or, as the box is left, on what was chosen before. */
  const commit = (key: Key | null) => {
    if (isResetting.current) return
    if (goingTo.current !== null && failure.current?.contains(goingTo.current)) return
    if (key !== null) settle(String(key) as K, null)
    else if (!allowsCustomValue) settle(isUnseen ? id : null, null)
    // Words of its own. When there are none, the box holds the choice's, and the choice stands.
    else if (draft.text !== null) settle(null, draft.text)
  }
  const leave = () => {
    goingTo.current = null
    commit(id)
  }
  const [first] = useState({ id, text: draft.text })
  const reset = () => {
    isResetting.current = true
    setTimeout(() => {
      isResetting.current = false
    })
    settle(first.id, first.text)
  }

  return (
    <AriaComboBox<SelectOption<K>, 'single'>
      {...props}
      isDisabled={isOff}
      value={isUnseen ? null : id}
      onChange={commit}
      inputValue={text}
      onInputChange={type}
      menuTrigger={isTyping ? 'input' : 'manual'}
      allowsCustomValue={allowsCustomValue}
      // Open with no options it says why there are none. Not when they failed to load, which is said under the box, nor
      // before there is anything for the app to search for.
      allowsEmptyCollection={!failed && (filter === 'contains' || isBusy || text !== '')}
      {...(filter === 'none' ? { defaultFilter: everything } : {})}
      className={f.contents}
    >
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {({ isInvalid }, gate) => (
            <div
              className={f.field}
              {...gate.rootProps}
              data-testid={tid(testId)}
              data-state={dataStateFrom({ isDisabled, isLoading: isBusy, isInvalid: isInvalid || failed })}
              data-readonly={isReadOnly || undefined}
            >
              <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly} testId={testId}>
                {label}
              </FieldLabel>
              <FieldDescription testId={testId}>{description}</FieldDescription>
              <Box className={cx(f.group, styles.group, width !== 'full' && f[`w-${width}`])} isInvalid={isInvalid} isReadOnly={isReadOnly} isFailed={failed} box={box} tookFocus={tookFocus} goingTo={goingTo} onClear={text === '' ? undefined : () => settle(null, '')}>
                <Input {...gate.inputProps} id={inputId} ref={box} data-testid={tid(testId, 'input')} />
                {text !== '' && !isReadOnly && !isDisabled ? (
                  <AriaButton
                    // Not the list's button, so it takes nothing from React Aria's combobox. Escape does its work from
                    // the keyboard.
                    slot={null}
                    className={styles.button}
                    aria-label={clearLabel}
                    excludeFromTabOrder
                    preventFocusOnPress
                    onPress={() => {
                      settle(null, '')
                      box.current?.focus()
                    }}
                    data-testid={tid(testId, 'clear')}
                  >
                    <CloseIcon size={16} />
                  </AriaButton>
                ) : null}
                {isReadOnly ? null : (
                  <AriaButton className={cx(styles.button, styles.open)} aria-label={openLabel} data-testid={tid(testId, 'open')}>
                    <ChevronDownIcon size={18} />
                  </AriaButton>
                )}
              </Box>
              <FieldErrorText message={errorMessage} inputId={inputId} name={props.name} testId={testId} />
              {failed ? (
                <Failure failureRef={failure} box={box} tookFocus={tookFocus} isBusy={isBusy} onLeave={leave} testId={tid(testId, 'failure')}>
                  {error}
                </Failure>
              ) : null}
              <OnReset box={box} onReset={reset} />
              <ClosesOnly>
                <Popover className={optionListStyles.popover} offset={4} {...themeAttrs}>
                  <Suggestions options={failed ? NONE : options} isBusy={isBusy} loadingText={loadingText} emptyText={emptyText} testId={testId} />
                </Popover>
              </ClosesOnly>
            </div>
          )}
        </SubmittedValidation>
      )}
    </AriaComboBox>
  )
}

interface BoxProps {
  readonly className: string | undefined
  readonly isInvalid: boolean
  readonly isReadOnly: boolean
  /** Told where focus goes, before React Aria hears that the box has lost it. */
  readonly goingTo: RefObject<Element | null>
  readonly isFailed: boolean
  readonly box: RefObject<HTMLInputElement | null>
  readonly tookFocus: RefObject<boolean>
  /** Undefined with nothing to clear. */
  readonly onClear: (() => void) | undefined
  readonly children: ReactNode
}

/**
 * The box and its buttons. Escape is taken here, before React Aria's own handler, which puts back the choice made
 * before: it closes the list and leaves the words, then clears them. With neither to do it goes on to the page.
 */
function Box({ className, isInvalid, isReadOnly, goingTo, isFailed, box, tookFocus, onClear, children }: BoxProps) {
  const state = useContext(ComboBoxStateContext)
  // When the failure goes and its button had focus, the box takes it (WCAG 2.4.3) and the list opens on what was found.
  // Not in the failure's own cleanup: React sends no events then, and React Aria would not know the box has focus.
  useLayoutEffect(() => {
    // React Aria renders a second, hidden copy to read the options from; it has no state.
    if (!state || isFailed || !tookFocus.current) return
    tookFocus.current = false
    box.current?.focus()
    state.open(null, 'input')
  })
  // WebKit scrolls to a box that took focus off screen only once it is typed in, after the list has opened, and a scroll
  // of the page closes the list. So the box is brought into view as it takes focus. Not on a press, which found it in view.
  const isPressed = useRef(false)
  const reveal = (target: EventTarget) => {
    if (target === box.current && !isPressed.current) box.current.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }
  // The press may end anywhere (words dragged over, past the edge), so its end is heard on the window.
  const press = () => {
    isPressed.current = true
    const end = () => {
      isPressed.current = false
      window.removeEventListener('pointerup', end, true)
      window.removeEventListener('pointercancel', end, true)
    }
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
  }
  const escape = (event: KeyboardEvent) => {
    keepInputMethodKeys(event)
    if (event.key !== 'Escape' || isReadOnly || isInputMethodKey(event.nativeEvent)) return
    if (state?.isOpen) state.toggle()
    else if (onClear) onClear()
    else return
    event.preventDefault()
    event.stopPropagation()
  }
  return (
    // The label names the box; a group round it would say nothing more.
    <Group
      role="presentation"
      className={className ?? ''}
      isInvalid={isInvalid}
      data-readonly={isReadOnly || undefined}
      onKeyDownCapture={escape}
      onBlurCapture={(event) => {
        goingTo.current = event.relatedTarget
      }}
      onPointerDownCapture={press}
      onFocusCapture={(event) => {
        goingTo.current = null
        reveal(event.target)
      }}
    >
      {children}
    </Group>
  )
}

/**
 * A popover closes when the page scrolls. The combobox's own close settles the box as well, so a scroll would take away
 * what a person is typing. Here it only closes the list, as Escape does; leaving the box settles it.
 */
function ClosesOnly({ children }: { readonly children: ReactNode }) {
  const state = useContext(ComboBoxStateContext)
  if (!state) return children
  const close = () => {
    if (state.isOpen) state.toggle()
  }
  return <OverlayTriggerStateContext.Provider value={{ ...state, close }}>{children}</OverlayTriggerStateContext.Provider>
}

interface SuggestionsProps<K extends string> {
  readonly options: readonly SelectOption<K>[]
  readonly isBusy: boolean
  readonly loadingText: string
  readonly emptyText: string
  readonly testId: string | undefined
}

/** The open list. React Aria announces how many options there are; what it says when there are none is said here. */
function Suggestions<K extends string>({ options, isBusy, loadingText, emptyText, testId }: SuggestionsProps<K>) {
  const state = useContext(ComboBoxStateContext)
  const isEmpty = state?.collection.size === 0
  const words = isBusy ? loadingText : isEmpty ? emptyText : ''
  return (
    <>
      <OptionList
        options={options}
        state={dataStateFrom({ isLoading: isBusy, isEmpty })}
        isRefreshing={isBusy && !isEmpty}
        isNamedByAll
        empty={
          <span className={styles.none} data-testid={tid(testId, isBusy ? 'loading' : 'empty')}>
            {words}
          </span>
        }
        testId={testId}
      />
      <OptionListStatus testId={testId}>{words}</OptionListStatus>
    </>
  )
}

interface FailureProps {
  readonly failureRef: RefObject<HTMLDivElement | null>
  readonly box: RefObject<HTMLInputElement | null>
  /** Set when the failure goes while focus is in it. */
  readonly tookFocus: RefObject<boolean>
  readonly isBusy: boolean
  /** Focus has left it, and not for the box. */
  readonly onLeave: () => void
  readonly testId: string | undefined
  readonly children: ReactNode
}

/** The failure, under the box. */
function Failure({ failureRef, box, tookFocus, isBusy, onLeave, testId, children }: FailureProps) {
  const holdsFocus = useRef(false)
  useLayoutEffect(
    () => () => {
      if (holdsFocus.current) tookFocus.current = true
    },
    [tookFocus],
  )
  return (
    <div
      ref={failureRef}
      className={styles.failure}
      onFocus={() => {
        holdsFocus.current = true
      }}
      onBlur={(event) => {
        holdsFocus.current = false
        if (event.relatedTarget !== box.current && !event.currentTarget.contains(event.relatedTarget)) onLeave()
      }}
      data-testid={testId}
    >
      {/* Its button is its own, not the one that opens the list. */}
      <ButtonContext value={null}>
        <FailureSlot isBusy={isBusy} testId={undefined}>
          {children}
        </FailureSlot>
      </ButtonContext>
    </div>
  )
}

interface OnResetProps {
  readonly box: RefObject<HTMLInputElement | null>
  readonly onReset: () => void
}

/**
 * A form's reset. React Aria renders the field a second time, hidden, to read the options from; that copy has no state,
 * and a listener in it would hear the same reset again.
 */
function OnReset(props: OnResetProps) {
  return useContext(ComboBoxStateContext) ? <HearsReset {...props} /> : null
}

/** A component inside React Aria's, so that it mounts with the box and hears the reset first. */
function HearsReset({ box, onReset }: OnResetProps) {
  useOnFormReset(box, onReset)
  return null
}

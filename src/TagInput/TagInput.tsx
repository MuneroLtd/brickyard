'use client'
// TagInput: several short values of a person's own (addresses, labels, codes), each checked as it is added (RAC TextField
// and TagGroup). Enter or a comma adds what is typed, a pasted list adds all of it, and Backspace in the empty box goes
// to the last tag without removing it. A value that is refused stays in the box with its reason. What is typed and not
// yet added is never lost: Enter does not submit while the box holds text, and a submit by its button is refused in words.
// A tag is known by its position everywhere outside its own words, so no value is in a test ID or a key. Values from a
// fixed list are a CheckboxGroup.
import { type ClipboardEvent, type KeyboardEvent, type Ref, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import {
  Button as AriaButton,
  Input,
  InputContext,
  Tag as AriaTag,
  TagGroup as AriaTagGroup,
  TagList,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  useSlottedContext,
} from 'react-aria-components'
import { type ErrorMessage, ErrorWords, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { CloseIcon } from '../internal/icons'
import { isInputMethodKey } from '../internal/inputMethod'
import { useOnFormReset } from '../internal/useOnFormReset'
import tagStyles from '../TagGroup/TagGroup.module.css'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './TagInput.module.css'

/** Why a value was not added, or a form not submitted. None of them repeats the value. */
export interface TagInputMessages {
  /** @default That is already in the list. */
  readonly duplicate?: string
  /** @default You can add up to {maxTags}. */
  readonly tooMany?: string
  /** @default Use {maxTagLength} characters or fewer. */
  readonly tooLong?: string
  /** The form was submitted with words in the box that were not added. @default Press Enter to add what is typed, or clear the box. */
  readonly notAdded?: string
}

export interface TagInputProps extends Omit<AriaTextFieldProps, 'children' | 'className' | 'style' | 'value' | 'defaultValue' | 'onChange' | 'validate' | 'type' | 'pattern' | 'minLength' | 'maxLength' | 'onPaste' | 'onKeyDown'>, TestIdProps {
  /** The visible label. */
  readonly label: string
  /** The tags, in order (controlled). */
  readonly value?: readonly string[]
  /** The tags at first (uncontrolled). */
  readonly defaultValue?: readonly string[]
  /** Called with all the tags when one is added or removed. */
  readonly onChange?: (tags: string[]) => void
  /** Checks a value as it is added: the reason to refuse it, in words, or null to take it. */
  readonly validate?: (text: string) => string | null
  /** The most tags there can be. */
  readonly maxTags?: number
  /** The most characters a tag can have. */
  readonly maxTagLength?: number
  /** What ends a tag as it is typed or pasted, besides Enter and a new line. @default [','] */
  readonly separators?: readonly string[]
  /** The hint, read with the box: say how to add. */
  readonly description?: string
  /** The error in words when the whole field is wrong: "Add at least one address." A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** The reasons a value is refused, in the app's words. */
  readonly messages?: TagInputMessages
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** The remove button's word; the tag's own words follow it. @default Remove */
  readonly removeLabel?: string
  /** Announced before the values that were added. @default Added */
  readonly addedLabel?: string
  /** Announced before the value that was removed. @default Removed */
  readonly removedLabel?: string
  /** An example inside the empty box. Never the label. */
  readonly placeholder?: string
  /** The input element, for a caller that moves focus to it. */
  readonly inputRef?: Ref<HTMLInputElement>
}

const COMMA: readonly string[] = [',']
const NONE: readonly string[] = []

/** Cuts a text at each separator and new line. */
function cut(text: string, separators: readonly string[]): string[] {
  let pieces = text.split(/\r\n|\r|\n/)
  for (const separator of separators) if (separator !== '') pieces = pieces.flatMap((piece) => piece.split(separator))
  return pieces
}

export function TagInput({
  label,
  value,
  defaultValue = NONE,
  onChange,
  validate,
  maxTags,
  maxTagLength,
  separators = COMMA,
  description,
  errorMessage,
  messages = {},
  markOptional,
  removeLabel = 'Remove',
  addedLabel = 'Added',
  removedLabel = 'Removed',
  placeholder,
  inputRef,
  testId,
  ...props
}: TagInputProps) {
  const inputId = useId()
  const refusalId = useId()
  const [own, setOwn] = useState<readonly string[]>(defaultValue)
  const [first] = useState(value ?? defaultValue)
  const tags = value ?? own
  const [text, setText] = useState('')
  const [refusal, setRefusal] = useState<string | null>(null)
  const [said, setSaid] = useState({ words: '', count: 0 })

  const list = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLInputElement>(null)
  const rows = () => list.current?.querySelectorAll<HTMLElement>('[role=row]') ?? []
  // The place a tag was removed from, and how many there were: focus goes to the tag that is there now. Not when the app
  // kept the tag, nor when the person has moved on.
  const removed = useRef<{ readonly at: number; readonly of: number } | null>(null)
  useLayoutEffect(() => {
    const last = removed.current
    removed.current = null
    if (last === null || tags.length >= last.of) return
    const row = rows()[last.at]
    const active = document.activeElement
    if (active === null || active === document.body || row?.contains(active)) row?.focus()
  }, [tags])

  const say = (words: string) => setSaid((last) => ({ words, count: last.count + 1 }))
  const change = (next: readonly string[]) => {
    if (value === undefined) setOwn(next)
    onChange?.([...next])
  }
  const reasonNotTo = (tag: string, there: readonly string[]): string | null => {
    if (there.includes(tag)) return messages.duplicate ?? 'That is already in the list.'
    if (maxTags !== undefined && there.length >= maxTags) return messages.tooMany ?? `You can add up to ${maxTags}.`
    if (maxTagLength !== undefined && tag.length > maxTagLength) return messages.tooLong ?? `Use ${maxTagLength} characters or fewer.`
    return validate?.(tag) ?? null
  }
  /** Adds what can be added. What cannot stays in the box, before `rest`, with the first reason. */
  const add = (pieces: readonly string[], rest = '') => {
    if (props.isReadOnly) return
    const next = [...tags]
    const refused: string[] = []
    let reason: string | null = null
    for (const piece of pieces) {
      const tag = piece.trim()
      if (tag === '') continue
      const why = reasonNotTo(tag, next)
      if (why === null) {
        next.push(tag)
      } else {
        refused.push(tag)
        reason ??= why
      }
    }
    const added = next.slice(tags.length)
    if (added.length > 0) change(next)
    setText([...refused, ...(rest === '' ? [] : [rest])].join((separators[0] ?? ',') + ' '))
    setRefusal(reason)
    const words = [added.length > 0 ? `${addedLabel}: ${added.join(', ')}.` : '', reason ?? ''].filter(Boolean).join(' ')
    if (words) say(words)
  }
  const remove = (at: number) => {
    const gone = tags[at]
    if (gone === undefined) return
    // After the last there is only the box. It takes focus first, or React Aria would go back to the tag before.
    if (at === tags.length - 1) box.current?.focus()
    else removed.current = { at, of: tags.length }
    change(tags.filter((_, i) => i !== at))
    say(`${removedLabel}: ${gone}.`)
  }

  const type = (typed: string) => {
    const pieces = cut(typed, separators)
    // One more separator ends a tag. Those between refused values were there before: putting one right adds nothing yet.
    const isEnded = pieces.length > cut(text, separators).length
    const rest = pieces.pop() ?? ''
    if (isEnded) {
      add(pieces, rest.trimStart())
    } else {
      setText(typed)
      setRefusal(null)
    }
  }
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    // A browser may send a paste to a read-only box too.
    if (props.isReadOnly) return
    const pasted = event.clipboardData.getData('text')
    if (cut(pasted, separators).length < 2) return
    event.preventDefault()
    const { selectionStart, selectionEnd } = event.currentTarget
    add(cut(text.slice(0, selectionStart ?? text.length) + pasted + text.slice(selectionEnd ?? text.length), separators))
  }
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isInputMethodKey(event.nativeEvent)) return
    if (event.key === 'Enter' && text !== '' && !props.isReadOnly) {
      event.preventDefault()
      add(cut(text, separators))
    } else if (event.key === 'Backspace' && text === '' && !event.repeat) {
      const last = [...rows()].at(-1)
      if (!last) return
      event.preventDefault()
      last.focus()
    }
  }
  /** Backspace held down to empty the box goes on repeating on the tag it moved to: that press removes nothing. Delete held down removes one tag, not a row of them. */
  const ignoreHeldKey = (event: KeyboardEvent) => {
    if ((event.key !== 'Backspace' && event.key !== 'Delete') || !event.repeat) return
    event.preventDefault()
    event.stopPropagation()
  }
  useOnFormReset(box, () => {
    if (value === undefined) setOwn(first)
    onChange?.([...first])
    setText('')
    setRefusal(null)
  })
  useImperativeHandle(inputRef, () => box.current as HTMLInputElement, [])

  return (
    <AriaTextField
      {...props}
      value={text}
      onChange={type}
      // The box is empty when every value is a tag, so it is only required while there is none.
      isRequired={props.isRequired && tags.length === 0}
      validate={(typed) => (typed.trim() === '' ? null : (messages.notAdded ?? 'Press Enter to add what is typed, or clear the box.'))}
      className={f.contents}
    >
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {(shown, gate) => {
            // "Add at least one" is over once there is one, whenever React Aria next looks.
            const isInvalid = refusal !== null || (shown.isInvalid && !(shown.validationDetails.valueMissing && tags.length > 0))
            const canRemove = !isDisabled && !isReadOnly
            return (
              <div className={f.field} {...gate.rootProps} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
                <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly} testId={testId}>
                  {label}
                </FieldLabel>
                <FieldDescription testId={testId}>{description}</FieldDescription>
                <div className={cx(f.group, styles.group)} data-disabled={isDisabled || undefined} data-invalid={isInvalid || undefined} data-readonly={isReadOnly || undefined}>
                  {tags.length > 0 ? (
                    <div ref={list} className={styles.tags} onKeyDownCapture={ignoreHeldKey}>
                      {isDisabled ? (
                        // React Aria's list of tags stays a tab stop with every tag disabled. A disabled field has none.
                        <div role="group" aria-label={label} aria-disabled="true" className={cx(tagStyles.list, styles.list)}>
                          {tags.map((tag, i) => (
                            <span key={i} className={cx(tagStyles.tag, styles.tag)} {...itemIds(testId, 'tag', String(i))}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <AriaTagGroup
                          aria-label={label}
                          {...(canRemove
                            ? {
                                onRemove: (keys) => {
                                  for (const key of keys) remove(Number(key))
                                },
                              }
                            : {})}
                        >
                          <TagList className={cx(tagStyles.list, styles.list) ?? ''}>
                            {tags.map((tag, i) => (
                              <AriaTag key={i} id={String(i)} textValue={tag} className={cx(tagStyles.tag, styles.tag, canRemove && tagStyles.removable) ?? ''} {...itemIds(testId, 'tag', String(i))}>
                                <span>{tag}</span>
                                {canRemove ? (
                                  <AriaButton slot="remove" className={tagStyles.remove} aria-label={removeLabel} {...itemIds(testId, 'remove', String(i))}>
                                    <CloseIcon size={16} />
                                  </AriaButton>
                                ) : null}
                              </AriaTag>
                            ))}
                          </TagList>
                        </AriaTagGroup>
                      )}
                    </div>
                  ) : null}
                  <Box
                    id={inputId}
                    boxRef={box}
                    isInvalid={isInvalid}
                    describedBy={refusal === null ? gate.inputProps['aria-describedby'] : undefined}
                    refusalId={refusal === null ? undefined : refusalId}
                    placeholder={tags.length === 0 ? placeholder : undefined}
                    onPaste={paste}
                    onKeyDown={press}
                    testId={tid(testId, 'input')}
                  />
                </div>
                {refusal === null ? isInvalid ? <FieldErrorText message={errorMessage} inputId={inputId} name={props.name} testId={testId} /> : null : <ErrorWords id={refusalId} message={refusal} inputId={inputId} testId={testId} />}
                <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
                  {said.words ? <span key={said.count}>{said.words}</span> : null}
                </span>
                {props.name && !isDisabled ? tags.map((tag, i) => <input key={i} type="hidden" name={props.name} form={props.form} value={tag} />) : null}
              </div>
            )
          }}
        </SubmittedValidation>
      )}
    </AriaTextField>
  )
}

interface BoxProps {
  readonly id: string
  readonly boxRef: Ref<HTMLInputElement>
  readonly isInvalid: boolean
  /** The hint and the error, where SubmittedValidation names them itself. */
  readonly describedBy: string | undefined
  readonly refusalId: string | undefined
  readonly placeholder: string | undefined
  readonly onPaste: (event: ClipboardEvent<HTMLInputElement>) => void
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  readonly testId: string | undefined
}

/**
 * The box. React Aria gives it the field's name, which belongs to the tags: words that were not added are not submitted.
 * It keeps `form`, so that a form elsewhere on the page checks it and resets it.
 * Whether it is invalid is said here: React Aria knows neither of a refusal nor that a tag answers a required field.
 */
function Box({ id, boxRef, isInvalid, describedBy, refusalId, placeholder, onPaste, onKeyDown, testId }: BoxProps) {
  const { name: _name, 'aria-invalid': _invalid, ...given } = useSlottedContext(InputContext) ?? {}
  const described = [describedBy ?? given['aria-describedby'], refusalId].filter(Boolean).join(' ')
  return (
    <InputContext.Provider value={given}>
      <Input
        id={id}
        ref={boxRef}
        aria-invalid={isInvalid || undefined}
        aria-describedby={described || undefined}
        placeholder={placeholder}
        enterKeyHint="enter"
        autoComplete="off"
        onPaste={onPaste}
        onKeyDown={onKeyDown}
        data-testid={testId}
      />
    </InputContext.Provider>
  )
}

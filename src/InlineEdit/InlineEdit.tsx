'use client'
// InlineEdit: one text that can be changed where it stands. It shows the text with an Edit button; Edit puts a TextField
// in its place, with Cancel and Save.
//
// - Editing starts from the button, never from a press on the text: text that turns into a box when pressed is not
//   found by keyboard or by eye, and cannot be selected to copy.
// - Enter saves one line (a new line in several) and Escape cancels; both are buttons too. Neither key reaches what is
//   around it: a Form is not submitted, a Dialog stays open. A key that belongs to an input method is left to it.
// - `onSave` answers. Nothing: saved. A string: refused, and why. A throw: it failed. Until it answers, the box is
//   read-only. Refused or failed, the box stays open with what was typed, and an alert says why (3.3.1, 4.1.3).
// - Disabled while it is open, it shows the saved text and saves nothing. The draft is kept, and the box is back with it
//   once it is enabled. A save under way is waited for first.
// - Focus goes to the box and comes back to Edit, unless the person has gone elsewhere while it was saving.
//
// In a Form it submits the saved text under `name`, never the draft, and it is no part of the Form's own validation.
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'
import { useGroupDisabled } from '../internal/groupDisabled'
import { isInputMethodKey } from '../internal/inputMethod'
import { INLINE_EDIT_WORDS, type InlineEditProblem, InlineEditView } from '../internal/InlineEditView'
import type { TestIdProps } from '../utils'

/** Saves the text. Nothing back means saved; a string means refused, and says why; a throw means it failed. */
export type InlineEditSave = (value: string) => string | undefined | void | Promise<string | undefined | void>

/** The words InlineEdit says itself. */
export interface InlineEditWords {
  /** On the button that starts editing. Its name has the label after it: "Edit Project name". @default Edit */
  readonly edit: string
  /** @default Save */
  readonly save: string
  /** On Save while `onSave` has not answered. @default Saving… */
  readonly saving: string
  /** @default Cancel */
  readonly cancel: string
  /** Announced once it is saved. @default Saved */
  readonly saved: string
  /** Shown when `onSave` throws. @default Not saved. Try again. */
  readonly failed: string
  /** In place of an empty text. @default Empty */
  readonly empty: string
}

export interface InlineEditProps extends TestIdProps {
  /** What the text is: "Project name". Shown above it, and part of the Edit button's name. */
  readonly label: string
  /** The hint, shown while editing. */
  readonly description?: string
  /** The saved text, when the app holds it. Change it in `onSave`. */
  readonly value?: string
  /** The saved text at the start, when the component holds it. @default "" */
  readonly defaultValue?: string
  /**
   * Called with the new text, when it has changed. Return nothing once it is saved, or a string that says why it was
   * refused; return a promise and it waits. If it throws, the box stays open and says that it failed.
   */
  readonly onSave: InlineEditSave
  /** The saved text is submitted under this name in a form. */
  readonly name?: string
  /** Several lines: Enter starts a new line, and only the Save button saves. */
  readonly multiline?: boolean
  /** What the browser may fill in, as on an input ("organization"). */
  readonly autoComplete?: string
  /** The text cannot be edited, and it is not submitted. An open box closes, and is back with its draft once enabled. */
  readonly isDisabled?: boolean
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<InlineEditWords>
}

export function InlineEdit({ label, description, value, defaultValue = '', onSave, name, multiline = false, autoComplete, isDisabled = false, words, testId }: InlineEditProps) {
  const say = { ...INLINE_EDIT_WORDS, ...words }
  const [own, setOwn] = useState(defaultValue)
  const text = value ?? own
  /** What is in the box; null while reading. */
  const [draft, setDraft] = useState<string | null>(null)
  const [isSaving, setSaving] = useState(false)
  const [problem, setProblem] = useState<InlineEditProblem | null>(null)
  const [announced, setAnnounced] = useState('')
  const off = useGroupDisabled() || isDisabled
  /** The draft on screen. */
  const shown = off && !isSaving ? null : draft
  const editing = shown !== null

  const rootRef = useRef<HTMLDivElement>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  const boxRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const focusNext = useRef(false)
  useLayoutEffect(() => {
    if (!focusNext.current) return
    focusNext.current = false
    const box = boxRef.current
    if (!editing) editRef.current?.focus()
    else if (box) {
      box.focus()
      box.setSelectionRange(box.value.length, box.value.length)
    }
  }, [editing])

  function open(): void {
    focusNext.current = true
    setAnnounced('')
    setProblem(null)
    setDraft(text)
  }

  function close(): void {
    const root = rootRef.current
    focusNext.current = root !== null && root.contains(root.ownerDocument.activeElement)
    setProblem(null)
    setDraft(null)
  }

  async function save(): Promise<void> {
    if (draft === null || isSaving) return
    if (draft === text) {
      close()
      return
    }
    setSaving(true)
    setProblem(null)
    let answer: InlineEditProblem | null
    try {
      const reason = await onSave(draft)
      answer = reason ? { message: reason, refused: true } : null
    } catch {
      answer = { message: say.failed, refused: false }
    }
    setSaving(false)
    if (answer) {
      setProblem(answer)
      return
    }
    setOwn(draft)
    setAnnounced(say.saved)
    close()
  }

  function change(next: string): void {
    setProblem(null)
    setDraft(next)
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (!editing || isInputMethodKey(event.nativeEvent)) return
    const saves = event.key === 'Enter' && !multiline && event.target === boxRef.current
    if (!saves && event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (isSaving || event.repeat) return
    if (saves) void save()
    else close()
  }

  return (
    <InlineEditView
      label={label}
      description={description}
      text={text}
      draft={shown}
      isSaving={isSaving}
      problem={problem}
      announced={announced}
      isDisabled={off}
      multiline={multiline}
      autoComplete={autoComplete}
      name={name}
      words={words}
      onEdit={open}
      onDraft={change}
      onSave={() => void save()}
      onCancel={close}
      onKeyDown={onKeyDown}
      refs={{ root: rootRef, edit: editRef, box: boxRef }}
      testId={testId}
    />
  )
}

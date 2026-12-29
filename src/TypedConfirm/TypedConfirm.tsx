'use client'
// TypedConfirm: a typed-word confirmation for an action that must never happen in one click (WCAG
// 3.3.6; P16). The body and actions of a Dialog:
// - the caller's words (what the action does), then the box "Type <word> to confirm", which takes focus when the
//   dialog opens (or Cancel does, with initialFocus="cancel"; nothing does with initialFocus="none", for the body shown
//   in a page rather than a dialog, where taking focus on mount would strand a keyboard user, WCAG 2.4.3), its help
//   saying to type it exactly;
// - the action, Button's danger look, refused with Button's `disabledReason` "Enabled once the box says <word>." (still
//   focusable, the reason a line under the actions that describes it) until the box holds the word exactly;
// - a press before then (Button's onRefusedPress), or Enter in the box, is refused: nothing is confirmed, the box is
//   marked invalid saying what to type, keeps what was typed and takes focus back;
// - pending: the action says what is happening, takes no second press, and the box is read-only.
import { type ReactNode, useId, useRef, useState } from 'react'
import { Form, Input, Label, TextField } from 'react-aria-components'
import { Button } from '../Button/Button'
import { DialogActions, DialogBody } from '../Dialog/Dialog'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './TypedConfirm.module.css'

export type TypedConfirmInitialFocus = 'input' | 'cancel' | 'none'

export interface TypedConfirmProps extends TestIdProps {
  /** The word to type, exactly ("PURGE"). */
  readonly word: string
  /** What the action's button says: "Purge 1,204 records". */
  readonly actionLabel: string
  /** What it says while in flight: "Purging…". */
  readonly pendingLabel: string
  /** The action is in flight: its button shows `pendingLabel` and the box is read-only. */
  readonly pending: boolean
  /** Called when the action is pressed with the word typed exactly. */
  readonly onConfirm: () => void
  /** Called when Cancel is pressed: close the dialog. */
  readonly onCancel: () => void
  /** The words on the button that leaves without acting. @default Cancel */
  readonly cancelLabel?: string
  /** The help under the box. @default "Exactly as shown, in capitals." when the word is upper case, else "Exactly as shown." */
  readonly help?: string
  /**
   * What takes focus when it opens: the box, or Cancel, the least destructive action, for a confirm that is hard to
   * undo (APG Dialog (Modal)), or none, for the body shown in a page outside a dialog, where focus stays where the
   * user put it (WCAG 2.4.3). @default input
   */
  readonly initialFocus?: TypedConfirmInitialFocus
  /** What the box holds when it opens. Equal to the word, the action is enabled at once. @default "" */
  readonly defaultValue?: string
  /** What confirming does, and any failure to say, above the box. */
  readonly children: ReactNode
}

export function TypedConfirm({
  word,
  actionLabel,
  pendingLabel,
  pending,
  onConfirm,
  onCancel,
  cancelLabel = 'Cancel',
  help,
  initialFocus = 'input',
  defaultValue = '',
  testId,
  children,
}: TypedConfirmProps) {
  const [typed, setTyped] = useState(defaultValue)
  const [refused, setRefused] = useState(false)
  const [refusals, setRefusals] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const helpId = useId()
  const errorId = useId()
  const matched = typed === word
  const capitals = word === word.toUpperCase() && /[A-Z]/.test(word)
  const helpText = help ?? (capitals ? 'Exactly as shown, in capitals.' : 'Exactly as shown.')

  function submit(): void {
    if (pending) return
    if (!matched) {
      setRefused(true)
      setRefusals((n) => n + 1)
      inputRef.current?.focus()
      return
    }
    onConfirm()
  }

  const state = dataStateFrom({ isPending: pending, isInvalid: refused })
  return (
    <Form
      className={styles.form}
      aria-busy={pending}
      validationBehavior="aria"
      data-testid={tid(testId)}
      data-state={state}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <DialogBody>
        {children}
        <TextField
          className={styles.field}
          name="confirm"
          autoComplete="off"
          // A modal dialog moves focus into itself on open (APG Dialog (Modal)).
          autoFocus={initialFocus === 'input'}
          value={typed}
          onChange={(next) => {
            setTyped(next)
            setRefused(false)
          }}
          isInvalid={refused}
          isReadOnly={pending}
          aria-describedby={refused ? `${errorId} ${helpId}` : helpId}
        >
          <Label className={styles.label}>{`Type ${word} to confirm`}</Label>
          <Input ref={inputRef} className={styles.input} spellCheck={false} data-testid={tid(testId, 'input')} />
          {/* Always mounted, so the refusal is announced even when focus is already in the box (3.3.1, 4.1.3). */}
          <span id={errorId} role="alert" className={styles.fieldError} data-testid={tid(testId, 'error')}>
            {refused ? <span key={refusals}>{`Type ${word} exactly${capitals ? ', in capitals' : ''}.`}</span> : null}
          </span>
          <span id={helpId} className={styles.help}>
            {helpText}
          </span>
        </TextField>
      </DialogBody>
      <DialogActions>
        <Button onPress={onCancel} autoFocus={initialFocus === 'cancel'} testId={tid(testId, 'cancel')}>
          {cancelLabel}
        </Button>
        {/* Refused until the word matches: the reason is a line under the actions, and a refused press is answered by
            the box (submit), as Enter in it is. */}
        <Button
          type="submit"
          variant="danger"
          isPending={pending}
          disabledReason={matched ? undefined : `Enabled once the box says ${word}.`}
          onRefusedPress={submit}
          testId={tid(testId, 'confirm')}
        >
          {pending ? pendingLabel : actionLabel}
        </Button>
      </DialogActions>
    </Form>
  )
}

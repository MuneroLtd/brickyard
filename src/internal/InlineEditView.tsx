'use client'
// What InlineEdit draws, from what it is given: the text and its Edit button, or the box with Cancel and Save. It holds
// no state, so the catalogue can show it waiting or refused. It is here, not in InlineEdit's folder, because index.json
// publishes the props of every component in that folder and this one is not for apps.
import { type KeyboardEvent, type RefObject, useId } from 'react'
import { Button } from '../Button/Button'
import styles from '../InlineEdit/InlineEdit.module.css'
import type { InlineEditWords } from '../InlineEdit/InlineEdit'
import { FormAttemptContext, FormErrorContext } from './formErrors'
import { AlertIcon } from './icons'
import { TextField } from '../TextField/TextField'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'

export const INLINE_EDIT_WORDS: InlineEditWords = {
  edit: 'Edit',
  save: 'Save',
  saving: 'Saving…',
  cancel: 'Cancel',
  saved: 'Saved',
  failed: 'Not saved. Try again.',
  empty: 'Empty',
}

export interface InlineEditProblem {
  readonly message: string
  /** The text was refused, so the box is marked. A save that failed says nothing about the text. */
  readonly refused: boolean
}

export interface InlineEditViewProps extends TestIdProps {
  readonly label: string
  readonly description?: string | undefined
  /** The saved text. */
  readonly text: string
  /** What is in the box; null while reading. */
  readonly draft: string | null
  readonly isSaving?: boolean
  readonly problem?: InlineEditProblem | null
  /** What the status region says. */
  readonly announced?: string
  readonly isDisabled?: boolean
  readonly multiline?: boolean
  readonly autoComplete?: string | undefined
  readonly name?: string | undefined
  readonly words?: Partial<InlineEditWords> | undefined
  readonly onEdit?: () => void
  readonly onDraft?: (draft: string) => void
  readonly onSave?: () => void
  readonly onCancel?: () => void
  readonly onKeyDown?: (event: KeyboardEvent) => void
  readonly refs?: {
    readonly root: RefObject<HTMLDivElement | null>
    readonly edit: RefObject<HTMLButtonElement | null>
    readonly box: RefObject<(HTMLInputElement & HTMLTextAreaElement) | null>
  }
}

const none = () => undefined

export function InlineEditView({
  label,
  description,
  text,
  draft,
  isSaving = false,
  problem = null,
  announced = '',
  isDisabled = false,
  multiline = false,
  autoComplete,
  name,
  words,
  onEdit = none,
  onDraft = none,
  onSave = none,
  onCancel = none,
  onKeyDown = none,
  refs,
  testId,
}: InlineEditViewProps) {
  const say = { ...INLINE_EDIT_WORDS, ...words }
  const errorId = useId()
  const editing = draft !== null
  return (
    <div
      ref={refs?.root}
      role="group"
      aria-label={label}
      className={styles.root}
      onKeyDown={onKeyDown}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending: isSaving, isDisabled: isDisabled && !editing, isInvalid: problem !== null })}
      data-editing={editing || undefined}
    >
      {editing ? (
        // Its own small form: a Form around it holds a field's error back until its next submit, and this one is due now.
        <FormAttemptContext.Provider value={null}>
          <FormErrorContext.Provider value={null}>
            <TextField
              label={label}
              {...(description === undefined ? {} : { description })}
              {...(autoComplete === undefined ? {} : { autoComplete })}
              multiline={multiline}
              value={draft}
              onChange={onDraft}
              isReadOnly={isSaving}
              isInvalid={problem?.refused === true}
              // Marked, but the browser does not hold back a form around it for a draft that it does not submit.
              validationBehavior="aria"
              {...(problem ? { 'aria-describedby': errorId } : {})}
              {...(refs ? { inputRef: refs.box } : {})}
              testId={tid(testId, 'field')}
            />
            {/* Always there while editing, so a failure is announced when it comes (4.1.3). */}
            <div id={errorId} role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
              {problem ? (
                <>
                  <AlertIcon size={16} />
                  <span>{problem.message}</span>
                </>
              ) : null}
            </div>
            <div className={styles.actions}>
              <Button onPress={onCancel} isDisabled={isSaving} testId={tid(testId, 'cancel')}>
                {say.cancel}
              </Button>
              <Button variant="primary" onPress={onSave} isPending={isSaving} testId={tid(testId, 'save')}>
                {isSaving ? say.saving : say.save}
              </Button>
            </div>
          </FormErrorContext.Provider>
        </FormAttemptContext.Provider>
      ) : (
        <>
          <span className={styles.label}>{label}</span>
          <div className={styles.reading}>
            <span className={cx(styles.value, text === '' && styles.empty)} data-testid={tid(testId, 'value')}>
              {text === '' ? say.empty : text}
            </span>
            <Button {...(refs ? { ref: refs.edit } : {})} size="sm" onPress={onEdit} isDisabled={isDisabled} aria-label={`${say.edit} ${label}`} testId={tid(testId, 'edit')}>
              {say.edit}
            </Button>
          </div>
        </>
      )}
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
        {announced}
      </span>
      {name === undefined ? null : <input type="hidden" name={name} value={text} disabled={isDisabled} />}
    </div>
  )
}

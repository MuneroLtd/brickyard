'use client'
// SaveBar: what is not saved on this page, with Save and Discard, kept on screen (P17, P18).
//
// - It is always on the page, and says so when there is nothing to save. A bar that came with the first change would
//   land on the box being typed in, and a status region that comes with its message is not announced.
// - It never covers the focused control: useFocusClear scrolls the control out from under it, by Tab and by script, and
//   when the bar grows. In AppShell's action bar or a pinned Split side it takes that place; elsewhere it sticks itself.
// - Discard asks first, in a dialog that names every change. Save asks nothing.
// - "Saved" is said only for a save that was asked for and that ended with nothing unsaved and no error: one that was
//   pending, or one that ends before the person does anything else. When it cannot be sure it says nothing.
// - When the buttons go, focus that was on one of them goes to the bar.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { Dialog, DialogActions, DialogBody } from '../Dialog/Dialog'
import { useInActionPlace } from '../internal/actionPlace'
import { AlertIcon, CheckIcon } from '../internal/icons'
import { Leaving } from '../internal/Leaving'
import { useFocusClear } from '../internal/useFocusClear'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './SaveBar.module.css'

/** The words SaveBar says itself. */
export interface SaveBarWords {
  /** The bar's accessible name. @default Changes */
  readonly name: string
  /** Before the names of what is not saved. @default Not saved: */
  readonly unsaved: string
  /** After the first two names, when there are more: how many, and that number as the reader's language writes it. @default and 3 more */
  readonly more: (count: number, written: string) => string
  /** When there is nothing to save. @default No unsaved changes */
  readonly nothing: string
  /** @default Save */
  readonly save: string
  /** On Save while it is pending. @default Saving… */
  readonly saving: string
  /** @default Discard */
  readonly discard: string
  /** Announced after a save. @default Saved */
  readonly saved: string
  /** Announced after a discard. @default Changes discarded */
  readonly discarded: string
  /** The title of the dialog that asks. @default Discard your changes? */
  readonly question: string
  /** Before the list of changes in that dialog. @default These go back to what was last saved: */
  readonly consequence: string
  /** The dialog's safe choice. @default Keep editing */
  readonly keep: string
  /** The dialog's other choice. @default Discard changes */
  readonly confirm: string
}

const WORDS: SaveBarWords = {
  name: 'Changes',
  unsaved: 'Not saved:',
  more: (_count, written) => `and ${written} more`,
  nothing: 'No unsaved changes',
  save: 'Save',
  saving: 'Saving…',
  discard: 'Discard',
  saved: 'Saved',
  discarded: 'Changes discarded',
  question: 'Discard your changes?',
  consequence: 'These go back to what was last saved:',
  keep: 'Keep editing',
  confirm: 'Discard changes',
}

export interface SaveBarProps extends TestIdProps {
  /** What is not saved, by name, as the page names it: ["Shop name", "Opening hours"]. Empty when everything is. */
  readonly unsaved: readonly string[]
  /** The id of the form that Save submits. Give this or `onSave`. */
  readonly form?: string
  /** Called when Save is pressed. */
  readonly onSave?: () => void
  /** Called once the person has said yes to discarding: put back what was last saved. */
  readonly onDiscard: () => void
  /** The save is under way: Save says so, and neither button can be pressed. */
  readonly isPending?: boolean
  /** Why the last save failed. Announced; Save can be pressed again. */
  readonly error?: string | undefined
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<SaveBarWords>
}

/** The names shown in the bar itself; the rest are counted there and named in the dialog. */
const SHOWN = 2

type Asked = 'save' | 'discard' | null
interface Seen {
  readonly pending: boolean
  readonly some: boolean
  /** What the person last asked for, until its result is said. */
  readonly asked: Asked
  readonly result: 'saved' | 'discarded' | null
}

/** What to say now, from what was so before: the one place that decides that something was saved or discarded. */
function next(seen: Seen, pending: boolean, some: boolean, failed: boolean): Seen {
  if (seen.pending === pending && seen.some === some && !(failed && seen.result)) return seen
  const now = { ...seen, pending, some, result: null }
  const ended = seen.pending && !pending
  if (pending || !(ended || (seen.some && !some))) return now
  if (some || failed) return { ...now, asked: null }
  // A pending save may have been asked for by Enter in the form, which the bar does not hear.
  return { ...now, asked: null, result: seen.asked === 'discard' ? 'discarded' : ended || seen.asked === 'save' ? 'saved' : null }
}

/** Says when the dialog's content has left the page, which is after its closing motion. */
function Gone({ onGone }: { readonly onGone: () => void }) {
  useEffect(() => onGone, [onGone])
  return null
}

export function SaveBar({ unsaved, form, onSave, onDiscard, isPending = false, error, words, testId }: SaveBarProps) {
  const say = { ...WORDS, ...words }
  const some = unsaved.length > 0
  const [seen, setSeen] = useState<Seen>({ pending: isPending, some, asked: null, result: null })
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  const now = next(seen, isPending, some, Boolean(error))
  if (now !== seen) setSeen(now)
  const ask = (asked: Asked) => setSeen((s) => ({ ...s, asked }))
  // Asked for, and neither pending nor done: the form refused it, or it did nothing. What the person does next may be
  // taking the change back by hand, which is no save.
  const isOpenQuestion = now.asked !== null && !isPending
  useEffect(() => {
    if (!isOpenQuestion) return undefined
    const forget = () => setSeen((s) => ({ ...s, asked: null }))
    const signs = ['keydown', 'pointerdown', 'input'] as const
    for (const sign of signs) document.addEventListener(sign, forget, true)
    return () => {
      for (const sign of signs) document.removeEventListener(sign, forget, true)
    }
  }, [isOpenQuestion])

  const inPlace = useInActionPlace()
  const barRef = useRef<HTMLDivElement>(null)
  useFocusClear(barRef, inPlace)

  const takeFocus = useRef(false)
  const onRemoved = useCallback((hadFocus: boolean) => {
    takeFocus.current = hadFocus
  }, [])
  const showsActions = some || isPending
  useLayoutEffect(() => {
    if (showsActions || !takeFocus.current) return
    takeFocus.current = false
    barRef.current?.focus({ preventScroll: true })
  }, [showsActions])

  // The dialog keeps the names it opened with, so they stay in it while it leaves.
  const [asking, setAsking] = useState(false)
  const [names, setNames] = useState<readonly string[]>([])
  const listId = useId()
  // React Aria gives focus back to Discard, which is gone by then: the bar takes it.
  const onDialogGone = useCallback(() => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const bar = barRef.current
        const active = document.activeElement
        if (bar && (active === null || active === document.body)) bar.focus({ preventScroll: true })
      }),
    )
  }, [])

  const { locale } = useLocale()
  const shown = unsaved.slice(0, SHOWN)
  const rest = unsaved.length - shown.length
  const result = now.result
  return (
    <div
      ref={barRef}
      role="group"
      aria-label={say.name}
      tabIndex={showsActions ? undefined : -1}
      className={cx(styles.bar, !inPlace && styles.own)}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending, isInvalid: Boolean(error), isSuccess: result === 'saved' && !some, isEmpty: !some })}
    >
      <div className={styles.row}>
        <div className={styles.words}>
          {some ? (
            <p className={styles.line} data-testid={tid(testId, 'unsaved')}>
              {say.unsaved}{' '}
              <span className={styles.unsaved}>
                {/* narrow: "A, B", so `more` can follow with its own "and". */}
                {new Intl.ListFormat(locale, { type: 'conjunction', style: 'narrow' }).format(shown)}
                {rest > 0 ? ` ${say.more(rest, new Intl.NumberFormat(locale).format(rest))}` : ''}
              </span>
            </p>
          ) : result === null ? (
            <p className={cx(styles.line, styles.quiet)} data-testid={tid(testId, 'nothing')}>
              {say.nothing}
            </p>
          ) : null}
          {/* Both regions are always there, so what comes into them is announced (4.1.3). */}
          <div role="status" className={some ? 'by-visually-hidden' : styles.result} data-testid={tid(testId, 'status')}>
            {result === null ? null : (
              <>
                {result === 'saved' ? <CheckIcon size={16} /> : null}
                <span>{say[result]}</span>
              </>
            )}
          </div>
          <div role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
            {error ? (
              <>
                <AlertIcon size={16} />
                <span>{error}</span>
              </>
            ) : null}
          </div>
        </div>
        {showsActions ? (
          <Leaving onRemoved={onRemoved} className={styles.actions}>
            <Button
              isDisabled={isPending}
              onPress={() => {
                setNames(unsaved)
                setAsking(true)
              }}
              testId={tid(testId, 'discard')}
            >
              {say.discard}
            </Button>
            <Button
              variant="primary"
              isPending={isPending}
              {...(form === undefined ? {} : { type: 'submit' as const, form })}
              onPress={() => {
                ask('save')
                onSave?.()
              }}
              testId={tid(testId, 'save')}
            >
              {isPending ? say.saving : say.save}
            </Button>
          </Leaving>
        ) : null}
      </div>
      <Dialog title={say.question} role="alertdialog" describedBy={listId} isOpen={asking} onOpenChange={setAsking} testId={tid(testId, 'dialog')}>
        <Gone onGone={onDialogGone} />
        <DialogBody>
          <div id={listId}>
            <p>{say.consequence}</p>
            <ul>
              {names.map((name, i) => (
                // Keyed by position: names with no state of their own, and two may be alike.
                <li key={i}>{name}</li>
              ))}
            </ul>
          </div>
        </DialogBody>
        <DialogActions>
          <Button autoFocus onPress={() => setAsking(false)} testId={tid(testId, 'keep')}>
            {say.keep}
          </Button>
          <Button
            variant="danger"
            onPress={() => {
              setAsking(false)
              ask('discard')
              onDiscard()
            }}
            testId={tid(testId, 'confirm')}
          >
            {say.confirm}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

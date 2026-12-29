'use client'
// FileField: choose one file or several (RAC FileTrigger). The limits are written before choosing (WCAG 3.3.2). A file
// that is not taken is named with its reason (3.3.1). The checks here save a wasted wait; they are no security control,
// because a request need not come from this page. Uncontrolled, it keeps the files and submits them under `name`. With
// `files` the app uploads them and says how far each one is. A file is known by its id everywhere but in its own words:
// a file's name is a person's own, so it is in no id and no attribute.
import { type ReactNode, type Ref, type RefObject, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { FileTrigger, Input, InputContext, TextField as AriaTextField, type TextFieldProps as AriaTextFieldProps, useLocale, useSlottedContext } from 'react-aria-components'
import { Button } from '../Button/Button'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { useGroupDisabled } from '../internal/groupDisabled'
import { AlertIcon, SuccessIcon } from '../internal/icons'
import { useOnFormReset } from '../internal/useOnFormReset'
import { Progress } from '../Progress/Progress'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './FileField.module.css'

/** A file as the app has it. */
export interface FileFieldFile {
  /** Known to the app and never the file's name: it is written in the page, in `data-key`. */
  readonly id: string
  /** The file's name, shown as text only. */
  readonly name: string
  readonly sizeBytes: number
  /** How much of it is uploaded, 0 to 100. Leave it out before an upload starts. */
  readonly progress?: number
  /** Why it failed, in words: "The connection was lost." */
  readonly error?: string
}

/** Why a file was not taken. The file's name is shown before it. */
export interface FileFieldMessages {
  /** @default This kind of file is not accepted. */
  readonly wrongKind?: string
  /** @default This file is larger than {maxSizeBytes}. */
  readonly tooLarge?: string
}

export interface FileFieldProps extends Pick<AriaTextFieldProps, 'form' | 'isDisabled' | 'isInvalid' | 'isReadOnly' | 'isRequired' | 'name'>, TestIdProps {
  /** The visible label. */
  readonly label: string
  /** The kinds taken: extensions (".pdf") and types ("text/csv", "image/*"). */
  readonly accept?: readonly string[]
  /** The largest file taken, in bytes: `5 * 1024 * 1024` is 5 MB. */
  readonly maxSizeBytes?: number
  /** More than one file, chosen together or one after another. @default false */
  readonly allowsMultiple?: boolean
  /** The files and how far each upload is (controlled: the app keeps and uploads them). Nothing is then submitted under `name`. */
  readonly files?: readonly FileFieldFile[]
  /** Called with the files that were chosen and taken. */
  readonly onSelect?: (files: File[]) => void
  /** Called with the id of the file whose Remove was pressed. */
  readonly onRemove?: (id: string) => void
  /** The hint, read with the button. */
  readonly description?: string
  /** The limits, written before choosing. @default written from `accept` and `maxSizeBytes`: PDF or PNG. Up to 5 MB. */
  readonly limitsText?: string
  /** The error in words when the whole field is wrong: "Choose the invoice." A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** The reasons a file is not taken, in the app's words. */
  readonly messages?: FileFieldMessages
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** The button's words; the label is read after them. @default Choose a file, or Choose files with `allowsMultiple` */
  readonly chooseLabel?: string
  /** The remove button's word; the file's name is read after it. @default Remove */
  readonly removeLabel?: string
  /** What a file says while it uploads. @default Uploading */
  readonly uploadingText?: string
  /** What a file says once it is uploaded. @default Uploaded */
  readonly uploadedText?: string
  /** Announced before the names of files that were taken. @default Added */
  readonly addedLabel?: string
  /** Announced before the name of a file that was removed. @default Removed */
  readonly removedLabel?: string
  /** The button that opens the picker, for a caller that moves focus to it. */
  readonly buttonRef?: Ref<HTMLButtonElement>
}

interface Kept {
  readonly id: string
  readonly file: File
}

interface Refused {
  readonly name: string
  readonly reason: string
}

const NONE: readonly never[] = []
const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

/** 2048 → 2 kB, in the page's language. Bytes are written out: their short form has no plural in English. */
function sizeWords(bytes: number, locale: string): string {
  let size = bytes
  let step = 0
  while (size >= 1024 && step < UNITS.length - 1) {
    size /= 1024
    step += 1
  }
  return new Intl.NumberFormat(locale, { style: 'unit', unit: UNITS[step] ?? 'byte', unitDisplay: step === 0 ? 'long' : 'short', maximumFractionDigits: 1 }).format(size)
}

/** ".pdf" → PDF, "image/webp" → WEBP, "image/*" → images. */
function kindWords(kind: string): string {
  if (kind.startsWith('.')) return kind.slice(1).toUpperCase()
  const [family = '', type = ''] = kind.split('/')
  if (type !== '*') return type.toUpperCase()
  return family === 'image' ? 'images' : family === 'video' ? 'videos' : `${family} files`
}

function limitWords(accept: readonly string[], maxSizeBytes: number | undefined, allowsMultiple: boolean, locale: string): string {
  const kinds = [...new Set(accept.map(kindWords))]
  const last = kinds.pop()
  const list = last === undefined ? '' : kinds.length === 0 ? last : `${kinds.join(', ')} or ${last}`
  return [list && `${list.charAt(0).toUpperCase()}${list.slice(1)}.`, maxSizeBytes === undefined ? '' : `Up to ${sizeWords(maxSizeBytes, locale)}${allowsMultiple ? ' each' : ''}.`].filter(Boolean).join(' ')
}

/** Whether a file is of a kind taken. One whose type the browser does not know is left to the server, unless `accept` has an extension: then its name settles it. */
function isTaken(file: File, accept: readonly string[]): boolean {
  if (accept.length === 0) return true
  if (file.type === '' && !accept.some((kind) => kind.startsWith('.'))) return true
  const name = file.name.toLowerCase()
  return accept.some((kind) => (kind.startsWith('.') ? name.endsWith(kind.toLowerCase()) : kind.endsWith('/*') ? file.type.startsWith(kind.slice(0, -1)) : file.type === kind))
}

const isDone = (file: FileFieldFile) => !file.error && file.progress !== undefined && file.progress >= 100
const isUnderWay = (file: FileFieldFile) => !file.error && file.progress !== undefined && file.progress < 100

export function FileField({
  label,
  accept = NONE,
  maxSizeBytes,
  allowsMultiple = false,
  files,
  onSelect,
  onRemove,
  description,
  limitsText,
  errorMessage,
  messages = {},
  markOptional,
  chooseLabel = allowsMultiple ? 'Choose files' : 'Choose a file',
  removeLabel = 'Remove',
  uploadingText = 'Uploading',
  uploadedText = 'Uploaded',
  addedLabel = 'Added',
  removedLabel = 'Removed',
  buttonRef,
  testId,
  ...props
}: FileFieldProps) {
  const { locale } = useLocale()
  const chooseId = useId()
  const limitsId = useId()
  const refusedId = useId()
  const isOff = useGroupDisabled() || props.isDisabled === true
  const limits = limitsText ?? limitWords(accept, maxSizeBytes, allowsMultiple, locale)

  const [own, setOwn] = useState<readonly Kept[]>(NONE)
  const shown = files ?? own.map(({ id, file }): FileFieldFile => ({ id, name: file.name, sizeBytes: file.size }))
  const [refused, setRefused] = useState<readonly Refused[]>(NONE)
  const [said, setSaid] = useState({ words: '', count: 0 })
  const say = (words: string) => setSaid((last) => ({ words, count: last.count + 1 }))

  // The end of an upload is said once, when it comes. How far it has got is not: that would talk over everything.
  const [seen, setSeen] = useState(files)
  if (files !== seen) {
    setSeen(files)
    const before = new Map(seen?.map((file) => [file.id, file.error ?? isDone(file)]))
    const news = (files ?? []).filter((file) => before.has(file.id) && (file.error !== undefined || isDone(file)) && before.get(file.id) !== (file.error ?? true))
    if (news.length > 0) say(news.map((file) => `${file.name}: ${file.error ?? uploadedText}`).join(' '))
  }

  const nextId = useRef(0)
  const take = (list: FileList | null) => {
    const picked = [...(list ?? [])]
    if (picked.length === 0) return
    const taken: File[] = []
    const turnedAway: Refused[] = []
    for (const file of picked) {
      if (!isTaken(file, accept)) turnedAway.push({ name: file.name, reason: messages.wrongKind ?? 'This kind of file is not accepted.' })
      else if (maxSizeBytes !== undefined && file.size > maxSizeBytes) turnedAway.push({ name: file.name, reason: messages.tooLarge ?? `This file is larger than ${sizeWords(maxSizeBytes, locale)}.` })
      else taken.push(file)
    }
    setRefused(turnedAway)
    if (taken.length > 0) {
      if (files === undefined) {
        const kept = taken.map((file) => ({ id: String(nextId.current++), file }))
        setOwn(allowsMultiple ? [...own, ...kept] : kept)
      }
      onSelect?.(taken)
    }
    say([taken.length > 0 ? `${addedLabel}: ${taken.map((file) => file.name).join(', ')}.` : '', ...turnedAway.map(({ name, reason }) => `${name}: ${reason}`)].filter(Boolean).join(' '))
  }

  // The file being removed: once it has gone, focus goes to the one in its place, or to Choose (WCAG 2.4.3).
  const list = useRef<HTMLUListElement>(null)
  const choose = useRef<HTMLButtonElement>(null)
  useImperativeHandle(buttonRef, () => choose.current as HTMLButtonElement, [])
  const leaving = useRef<{ readonly id: string; readonly at: number } | null>(null)
  useLayoutEffect(() => {
    const gone = leaving.current
    if (gone === null || shown.some((file) => file.id === gone.id)) return
    leaving.current = null
    if (document.activeElement !== null && document.activeElement !== document.body) return
    const next = list.current?.querySelectorAll<HTMLElement>('button')[gone.at] ?? choose.current
    next?.focus()
  })
  const remove = (file: FileFieldFile) => {
    leaving.current = { id: file.id, at: shown.indexOf(file) }
    if (files === undefined) setOwn(own.filter(({ id }) => id !== file.id))
    onRemove?.(file.id)
    say(`${removedLabel}: ${file.name}.`)
  }

  const check = useRef<HTMLInputElement>(null)
  useOnFormReset(check, () => {
    setOwn(NONE)
    setRefused(NONE)
  })

  return (
    <AriaTextField
      {...props}
      isDisabled={isOff}
      // Stands for the files in React Aria's validation, so that a required field and a server's error work as in any other.
      value={shown.length > 0 ? 'chosen' : ''}
      className={f.contents}
    >
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {(validation, gate) => {
            const isMissing = validation.isInvalid && !(validation.validationDetails.valueMissing && shown.length > 0)
            const canAct = !isDisabled && !isReadOnly
            return (
              <div
                className={cx(f.field, styles.field)}
                {...gate.rootProps}
                data-testid={tid(testId)}
                data-state={dataStateFrom({
                  isDisabled,
                  isInvalid: isMissing || refused.length > 0 || shown.some((file) => file.error),
                  isPending: shown.some(isUnderWay),
                  isSuccess: shown.length > 0 && shown.every(isDone),
                })}
                data-readonly={isReadOnly || undefined}
              >
                <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly} testId={testId}>
                  {label}
                </FieldLabel>
                <FieldDescription testId={testId}>{description}</FieldDescription>
                {limits && !isReadOnly ? (
                  <span id={limitsId} className={f.description} data-testid={tid(testId, 'limits')}>
                    {limits}
                  </span>
                ) : null}
                {shown.length > 0 ? (
                  <ul ref={list} className={styles.files}>
                    {shown.map((file) => (
                      <li key={file.id} className={styles.file} {...itemIds(testId, 'file', file.id)} data-state={dataStateFrom({ isDisabled, isInvalid: Boolean(file.error), isPending: isUnderWay(file), isSuccess: isDone(file) })}>
                        <span className={styles.words}>
                          <span className={styles.name} data-testid={tid(testId, 'name')}>
                            {file.name}
                          </span>
                          <span className={styles.size}>{sizeWords(file.sizeBytes, locale)}</span>
                          <FileState file={file} uploadingText={uploadingText} uploadedText={uploadedText} />
                        </span>
                        {canAct ? (
                          <Button size="sm" variant="quiet" onPress={() => remove(file)} {...(testId === undefined ? {} : { testId: `${testId}.remove` })}>
                            {removeLabel} <Unseen text={file.name} />
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Picker
                  chooseId={chooseId}
                  chooseRef={choose}
                  describedBy={[limits ? limitsId : '', refused.length > 0 ? refusedId : ''].filter(Boolean).join(' ')}
                  shownDescribedBy={isMissing ? gate.inputProps['aria-describedby'] : undefined}
                  accept={accept}
                  allowsMultiple={allowsMultiple}
                  isDisabled={isDisabled}
                  isHidden={isReadOnly}
                  onSelect={take}
                  testId={testId}
                >
                  {chooseLabel}
                </Picker>
                <Check checkRef={check} chooseRef={choose} />
                {refused.length > 0 ? (
                  <ul id={refusedId} className={styles.refusals}>
                    {refused.map(({ name, reason }, i) => (
                      <li key={i} className={f.error} {...itemIds(testId, 'refused', String(i))}>
                        <AlertIcon size={16} />
                        <span className={styles.name}>
                          {name}: {reason}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {isMissing ? <FieldErrorText message={errorMessage} inputId={chooseId} name={props.name} testId={testId} /> : null}
                <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
                  {said.words ? <span key={said.count}>{said.words}</span> : null}
                </span>
                {props.name && files === undefined && !isDisabled ? <Submitted name={props.name} form={props.form} files={own} /> : null}
              </div>
            )
          }}
        </SubmittedValidation>
      )}
    </AriaTextField>
  )
}

/** Read and not shown. A component, so that Button does not make room for a long name that nobody sees. */
function Unseen({ text }: { readonly text: string }) {
  return <span className="by-visually-hidden">{text}</span>
}

interface FileStateProps {
  readonly file: FileFieldFile
  readonly uploadingText: string
  readonly uploadedText: string
}

function FileState({ file, uploadingText, uploadedText }: FileStateProps) {
  if (file.error) {
    return (
      <span className={f.error}>
        <AlertIcon size={16} />
        <span>{file.error}</span>
      </span>
    )
  }
  if (isDone(file)) {
    return (
      <span className={styles.done}>
        <SuccessIcon size={16} />
        {uploadedText}
      </span>
    )
  }
  return isUnderWay(file) ? <Progress label={uploadingText} value={file.progress ?? 0} /> : null
}

interface PickerProps {
  readonly chooseId: string
  readonly chooseRef: RefObject<HTMLButtonElement | null>
  /** The limits and the refusals; the hint and React Aria's own error come from the field around it. */
  readonly describedBy: string
  readonly shownDescribedBy: string | undefined
  readonly accept: readonly string[]
  readonly allowsMultiple: boolean
  readonly isDisabled: boolean
  readonly isHidden: boolean
  readonly onSelect: (files: FileList | null) => void
  readonly testId: string | undefined
  readonly children: ReactNode
}

/** The button and the browser's picker. The field's label and hint are the button's, not those of a text box. */
function Picker({ chooseId, chooseRef, describedBy, shownDescribedBy, accept, allowsMultiple, isDisabled, isHidden, onSelect, testId, children }: PickerProps) {
  const field = useSlottedContext(InputContext)
  if (isHidden) return null
  const labelledBy = [chooseId, field?.['aria-labelledby']].filter(Boolean).join(' ')
  const described = [shownDescribedBy ?? field?.['aria-describedby'], describedBy].filter(Boolean).join(' ')
  return (
    // The picker's own input would take the field's name and value.
    <InputContext.Provider value={null}>
      <div>
        <FileTrigger acceptedFileTypes={accept} allowsMultiple={allowsMultiple} onSelect={onSelect} data-testid={tid(testId, 'picker')}>
          <Button id={chooseId} ref={chooseRef} isDisabled={isDisabled} aria-labelledby={labelledBy} {...(described ? { 'aria-describedby': described } : {})} {...(testId === undefined ? {} : { testId: `${testId}.choose` })}>
            {children}
          </Button>
        </FileTrigger>
      </div>
    </InputContext.Provider>
  )
}

/** The box React Aria validates, in the field's `form`. Nobody sees it: what sends focus to it (the label, a refused submit) means the button. */
function Check({ checkRef, chooseRef }: { readonly checkRef: Ref<HTMLInputElement>; readonly chooseRef: RefObject<HTMLButtonElement | null> }) {
  const { name: _name, ...given } = useSlottedContext(InputContext) ?? {}
  return (
    <InputContext.Provider value={given}>
      <Input ref={checkRef} className="by-visually-hidden" aria-hidden="true" tabIndex={-1} autoComplete="off" onFocus={() => chooseRef.current?.focus()} />
    </InputContext.Provider>
  )
}

/** What a form submits: the files kept, which are not the picker's last choice once one is added or removed. */
function Submitted({ name, form, files }: { readonly name: string; readonly form: string | undefined; readonly files: readonly Kept[] }) {
  const ref = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (!ref.current || typeof DataTransfer === 'undefined') return
    const kept = new DataTransfer()
    for (const { file } of files) kept.items.add(file)
    ref.current.files = kept.files
  }, [files])
  return <input ref={ref} type="file" name={name} form={form} multiple hidden />
}

'use client'
// What ChangeSet draws itself with. `start` is where its catalogue begins, so that the states only a press brings about can
// be shown: ChangeSet never passes it on, as an app must not say what a person has opened. `rows` is for the same place.
import { memo, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { Disclosure } from '../Disclosure/Disclosure'
import { CutContext } from '../internal/cutContent'
import { isDevelopment } from '../internal/dev'
import { apart, fill, fillNodes } from '../internal/fill'
import { AlertIcon, CheckIcon, CloseIcon, MinusIcon } from '../internal/icons'
import type { ChangeStatus } from '../internal/oversight'
import { ActorName, type Fact, Facts, HeedLine, RiskLine, UndoLine } from '../internal/OversightParts'
import { useChoice } from '../internal/useChoice'
import { useKeptFocus } from '../internal/useKeptFocus'
import { RadioGroup } from '../RadioGroup/RadioGroup'
import { Tag } from '../Tag/Tag'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import type { Change, ChangeDecision, ChangeSetIfOneFails, ChangeSetProps } from './ChangeSet'
import styles from './ChangeSet.module.css'
import { blocked, coverage, LEFT_OUT_REASONS, type LeftOutReason, type Mark, statusOf } from './covered'
import { follow, mark as marked, type Review, startReview, toggle } from './review'
import { type ChangeSetWords, WORDS } from './words'

/** How many changes are drawn at first, and how many more each press adds. */
const ROWS = 50
/** How many titles are listed before sending, until the rest are asked for. */
const TITLES = 10

const STATUS_ICON: Partial<Record<ChangeStatus, typeof CheckIcon>> = {
  approved: CheckIcon,
  applied: CheckIcon,
  rejected: CloseIcon,
  failed: AlertIcon,
  stale: AlertIcon,
  expired: AlertIcon,
  skipped: MinusIcon,
}
/** What the counts of the result are said in, in this order. */
const RESULTS = [
  ['applied', 'countApplied'],
  ['applying', 'countApplying'],
  ['failed', 'countFailed'],
  ['skipped', 'countSkipped'],
  ['approved', 'countApproved'],
  ['rejected', 'countRejected'],
  ['stale', 'countStale'],
  ['expired', 'countExpired'],
] as const
const LEFT_OUT_WORDS: Record<LeftOutReason, keyof ChangeSetWords> = {
  unopened: 'leftUnopened',
  partial: 'leftPartial',
  high: 'leftHigh',
  'unknown-risk': 'leftUnknownRisk',
  permanent: 'leftPermanent',
  'unknown-undo': 'leftUnknownUndo',
  needs: 'leftNeeds',
}
const IF_ONE_FAILS: Record<ChangeSetIfOneFails, keyof ChangeSetWords> = { stops: 'ifStops', continues: 'ifContinues', 'undoes-all': 'ifUndoesAll', unknown: 'ifUnknown' }

/** A change that another one needs. */
interface Need {
  readonly id: string
  /** None: it is not in the list. */
  readonly title: string | undefined
  readonly standing: string
  readonly isMet: boolean
}

const EMPTY: ReadonlySet<string> = new Set()

export function ChangeSetView({
  label,
  labelledBy,
  changes,
  total,
  ifOneFails,
  onSend,
  onRetry,
  isSending = false,
  error,
  foot,
  headingLevel = 3,
  words,
  testId,
  start,
  rows: step = ROWS,
}: ChangeSetProps & { readonly start?: ((review: Review) => Review) | undefined; readonly rows?: number }) {
  if ((label === undefined) === (labelledBy === undefined)) throw new Error('ChangeSet: name it with a label or labelledBy, one of the two.')
  const say = useMemo(() => ({ ...WORDS, ...words }), [words])
  const { locale } = useLocale()
  const number = useMemo(() => {
    const format = new Intl.NumberFormat(locale)
    return (n: number) => format.format(n)
  }, [locale])

  const [review, setReview] = useState<Review>(() => (start ?? ((r) => r))(startReview(changes)))
  const [polite, setPolite] = useState({ text: '', n: 0 })
  const [urgent, setUrgent] = useState({ text: '', n: 0 })
  const [limit, setLimit] = useState(step)
  const [allTitles, setAllTitles] = useState(false)
  /** How many cuts each change's content has now (cutContent.ts). */
  const [cuts, setCuts] = useState<ReadonlyMap<string, number>>(new Map())

  const count = useCallback((key: keyof ChangeSetWords, n: number) => fill(say[key], { count: number(n) }), [say, number])
  const result = useMemo(() => {
    const by = new Map<ChangeStatus, number>()
    for (const change of changes) by.set(statusOf(change), (by.get(statusOf(change)) ?? 0) + 1)
    const said = RESULTS.flatMap(([status, key]) => (by.has(status) ? [count(key, by.get(status) ?? 0)] : []))
    const ran = (by.get('applied') ?? 0) + (by.get('failed') ?? 0)
    return { text: said.join(', '), by, isSettled: !by.has('applying') && !(by.has('approved') && ran > 0) }
  }, [changes, count])
  const [settled, setSettled] = useState(result.text)

  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes"), so no frame shows a mark or an
  // "opened" that a new list has taken away.
  if (review.changes !== changes) {
    const { review: next, news } = follow(review, changes)
    setReview(next)
    const lines = [
      ...news.changed.map((title) => fill(say.saidChanged, { title: apart(title) })),
      ...(news.added === 0 ? [] : [news.added === 1 ? say.saidAddedOne : count('saidAdded', news.added)]),
      ...(result.isSettled && result.text !== '' && result.text !== settled ? [result.text] : []),
    ]
    if (result.isSettled) setSettled(result.text)
    if (lines.length > 0) setPolite((last) => ({ text: lines.join(' '), n: last.n + 1 }))
    const { failed } = news
    if (failed !== undefined) setUrgent((last) => ({ text: fill(say.saidFailed, { title: apart(failed) }), n: last.n + 1 }))
    else if (!result.by.has('failed')) setUrgent((last) => ({ text: '', n: last.n }))
  }

  const { drawn, expanded, marks, outdated } = review
  const byId = useMemo(() => new Map(changes.map((c) => [c.id, c])), [changes])
  if (byId.size !== changes.length && isDevelopment()) {
    const twice = changes.find((c) => byId.get(c.id) !== c)
    throw new Error(`ChangeSet: two changes have the id "${twice?.id}". A decision goes by the id.`)
  }
  const opened = useMemo(() => new Map([...drawn].map(([id, c]) => [id, c.revision])), [drawn])
  const partial = useMemo(() => new Set(changes.filter((c) => c.isDetailsPartial || (cuts.get(c.id) ?? 0) > 0).map((c) => c.id)), [changes, cuts])
  const { covered, leftOut } = useMemo(() => coverage(changes, { opened, partial, marks }), [changes, opened, partial, marks])
  const stuck = useMemo(() => blocked(changes, marks), [changes, marks])
  const stuckSet = useMemo(() => (stuck.length === 0 ? EMPTY : new Set(stuck)), [stuck])

  const waiting = useMemo(() => changes.filter((c) => statusOf(c) === 'waiting'), [changes])
  const undecided = useMemo(() => waiting.filter((c) => !marks.has(c.id)), [waiting, marks])
  const decisions = useMemo(
    () => waiting.flatMap((c): ChangeDecision[] => {
      const choice = marks.get(c.id)
      return choice === undefined ? [] : [{ id: c.id, revision: c.revision, choice }]
    }),
    [waiting, marks],
  )
  const approved = decisions.filter((d) => d.choice === 'approve')
  const isUnopened = (c: Change) => opened.get(c.id) !== c.revision
  const unopened = undecided.filter(isUnopened).length

  const { pending, room, send } = useChoice<string>({
    subject: '',
    status: String(review.answers),
    isOpen: true,
    pendingChoice: isSending ? 'send' : undefined,
    error,
  })
  const isLocked = pending !== undefined

  // ---------- focus ----------
  const rootRef = useRef<HTMLDivElement>(null)
  const summaryRef = useRef<HTMLParagraphElement>(null)
  const tallyRef = useRef<HTMLParagraphElement>(null)
  const resultRef = useRef<HTMLParagraphElement>(null)
  const rows = useRef(new Map<string, HTMLLIElement>())
  /** A change that focus was asked to go to. */
  const wanted = useRef<string>(undefined)
  const button = (id: string) => rows.current.get(id)?.querySelector('button')
  // Before the one that keeps focus: once this has moved it, there is nothing to keep.
  useLayoutEffect(() => {
    const asked = wanted.current
    if (asked === undefined) return
    wanted.current = undefined
    const row = rows.current.get(asked)
    button(asked)?.focus({ preventScroll: true })
    // All of the change comes into view, or its start: what it says is under the button. A frame later, since the
    // panel that closes (React Aria's) takes its room until then.
    requestAnimationFrame(() => {
      const box = row?.getBoundingClientRect()
      if (box && (box.top < 0 || box.bottom > window.innerHeight)) row?.scrollIntoView({ block: 'start' })
    })
  })
  const onHold = useKeptFocus({
    rootRef,
    ids: changes.slice(0, limit).map((c) => c.id),
    find: button,
    rest: () => tallyRef.current ?? resultRef.current ?? summaryRef.current,
  })
  const onRow = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) rows.current.set(id, node)
    else rows.current.delete(id)
  }, [])

  // ---------- what a press does ----------
  const latest = useRef({ changes, byId })
  useLayoutEffect(() => {
    latest.current = { changes, byId }
  })
  const onToggle = useCallback((id: string, isExpanded: boolean) => {
    const change = latest.current.byId.get(id)
    if (change) setReview((now) => toggle(now, change, isExpanded))
  }, [])
  const onMark = useCallback((id: string, choice: Mark | undefined) => setReview((now) => marked(now, [id], choice)), [])
  const onCut = useCallback((id: string) => {
    const by = (n: number) => setCuts((now) => new Map(now).set(id, (now.get(id) ?? 0) + n))
    by(1)
    return () => by(-1)
  }, [])
  /** Opens a change and takes focus to it, drawing the ones up to it first. */
  const goTo = useCallback((id: string, from?: string) => {
    const { changes, byId } = latest.current
    const place = changes.findIndex((c) => c.id === id)
    const change = changes[place]
    if (!change) return
    wanted.current = id
    setLimit((now) => Math.max(now, Math.ceil((place + 1) / step) * step))
    setReview((now) => {
      // The one that is left is shut once it is decided, so that a long list does not become one long page.
      const left = from !== undefined && now.marks.has(from) ? byId.get(from) : undefined
      const shut = left ? toggle(now, left, false) : now
      // A new object even when it is open already, so that focus moves.
      return shut.expanded.has(id) && !shut.outdated.has(id) ? { ...shut } : toggle(shut, change, true)
    })
  }, [step])
  const nextOf = (at: number): Change | undefined => {
    const isNext = (c: Change) => statusOf(c) === 'waiting' && !marks.has(c.id)
    return changes.slice(at + 1).find(isNext) ?? changes.slice(0, at).find(isNext)
  }
  const tell = (text: string) => setPolite((last) => ({ text, n: last.n + 1 }))
  const decide = (choice: string, ids: readonly string[], handler: () => void | Promise<unknown>) => {
    send(choice, () => {
      setReview((now) => ({ ...now, asked: new Set(ids) }))
      return handler()
    })
  }

  // ---------- drawing ----------
  const standing = (c: Change): string => {
    const status = statusOf(c)
    if (status !== 'waiting') return say[status]
    const choice = marks.get(c.id)
    if (choice) return choice === 'approve' ? say.toApprove : say.toReject
    if (outdated.has(c.id)) return say.changedSince
    return isUnopened(c) ? say.notOpened : say.opened
  }
  const needsOf = (c: Change): readonly Need[] | undefined =>
    c.dependsOn?.length
      ? c.dependsOn.map((id): Need => {
          const need = byId.get(id)
          if (!need) return { id, title: undefined, standing: '', isMet: false }
          const status = statusOf(need)
          return { id, title: need.title, standing: standing(need), isMet: status === 'applied' || status === 'approved' || (status === 'waiting' && marks.get(id) === 'approve') }
        })
      : undefined
  const hasFailed = result.by.has('failed')
  const isApplied = result.by.has('applied') && (result.by.get('applied') ?? 0) + (result.by.get('rejected') ?? 0) === changes.length
  const state = dataStateFrom({
    isPending: isLocked || result.by.has('applying'),
    isInvalid: Boolean(error) || hasFailed,
    isSuccess: isApplied,
    isEmpty: changes.length === 0,
  })
  const all = Math.max(total ?? 0, changes.length)
  const shown = changes.slice(0, limit)
  const more = Math.min(step, changes.length - shown.length)
  const notOpened = waiting.filter(isUnopened).length
  const leftList = LEFT_OUT_REASONS.flatMap((reason) => (leftOut.has(reason) ? [count(LEFT_OUT_WORDS[reason], leftOut.get(reason) ?? 0)] : []))
  const leftText = leftList.length === 0 ? '' : fill(say.leftOut, { list: leftList.join(', ') })
  const leftId = useId()
  const isRest = decisions.length > 0
  const rejectWords = fill(say[unopened > 0 ? (isRest ? 'rejectRestUnopened' : 'rejectAllUnopened') : isRest ? 'rejectRest' : 'rejectAll'], { count: number(undecided.length), unopened: number(unopened) })
  const firstStuck = stuck[0] === undefined ? undefined : byId.get(stuck[0])
  const sendReason = decisions.length === 0 ? say.nothingMarked : firstStuck ? fill(say.sendBlocked, { title: apart(firstStuck.title) }) : undefined
  const titles = allTitles ? approved : approved.slice(0, TITLES)

  return (
    <div ref={rootRef} role="group" aria-label={label} aria-labelledby={labelledBy} className={styles.root} data-testid={tid(testId)} data-state={state}>
      <p ref={summaryRef} tabIndex={-1} className={styles.summary} data-testid={tid(testId, 'summary')}>
        {changes.length === 0 ? say.empty : [all === 1 ? say.change : count('changes', all), ...(notOpened > 0 ? [count('notOpenedCount', notOpened)] : [])].join(', ')}
      </p>
      {shown.length === 0 ? null : (
        <ul role="list" className={styles.list}>
          {shown.map((c, i) => {
            const isOpen = expanded.has(c.id)
            const next = isOpen && marks.has(c.id) ? nextOf(i) : undefined
            return (
              <Row
                key={c.id}
                change={c}
                drawn={drawn.get(c.id)}
                isExpanded={isOpen}
                isOutdated={outdated.has(c.id)}
                isPartial={partial.has(c.id)}
                isStuck={stuckSet.has(c.id)}
                mark={marks.get(c.id)}
                standing={standing(c)}
                needs={drawn.has(c.id) ? needsOf(c) : undefined}
                onGo={goTo}
                next={next?.title}
                onNext={next ? () => goTo(next.id, c.id) : undefined}
                isLocked={isLocked}
                isRetrying={pending === 'retry:' + c.id}
                onRetry={onRetry && statusOf(c) === 'failed' ? () => decide('retry:' + c.id, [c.id], () => onRetry([c.id])) : undefined}
                headingLevel={headingLevel}
                say={say}
                onRow={onRow}
                onHold={onHold}
                onToggle={onToggle}
                onMark={onMark}
                onCut={onCut}
                testId={testId}
              />
            )
          })}
        </ul>
      )}
      <div
        className={styles.foot}
        onFocus={() => onHold(null)}
        data-testid={tid(testId, 'foot')}
      >
        {more > 0 ? (
          <div className={styles.more}>
            <span>{fill(say.shown, { count: number(shown.length), total: number(all) })}</span>
            <Button
              onPress={() => {
                wanted.current = changes[shown.length]?.id
                setLimit(limit + step)
              }}
              testId={tid(testId, 'more')}
            >
              {count('showMore', more)}
            </Button>
          </div>
        ) : null}
        {foot}
        {result.text ? (
          <p
            ref={resultRef}
            tabIndex={-1}
            className={cx(styles.result, hasFailed && styles.failed)}
            // Focus reads it, so it is not said a second time.
            onFocus={() => setPolite((last) => ({ text: '', n: last.n }))}
            data-testid={tid(testId, 'result')}
          >
            {hasFailed ? <AlertIcon size={18} /> : null}
            <span>{result.text}</span>
          </p>
        ) : null}
        {waiting.length === 0 ? null : (
          <>
            {waiting.length > 1 ? (
              <>
                <div className={styles.bulk}>
                  <Button
                    onPress={() => {
                      setReview((now) => marked(now, covered, 'approve'))
                      tell(fill(say.saidApproved, { count: number(covered.size), left: number(undecided.length - covered.size) }))
                    }}
                    isDisabled={isLocked}
                    {...(covered.size === 0 ? { disabledReason: [say.nothingToApprove, leftText].filter(Boolean).join(' ') } : leftText ? { 'aria-describedby': leftId } : {})}
                    testId={tid(testId, 'approve-all')}
                  >
                    {covered.size === 0 ? say.approveNone : count('approveOpened', covered.size)}
                  </Button>
                  {undecided.length > 0 ? (
                    <Button
                      onPress={() => {
                        setReview((now) => marked(now, undecided.map((c) => c.id), 'reject'))
                        tell(count('saidRejected', undecided.length))
                      }}
                      isDisabled={isLocked}
                      testId={tid(testId, 'reject-all')}
                    >
                      {rejectWords}
                    </Button>
                  ) : null}
                  {decisions.length > 0 ? (
                    <Button
                      variant="quiet"
                      onPress={() => {
                        setReview((now) => ({ ...now, marks: new Map() }))
                        tell(say.saidCleared)
                      }}
                      isDisabled={isLocked}
                      testId={tid(testId, 'clear')}
                    >
                      {say.clear}
                    </Button>
                  ) : null}
                </div>
                {covered.size > 0 && leftText ? (
                  <p id={leftId} className={styles.note} data-testid={tid(testId, 'left-out')}>
                    {leftText}
                  </p>
                ) : null}
              </>
            ) : null}
            {approved.length > 0 ? (
              <div className={styles.toSend} data-testid={tid(testId, 'to-send')}>
                <p className={styles.toSendTitle}>{say.toSend}</p>
                <ul>
                  {titles.map((d) => (
                    <li key={d.id}>
                      <bdi>{byId.get(d.id)?.title}</bdi>
                    </li>
                  ))}
                </ul>
                {titles.length < approved.length ? (
                  <Button size="sm" variant="quiet" onPress={() => setAllTitles(true)} testId={tid(testId, 'more-titles')}>
                    {count('showMore', approved.length - titles.length)}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {/* Always there, so a failure is announced when it comes (4.1.3). */}
            <div role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
              {error && !isLocked ? (
                <>
                  <AlertIcon size={16} />
                  <span>{error}</span>
                </>
              ) : null}
            </div>
            {room ? (
              <div aria-hidden="true" className={cx(styles.error, styles.room)}>
                <AlertIcon size={16} />
                <span>{room}</span>
              </div>
            ) : null}
            <div className={styles.send}>
              <div className={styles.before}>
                <p ref={tallyRef} tabIndex={-1} className={styles.tally} data-testid={tid(testId, 'tally')}>
                  {fill(say.tally, { approved: number(approved.length), rejected: number(decisions.length - approved.length), undecided: number(undecided.length) })}
                </p>
                <p className={styles.note}>{say[IF_ONE_FAILS[ifOneFails]]}</p>
              </div>
              <div className={styles.sendButton}>
                <Button
                  variant="primary"
                  onPress={() => decide('send', decisions.map((d) => d.id), () => onSend(decisions))}
                  isPending={pending === 'send'}
                  isDisabled={isLocked && pending !== 'send'}
                  {...(sendReason && !isLocked ? { disabledReason: sendReason } : {})}
                  {...(firstStuck ? { onRefusedPress: () => goTo(firstStuck.id) } : {})}
                  testId={tid(testId, 'send')}
                >
                  {pending === 'send' ? say.sending : say.send}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'announced')}>
        {polite.text ? <span key={polite.n}>{polite.text}</span> : null}
      </span>
      <span role="alert" className="by-visually-hidden" data-testid={tid(testId, 'announced-failure')}>
        {urgent.text ? <span key={urgent.n}>{urgent.text}</span> : null}
      </span>
    </div>
  )
}

interface RowProps extends TestIdProps {
  readonly change: Change
  /** The version whose content is in the page: none until it is opened. */
  readonly drawn: Change | undefined
  readonly isExpanded: boolean
  readonly isOutdated: boolean
  readonly isPartial: boolean
  readonly isStuck: boolean
  readonly mark: Mark | undefined
  readonly standing: string
  /** Of a change that was opened. A new list each time, so a row that is not open must get none to stay as it is. */
  readonly needs: readonly Need[] | undefined
  readonly onGo: (id: string) => void
  /** The title of the change that Open next opens. */
  readonly next: string | undefined
  readonly onNext: (() => void) | undefined
  readonly isLocked: boolean
  readonly isRetrying: boolean
  readonly onRetry: (() => void) | undefined
  readonly headingLevel: 2 | 3 | 4
  readonly say: ChangeSetWords
  readonly onRow: (id: string, node: HTMLLIElement | null) => void
  readonly onHold: (id: string) => void
  readonly onToggle: (id: string, isExpanded: boolean) => void
  readonly onMark: (id: string, choice: Mark | undefined) => void
  readonly onCut: (id: string) => () => void
}

const Row = memo(function Row({ change, drawn, isExpanded, isOutdated, isPartial, isStuck, mark, standing, needs, onGo, next, onNext, isLocked, isRetrying, onRetry, headingLevel, say, onRow, onHold, onToggle, onMark, onCut, testId }: RowProps) {
  const { id } = change
  const base = useId()
  const status = statusOf(change)
  // While an old version is read, it is the old one that is named.
  const read = isExpanded && drawn ? drawn : change
  const isOpened = drawn !== undefined && !isOutdated
  const ref = useCallback((node: HTMLLIElement | null) => onRow(id, node), [id, onRow])
  const listen = useCallback(() => onCut(id), [id, onCut])
  const Icon = status === 'waiting' ? (mark === 'approve' ? CheckIcon : mark === 'reject' ? CloseIcon : undefined) : STATUS_ICON[status]
  const isDecision = status === 'waiting' && mark !== undefined
  const detail = status === 'stale' ? (change.statusDetail ?? say.staleReason) : change.statusDetail
  const facts: readonly Fact[] = drawn
    ? [
        { id: 'target', label: say.target, value: <bdi>{drawn.target}</bdi>, testId: tid(testId, 'target') },
        {
          id: 'effects',
          label: say.effects,
          value:
            drawn.effects.length === 0 ? (
              say.noEffects
            ) : (
              <ul className={styles.effects}>
                {drawn.effects.map((effect, i) => (
                  // Keyed by position: lines of text with no state of their own.
                  <li key={i}>{effect}</li>
                ))}
              </ul>
            ),
          testId: tid(testId, 'effects'),
        },
        ...(drawn.requestedBy ? [{ id: 'requested-by', label: say.requestedBy, value: <ActorName actor={drawn.requestedBy} words={say} />, testId: tid(testId, 'requested-by') }] : []),
        ...(needs
          ? [
              {
                id: 'needs',
                label: say.needs,
                value: (
                  <ul className={styles.needs}>
                    {needs.map((need) => (
                      <li key={need.id}>
                        {need.title === undefined ? (
                          say.needsMissing
                        ) : (
                          <>
                            <bdi>{need.title}</bdi>
                            <span className={cx(styles.needState, !need.isMet && styles.unmet)}>
                              <span className="by-visually-hidden">, </span>
                              {need.standing}
                            </span>
                            {need.isMet ? null : (
                              <Button size="sm" variant="quiet" onPress={() => onGo(need.id)} aria-label={`${say.openNeed}: ${apart(need.title)}`} testId={tid(testId, 'open-need')}>
                                {say.openNeed}
                              </Button>
                            )}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                ),
                testId: tid(testId, 'needs'),
              },
            ]
          : []),
      ]
    : []
  return (
    <li
      ref={ref}
      className={styles.change}
      onFocus={() => onHold(id)}
      {...itemIds(testId, 'change', id)}
      data-status={status}
      data-choice={status === 'waiting' ? (mark ?? 'undecided') : undefined}
      data-opened={isOpened}
      data-risk={change.risk.level}
    >
      <Disclosure
        title={<bdi>{read.title}</bdi>}
        headingLevel={headingLevel}
        isExpanded={isExpanded}
        onExpandedChange={(now) => onToggle(id, now)}
        summary={
          <>
            {read.risk.level === 'standard' ? null : <Tag tone="warning">{read.risk.level === 'high' ? say.highRisk : say.unknownRisk}</Tag>}
            {isStuck ? (
              <span className={cx(styles.standing, styles.stuck)}>
                <AlertIcon size={16} />
                {say.needsUnmet}
              </span>
            ) : null}
            <span className={cx(styles.standing, isDecision && styles.marked)} data-testid={tid(testId, 'status')}>
              {Icon ? <Icon size={16} /> : null}
              <span>{standing}</span>
            </span>
          </>
        }
        testId={tid(testId, 'open')}
      >
        {drawn ? (
          <div className={styles.opened}>
            {isOutdated && status === 'waiting' ? (
              <div className={styles.old}>
                <HeedLine>{say.oldVersion}</HeedLine>
                <Button onPress={() => onToggle(id, true)} testId={tid(testId, 'new-version')}>
                  {say.showNew}
                </Button>
              </div>
            ) : null}
            <Facts facts={facts} />
            <RiskLine risk={drawn.risk} words={say} id={`${base}-risk`} testId={tid(testId, 'risk')} />
            <UndoLine reversibility={drawn.reversibility} words={say} id={`${base}-undo`} testId={tid(testId, 'reversibility')} />
            {drawn.details === undefined || drawn.details === null ? null : (
              <div className={styles.details} data-testid={tid(testId, 'details')}>
                <CutContext value={listen}>{drawn.details}</CutContext>
              </div>
            )}
            {isPartial ? (
              <p className={styles.note} data-testid={tid(testId, 'partial')}>
                {say.partial}
              </p>
            ) : null}
            {status === 'waiting' && !isOutdated ? (
              <div className={styles.decide}>
                <RadioGroup
                  label={say.decision}
                  variant="segmented"
                  value={mark ?? 'undecided'}
                  onChange={(choice) => onMark(id, choice === 'undecided' ? undefined : choice)}
                  options={[
                    { value: 'undecided', label: say.undecided },
                    { value: 'reject', label: say.reject },
                    { value: 'approve', label: say.approve },
                  ]}
                  isReadOnly={isLocked}
                  aria-describedby={`${base}-risk ${base}-undo`}
                  testId={tid(testId, 'choice')}
                />
                {onNext && next !== undefined ? (
                  <Button variant="quiet" onPress={onNext} isDisabled={isLocked} testId={tid(testId, 'next')}>
                    {fillNodes(say.next, { title: next })}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </Disclosure>
      {detail || onRetry ? (
        <div className={cx(styles.outcome, status === 'failed' && styles.failed)}>
          {detail ? <div data-testid={tid(testId, 'status-detail')}>{detail}</div> : null}
          {onRetry ? (
            <Button size="sm" onPress={onRetry} isPending={isRetrying} isDisabled={isLocked && !isRetrying} aria-label={`${isRetrying ? say.retrying : say.retry}: ${apart(change.title)}`} testId={tid(testId, 'retry')}>
              {isRetrying ? say.retrying : say.retry}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
})

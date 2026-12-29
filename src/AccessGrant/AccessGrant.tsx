'use client'
// AccessGrant: an agent or a person asks for access, and a person decides what it may do, to what, and until when.
//
// - Nothing is chosen at the start, neither a permission nor a period, and no prop can choose one. There is no button that
//   allows everything. A period with no end stands last and says so.
// - Grant with nothing chosen is refused with the reason, and focus goes to the question that has no answer.
// - A tick is for the permission as it was shown: when its words or its risk change, the tick goes.
// - Revoke is one press, since taking access away is the safe side, and what it does stands beside it.
// - An end that has passed is not Expired until the app says so: this reads no clock.
//
// It asks and it shows. The server checks every permission on every call, sets the real end and ends the access.
import { type ReactNode, useId, useMemo, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { CheckboxGroup } from '../Checkbox/Checkbox'
import { fill, fillNodes } from '../internal/fill'
import { AlertIcon } from '../internal/icons'
import { ACTOR_WORDS, type Actor, type ActorWords, type GrantStatus, type Risk, RISK_WORDS, type RiskWords } from '../internal/oversight'
import { ActorName, type Fact, Facts, HeedLine } from '../internal/OversightParts'
import { useChoice } from '../internal/useChoice'
import { useKeptFocus } from '../internal/useKeptFocus'
import { instantInWords } from '../internal/zonedTime'
import { RadioGroup } from '../RadioGroup/RadioGroup'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './AccessGrant.module.css'

/** One thing that may be allowed. */
export interface AccessPermission {
  /** A stable id. It is what `onGrant` is called with. */
  readonly id: string
  /** What it may do: "Refund orders". */
  readonly label: string
  /** What it may do it to: "Orders under £50". */
  readonly target: string
  /** How risky it is, from what your system knows. A high risk needs its reason. */
  readonly risk: Risk
  /** More about it, in a sentence. */
  readonly description?: string | undefined
}

/** How long access may last. */
export interface AccessPeriod {
  /** A stable id. It is what `onGrant` is called with. */
  readonly id: string
  /** "For 1 hour". */
  readonly label: string
  /** It has no end. It is drawn after the others and says so. */
  readonly isOpenEnded?: boolean | undefined
}

export type AccessGrantChoice = 'grant' | 'deny' | 'revoke'

/** The words AccessGrant says itself. A word in braces stands for the value in its place. */
export interface AccessGrantWords extends ActorWords, RiskWords {
  /** The heading. @default {name} asks for access */
  readonly heading: string
  /** @default Asked for by */
  readonly requestedBy: string
  /** @default Why */
  readonly reason: string
  /** @default Allow it to */
  readonly permissions: string
  /** Before the target, under a permission. @default On: {target} */
  readonly target: string
  /** @default Until when */
  readonly periods: string
  /** @default It has no end date. */
  readonly openEnded: string
  /** @default Tick at least one permission. */
  readonly noPermission: string
  /** @default Choose until when. */
  readonly noPeriod: string
  /** @default Includes 1 high-risk permission. */
  readonly oneHighRisk: string
  /** @default Includes {count} high-risk permissions. */
  readonly highRisks: string
  /** @default Includes 1 permission with a risk not known. */
  readonly oneUnknownRisk: string
  /** @default Includes {count} permissions with a risk not known. */
  readonly unknownRisks: string
  /** Under a permission whose risk is not known. @default Nobody has said how risky this is. */
  readonly unknownRiskMeans: string
  /** @default Grant */
  readonly grant: string
  /** @default Deny */
  readonly deny: string
  /** @default Revoke */
  readonly revoke: string
  /** @default Granting… */
  readonly granting: string
  /** @default Denying… */
  readonly denying: string
  /** @default Revoking… */
  readonly revoking: string
  /** @default Waiting for a decision */
  readonly waiting: string
  /** @default Granted */
  readonly granted: string
  /** @default Denied */
  readonly denied: string
  /** @default Expired */
  readonly expired: string
  /** @default Revoked */
  readonly revoked: string
  /** Before what may be done. @default It may */
  readonly may: string
  /** Before what was asked for and not granted. @default Not granted */
  readonly mayNot: string
  /** @default It was not said which permissions were granted. */
  readonly grantedUnknown: string
  /** @default Ends */
  readonly ends: string
  /** @default Has no end date */
  readonly noEnd: string
  /** @default Not known when it ends */
  readonly endUnknown: string
  /** Before the reason, when it was not taken. @default Not granted. */
  readonly notGranted: string
  /** @default Not denied. */
  readonly notDenied: string
  /** @default Not revoked. It still has access. */
  readonly notRevoked: string
}

const WORDS: AccessGrantWords = {
  ...ACTOR_WORDS,
  ...RISK_WORDS,
  heading: '{name} asks for access',
  requestedBy: 'Asked for by',
  reason: 'Why',
  permissions: 'Allow it to',
  target: 'On: {target}',
  periods: 'Until when',
  openEnded: 'It has no end date.',
  noPermission: 'Tick at least one permission.',
  noPeriod: 'Choose until when.',
  oneHighRisk: 'Includes 1 high-risk permission.',
  highRisks: 'Includes {count} high-risk permissions.',
  oneUnknownRisk: 'Includes 1 permission with a risk not known.',
  unknownRisks: 'Includes {count} permissions with a risk not known.',
  unknownRiskMeans: 'Nobody has said how risky this is.',
  grant: 'Grant',
  deny: 'Deny',
  revoke: 'Revoke',
  granting: 'Granting…',
  denying: 'Denying…',
  revoking: 'Revoking…',
  waiting: 'Waiting for a decision',
  granted: 'Granted',
  denied: 'Denied',
  expired: 'Expired',
  revoked: 'Revoked',
  may: 'It may',
  mayNot: 'Not granted',
  grantedUnknown: 'It was not said which permissions were granted.',
  ends: 'Ends',
  noEnd: 'Has no end date',
  endUnknown: 'Not known when it ends',
  notGranted: 'Not granted.',
  notDenied: 'Not denied.',
  notRevoked: 'Not revoked. It still has access.',
}

export interface AccessGrantProps extends TestIdProps {
  /** Who asks. Its name and its kind are in the heading's place and in the facts. */
  readonly requestedBy: Actor
  /** What it asks for. Each one is ticked by the person: none is ticked at the start. */
  readonly permissions: readonly AccessPermission[]
  /** How long it may last. None is chosen at the start. One with no end is drawn last. */
  readonly periods: readonly AccessPeriod[]
  /** The time zone of the end, as an IANA name: Europe/London. */
  readonly timeZone: string
  /** What revoking does, and how soon: "It stops within a minute. Changes it has made stay." */
  readonly revokeEffect: ReactNode
  /** Called with the ids that were ticked, in the order they are shown, and the period. Return the request's promise. */
  readonly onGrant: (choice: { readonly permissions: readonly string[]; readonly period: string }) => void | Promise<unknown>
  /** Called on one press of Deny. Return the request's promise. */
  readonly onDeny: () => void | Promise<unknown>
  /** Called on one press of Revoke. */
  readonly onRevoke: () => void | Promise<unknown>
  /** Why it asks, in its own words. Drawn as text. */
  readonly reason?: string | undefined
  /** Where the grant stands, from the server. @default waiting */
  readonly status?: GrantStatus
  /** The ids of the permissions that were granted, from the server. */
  readonly granted?: readonly string[] | undefined
  /** When it ends, as an ISO instant, from the server. null: it has no end. */
  readonly endsAt?: string | null | undefined
  /** A line under the status: who decided, and when. */
  readonly statusDetail?: ReactNode
  /** The choice that is being sent, when your app keeps it itself. */
  readonly pendingChoice?: AccessGrantChoice | undefined
  /** The choice that was not taken, and why. Announced at once; its button can be pressed again. */
  readonly error?: { readonly choice: AccessGrantChoice; readonly reason: string } | undefined
  /** The level of the heading, so the page's outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<AccessGrantWords>
}

const NOT_TAKEN = { grant: 'notGranted', deny: 'notDenied', revoke: 'notRevoked' } as const

/** All that a person reads of a permission: a tick is for these words. */
const readAs = ({ label, target, risk, description }: AccessPermission): string => JSON.stringify([label, target, risk.level, risk.level === 'high' ? risk.reason : '', description ?? ''])
/** All that a person reads of a period, with its id: a choice of one is for these words. */
const periodAs = ({ id, label, isOpenEnded }: AccessPeriod): string => JSON.stringify([id, label, isOpenEnded === true])
/** Who asks. Another one in the same place is another request. */
const askerAs = ({ kind, name, onBehalfOf }: Actor): string => JSON.stringify([kind, name, onBehalfOf ?? ''])

export function AccessGrant({
  requestedBy,
  permissions,
  periods,
  timeZone,
  revokeEffect,
  onGrant,
  onDeny,
  onRevoke,
  reason,
  status = 'waiting',
  granted,
  endsAt,
  statusDetail,
  pendingChoice,
  error,
  headingLevel = 3,
  words,
  testId,
}: AccessGrantProps) {
  const say = useMemo(() => ({ ...WORDS, ...words }), [words])
  const { locale } = useLocale()
  const base = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLDivElement>(null)
  /** What is ticked, by id, with the words it was ticked for. */
  const [ticked, setTicked] = useState<ReadonlyMap<string, string>>(new Map())
  const [period, setPeriod] = useState<string | null>(null)
  /** Grant was pressed with a question open: from then on, what is missing is said. */
  const [isAsked, setIsAsked] = useState(false)

  const asker = askerAs(requestedBy)
  const isWaiting = status === 'waiting'
  const isGranted = status === 'granted'
  const { pending, room, send } = useChoice<AccessGrantChoice>({ subject: asker, status, isOpen: isWaiting || isGranted, pendingChoice, error: error?.reason })
  const isLocked = pending !== undefined

  const chosen = permissions.filter((p) => ticked.get(p.id) === readAs(p))
  const until = periods.find((p) => periodAs(p) === period)
  const high = chosen.filter((p) => p.risk.level === 'high').length
  const unknown = chosen.filter((p) => p.risk.level === 'unknown').length
  const number = (n: number) => new Intl.NumberFormat(locale).format(n)
  const risks = [
    ...(high === 0 ? [] : [high === 1 ? say.oneHighRisk : fill(say.highRisks, { count: number(high) })]),
    ...(unknown === 0 ? [] : [unknown === 1 ? say.oneUnknownRisk : fill(say.unknownRisks, { count: number(unknown) })]),
  ].join(' ')

  const end = typeof endsAt === 'string' ? new Date(endsAt) : undefined
  const endWords = endsAt === null ? say.noEnd : endsAt === undefined ? say.endUnknown : end && !Number.isNaN(end.getTime()) ? `${say.ends} ${instantInWords(end, timeZone, locale)}` : `${say.ends} ${endsAt}`

  // ---------- what is announced ----------
  const [before, setBefore] = useState({ status, asker })
  const [polite, setPolite] = useState({ text: '', n: 0 })
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  if (before.status !== status || before.asker !== asker) {
    setBefore({ status, asker })
    if (before.status !== status) setPolite((last) => ({ text: isGranted ? `${say.granted}. ${endWords}` : say[status], n: last.n + 1 }))
    // Another request in the same place starts with nothing chosen.
    if (isWaiting) {
      setTicked(new Map())
      setPeriod(null)
      setIsAsked(false)
    }
  }
  const onHold = useKeptFocus({ rootRef, ids: [], find: () => null, rest: () => rootRef.current })

  const grant = () => {
    if (chosen.length === 0 || until === undefined) {
      setIsAsked(true)
      const place = formRef.current?.querySelector(chosen.length === 0 ? '[data-question="permissions"]' : '[data-question="periods"]')
      place?.querySelector<HTMLInputElement>('input:not([disabled])')?.focus()
      return
    }
    send('grant', () => onGrant({ permissions: chosen.map((p) => p.id), period: until.id }))
  }

  const facts: readonly Fact[] = [
    { id: 'by', label: say.requestedBy, value: <ActorName actor={requestedBy} words={say} />, testId: tid(testId, 'requested-by') },
    ...(reason ? [{ id: 'why', label: say.reason, value: <bdi>{reason}</bdi>, testId: tid(testId, 'reason') }] : []),
  ]
  const riskWords = ({ risk }: AccessPermission) => (risk.level === 'high' ? say.highRisk : risk.level === 'unknown' ? say.unknownRisk : undefined)
  /** What is said under a permission. The checkbox's name has the risk in it already, so there only the reason follows. */
  const under = (p: AccessPermission, isNamed: boolean): ReactNode => (
    <>
      <span className={styles.line}>{fillNodes(say.target, { target: p.target })}</span>
      {p.description ? <span className={styles.line}>{p.description}</span> : null}
      {p.risk.level === 'standard' ? null : (
        <span className={styles.risk}>
          <AlertIcon size={16} />
          <span>
            {isNamed ? null : `${p.risk.level === 'high' ? say.highRisk : say.unknownRisk}: `}
            <bdi>{p.risk.level === 'high' ? p.risk.reason : say.unknownRiskMeans}</bdi>
          </span>
        </span>
      )}
    </>
  )
  const list = (items: readonly AccessPermission[]) => (
    <ul className={styles.items}>
      {items.map((p) => (
        <li key={p.id} data-key={p.id}>
          <bdi>{p.label}</bdi>
          {under(p, false)}
        </li>
      ))}
    </ul>
  )
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  const state = dataStateFrom({ isPending: isLocked, isInvalid: error !== undefined && (isWaiting || isGranted), isDisabled: !isWaiting && !isGranted })
  return (
    <div ref={rootRef} role="group" aria-labelledby={`${base}-name`} tabIndex={-1} className={styles.grant} data-testid={tid(testId)} data-state={state} data-status={status}>
      <Heading id={`${base}-name`} className={styles.heading}>
        {fillNodes(say.heading, { name: requestedBy.name })}
      </Heading>
      <Facts facts={facts} />
      {isWaiting ? (
        <div ref={formRef} className={styles.form} onFocus={() => onHold(null)}>
          <div data-question="permissions" data-testid={tid(testId, 'permissions')}>
            <CheckboxGroup
              label={say.permissions}
              value={chosen.map((p) => p.id)}
              onChange={(ids) => setTicked(new Map(permissions.filter((p) => ids.includes(p.id)).map((p) => [p.id, readAs(p)])))}
              // The risk is in the name, so it is heard before the box is ticked.
              options={permissions.map((p) => ({ value: p.id, label: [p.label, riskWords(p)].filter(Boolean).join(', '), description: under(p, true) }))}
              isInvalid={isAsked && chosen.length === 0}
              errorMessage={say.noPermission}
              isReadOnly={isLocked}
              testId={tid(testId, 'permission')}
            />
          </div>
          <div data-question="periods">
            <RadioGroup
              label={say.periods}
              value={until?.id ?? null}
              onChange={(id) => setPeriod(periods.filter((p) => p.id === id).map(periodAs)[0] ?? null)}
              options={[...periods.filter((p) => !p.isOpenEnded), ...periods.filter((p) => p.isOpenEnded)].map((p) => ({ value: p.id, label: p.label, ...(p.isOpenEnded ? { description: <span className={styles.openEnded}>{say.openEnded}</span> } : {}) }))}
              isInvalid={isAsked && until === undefined}
              errorMessage={say.noPeriod}
              // Asked here, by Grant: a form around the card is not held back by it.
              validationBehavior="aria"
              isReadOnly={isLocked}
              testId={tid(testId, 'period')}
            />
          </div>
        </div>
      ) : null}
      {isGranted ? (
        <div className={styles.result} data-testid={tid(testId, 'granted')}>
          {granted === undefined ? (
            <HeedLine>{say.grantedUnknown}</HeedLine>
          ) : (
            <>
              <p className={styles.question}>{say.may}</p>
              {list(permissions.filter((p) => granted.includes(p.id)))}
              {permissions.some((p) => !granted.includes(p.id)) ? (
                <>
                  <p className={styles.question}>{say.mayNot}</p>
                  {list(permissions.filter((p) => !granted.includes(p.id)))}
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      <div className={styles.foot} onFocus={() => onHold(null)}>
        {/* Always there, so a failure is announced when it comes (4.1.3). */}
        <div role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
          {error && !isLocked && (isWaiting || isGranted) ? (
            <>
              <AlertIcon size={16} />
              <span>
                {say[NOT_TAKEN[error.choice]]} <bdi>{error.reason}</bdi>
              </span>
            </>
          ) : null}
        </div>
        {room ? (
          <div aria-hidden="true" className={`${styles.error} ${styles.room}`}>
            <AlertIcon size={16} />
            <span>{room}</span>
          </div>
        ) : null}
        <div>
          <p className={styles.status} data-testid={tid(testId, 'status')}>
            {say[status]}
          </p>
          {isGranted ? (
            <p className={styles.ends} data-testid={tid(testId, 'ends')}>
              {typeof endsAt === 'string' ? <time dir="auto" dateTime={endsAt}>{endWords}</time> : endWords}
            </p>
          ) : null}
          {statusDetail ? (
            <div className={styles.detail} data-testid={tid(testId, 'status-detail')}>
              {statusDetail}
            </div>
          ) : null}
        </div>
        {isWaiting ? (
          <>
            {risks ? (
              <HeedLine id={`${base}-risks`} testId={tid(testId, 'high-risk-count')}>
                {risks}
              </HeedLine>
            ) : null}
            <div className={styles.buttons}>
              <Button onPress={() => send('deny', onDeny)} isPending={pending === 'deny'} isDisabled={isLocked && pending !== 'deny'} testId={tid(testId, 'deny')}>
                {pending === 'deny' ? say.denying : say.deny}
              </Button>
              <Button
                variant={risks ? 'danger' : 'primary'}
                onPress={grant}
                isPending={pending === 'grant'}
                isDisabled={isLocked && pending !== 'grant'}
                {...(risks ? { 'aria-describedby': `${base}-risks` } : {})}
                testId={tid(testId, 'grant')}
              >
                {pending === 'grant' ? say.granting : say.grant}
              </Button>
            </div>
          </>
        ) : null}
        {isGranted ? (
          <div className={styles.revoke}>
            <Button onPress={() => send('revoke', onRevoke)} isPending={pending === 'revoke'} isDisabled={isLocked && pending !== 'revoke'} aria-describedby={`${base}-effect`} testId={tid(testId, 'revoke')}>
              {pending === 'revoke' ? say.revoking : say.revoke}
            </Button>
            <div id={`${base}-effect`} className={styles.effect} data-testid={tid(testId, 'revoke-effect')}>
              {revokeEffect}
            </div>
          </div>
        ) : null}
      </div>
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'announced')}>
        {polite.text ? <span key={polite.n}>{polite.text}</span> : null}
      </span>
    </div>
  )
}

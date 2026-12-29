// How ChangeSet, ActivityTrail, RunView and AccessGrant draw what they share: who acted, how risky a thing is, and
// whether it can be undone. Every one is said in words, with an icon where it warns (WCAG 1.4.1).
import type { ReactNode } from 'react'
import { Tag } from '../Tag/Tag'
import { cx } from '../utils'
import { fillNodes } from './fill'
import { AlertIcon, UndoIcon } from './icons'
import type { Actor, ActorWords, Reversibility, ReversibilityWords, Risk, RiskWords } from './oversight'
import styles from './OversightParts.module.css'

/**
 * A name and what it is: "Tidy-up assistant, Agent for Mira Novak". The kind stands in a frame, which no name can draw, so
 * an agent called "Mira, Person" still says Agent.
 */
export function ActorName({ actor, words, testId }: { readonly actor: Actor; readonly words: ActorWords; readonly testId?: string | undefined }) {
  return (
    <span className={styles.actor} data-testid={testId} data-actor={actor.kind}>
      <bdi className={styles.name}>{actor.name}</bdi>
      {/* The space is a real one: a margin of the bdi would follow the name's own direction. */}
      <span className="by-visually-hidden">,</span>{' '}
      <Tag tone={actor.kind === 'agent' ? 'special' : 'neutral'}>{words[actor.kind]}</Tag>
      {actor.onBehalfOf ? <span> {fillNodes(words.onBehalfOf, { name: actor.onBehalfOf })}</span> : null}
    </span>
  )
}

/** A line that warns: an icon and words, on the warning tint. */
export function HeedLine({ id, testId, children }: { readonly id?: string | undefined; readonly testId?: string | undefined; readonly children: ReactNode }) {
  return (
    <p id={id} className={cx(styles.line, styles.heed)} data-testid={testId}>
      <AlertIcon size={18} />
      <span>{children}</span>
    </p>
  )
}

/** The risk with its reason in full. Nothing for a standard one. */
export function RiskLine({ risk, words, id, testId }: { readonly risk: Risk; readonly words: RiskWords; readonly id?: string | undefined; readonly testId?: string | undefined }) {
  if (risk.level === 'standard') return null
  return (
    <HeedLine id={id} testId={testId}>
      {risk.level === 'high' ? (
        <>
          {words.highRisk}
          {risk.reason ? <>: <bdi className={styles.reason}>{risk.reason}</bdi></> : null}
        </>
      ) : (
        words.unknownRisk
      )}
    </HeedLine>
  )
}

/** Whether it can be undone, as ActionReview says it. */
export function UndoLine({ reversibility, words, id, testId }: { readonly reversibility: Reversibility; readonly words: ReversibilityWords; readonly id?: string | undefined; readonly testId?: string | undefined }) {
  if (reversibility !== 'undoable') {
    return (
      <HeedLine id={id} testId={testId}>
        {reversibility === 'permanent' ? words.permanent : words.unknown}
      </HeedLine>
    )
  }
  return (
    <p id={id} className={styles.line} data-testid={testId}>
      <UndoIcon size={18} />
      <span>{words.undoable}</span>
    </p>
  )
}

export interface Fact {
  readonly id: string
  readonly label: string
  readonly value: ReactNode
  readonly testId?: string | undefined
}

/** Label over value, and label beside value once the box they are in is 30rem wide. The box must be a size container. */
export function Facts({ facts }: { readonly facts: readonly Fact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div key={fact.id} className={styles.fact}>
          <dt>{fact.label}</dt>
          <dd data-testid={fact.testId}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  )
}

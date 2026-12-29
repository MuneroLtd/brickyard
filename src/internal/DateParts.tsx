'use client'
// One part of a date or a time in a field's box: the day, the month, the hour (RAC DateSegment, a spin button).
import { type ComponentProps, useContext, useLayoutEffect } from 'react'
import { DateFieldStateContext, DateSegment, type DateSegmentProps } from 'react-aria-components'
import { cx, itemIds } from '../utils'
import styles from './DateParts.module.css'
import type { SubmittedValidationGate } from './FieldParts'
import { plainZone } from './zonedTime'

export { styles as dateParts }

/** React Aria opens the time with this mark, in the words between the date and it (U+2066, left-to-right isolate). */
const TIME_OPENS = '\u2066'

type Segment = DateSegmentProps['segment']

const DATE_PARTS = new Set<string>(['era', 'year', 'month', 'day', 'weekday'])

/** The date and the time apart, in the order they are written. A mark goes with the part before it; the one that opens the time goes with the time. */
function dateAndTime(segments: readonly Segment[]): readonly (readonly Segment[])[] {
  const groups: Segment[][] = []
  let last: 'date' | 'time' | null = null
  for (const segment of segments) {
    const isMark = segment.type === 'literal'
    const kind: 'date' | 'time' | null = isMark ? (segment.text.includes(TIME_OPENS) ? 'time' : last) : DATE_PARTS.has(segment.type) ? 'date' : 'time'
    if (groups.length === 0 || (last !== null && kind !== last)) groups.push([])
    groups.at(-1)?.push(segment)
    last = kind
  }
  return groups
}

export interface DatePartProps {
  readonly segment: Segment
  /** The field's testId: each part is its `segment` part, with the type as `data-key`. */
  readonly testId: string | undefined
  /** Hears what the part holds, null while it is empty, and undefined when it goes. React Aria keeps a half-filled date to itself. */
  readonly onHolds?: (type: string, value: number | null | undefined) => void
  /** What SubmittedValidation says about the error, over React Aria's own (its gate's `inputProps`). */
  readonly shown?: SubmittedValidationGate['inputProps']
  /** The time zone is not known yet: its room is there, with nothing to read. */
  readonly noZoneYet?: boolean
}

/** Words as wide as `text`, with nothing to see or to read. */
export const blank = (text: string) => text.replace(/\S/g, '\u2007')

/**
 * What DateInput draws for each part. The first part of the date, and of the time, draws all of its group and the others
 * nothing, with a <wbr> between the two groups: the one place the line may break. Firefox takes no break inside a line
 * that does not wrap, whatever stands there.
 */
export function DatePart(props: DatePartProps) {
  const segments = useContext(DateFieldStateContext)?.segments ?? [props.segment]
  const groups = dateAndTime(segments)
  const at = groups.findIndex(([first]) => first === props.segment)
  if (at < 0) return null
  return (
    <>
      {at > 0 ? <wbr /> : null}
      <span className={styles.group}>
        {groups[at]?.map((segment, i) => <Part key={i} {...props} segment={segment} />)}
      </span>
    </>
  )
}

function Part({ segment, testId, onHolds, shown, noZoneYet = false }: DatePartProps) {
  const { type, isEditable, isPlaceholder } = segment
  const holds = isPlaceholder ? null : (segment.value ?? null)
  useLayoutEffect(() => {
    if (!isEditable || !onHolds) return undefined
    onHolds(type, holds)
    return () => onHolds(type, undefined)
  }, [type, isEditable, holds, onHolds])
  return (
    <DateSegment segment={segment} {...(isEditable && shown ? { render: (domProps: ComponentProps<'span'>) => <span {...domProps} {...shown} /> } : {})} className={cx(styles.segment)} {...(type === 'literal' ? {} : itemIds(testId, 'segment', type))}>
      {type === 'timeZoneName' ? (noZoneYet ? blank('GMT') : plainZone(segment.text)) : segment.text}
    </DateSegment>
  )
}

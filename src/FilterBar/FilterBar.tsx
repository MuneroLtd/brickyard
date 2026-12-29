'use client'
// FilterBar: the filters of a list. A Filters button opens a panel (Drawer) of the app's own fields; the filters set are
// chips (TagGroup) that can be taken off, and one line says how many results there are.
//
// - Nothing changes until the person presses the panel's button: closing it keeps the filters as they were (WCAG 3.2.5).
//   Taking a chip off, and Clear all, act at once.
// - The panel is read as a form is, by `name`, so FilterBar knows no field by its type and imports none. It is mounted
//   only while it is open, so it always starts from the filters set now, also after Back.
// - A chip's id is a number that stays with it, never its value: a value can be a person’s name. TagGroup finds the next
//   chip by id, so the numbers do not move up when one goes.
// - The count is the only live text. "Loading results…" is shown but not announced, and the root is not aria-busy: some
//   screen readers drop what changes inside a busy region, and the count is what a person waits for.
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { Drawer, DrawerTrigger } from '../Drawer/Drawer'
import { Form } from '../Form/Form'
import { FailureSlot } from '../internal/FailureSlot'
import { apart, fill } from '../internal/fill'
import { hasFailure } from '../internal/hasFailure'
import { TagGroup } from '../TagGroup/TagGroup'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import { type FilterBarFilter, type FilterValue, pickFilters, valuesIn } from './address'
import styles from './FilterBar.module.css'

/** The words FilterBar says itself. A word in braces stands for the value in its place. */
export interface FilterBarWords {
  /** The button that opens the panel. @default Filters */
  readonly open: string
  /** The same button while filters are set. @default Filters, {count} set */
  readonly openWithCount: string
  /** The panel's heading. @default Filters */
  readonly panelTitle: string
  /** The button that closes the panel and changes nothing. @default Close */
  readonly close: string
  /** The button that applies what the panel holds. @default Show results */
  readonly apply: string
  /** The button that takes every filter off. @default Clear all */
  readonly clear: string
  /** The name of the group of chips. @default Filters set */
  readonly chips: string
  /** One filter that is set. @default {label}: {value} */
  readonly chip: string
  /** The name of a chip's button, before the chip's own words. @default Remove filter */
  readonly remove: string
  /** @default 1 result */
  readonly oneResult: string
  /** @default {count} results */
  readonly results: string
  /** @default No results */
  readonly noResults: string
  /** Shown while `isBusy`. @default Loading results… */
  readonly loading: string
}

const WORDS: FilterBarWords = {
  open: 'Filters',
  openWithCount: 'Filters, {count} set',
  panelTitle: 'Filters',
  close: 'Close',
  apply: 'Show results',
  clear: 'Clear all',
  chips: 'Filters set',
  chip: '{label}: {value}',
  remove: 'Remove filter',
  oneResult: '1 result',
  results: '{count} results',
  noResults: 'No results',
  loading: 'Loading results…',
}

export interface FilterBarProps extends TestIdProps {
  /** Names the group: "Filter orders". */
  readonly label: string
  /** The filters the list has, in the order their chips are shown. */
  readonly filters: readonly FilterBarFilter[]
  /** The filters set, when the app holds them, as in the address: `readFilters(address, filters)`. */
  readonly value?: FilterValue
  /** The filters set at first, when FilterBar holds them. */
  readonly defaultValue?: FilterValue
  /** Called with every filter set, once per change: the panel applied, a chip taken off, or all cleared. */
  readonly onChange?: (value: FilterValue) => void
  /** The fields of the panel, given the filters set now. Each has its filter's `key` as `name`, and starts from its value. */
  readonly children: (value: FilterValue) => ReactNode
  /** A SearchField beside the button. It is the app's own: Clear all leaves it as it is. */
  readonly search?: ReactNode
  /** How many results there are, or null while that is not known. */
  readonly resultCount?: number | null
  /** New results are loading: the last count stays, and the new one is announced when they are in. */
  readonly isBusy?: boolean
  /** The results could not be loaded: a `<LoadFailure>` (from EmptyState), in place of the count. */
  readonly error?: ReactNode
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<FilterBarWords>
}

/** How long the same count waits before it is said again: an app may say it is busy a moment after the filters change. */
const SETTLED_MS = 300

/** Written from right to left, or able to turn the text round it. */
const TURNS = /[\u0590-\u08ff\u200e\u200f\u202a-\u202e\u2066-\u2069\ufb1d-\ufefc]/

/** A number for each name, kept for as long as the name is there and never given to another. */
function useSteadyIds(names: readonly string[]): readonly string[] {
  const [held, setHeld] = useState<{ readonly last: number; readonly ids: ReadonlyMap<string, number> }>({ last: 0, ids: new Map() })
  let now = held
  if (names.length !== held.ids.size || names.some((name) => !held.ids.has(name))) {
    const added = names.filter((name) => !held.ids.has(name))
    now = { last: held.last + added.length, ids: new Map(names.map((name) => [name, held.ids.get(name) ?? held.last + added.indexOf(name) + 1])) }
    setHeld(now)
  }
  return names.map((name) => String(now.ids.get(name)))
}

/** A key for the count, new when other filters gave the same count: the words are the same, and are to be said again. */
function useSaidAgain(text: string, filtersSet: string, isBusy: boolean): number {
  const [times, setTimes] = useState(0)
  const said = useRef({ text, filtersSet })
  useEffect(() => {
    if (isBusy || text === '' || said.current.filtersSet === filtersSet) return
    if (said.current.text !== text) {
      said.current = { text, filtersSet }
      return
    }
    const timer = setTimeout(() => {
      said.current = { text, filtersSet }
      setTimes((n) => n + 1)
    }, SETTLED_MS)
    return () => clearTimeout(timer)
  }, [text, filtersSet, isBusy])
  return times
}

export function FilterBar({ label, filters, value, defaultValue, onChange, children, search, resultCount = null, isBusy = false, error, words, testId }: FilterBarProps) {
  const { locale } = useLocale()
  const formId = useId()
  const [own, setOwn] = useState<FilterValue>(defaultValue ?? {})
  const [isOpen, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)

  const say = { ...WORDS, ...words }
  const number = new Intl.NumberFormat(locale)
  const given = value ?? own
  const now = pickFilters(filters, (key) => valuesIn(given, key))
  const set = filters.flatMap((filter) =>
    (now[filter.key] ?? []).map((one) => {
      const words = (filter.values && Object.hasOwn(filter.values, one) ? filter.values[one] : undefined) ?? one
      return { key: filter.key, value: one, words: fill(say.chip, { label: filter.label, value: TURNS.test(words) ? apart(words) : words }) }
    }),
  )
  const ids = useSteadyIds(set.map((chip) => JSON.stringify([chip.key, chip.value])))
  const filtersSet = JSON.stringify(now)

  const failed = hasFailure(error)
  const found = failed || resultCount === null ? '' : resultCount === 0 ? say.noResults : resultCount === 1 ? say.oneResult : fill(say.results, { count: number.format(resultCount) })
  const times = useSaidAgain(found, filtersSet, isBusy)

  const change = (next: FilterValue) => {
    if (JSON.stringify(next) === filtersSet) return
    setOwn(next)
    onChange?.(next)
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={styles.root}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty: set.length > 0 && resultCount === 0 })}
      data-filtered={set.length > 0 || undefined}
    >
      <div className={styles.bar}>
        {search ? (
          <div className={styles.search} data-testid={tid(testId, 'search')}>
            {search}
          </div>
        ) : null}
        <DrawerTrigger isOpen={isOpen} onOpenChange={setOpen}>
          <Button ref={opener} testId={tid(testId, 'open')}>
            {set.length > 0 ? fill(say.openWithCount, { count: number.format(set.length) }) : say.open}
          </Button>
          <Drawer
            title={say.panelTitle}
            closeLabel={say.close}
            actions={
              <Button type="submit" form={formId} variant="primary" testId={tid(testId, 'apply')}>
                {say.apply}
              </Button>
            }
            testId={tid(testId, 'panel')}
          >
            <Form
              id={formId}
              onSubmit={(data, event) => {
                // React sends an event out of a panel to whatever is around the bar, a form too.
                event.stopPropagation()
                setOpen(false)
                change(pickFilters(filters, (key) => data.getAll(key).filter((entry) => typeof entry === 'string')))
              }}
            >
              <Fields value={now}>{children}</Fields>
            </Form>
          </Drawer>
        </DrawerTrigger>
      </div>
      {set.length > 0 ? (
        <div className={styles.set}>
          <TagGroup
            label={say.chips}
            labelVisibility="hidden"
            items={set.map((chip, i) => ({ id: ids[i] ?? '', label: chip.words }))}
            onRemove={(removed) => {
              const left = set.filter((_, i) => !removed.includes(ids[i] ?? ''))
              // The group goes with its last chip, so it cannot move focus itself.
              if (left.length === 0) opener.current?.focus()
              change(pickFilters(filters, (key) => left.filter((chip) => chip.key === key).map((chip) => chip.value)))
            }}
            removeLabel={say.remove}
            testId={tid(testId, 'chips')}
          />
          <Button
            variant="quiet"
            onPress={() => {
              opener.current?.focus()
              change({})
            }}
            testId={tid(testId, 'clear')}
          >
            {say.clear}
          </Button>
        </div>
      ) : null}
      <div className={styles.found}>
        <span role="status" data-testid={tid(testId, 'count')}>
          {found === '' ? null : <span key={times}>{found}</span>}
        </span>
        {isBusy ? <span className={styles.loading}>{say.loading}</span> : null}
      </div>
      {failed ? (
        <FailureSlot isBusy={isBusy} testId={testId}>
          {error}
        </FailureSlot>
      ) : null}
    </div>
  )
}

/** The app's fields, asked for only while the panel is open. */
function Fields({ value, children }: { readonly value: FilterValue; readonly children: (value: FilterValue) => ReactNode }) {
  return children(value)
}

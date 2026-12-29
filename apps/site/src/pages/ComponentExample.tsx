// The live example a component page opens on: the component, what a test finds on it, and its controls.
//
// What a test finds is read from the element on the page, not written: its test ID, its data-state and its role, and the
// roles inside it, since many roots are a wrapper round the control a test presses (a Checkbox's checkbox). The test ID
// is the one the page's usage gives the component, so the example, the usage and the test steps name one thing.
//
// An overlay is not on the page until it is opened. Its example is a picture of it open (its catalogue `preview`, inert)
// and the button that opens the real one; the picture goes while the real one is there, and the words under it say
// which of the two is on the page. A component that is a page's frame (its own main or banner) is shown in a frame.
import { type ReactNode, type SyntheticEvent, useEffect, useState } from 'react'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { Select } from '@munero/brickyard/Select'
import { Stack } from '@munero/brickyard/Stack'
import { Switch } from '@munero/brickyard/Switch'
import { stateFrameSrc } from '../../../catalog/src/stateFrame'
import { type Control, deriveControls, propValue, stateChoices, withProps } from '../controls'
import type { Entry } from '../entries'
import { PhoneFold } from '../PhoneFold'
import { roleOf, rolesInside, rolesUsed, worthFinding } from '../roles'
import { slug } from '../routes'
import styles from './ComponentPage.module.css'
import { showing } from './showing'

/** The test ID the page's usage gives the component, so the example carries the same one. */
export function exampleTestId(entry: Entry): string {
  const at = entry.example.indexOf(`<${entry.name}`)
  return /testId="([^"]+)"/.exec(entry.example.slice(Math.max(at, 0)))?.[1] ?? `example.${slug(entry.name)}`
}

/** An example's link goes nowhere: its address belongs to an app, not to this site. A link within the page still works. */
export function stayOnPage(event: SyntheticEvent): void {
  const link = event.target instanceof Element ? event.target.closest('a[href], area[href]') : null
  if (link && !link.getAttribute('href')?.startsWith('#')) event.preventDefault()
}

/** The handlers that keep an example's links on the page: a click or Enter, and a middle click. */
export const EXAMPLE_LINKS = { onClickCapture: stayOnPage, onAuxClickCapture: stayOnPage } as const

interface Found {
  readonly state: string | null
  readonly role: string | null
  /** The roles inside it, joined by a space. */
  readonly inside: string
}

/** What a test finds at a test ID now; undefined until the page is hydrated, null while nothing has that ID. */
function useFound(testId: string): Found | null | undefined {
  const [found, setFound] = useState<Found | null | undefined>(undefined)
  useEffect(() => {
    const read = () => {
      const el = document.querySelector(`[data-testid="${testId}"]`)
      const next = el ? { state: el.getAttribute('data-state'), role: roleOf(el), inside: rolesInside(el).join(' ') } : null
      setFound((was) => (was && next && was.state === next.state && was.role === next.role && was.inside === next.inside ? was : next))
    }
    read()
    const seen = new MutationObserver(read)
    seen.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'data-testid', 'role', 'href', 'aria-hidden', 'hidden'] })
    return () => seen.disconnect()
  }, [testId])
  return found
}

/** A choice: a Switch for a boolean, all the values in view for a few short ones, else a Select. */
function Choice({ label, isProp, options, value, onChange }: { readonly label: string; readonly isProp: boolean; readonly options: readonly string[]; readonly value: string; readonly onChange: (value: string) => void }) {
  const testId = 'component.example.control'
  let field: ReactNode
  if (options.every((o) => o === 'true' || o === 'false')) {
    field = (
      <Switch isSelected={value === 'true'} onChange={(on) => onChange(String(on))} testId={testId}>
        {label}
      </Switch>
    )
  } else if (options.length <= 3 && options.join('').length <= 24) {
    field = <RadioGroup label={label} variant="segmented" options={options.map((o) => ({ value: o, label: o }))} value={value} onChange={onChange} testId={testId} />
  } else {
    field = <Select label={label} options={options.map((o) => ({ id: o, label: o }))} value={value} onChange={(id) => onChange(String(id))} width="m" testId={testId} />
  }
  return (
    <div className={styles.choice} data-prop={isProp || undefined}>
      {field}
    </div>
  )
}

/** The catalogue state a page shows first: the one its example stands for (at rest, unless it says), or the first that can sit in the page. */
export function startState(entry: Entry, { states, example }: CatalogueEntry): number {
  const measured = entry.measured.states
  const isInline = (i: number) => showing(entry, measured[i], states[i]) === 'inline'
  const atRest = example?.render ? states.findIndex((_, i) => measured[i]?.dataState === (example.dataState ?? 'idle') && isInline(i)) : -1
  return Math.max(atRest >= 0 ? atRest : states.findIndex((_, i) => isInline(i)), 0)
}

export function ComponentExample({ entry, catalogue }: { readonly entry: Entry; readonly catalogue: CatalogueEntry }) {
  const { states, example } = catalogue
  const picture = example?.picture
  const testId = exampleTestId(entry)
  const measured = entry.measured.states
  const shows = states.map((s, i) => showing(entry, measured[i], s))
  const isFramed = !shows.includes('inline')
  const start = startState(entry, catalogue)
  const choices = stateChoices(entry, (i) => shows[i] === 'inline', start)

  const [shown, setShown] = useState(start)
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({})
  const found = useFound(testId)

  // An overlay: it has a picture, a state that opens over the page, and nothing on the page in the state shown first.
  const isOverlay = picture !== undefined && !isFramed && shows.includes('frame-on-press') && measured[start]?.dataState === null
  const open = isOverlay && found !== null && found !== undefined
  const node = shown === start && example?.render ? example.render({ testId }) : states[shown]?.render({ testId })
  const base = isFramed ? [] : deriveControls(entry, node, testId)
  const controls: readonly Control[] = base.map((c) => ({ ...c, value: chosen[c.prop] ?? c.value }))
  const props = Object.fromEntries(controls.filter((c) => c.prop in chosen).map((c) => [c.prop, propValue(entry, c, c.value)]))
  const live = Object.keys(props).length ? withProps(node, testId, props) : node

  const now = measured[shown]
  const openState = measured[shows.indexOf('frame-on-press')]
  // Until the page can be read, what the component index measured stands in: always so for an example in a frame.
  const stand = isOverlay ? openState : now
  const role = found ? found.role : (chosen.role ?? (stand?.rootRole === 'generic' ? null : stand?.rootRole) ?? null)
  const inside = worthFinding(found ? found.inside.split(' ') : (stand?.roles ?? []), entry.playwright).filter((r) => r !== role)
  // Nothing to find by role as it is drawn here: a Tag's words are plain text, until it is a link or announces itself.
  const inOtherStates = role !== null || inside.length ? [] : worthFinding(measured.flatMap((m) => m.roles), entry.playwright).filter((r) => rolesUsed(entry.playwright).has(r))
  const isClosed = isOverlay && !open
  const dataState = found?.state ?? now?.dataState ?? 'none'
  // A component that draws no element (a provider) has nothing a test can find.
  const hasRoot = isOverlay || measured.some((m) => m.dataState !== null || m.rootRole !== null)
  const hasControls = choices.size > 1 || controls.length > 0

  return (
    <section id="example" className={styles.exampleRoom} aria-label="Example">
      <h2 className="by-visually-hidden">Example</h2>
      <div className={styles.example} data-controls={hasControls || undefined}>
        <div className={styles.stage} data-overlay={isOverlay || undefined} data-framed={isFramed || undefined} data-testid="component.example.stage" {...EXAMPLE_LINKS}>
          {isFramed ? (
            <iframe className={styles.frameView} data-short={!measured[0]?.roles.includes('main') || undefined} title={`${entry.name}, ${states[0]?.name ?? ''}`} src={stateFrameSrc(slug(entry.name), 0)} loading="lazy" />
          ) : isOverlay ? (
            <>
              <div className={styles.picture} data-open={open || undefined} inert data-testid="component.example.picture">
                {picture(props)}
              </div>
              <div className={styles.opener}>
                {live}
                <p>The picture shows it open. The button opens the real one.</p>
              </div>
            </>
          ) : (
            <div className={styles.live} data-fill={example?.fill || undefined}>{live}</div>
          )}
        </div>
        {hasRoot ? (
          <dl className={styles.found} aria-label="What a test finds" data-testid="component.example.found">
            {isClosed ? null : (
              <div>
                <dt>data-state</dt>
                <dd data-testid="component.example.state">{dataState}</dd>
              </div>
            )}
            <div>
              <dt>data-testid</dt>
              <dd>{testId}</dd>
            </div>
            {role !== null || inside.length === 0 ? (
              <div>
                <dt>role</dt>
                <dd data-testid="component.example.role">{role ?? (inOtherStates.length ? `none here; ${inOtherStates.join(' or ')} in other states` : 'none')}</dd>
              </div>
            ) : null}
            {inside.length ? (
              <div>
                <dt>{inside.length === 1 ? 'role inside it' : 'roles inside it'}</dt>
                <dd data-testid="component.example.roles-inside">{inside.join(', ')}</dd>
              </div>
            ) : null}
            {example?.note ? (
              <div className={styles.closed}>
                <dt className="by-visually-hidden">Note</dt>
                <dd>{example.note}</dd>
              </div>
            ) : null}
            {isClosed ? (
              <div className={styles.closed} data-testid="component.example.closed">
                <dt className="by-visually-hidden">Now</dt>
                <dd>It is closed, so it is not on the page: a test finds nothing until it opens.</dd>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className={styles.found}>It draws no element of its own: a test finds what is inside it.</p>
        )}
        {hasControls ? (
          <div className={styles.controls}>
            <PhoneFold title="Change the example" testId="component.example.fold">
              <Stack gap="4">
                {choices.size > 1 ? (
                  <Choice
                    label="State"
                    isProp={false}
                    options={[...choices.keys()]}
                    value={now?.dataState ?? ''}
                    onChange={(v) => setShown(choices.get(v) ?? start)}
                  />
                ) : null}
                {controls.map((c) => (
                  <Choice key={c.prop} label={c.prop} isProp options={c.options} value={c.value} onChange={(v) => setChosen((was) => ({ ...was, [c.prop]: v }))} />
                ))}
              </Stack>
            </PhoneFold>
          </div>
        ) : null}
      </div>
    </section>
  )
}

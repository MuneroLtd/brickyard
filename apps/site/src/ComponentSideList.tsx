// The side list on a component page: every component in index.json, in its order (components.ts, the names alone),
// with a field that narrows the list by name (every component is listed, as GOV.UK, React Aria and Carbon do, and
// the filter answers the length). The rows are DocLayout's SideList:
// standalone links 44 px tall (WCAG 2.5.5, technique C44), each named "<Name> component" (the second word visually
// hidden), since a link named only "Link" would not say where it goes (WCAG 2.4.9). The current component is text, not
// a link to itself, marked aria-current="page". The number left after filtering is announced politely (StatusLine,
// WCAG 4.1.3). Shown from 840 px; the page gives a back link below that. The labels cover every release in the newest
// minor line that changed a component: one that was new or updated in it has that word inside its row, after the name and
// before the hidden "component", so the link's name starts with the name on screen ("Button New component", WCAG 2.5.3).
import { type FocusEventHandler, type Ref, useState } from 'react'
import { SearchField } from '@munero/brickyard/SearchField'
import { StatusLine } from '@munero/brickyard/StatusLine'
import recent from 'virtual:brickyard/recent-labels'
import { COMPONENTS } from './components'
import { SideList, type SideItem } from './pages/DocLayout'
import { RecentTag } from './RecentTag'
import { slug } from './routes'

const ITEMS: readonly SideItem[] = COMPONENTS.map(({ name }) => {
  const label = recent.labels[name]
  return { id: name, label: name, href: `/components/${slug(name)}/`, hiddenWord: 'component', ...(label ? { tag: <RecentTag label={label} /> } : {}) }
})

export interface ComponentSideListProps {
  readonly current: string
  readonly className?: string | undefined
  /** The room the list has, and in it the box that scrolls (ComponentPage.module.css). */
  readonly roomClassName?: string | undefined
  readonly boxClassName?: string | undefined
  readonly boxRef?: Ref<HTMLDivElement>
  readonly onBoxFocus?: FocusEventHandler<HTMLElement>
}

export function ComponentSideList({ current, className, roomClassName, boxClassName, boxRef, onBoxFocus }: ComponentSideListProps) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? ITEMS.filter((item) => item.label.toLowerCase().includes(q)) : ITEMS
  const message = !q ? null : shown.length ? `${shown.length} of ${ITEMS.length} components` : `No component matches “${query.trim()}”.`
  return (
    <div className={className}>
      <SearchField label="Filter components" value={query} onChange={setQuery} testId="component.side.filter" />
      <StatusLine message={message} messageKey={q} tone="neutral" testId="component.side.count" />
      <div className={roomClassName}>
        <div ref={boxRef} className={boxClassName} onFocus={onBoxFocus}>
          <SideList label="Components" items={shown} current={current} isQuiet testId="component.side" />
        </div>
      </div>
    </div>
  )
}

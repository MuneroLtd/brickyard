// The component index (/components/): every component as a tile, a small real picture over its name and what tells it from
// its neighbours, grouped by family (the most used first) and filtered by a field at the top. The labels
// cover every release in the newest minor line that changed a component: one that was new or updated in it has that word
// as a Tag beside its name. The whole tile is the name's link.
//
// The pictures are drawn while the page is pre-rendered (previews.tsx) and are inert: not a tab stop, not read out, since
// the name and the words beside each say what it is. They are aria-hidden too, for test tools that find a role inside
// inert. In the browser `previews` is absent and React keeps the HTML it finds, so filtering hides tiles and never
// unmounts one.
import { useState } from 'react'
import { Container } from '@munero/brickyard/Container'
import { EmptyState } from '@munero/brickyard/EmptyState'
import { Link } from '@munero/brickyard/Link'
import { Notice } from '@munero/brickyard/Notice'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { SearchField } from '@munero/brickyard/SearchField'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { keyedTid } from '@munero/brickyard/testing'
import latest from 'virtual:brickyard/latest-release'
import recent from 'virtual:brickyard/recent-labels'
import { Md } from '../../../copy'
import { absentFor } from '../absent'
import { AbsentAnswer } from '../AbsentAnswer'
import { ALIASES } from '../aliases'
import { COMPONENTS } from '../components'
import { alsoCalled, match } from '../find'
import { OnThisPage } from '../OnThisPage'
import type { Preview } from '../previews'
import { RecentTag } from '../RecentTag'
import { slug } from '../routes'
import { WORDS } from '../words'
import styles from './ComponentIndex.module.css'

const FAMILY_ORDER = ['Actions', 'Form controls', 'Content', 'Navigation', 'Overlays', 'Feedback', 'Labels', 'Layout', 'Widgets', 'Foundations']

export function families(names: readonly string[]): string[] {
  const known = FAMILY_ORDER.filter((f) => names.includes(f))
  return [...known, ...[...new Set(names)].filter((f) => !FAMILY_ORDER.includes(f))]
}

const familySlug = (family: string) => slug(family).replace(/ /g, '-')
const familyId = (family: string) => `family-${familySlug(family)}`

function Picture({ preview }: { readonly preview: Preview | undefined }) {
  if (preview) {
    return (
      <div className={styles.picture} data-fit={preview.fit} inert aria-hidden="true">
        {preview.node}
      </div>
    )
  }
  // Hydration keeps the server's HTML inside an element whose HTML is set, so the picture stays as it was served.
  return <div className={styles.picture} inert aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
}

export function ComponentIndex({ previews }: { readonly previews?: Readonly<Record<string, Preview>> | undefined }) {
  const [query, setQuery] = useState('')
  const words = query.trim()
  const absent = absentFor(words)
  // What each component shown matches by: 5 for what does the job of something Brickyard does not have.
  const found = new Map(
    COMPONENTS.flatMap((c) => {
      const by = words
        ? (match({ name: c.name, aliases: ALIASES[c.name] ?? [], shown: `${WORDS[c.name] ?? ''} ${c.family}` }, words) ?? (absent?.instead.some((i) => i.name === c.name) ? { rank: 5 } : null))
        : { rank: 0 }
      return by ? [[c.name, by] as const] : []
    }),
  )
  const rank = (name: string) => found.get(name)?.rank ?? 9
  const best = (family: string) => Math.min(...COMPONENTS.filter((c) => c.family === family).map((c) => rank(c.name)))
  // The best match first, by family and in it; with nothing typed, the usual order.
  const all = families(COMPONENTS.map((c) => c.family)).sort((a, b) => best(a) - best(b))
  const left = all.filter((f) => COMPONENTS.some((c) => c.family === f && found.has(c.name)))
  return (
    <Container width="page">
      <div className={styles.frame}>
        <div className={styles.side}>
          {left.length ? <OnThisPage label="Families" isQuiet items={left.map((f) => ({ id: familyId(f), label: f }))} testId="components.families" /> : null}
        </div>
        <Stack gap="section">
          <div className={styles.top}>
            <Stack gap="3">
              <PageHeader title="Components" testId="components.header" />
              <Prose>
                <p data-testid="components.version">
                  {COMPONENTS.length} components in Brickyard {latest.version}. Each one's page shows it live, in every state, with its props, keyboard use and test IDs.
                </p>
                <p data-testid="components.recent">
                  A component marked New or Updated last changed in {recent.line.replace('.x', '')}. <a href={recent.href}>See what changed in the changelog</a>.
                </p>
              </Prose>
            </Stack>
            <Stack gap="2">
              <SearchField label="Filter components" value={query} onChange={setQuery} testId="components.filter" />
              <StatusLine message={words && found.size ? `${found.size} of ${COMPONENTS.length} components` : null} messageKey={words} tone="neutral" testId="components.count" />
            </Stack>
          </div>
          {absent && found.size ? (
            <Notice announce title={absent.title} testId="components.absent">
              <AbsentAnswer absent={absent} />
            </Notice>
          ) : null}
          {found.size ? null : (
            <EmptyState announce title={absent?.title ?? `No component matches “${words}”.`} testId="components.none">
              {absent ? <AbsentAnswer absent={absent} /> : 'Try part of a name, such as “field”.'}
            </EmptyState>
          )}
          {all.map((family) => (
            <section key={family} aria-labelledby={familyId(family)} hidden={!left.includes(family)}>
              <Stack gap="4">
                <Prose>
                  <h2 id={familyId(family)}>{family}</h2>
                </Prose>
                <ul className={styles.tiles} data-testid={keyedTid('components.family', familySlug(family))}>
                  {COMPONENTS.filter((c) => c.family === family).sort((a, b) => rank(a.name) - rank(b.name)).map((c) => {
                    const label = recent.labels[c.name]
                    return (
                      <li key={c.name} className={styles.tile} hidden={!found.has(c.name)} data-testid="components.tile">
                        <Picture preview={previews?.[c.name]} />
                        <div className={styles.name}>
                          <Link variant="standalone" href={`/components/${slug(c.name)}/`} testId="components.tile.link">
                            <span>
                              {c.name} <span className="by-visually-hidden">component</span>
                            </span>
                          </Link>
                          {label ? <RecentTag label={label} testId="components.tile.recent" /> : null}
                        </div>
                        <p className={styles.words}>
                          <Md text={`${alsoCalled(found.get(c.name)?.also)}${WORDS[c.name] ?? ''}`} />
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </Stack>
            </section>
          ))}
        </Stack>
      </div>
    </Container>
  )
}

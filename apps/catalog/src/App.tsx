// Brickyard's catalogue: every component in every state, light and dark, phone and desktop width, with its usage
// snippet, its test IDs and its Playwright steps, all read from the generated index.json. Built from Brickyard itself.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { BrickyardProvider, type ColorScheme, type Density } from '@munero/brickyard/BrickyardProvider'
import { THEMES, type ThemeId } from '@munero/brickyard/Theme'
import { KeymapProvider } from '@munero/brickyard/Keymap'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { SearchField } from '@munero/brickyard/SearchField'
import { Select } from '@munero/brickyard/Select'
import { Stack } from '@munero/brickyard/Stack'
import { Tag } from '@munero/brickyard/Tag'
import { keyedTid, tid } from '@munero/brickyard/testing'
import index from '@munero/brickyard/index.json'
import { CopyBlock, Md } from '../../copy'
import { KEYS } from '../../site/src/keys'
import { DEFAULT_LOOK, type Look, lookFrom, PrefsProvider, readSearchKey, storeLook, storeSearchKey } from '../../site/src/prefs'
import { Shell } from '../../site/src/Shell'
import { AgentPage } from './agent'
import { DEMOS } from './demos'
import { DashboardPage, LayoutPage } from './showcase'
import { ShellPage, SitePage } from './sites'
import { EXAMPLE_THEMES } from '../../example-themes'
import { StatePage } from './StatePage'
import { StepsPage } from './steps'
import { STRESS_RTL, StressPage } from './stress'

interface Part {
  readonly part: string | null
  readonly element: string
}
interface Entry {
  readonly name: string
  readonly family: string
  readonly status: 'stable' | 'experimental' | 'deprecated'
  readonly summary: string
  readonly whenToUse: readonly string[]
  readonly whenNot?: readonly { readonly use: string; readonly when: string }[]
  readonly variants?: Record<string, readonly string[]>
  readonly dataState: readonly string[]
  readonly parts: readonly Part[]
  readonly roles: readonly string[]
  readonly playwright: readonly string[]
  readonly example: string
  readonly import: string
  readonly exports?: readonly string[]
}

const ENTRIES = index.components as unknown as readonly Entry[]
const FAMILY_ORDER = ['Foundations', 'Layout', 'Actions', 'Feedback', 'Overlays', 'Content', 'Labels', 'Form controls', 'Navigation', 'Widgets']
const params = new URLSearchParams(window.location.search)
const TEST_MODE = params.has('test')
const INITIAL_SCHEME = (params.get('theme') as ColorScheme | null) ?? 'system'
const INITIAL_WIDTH = params.get('width') === 'phone' ? 'phone' : 'desktop'
const INITIAL_BRAND = ([...THEMES, ...EXAMPLE_THEMES].some((t) => t.id === params.get('brand')) ? params.get('brand') : 'munero') as ThemeId
const INITIAL_DENSITY: Density = params.get('density') === 'compact' ? 'compact' : 'comfortable'
// ?filter=Disclosure opens the components page filtered, so a browser test draws one section, not all of them.
const INITIAL_FILTER = params.get('filter') ?? ''
// Every example of every component drawn at once is some 25,000 elements, slow to load and to press in any browser. So a
// component's examples are drawn when it comes near the window; ?sections=all draws them all, for a check of the whole page.
const DRAW_ALL = params.get('sections') === 'all'
type Page = 'components' | 'layout' | 'dashboard' | 'agent' | 'stress' | 'app' | 'website'
const PAGES: readonly { readonly id: Page; readonly label: string }[] = [
  { id: 'components', label: 'Every state' },
  { id: 'layout', label: 'Layout' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'agent', label: 'Agent' },
  { id: 'stress', label: 'Stress test' },
  { id: 'app', label: 'App page' },
  { id: 'website', label: 'Content site' },
]
/** The examples that are a whole page with a frame of their own: shown in a window, so the site's menu stays. */
const FRAMED: Partial<Record<Page, { readonly src: 'shell' | 'site'; readonly title: string; readonly words: string }>> = {
  app: { src: 'shell', title: 'App page', words: 'A project page in AppShell, with AppBar and AppNav.' },
  website: { src: 'site', title: 'Content site', words: 'The home page of a publication, with AppBar and Container.' },
}
const pageFrom = (search: string): Page => {
  const asked = new URLSearchParams(search).get('page')
  return (PAGES.some((p) => p.id === asked) ? asked : 'components') as Page
}
const INITIAL_PAGE = pageFrom(window.location.search)

/** The catalogue's URL keeps every switch, so a link (or a screenshot run) reproduces the view. */
function urlFor(next: Record<string, string | null>): string {
  const q = new URLSearchParams(window.location.search)
  for (const [k, v] of Object.entries(next)) {
    if (v === null) q.delete(k)
    else q.set(k, v)
  }
  const s = q.toString()
  return `${window.location.pathname}${s ? `?${s}` : ''}`
}

const slug = (name: string) => name.toLowerCase()

/**
 * A test-ID name (a part, or the data-testid it maps to) that may break only after a dot, after a | between
 * alternatives, or at a space: never inside a word, so "root" never shows as "ro/ot", and a long name still fits a
 * phone. Each run between those points is kept whole; a <wbr> after each dot or | is the break.
 */
function IdName({ text }: { readonly text: string }) {
  const tokens = text.match(/[^.| ]+[.|]?|[.|]| +/g) ?? [text]
  return (
    <>
      {tokens.map((t, i) =>
        t.trim() === '' ? (
          ' '
        ) : (
          // Keyed by position: the tokens of a fixed string, always in the same order.
          <span key={i}>
            <span className="nobreak">{t}</span>
            {/[.|]$/.test(t) ? <wbr /> : null}
          </span>
        ),
      )}
    </>
  )
}

/**
 * After the Jump select scrolls to a component, focus goes to that component's heading, so the next Tab starts in it
 * (WCAG 2.4.3), as following a side link does. The select's list hands focus back to its trigger as it closes, so the
 * move waits until the list has gone and that has been done, two frames later. The wait is in time, not in frames: a slow
 * page draws few of them.
 */
function jumpTo(id: string): void {
  const heading = document.getElementById(`${id}-h`)
  if (!heading) return
  heading.tabIndex = -1
  const until = performance.now() + 4000
  let framesSince = 0
  const move = () => {
    framesSince = document.querySelector('[role="listbox"]') ? 0 : framesSince + 1
    if (framesSince <= 2 && performance.now() < until) {
      requestAnimationFrame(move)
      return
    }
    heading.focus({ preventScroll: true })
  }
  requestAnimationFrame(move)
}

/** How far outside the window a component's examples are drawn, so scrolling and Tab meet them ready. */
const NEAR = '1200px 0px'

/**
 * Whether the element has come near the window; once it has, it stays so. Examples drawn above the window are taller or
 * shorter than the room kept for them: the browser holds the page still (scroll anchoring), and where it has none
 * (Safari) the page is scrolled by the difference.
 */
function useNear(always: boolean) {
  const [near, setNear] = useState(false)
  const section = useRef<HTMLElement>(null)
  const above = useRef<number | null>(null)
  const drawn = always || near
  useEffect(() => {
    const el = section.current
    if (!el || drawn) return undefined
    const io = new IntersectionObserver(
      (seen) => {
        if (!seen.at(-1)?.isIntersecting) return
        // Measured and drawn in one step: a jump between the two would leave the page off by the change in height.
        const box = el.getBoundingClientRect()
        above.current = box.bottom <= 0 ? box.height : null
        flushSync(() => setNear(true))
      },
      { rootMargin: NEAR },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [drawn])
  useLayoutEffect(() => {
    const before = above.current
    above.current = null
    if (!near || before === null || !section.current || CSS.supports('overflow-anchor', 'auto')) return
    window.scrollBy({ top: section.current.getBoundingClientRect().height - before, behavior: 'instant' })
  }, [near])
  return { section, drawn }
}

/** `draw`: the examples are wanted now, wherever the section is. */
function Section({ entry, width, draw }: { readonly entry: Entry; readonly width: 'phone' | 'desktop'; readonly draw: boolean }) {
  const { section, drawn } = useNear(draw)
  const id = slug(entry.name)
  const sectionTestId = keyedTid('catalog', id)
  const demos = DEMOS[entry.name] ?? []
  const importLine = `import { ${(entry.exports ?? [entry.name]).join(', ')} } from '${entry.import}'`
  return (
    <section ref={section} id={id} className="component" aria-labelledby={`${id}-h`} data-testid={sectionTestId}>
      <header className="component-head">
        <div className="component-title">
          <h2 id={`${id}-h`}>
            <a href={`/components/${id}/`}>{entry.name}</a>
          </h2>
          <Tag>{entry.family.toLowerCase()}</Tag>
          {entry.status === 'stable' ? null : <Tag tone={entry.status === 'deprecated' ? 'danger' : 'warning'}>{entry.status}</Tag>}

        </div>
        <p className="lede">
          <Md text={entry.summary} />
        </p>
        <div className="when">
          <div>
            <h3>Use it for</h3>
            <ul>
              {entry.whenToUse.map((w) => (
                <li key={w}>
                  <Md text={w} />
                </li>
              ))}
            </ul>
          </div>
          {entry.whenNot?.length ? (
            <div>
              <h3>Use something else when</h3>
              <ul>
                {entry.whenNot.map((w) => (
                  <li key={w.use + w.when}>
                    <Md text={w.when} /> → <strong>{w.use}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </header>

      {drawn ? (
        <>
          <div className={`stage stage-${width}`} data-testid={tid(sectionTestId, 'stage')}>
            <div className="stage-inner">
              {demos.map((d) => (
                <figure key={d.state} className={d.wide ? 'cell wide' : 'cell'}>
                  <figcaption>{d.state}</figcaption>
                  <div className="cell-body">{d.node}</div>
                </figure>
              ))}
            </div>
          </div>

          <div className="details">
            <CopyBlock label="Usage" text={`${importLine}\n\n${entry.example}`} testId={tid(sectionTestId, 'usage')} />
            <div className="facts">
              <div>
                <h3>Test IDs</h3>
                <table className="ids" role="table">
                  <caption className="by-visually-hidden">{entry.name} test IDs</caption>
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">Part</th>
                      <th scope="col" role="columnheader">data-testid</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {entry.parts.map((p) => (
                      <tr key={p.part ?? 'root'} role="row">
                        <th scope="row" role="rowheader">
                          <IdName text={p.part ?? 'root'} />
                        </th>
                        <td role="cell">
                          <code>
                            <IdName text={p.part ? `\${testId}.${p.part}` : 'testId'} />
                          </code>
                          <span className="el">
                            <Md text={p.element} />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3>data-state</h3>
                <div className="chips">
                  {entry.dataState.map((s) => (
                    <Tag key={s}>{s}</Tag>
                  ))}
                </div>
                {entry.variants && Object.keys(entry.variants).length ? (
                  <>
                    <h3>Variants</h3>
                    <dl className="variants">
                      {Object.entries(entry.variants).map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v.join(' · ')}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : null}
                {entry.roles.length ? (
                  <>
                    <h3>Roles</h3>
                    <p className="roles">{entry.roles.join(', ')}</p>
                  </>
                ) : null}
              </div>
            </div>
            <CopyBlock label="Playwright steps" text={entry.playwright.join('\n')} testId={tid(sectionTestId, 'playwright')} />
          </div>
        </>
      ) : (
        <div className="not-drawn" />
      )}
    </section>
  )
}

/**
 * One catalogue state alone (?state=<slug>&n=<index>: the frame a component page on the site shows it in), the
 * catalogue, or one of its two full pages without the catalogue around it (?page=shell: an app in AppShell;
 * ?page=site: a content site), or the page a component's published steps run on (?steps=<name>). Chosen here, before any hook, so each page's component calls its hooks every render in
 * the same order (React's rules of hooks; the catalogue once returned these pages early, between its hooks).
 */
export function App() {
  if (params.has('state')) {
    return (
      <BrickyardProvider themes={EXAMPLE_THEMES} theme={INITIAL_BRAND} colorScheme={INITIAL_SCHEME} density={INITIAL_DENSITY} testMode={TEST_MODE}>
        <StatePage slug={params.get('state')} n={params.get('n')} />
      </BrickyardProvider>
    )
  }
  const steps = params.get('steps')
  if (steps !== null) return <StepsPage name={steps} colorScheme={INITIAL_SCHEME} />
  const full = params.get('page')
  if (full === 'shell' || full === 'site') return <FullPage page={full} />
  return <Catalogue />
}

/**
 * Each view has its own document title, so the browser's history, tabs and bookmarks can tell them apart (index.html
 * holds the components page's title, the one a crawler or a no-script visit sees).
 */
const TITLES: Record<Page | 'shell' | 'site', string> = {
  components: 'Brickyard · catalogue',
  layout: 'Brickyard · layout',
  dashboard: 'Brickyard · dashboard',
  agent: 'Brickyard · an agent under control',
  stress: 'Brickyard · stress test',
  app: 'Brickyard · app page',
  website: 'Brickyard · content site',
  shell: 'Brickyard · example app page',
  site: 'Brickyard · example content site',
}

/** An app or a site page on its own, in the look the URL asks for, or the one picked on the site. */
function FullPage({ page }: { readonly page: 'shell' | 'site' }) {
  const [look] = useState(() => lookFrom(window.location.search))
  useEffect(() => {
    document.title = TITLES[page]
  }, [page])
  return (
    <BrickyardProvider themes={EXAMPLE_THEMES} theme={look.brand} colorScheme={look.scheme} density={INITIAL_DENSITY} testMode={TEST_MODE}>
      {page === 'site' ? <SitePage /> : <ShellPage />}
    </BrickyardProvider>
  )
}

/** One of the whole-page examples, in the look the catalogue has now. */
function Framed({ page, look, density }: { readonly page: Page; readonly look: Look; readonly density: Density }) {
  const example = FRAMED[page]
  if (!example) return null
  const src = `?${new URLSearchParams({ page: example.src, brand: look.brand, theme: look.scheme, density }).toString()}`
  return (
    <Stack gap="4">
      <PageHeader title={example.title} />
      <Prose>
        <p>
          {example.words} <a href={src}>Open it on its own</a>.
        </p>
      </Prose>
      <iframe className="framed" src={src} title={`${example.title}, an example`} data-testid="catalog.framed" />
    </Stack>
  )
}

function Catalogue() {
  const [look, setLookState] = useState<Look>(() => lookFrom(window.location.search))
  const [searchKey, setSearchKeyState] = useState(readSearchKey)
  const [width, setWidth] = useState<'phone' | 'desktop'>(INITIAL_WIDTH)
  const [density, setDensity] = useState<Density>(INITIAL_DENSITY)
  const [page, setPage] = useState<Page>(INITIAL_PAGE)
  const remember = (next: Record<string, string | null>) => history.replaceState(null, '', urlFor(next))
  // Kept for the next page of the site, and in the address, so a link shows the same look.
  const setLook = (next: Look) => {
    setLookState(next)
    storeLook(next)
    remember({ brand: next.brand === DEFAULT_LOOK.brand ? null : next.brand, theme: next.scheme === 'system' ? null : next.scheme })
  }
  const setSearchKey = (on: boolean) => {
    setSearchKeyState(on)
    storeSearchKey(on)
  }
  const [query, setQuery] = useState(INITIAL_FILTER)
  // The component the address or the Jump select names: drawn at once, so the next Tab lands in it.
  const [asked, setAsked] = useState(() => window.location.hash.slice(1))
  useEffect(() => {
    const follow = () => setAsked(window.location.hash.slice(1))
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const shown = ENTRIES.filter((e) => !q || `${e.name} ${e.summary} ${e.family}`.toLowerCase().includes(q))
    return FAMILY_ORDER.map((family) => ({ family, entries: shown.filter((e) => e.family === family) })).filter((g) => g.entries.length)
  }, [query])
  const count = groups.reduce((n, g) => n + g.entries.length, 0)
  // A view change the user asked for (a page link, Back or Forward) moves focus to the new view's main, so a keyboard
  // or screen-reader user starts at its top and hears the new view (WCAG 2.4.3); the first render takes no focus.
  const arrived = useRef(false)
  const shown = useRef(page)
  shown.current = page
  useEffect(() => {
    document.title = TITLES[page]
    if (!arrived.current) return
    arrived.current = false
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [page])
  // Back and Forward bring back the view the URL names (the page links push a history entry each).
  useEffect(() => {
    const restore = () => {
      const next = pageFrom(window.location.search)
      if (next === shown.current) return // Back between two #fragments of one view: the browser handles it
      arrived.current = true
      setPage(next)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  return (
    <BrickyardProvider themes={EXAMPLE_THEMES} theme={look.brand} colorScheme={look.scheme} density={density} testMode={TEST_MODE} locale={page === 'stress' && STRESS_RTL ? 'ar' : undefined}>
      <PrefsProvider value={{ look, setLook, searchKey, setSearchKey }}>
      <KeymapProvider bindings={KEYS}>
      <Shell current="components">
      <div className="switches">
      <nav className="pages" aria-label="Catalogue pages" data-testid="catalog.pages">
        <ul>
          {PAGES.map((p) => (
            <li key={p.id}>
              <a
                href={urlFor({ page: p.id === 'components' ? null : p.id })}
                aria-current={page === p.id ? 'page' : undefined}
                data-testid={keyedTid('catalog.pages', p.id)}
                onClick={(e) => {
                  e.preventDefault()
                  if (p.id !== page) arrived.current = true
                  setPage(p.id)
                  history.pushState(null, '', urlFor({ page: p.id === 'components' ? null : p.id }))
                  window.scrollTo(0, 0)
                }}
              >
                {p.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
        <div className="controls">
          <RadioGroup
            label="Density"
            labelVisibility="hidden"
            variant="segmented"
            value={density}
            onChange={(v) => {
              setDensity(v)
              remember({ density: v === 'compact' ? 'compact' : null })
            }}
            options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
            testId="catalog.density"
          />
          {page === 'components' ? (
            <RadioGroup label="Stage width" labelVisibility="hidden" variant="segmented" value={width} onChange={setWidth} options={[{ value: 'phone', label: 'Phone 390' }, { value: 'desktop', label: 'Desktop' }]} testId="catalog.width" />
          ) : null}
        </div>
      </div>
      {FRAMED[page] ? (
        <div id="main" className="showcase" tabIndex={-1}>
          <div className="intro">
            <Framed page={page} look={look} density={density} />
          </div>
        </div>
      ) : page === 'layout' ? (
        <div id="main" className="showcase" tabIndex={-1}>
          <LayoutPage />
        </div>
      ) : page === 'dashboard' ? (
        <div id="main" className="showcase" tabIndex={-1}>
          <DashboardPage testMode={TEST_MODE} />
        </div>
      ) : page === 'agent' ? (
        <div id="main" className="showcase" tabIndex={-1}>
          <AgentPage />
        </div>
      ) : page === 'stress' ? (
        <div id="main" className="showcase" tabIndex={-1}>
          <StressPage />
        </div>
      ) : (
      <>
      <div className="intro">
        <PageHeader title="Catalogue" />
        <Prose>
          <p>Every state of the {ENTRIES.length} components, live. A component's name leads to its props, keyboard and tests.</p>
        </Prose>
      </div>

      <div className="layout">
        <nav className="side" aria-label="Components" tabIndex={-1}>
          <SearchField
            label="Filter components"
            placeholder="Button, form, overlay…"
            value={query}
            onChange={(q) => {
              setQuery(q)
              remember({ filter: q === '' ? null : q })
            }}
            testId="catalog.filter"
          />
          <p className="count" aria-live="polite">
            {count} of {ENTRIES.length} shown
          </p>
          {groups.map((g) => (
            <div key={g.family} className="side-group">
              <h2>{g.family}</h2>
              <ul>
                {g.entries.map((e) => (
                  <li key={e.name}>
                    <a href={`#${slug(e.name)}`}>{e.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <nav className="jump" aria-label="Jump to a component">
          <Select
            label="Jump to a component"
            options={ENTRIES.map((e) => ({ id: slug(e.name), label: e.name }))}
            onChange={(id) => {
              setAsked(id)
              document.getElementById(id)?.scrollIntoView({ block: 'start' })
              history.replaceState(null, '', `#${id}`)
              jumpTo(id)
            }}
            testId="catalog.jump"
          />
        </nav>
        <div id="main" className="main" tabIndex={-1}>
          {groups.length === 0 ? <p className="none">No component matches “{query}”.</p> : null}
          {groups.map((g) => (
            <div key={g.family} className="family">
              <h2 className="family-h">{g.family}</h2>
              {g.entries.map((e) => (
                <Section key={e.name} entry={e} width={width} draw={DRAW_ALL || asked === slug(e.name) || (query !== '' && query === INITIAL_FILTER)} />
              ))}
            </div>
          ))}
        </div>
      </div>
      </>
      )}
      </Shell>
      </KeymapProvider>
      </PrefsProvider>
    </BrickyardProvider>
  )
}

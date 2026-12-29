// The frame of every page, the front page and the catalogue (apps/catalog) included: AppShell's skip link first, then
// the bar (the mark, the name as the home link, the site's menu, Search and Theme), main, and the footer inside main.
// The menu is in the bar from 600 px and a tab bar below it; Shell.module.css draws one of the two. A page may have one
// column beside it (SidePage.tsx), never a second menu.
import type { ReactNode } from 'react'
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { Cluster } from '@munero/brickyard/Cluster'
import { Container } from '@munero/brickyard/Container'
import { Icon } from '@munero/brickyard/Icon'
import { Link } from '@munero/brickyard/Link'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import styles from './Shell.module.css'
import { SiteActions } from './SiteActions'

/** The menu's sections; a page outside them (the front page, not found) marks none. */
export type NavId = 'start' | 'components' | 'examples' | 'docs'

/** Three bricks in the theme's ink and accent, so the mark follows the theme and the scheme. Decorative: the name says it. */
export function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="2" y="6" width="13" height="9" rx="2" fill="var(--ink)" />
      <rect x="17" y="6" width="13" height="9" rx="2" fill="var(--accent)" />
      <rect x="9" y="17" width="14" height="9" rx="2" fill="var(--ink)" />
    </svg>
  )
}

/** Every page but the front page is in one of these, and marks it. No Home item: the name in the bar goes home. */
export const NAV: readonly { readonly id: NavId; readonly label: string; readonly href: string; readonly icon: ReactNode }[] = [
  { id: 'start', label: 'Get started', href: '/start/', icon: <Icon name="code" /> },
  { id: 'components', label: 'Components', href: '/components/', icon: <Icon name="grid" /> },
  { id: 'examples', label: 'Examples', href: '/examples/', icon: <Icon name="desktop" /> },
  { id: 'docs', label: 'Docs', href: '/docs/', icon: <Icon name="book" /> },
]

const FOOTER = [
  ['Accessibility', '/accessibility/'],
  ['Changelog', '/changelog/'],
  ['Contributing', '/docs/contributing/'],
] as const

const LEGAL = [
  ['Privacy Policy', 'https://munero.co.uk/privacy/'],
  ['Terms of Service', 'https://munero.co.uk/terms/'],
] as const

/** Links side by side with space between them, wrapping between names and never inside one. */
function FooterLinks({ links }: { readonly links: readonly (readonly [label: string, href: string])[] }) {
  return (
    <div className={styles.links}>
      {links.map(([label, href]) => (
        <Link key={href} href={href} variant="standalone">
          {label}
        </Link>
      ))}
    </div>
  )
}

function Footer() {
  return (
    <Container width="page">
      <div className={styles.footer}>
        <FooterLinks links={FOOTER} />
        <div>
          <Prose>
            <p>
              Brickyard is a <a href="https://munero.co.uk">Munero</a> project. © 2026 Munero Limited.
            </p>
          </Prose>
          <FooterLinks links={LEGAL} />
        </div>
      </div>
    </Container>
  )
}

export function Shell({
  current,
  isFront = false,
  children,
}: {
  readonly current: NavId | undefined
  /** The front page: its sections run the full width of the window, and the last one ends on a surface of its own. */
  readonly isFront?: boolean
  readonly children: ReactNode
}) {
  return (
    <div className={styles.frame} data-front={isFront || undefined}>
      <AppShell
        skipLabel="Skip to content"
        header={
          <AppBar name="Brickyard" logo={<Mark />} homeHref="/" width="page" actions={<SiteActions />} testId="site.bar">
            <nav aria-label="Site" className={styles.menu} data-testid="site.links">
              <Cluster gap="none" align="center">
                {NAV.map((item) => (
                  <Link key={item.id} href={item.href} variant="standalone" {...(item.id === current ? { 'aria-current': 'page' as const } : {})}>
                    {item.label}
                  </Link>
                ))}
              </Cluster>
            </nav>
          </AppBar>
        }
        nav={<AppNav items={NAV} currentId={current} label="Site" layout="tabbar" testId="site.nav" />}
        testId="site.shell"
      >
        {isFront ? (
          <>
            {children}
            <div className={styles.end}>
              <Footer />
            </div>
          </>
        ) : (
          <Stack gap="section">
            {/* Blocks of their own: as an item of the Stack's column a Container would shrink to its text. */}
            <div>{children}</div>
            <div>
              <Footer />
            </div>
          </Stack>
        )}
      </AppShell>
    </div>
  )
}

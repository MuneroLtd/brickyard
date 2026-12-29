// "On this page": a page's own sections as in-page links, in a nav named apart from the site navigation ("Site") and a
// side list, so a screen-reader user's landmark list tells them apart (WAI-ARIA APG, Landmark Regions: a repeated
// landmark role needs its own label; WCAG 1.3.1, 2.4.5, G64 a table of contents). Its visible heading is the same words
// as its name. Standalone links, 44 px tall (2.5.5). The component pages and the docs pages share it.
import { Link } from '@munero/brickyard/Link'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import quiet from './pages/DocLayout.module.css'

export interface PageSection {
  /** The section heading's id. */
  readonly id: string
  readonly label: string
}

export function OnThisPage({
  items,
  label = 'On this page',
  isQuiet = false,
  hasHeading = true,
  testId = 'page.toc',
}: {
  readonly items: readonly PageSection[]
  readonly label?: string
  /** In a column beside the page: a small heading, and links underlined on hover and focus only (DocLayout.module.css). */
  readonly isQuiet?: boolean
  /** Whether its name is also shown; off where something round it already says it. */
  readonly hasHeading?: boolean
  readonly testId?: string
}) {
  return (
    <nav aria-label={label} data-testid={testId} className={isQuiet ? quiet.quiet : undefined}>
      <Stack gap={isQuiet ? 'none' : '2'}>
        {!hasHeading ? null : isQuiet ? (
          <p className={quiet.quietHeading}>{label}</p>
        ) : (
          <Prose>
            <h2>{label}</h2>
          </Prose>
        )}
        <Stack as="ul" gap="none">
          {items.map((item) => (
            <li key={item.id}>
              <Link variant="standalone" href={`#${item.id}`} testId={`${testId}.link`}>
                {item.label}
              </Link>
            </li>
          ))}
        </Stack>
      </Stack>
    </nav>
  )
}

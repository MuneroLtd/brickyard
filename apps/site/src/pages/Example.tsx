// One example (/examples/<id>/): its name, what it shows, the components in it, and the screen itself, live. A screen with
// a frame of its own is in a window, with a link that opens it alone.
import type { ReactNode } from 'react'
import { Link } from '@munero/brickyard/Link'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import { EXAMPLES, type ExampleEntry, examplePath } from '../examples'
import { slug } from '../routes'
import { SideList } from './DocLayout'
import styles from './Example.module.css'
import { SidePage } from './SidePage'

const ITEMS = EXAMPLES.map((e) => ({ id: e.id, label: e.label, href: examplePath(e.id) }))

/** The section's pages, beside each of them. */
export function ExamplesSide({ current }: { readonly current?: string }) {
  return <SideList label="Examples" items={ITEMS} {...(current ? { current } : {})} isQuiet testId="example.side" />
}

export function Example({ example, children }: { readonly example: ExampleEntry; readonly children?: ReactNode }) {
  const src = example.frame ? `/catalogue/?page=${example.frame}` : undefined
  return (
    <SidePage side={<ExamplesSide current={example.id} />} testId="example.layout">
      <Stack gap="section">
        <Stack gap="4">
          <PageHeader title={example.label} back={{ href: '/examples/', label: 'Examples' }} testId="example.header" />
          <Prose size="lg">
            <p>
              {example.about}
              {src ? (
                <>
                  {' '}
                  <a href={src}>Open it on its own</a>.
                </>
              ) : null}
            </p>
          </Prose>
          <nav aria-label="Components in this example" className={styles.uses} data-testid="example.uses">
            {example.uses.map((name) => (
              <Link key={name} variant="standalone" href={`/components/${slug(name)}/`} testId="example.uses.link">
                <span>
                  {name} <span className="by-visually-hidden">component</span>
                </span>
              </Link>
            ))}
          </nav>
        </Stack>
        {src ? <iframe className={styles.frame} src={src} title={`${example.label}, an example`} data-testid="example.frame" /> : children}
      </Stack>
    </SidePage>
  )
}

// A headed code block with a Copy button: the component page's Usage, the Install section on Home and the install and
// example steps on Get started. The button sits on the heading's line, the code scrolls sideways in Prose's pre, and a
// StatusLine (a polite live region, WCAG 2.2 4.1.3) says whether the copy worked; when the browser refuses the write
// it says so and asks the reader to select the code. One clipboard helper for both apps: copyText from apps/copy.tsx.
import type { ReactNode } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Cluster } from '@munero/brickyard/Cluster'
import { Icon } from '@munero/brickyard/Icon'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { tid } from '@munero/brickyard/testing'
import styles from './CopyCode.module.css'
import { useCopy } from './useCopy'

export interface CopyCodeProps {
  /** The heading's id, which the section is labelled by and an on-page link can target. */
  readonly id: string
  readonly title: string
  /** The code as it is shown and copied. */
  readonly text: string
  /** What the code is, as "the usage": the button is named "Copy the usage" and a copy says "Copied the usage." */
  readonly what: string
  /** Prose size for the heading, to match the page around it. */
  readonly size?: 'md' | 'lg'
  readonly className?: string | undefined
  /** What follows the code inside the section, such as a paragraph on what it needs. */
  readonly children?: ReactNode
  /** Root test ID; the button is `<testId>.copy` and the status line `<testId>.status`. */
  readonly testId: string
}

export function CopyCode({ id, title, text, what, size = 'md', className, children, testId }: CopyCodeProps) {
  const { copy, message, messageKey } = useCopy(text, what)
  return (
    <section aria-labelledby={id} className={className ? `${styles.block} ${className}` : styles.block} data-testid={testId}>
      <Stack gap="2">
        <Cluster justify="between" align="center">
          <Prose size={size}>
            <h2 id={id}>{title}</h2>
          </Prose>
          <Button
            size="sm"
            variant="quiet"
            icon={<Icon name="copy" size="xs" />}
            onPress={copy}
            aria-label={`Copy ${what}`}
            testId={tid(testId, 'copy')}
          >
            Copy
          </Button>
        </Cluster>
        <Prose>
          <pre role="group" tabIndex={0} aria-label={title}>
            <code>{text}</code>
          </pre>
        </Prose>
        {children}
        <StatusLine message={message} messageKey={messageKey} tone="neutral" testId={tid(testId, 'status')} />
      </Stack>
    </section>
  )
}

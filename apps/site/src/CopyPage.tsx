// "Copy page" on a component or doc page: puts the page's markdown twin, the exact text the site serves at
// <route>index.md, on the clipboard, and says what happened in a StatusLine, a polite live region (WCAG 2.2 4.1.3
// Status messages). When the browser refuses the write (Clipboard.writeText rejects: no permission, no focus), the
// line says so and points at the twin, so the failure is seen as well as announced. One clipboard helper for both apps:
// copyText from apps/copy.tsx.
import { useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Icon } from '@munero/brickyard/Icon'
import { Link } from '@munero/brickyard/Link'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { tid } from '@munero/brickyard/testing'
import { copyText } from '../../copy'

export const COPIED = 'Copied the page as markdown.'
export const REFUSED = 'The browser did not allow copying: open the page as markdown and copy it from there.'

export function CopyPage({ text, href, testId }: { readonly text: string; readonly href: string; readonly testId: string }) {
  const [copied, setCopied] = useState<{ readonly n: number; readonly ok: boolean }>({ n: 0, ok: true })
  return (
    <Stack gap="1" align="end">
      <Button
        size="sm"
        icon={<Icon name="copy" size="xs" />}
        onPress={() => {
          copyText(text).then(
            () => setCopied((c) => ({ n: c.n + 1, ok: true })),
            () => setCopied((c) => ({ n: c.n + 1, ok: false })),
          )
        }}
        testId={tid(testId, 'button')}
      >
        Copy page
      </Button>
      <StatusLine message={copied.n === 0 ? null : copied.ok ? COPIED : REFUSED} messageKey={copied.n} tone="neutral" testId={tid(testId, 'status')} />
      {copied.n > 0 && !copied.ok ? (
        <Link href={href} testId={tid(testId, 'markdown')}>
          The page as markdown
        </Link>
      ) : null}
    </Stack>
  )
}

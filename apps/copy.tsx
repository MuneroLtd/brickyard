// Shared by the catalogue and the site, so both have one clipboard helper: code spans in meta text (Md), copyText (the
// site's "Copy page" and usage copy, the catalogue's copy blocks), and the catalogue's copyable code block with its status line.
import { useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Icon } from '@munero/brickyard/Icon'
import { tid } from '@munero/brickyard/testing'

/** Meta text marks code with backticks; show those spans as code. */
export function Md({ text }: { readonly text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part))}
    </>
  )
}

/** Puts text on the clipboard (through a hidden textarea where the Clipboard API is missing); rejects when refused. */
export function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
  const area = document.createElement('textarea')
  area.value = text
  document.body.append(area)
  area.select()
  document.execCommand('copy')
  area.remove()
  return Promise.resolve()
}

export function CopyBlock({ label, text, testId }: { readonly label: string; readonly text: string; readonly testId?: string | undefined }) {
  const [count, setCount] = useState(0)
  return (
    <div className="copy">
      <div className="copy-head">
        <span className="copy-label">{label}</span>
        <Button
          size="sm"
          variant="quiet"
          icon={<Icon name="copy" size="xs" />}
          testId={tid(testId, 'copy')}
          onPress={() => {
            void copyText(text).then(() => setCount((n) => n + 1))
          }}
        >
          Copy
        </Button>
      </div>
      <pre className="code" tabIndex={0} role="group" aria-label={label}>
        <code>{text}</code>
      </pre>
      <StatusLine message={count ? `Copied the ${label.toLowerCase()}.` : null} messageKey={count} tone="neutral" />
    </div>
  )
}

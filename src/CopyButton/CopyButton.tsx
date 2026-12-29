'use client'
// CopyButton: puts a text on the clipboard and says whether it worked, in words beside the button. The words stay until
// focus leaves the button, never on a timer (WCAG 2.2.3); where the browser gave a pressed button no focus, until the
// pointer leaves. A press elsewhere takes focus while it is still down: the words go when it is over, or the page would
// move under the pointer and the press would miss. The value is handed to the clipboard and to nothing else: it is in no attribute, id, message or log.
import { useEffect, useRef, useState } from 'react'
import type { TestIdProps } from '../utils'
import { CopyButtonView, type CopyResult } from './CopyButtonView'

export type CopyButtonVariant = 'secondary' | 'quiet'

export interface CopyButtonProps extends TestIdProps {
  /** The text a press copies. It goes to the clipboard only, never into the page. */
  readonly value: string
  /** What the button does, naming what is copied: "Copy trace id". The accessible name, also when only the icon shows. */
  readonly label: string
  /** Show the label beside the icon. @default false */
  readonly showLabel?: boolean
  /** What it says once the text is on the clipboard. @default Copied */
  readonly copiedText?: string
  /**
   * What it says when the browser refuses: that nothing was copied, and what to do instead.
   * @default Not copied. Select the text and copy it.
   */
  readonly failedText?: string
  /** quiet: a light edge, beside a value or in a row. secondary: outlined, on its own. @default quiet */
  readonly variant?: CopyButtonVariant
  /** Called each time the text has been copied. Not called when the browser refuses. */
  readonly onCopy?: () => void
}

/** Whether the text reached the clipboard. The reason for a refusal is dropped: it could only repeat the message. */
async function write(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function CopyButton({ value, label, showLabel = false, copiedText = 'Copied', failedText = 'Not copied. Select the text and copy it.', variant = 'quiet', onCopy, testId }: CopyButtonProps) {
  const [result, setResult] = useState<CopyResult | null>(null)
  const presses = useRef(0)
  const pointerIsDown = useRef(false)
  const hasLeft = useRef(false)
  const isShown = result !== null
  useEffect(() => {
    if (!isShown) return undefined
    let afterClick: ReturnType<typeof setTimeout> | undefined
    const down = () => {
      pointerIsDown.current = true
    }
    const up = () => {
      pointerIsDown.current = false
      // The click comes after the release, in the same task.
      if (hasLeft.current) afterClick = setTimeout(() => setResult(null))
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up, true)
    document.addEventListener('pointercancel', up, true)
    return () => {
      clearTimeout(afterClick)
      pointerIsDown.current = false
      hasLeft.current = false
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up, true)
      document.removeEventListener('pointercancel', up, true)
    }
  }, [isShown])
  const leave = () => {
    if (pointerIsDown.current) hasLeft.current = true
    else setResult(null)
  }
  const copy = async () => {
    presses.current += 1
    const n = presses.current
    const ok = await write(value)
    // A later press has its own answer.
    if (n === presses.current) setResult({ n, ok })
    if (ok) onCopy?.()
  }
  return (
    <CopyButtonView
      label={label}
      showLabel={showLabel}
      variant={variant}
      result={result}
      copiedText={copiedText}
      failedText={failedText}
      onPress={() => void copy()}
      onLeave={leave}
      testId={testId}
    />
  )
}

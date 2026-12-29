// Copying a block of code and saying whether it worked: what every Copy button on the site does (CopyCode.tsx and the
// front page's install command). The words are for a StatusLine, a polite live region (WCAG 2.2 4.1.3).
import { useState } from 'react'
import { copyText } from '../../copy'

export const REFUSED = 'The browser did not allow copying: select the code and copy it.'

/** `what` is what the code is, as "the usage": a copy says "Copied the usage." */
export function useCopy(text: string, what: string) {
  const [result, setResult] = useState<{ readonly n: number; readonly ok: boolean }>({ n: 0, ok: true })
  const done = (ok: boolean) => setResult((was) => ({ n: was.n + 1, ok }))
  return {
    copy: () => {
      copyText(text).then(
        () => done(true),
        () => done(false),
      )
    },
    message: result.n === 0 ? null : result.ok ? `Copied ${what}.` : REFUSED,
    messageKey: result.n,
  }
}

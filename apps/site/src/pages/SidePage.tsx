// A page with one column beside it, from 840 px: the pages of its section, then its own contents. Below 840 px the
// column goes, and a page that needs its contents folds them under its heading (FoldedContents). The component pages keep
// the same places with rules of their own (ComponentPage.module.css, ComponentIndex.module.css).
import { type ReactNode, useState } from 'react'
import { Container } from '@munero/brickyard/Container'
import { Disclosure } from '@munero/brickyard/Disclosure'
import { OnThisPage, type PageSection } from '../OnThisPage'
import styles from './SidePage.module.css'

export function SidePage({ side, children, testId }: { readonly side: ReactNode; readonly children: ReactNode; readonly testId: string }) {
  return (
    <Container width="page">
      <div className={styles.frame} data-testid={testId}>
        <div className={styles.side} data-testid={`${testId}.side`}>
          {side}
        </div>
        <div className={styles.main}>{children}</div>
      </div>
    </Container>
  )
}

export function FoldedContents({ items, testId }: { readonly items: readonly PageSection[]; readonly testId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={styles.folded} onClick={(e) => (e.target instanceof Element && e.target.closest('a') ? setOpen(false) : undefined)}>
      <Disclosure title="On this page" headingLevel={2} isExpanded={open} onExpandedChange={setOpen} testId={testId}>
        <OnThisPage items={items} isQuiet hasHeading={false} testId={`${testId}.list`} />
      </Disclosure>
    </div>
  )
}

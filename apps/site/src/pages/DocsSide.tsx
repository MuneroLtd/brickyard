// The column beside every page of the Docs section: the section's pages first, so the list stays in one place from page to
// page, then the page's own contents.
import type { ReactNode } from 'react'
import { DOC_PAGES } from '../docs-list'
import { SideList } from './DocLayout'

/** The link to the docs index, for the header of a page whose column is folded away (SidePage.module.css). */
export const DOCS_BACK = { href: '/docs/', label: 'Docs' } as const

export function DocsSide({ current, children }: { readonly current?: string; readonly children?: ReactNode }) {
  return (
    <>
      <SideList label="Docs" items={DOC_PAGES} {...(current ? { current } : {})} isQuiet testId="doc.side" />
      {children}
    </>
  )
}

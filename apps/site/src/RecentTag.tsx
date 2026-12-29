// The New or Updated label: a Brickyard Tag chip in words, one tone for each word wherever it shows (the
// component index rows, the side-list links, each release's summary on /changelog/). Never a link or a button, never
// colour alone (design-system.service.gov.uk/components/tag/; WCAG 1.4.1). The labels come from the build
// (virtual:brickyard/recent-labels and virtual:brickyard/release-summaries), never from the changelog in the browser.
import { Tag } from '@munero/brickyard/Tag'

export type RecentLabel = 'new' | 'updated'

const WORDS: Record<RecentLabel, string> = { new: 'New', updated: 'Updated' }

export function RecentTag({ label, testId }: { readonly label: RecentLabel; readonly testId?: string }) {
  return (
    <Tag tone={label === 'new' ? 'success' : 'info'} testId={testId}>
      {WORDS[label]}
    </Tag>
  )
}

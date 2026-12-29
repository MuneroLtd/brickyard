// CopyButton in each catalogue state, rendered under one root testId: the component index (index.json) measures them. The
// states after a press are drawn with their result, since a page cannot fill the clipboard before anyone presses.
import type { CatalogueEntry } from '../component-index'
import { CopyButton } from './CopyButton'
import { CopyButtonView } from './CopyButtonView'

const WORDS = { copiedText: 'Copied', failedText: 'Not copied. Select the text and copy it.' } as const

export const states: CatalogueEntry['states'] = [
  { name: 'the icon alone', render: ({ testId }) => <CopyButton value="7f2a9c1e4b5d" label="Copy trace id" testId={testId} /> },
  { name: 'with its label', render: ({ testId }) => <CopyButton value="npm run build" label="Copy command" showLabel variant="secondary" testId={testId} /> },
  { name: 'copied', render: ({ testId }) => <CopyButtonView label="Copy trace id" showLabel={false} variant="quiet" result={{ n: 1, ok: true }} {...WORDS} testId={testId} /> },
  { name: 'copied, with its label', render: ({ testId }) => <CopyButtonView label="Copy command" showLabel variant="secondary" result={{ n: 1, ok: true }} {...WORDS} testId={testId} /> },
  { name: 'refused by the browser', render: ({ testId }) => <CopyButtonView label="Copy trace id" showLabel={false} variant="quiet" result={{ n: 1, ok: false }} {...WORDS} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <CopyButton value="npm run build" label="Copy command" showLabel testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <CopyButtonView label="Copy trace id" showLabel={false} variant="secondary" result={{ n: 1, ok: true }} {...WORDS} testId={undefined} />,
}

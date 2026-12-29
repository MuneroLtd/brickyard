// IconButton in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Icon } from '../Icon/Icon'
import { IconButton } from './IconButton'

export const states: CatalogueEntry['states'] = [
  { name: 'idle', render: ({ testId }) => <IconButton label="Close" icon={<Icon name="close" />} testId={testId} /> },
  { name: 'pending', render: ({ testId }) => <IconButton label="Refresh" icon={<Icon name="refresh" />} isPending testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <IconButton label="Play" icon={<Icon name="play" />} isDisabled testId={testId} /> },
]

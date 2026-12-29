// ChapterList in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { type Chapter, ChapterList } from './ChapterList'

const STILL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#9fc6e8"/><rect y="6" width="16" height="3" fill="#3f7f5f"/></svg>')

const SHOTS: readonly Chapter[] = [
  { id: 'shot-1', label: 'Cold open', start: 0, end: 41, thumbnail: STILL, markers: [{ label: 'retake', tone: 'warning' }, { label: 'note', tone: 'info' }] },
  { id: 'shot-2', label: 'Title card', start: 41, end: 53, thumbnail: STILL, markers: [{ label: 'approved', tone: 'success' }] },
  { id: 'shot-3', label: 'Rooftop chase', start: 53, end: 117, thumbnail: STILL },
]

const TRACKS: readonly Chapter[] = [
  { id: 'intro', label: 'Introduction', start: 0, end: 95 },
  { id: 'interview', label: 'The interview', start: 95, end: 2410 },
  { id: 'questions', label: 'Listener questions', start: 2410, end: 3725 },
]

export const states: CatalogueEntry['states'] = [
  { name: 'thumbnails, markers, current', render: ({ testId }) => <ChapterList chapters={SHOTS} currentId="shot-2" onSelect={() => undefined} testId={testId} /> },
  { name: 'text only, following the current chapter', render: ({ testId }) => <ChapterList chapters={TRACKS} currentId="interview" followCurrent onSelect={() => undefined} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <ChapterList chapters={[]} testId={testId} /> },
  { name: 'loading', render: ({ testId }) => <ChapterList chapters={[]} isBusy testId={testId} /> },
  { name: 'refreshing: the chapters stay', render: ({ testId }) => <ChapterList chapters={TRACKS} currentId="interview" isBusy testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <ChapterList chapters={[]} error={<LoadFailure title="The chapters could not be loaded." onRetry={() => undefined} />} testId={testId} /> },
  { name: 'failed to refresh: the chapters stay', render: ({ testId }) => <ChapterList chapters={TRACKS} currentId="interview" error={<LoadFailure title="The chapters could not be refreshed." onRetry={() => undefined} />} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <ChapterList
      chapters={SHOTS}
      currentId="shot-2"
      onSelect={() => undefined}
      followCurrent
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <ChapterList chapters={[{ id: 'a', label: 'Title card', start: 41, end: 53, markers: [{ label: 'approved', tone: 'success' }] }]} currentId="a" />,
}

// Tabs in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Skeleton } from '../Skeleton'
import { Tabs } from './Tabs'

const VIEWS = [
  { id: 'frames', label: 'Frames', content: <p>The frames.</p> },
  { id: 'notes', label: 'Notes', badge: 4, content: <p>Four notes.</p> },
] as const

export const states: CatalogueEntry['states'] = [
  {
    name: 'with a badge and a disabled tab',
    render: ({ testId }) => (
      <Tabs
        label="Review views"
        tabs={[...VIEWS, { id: 'exports', label: 'Exports', content: null, isDisabled: true }]}
        testId={testId}
      />
    ),
  },
  {
    name: 'link tabs',
    render: ({ testId }) => (
      <Tabs
        label="Project views"
        tabs={[
          { id: 'overview', label: 'Overview', href: '#overview', content: <p>The overview.</p> },
          { id: 'activity', label: 'Activity', href: '#activity', content: <p>The activity.</p> },
        ]}
        selectedKey="overview"
        testId={testId}
      />
    ),
  },
  {
    name: 'a long row of link tabs loaded on its last tab (followed into view; each hidden end fades)',
    render: ({ testId }) => (
      <Tabs
        label="Record views"
        tabs={['Overview', 'Activity', 'Files', 'Drawings', 'Budget', 'Schedule', 'Suppliers', 'Contracts', 'Risks', 'Reports', 'Settings'].map((v) => ({
          id: v.toLowerCase(),
          label: v,
          href: `#${v.toLowerCase()}`,
          content: <p>The {v} page.</p>,
        }))}
        selectedKey="settings"
        testId={testId}
      />
    ),
  },
  {
    name: 'followSelected and edgeFade off (the row stays where it is, no fade)',
    render: ({ testId }) => <Tabs label="Review views" tabs={VIEWS} defaultSelectedKey="notes" followSelected={false} edgeFade={false} testId={testId} />,
  },
  {
    name: 'panel loading',
    render: ({ testId }) => <Tabs label="Review views" tabs={[{ id: 'frames', label: 'Frames', content: <Skeleton variant="text" lines={3} label="Loading the frames…" /> }, VIEWS[1]]} panelState="loading" testId={testId} />,
  },
  {
    name: 'panel empty',
    render: ({ testId }) => <Tabs label="Review views" tabs={[{ id: 'frames', label: 'Frames', content: <p>No frames yet.</p> }, VIEWS[1]]} panelState="empty" testId={testId} />,
  },
  {
    name: 'panel error',
    render: ({ testId }) => <Tabs label="Review views" tabs={[{ id: 'frames', label: 'Frames', content: <p>The frames could not be loaded.</p> }, VIEWS[1]]} panelState="error" testId={testId} />,
  },
  {
    name: 'in a narrow place, a label longer than the row',
    render: ({ testId }) => (
      <div style={{ maxWidth: '14rem' }}>
        <Tabs label="Report views" tabs={[{ id: 'summary', label: 'Summary for the northern distribution centres', content: <p>The summary.</p> }, VIEWS[1]]} testId={testId} />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Tabs
      label="Project views"
      tabs={[
        {
          id: 'overview',
          label: 'Overview',
          content: (
            <p>The sign goes up in March.</p>
          ),
        },
        {
          id: 'comments',
          label: 'Comments',
          badge: 3,
          content: (
            <p>Three comments to answer.</p>
          ),
        },
        {
          id: 'files',
          label: 'Files',
          content: (
            <p>Twelve drawings, one quote.</p>
          ),
        },
      ]}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Tabs label="Project" tabs={[{ id: 'a', label: 'Files', content: <p>Twelve drawings.</p> }, { id: 'b', label: 'Notes', content: null }]} />,
}

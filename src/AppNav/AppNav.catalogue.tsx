// AppNav in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Icon } from '../Icon/Icon'
import { AppNav } from './AppNav'

const LONG = [
  { id: 'overview', label: 'Overview', href: '/overview', icon: <Icon name="home" /> },
  { id: 'components', label: 'Components', href: '/components', icon: <Icon name="grid" /> },
  { id: 'accessibility', label: 'Accessibility', href: '/accessibility', icon: <Icon name="eye" /> },
  { id: 'settings', label: 'Settings', href: '/settings', icon: <Icon name="settings" /> },
]

const ITEMS = [
  { id: 'home', label: 'Home', href: '/', icon: <Icon name="home" /> },
  { id: 'projects', label: 'Projects', href: '/projects', icon: <Icon name="grid" /> },
  { id: 'review', label: 'Review', href: '/review', icon: <Icon name="eye" /> },
  { id: 'brand', label: 'Brand kit', href: '/brand', icon: <Icon name="palette" /> },
]
const MANY = [...ITEMS, { id: 'stats', label: 'Stats', href: '/stats', icon: <Icon name="chart" /> }, { id: 'settings', label: 'Settings', href: '/settings', icon: <Icon name="settings" /> }]

export const states: CatalogueEntry['states'] = [
  { name: 'rail', render: ({ testId }) => <AppNav layout="rail" items={ITEMS} currentId="review" label="Main" testId={testId} /> },
  { name: 'rail, compact', render: ({ testId }) => <AppNav layout="rail" railSize="compact" items={ITEMS} currentId="review" label="Main" testId={testId} /> },
  { name: 'tab bar', render: ({ testId }) => <AppNav layout="tabbar" items={ITEMS} currentId="review" label="Main" testId={testId} /> },
  { name: 'tab bar with More', render: ({ testId }) => <AppNav layout="tabbar" items={MANY} currentId="settings" label="Main" testId={testId} /> },
  {
    name: 'tab bar, long labels in a narrow place: the bar takes a second line',
    render: ({ testId }) => (
      <div style={{ maxWidth: '14rem' }}>
        <AppNav layout="tabbar" items={LONG} currentId="components" label="Main" testId={testId} />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <AppNav
      layout="rail"
      items={[
        {
          id: 'home',
          label: 'Home',
          href: '/',
          icon: <Icon name="home" />,
        },
        {
          id: 'reports',
          label: 'Reports',
          href: '/reports',
          icon: <Icon name="chart" />,
        },
        {
          id: 'settings',
          label: 'Settings',
          href: '/settings',
          icon: <Icon name="settings" />,
        },
      ]}
      currentId="reports"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <AppNav layout="tabbar" items={ITEMS.slice(0, 2)} currentId="home" label="Main" />,
}

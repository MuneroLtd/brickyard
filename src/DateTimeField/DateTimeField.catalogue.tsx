// DateTimeField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { DateTimeField } from './DateTimeField'

export const states: CatalogueEntry['states'] = [
  { name: 'empty, with a hint', render: ({ testId }) => <DateTimeField label="Start time" timeZone="Europe/London" description="When the doors open." testId={testId} /> },
  { name: 'filled', render: ({ testId }) => <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" testId={testId} /> },
  { name: 'in summer', render: ({ testId }) => <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-07-02T12:00:00Z" testId={testId} /> },
  {
    name: 'calendar open, days outside the limits crossed out',
    render: ({ testId }) => (
      <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-12T12:00:00Z" minValue="2027-01-08T09:00:00Z" maxValue="2027-01-29T17:00:00Z" defaultOpen testId={testId} />
    ),
  },
  { name: 'a day, no time', render: ({ testId }) => <DateTimeField label="Invoice date" timeZone="Europe/London" granularity="day" defaultValue="2027-01-02" testId={testId} /> },
  {
    name: 'invalid',
    render: ({ testId }) => (
      <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2026-12-20T09:00:00Z" isInvalid errorMessage="Choose a time from 26 December 2026 at 09:00 GMT onwards." testId={testId} />
    ),
  },
  { name: 'read-only', render: ({ testId }) => <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isReadOnly testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isDisabled testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <DateTimeField name="starts_at" label="Start time" timeZone="Europe/London" minValue="now" isRequired testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'frame',
  // Read-only and with a small margin: beside another picture on a phone there is no room for the calendar's button.
  render: () => (
    <div style={{ display: 'grid', alignContent: 'center', minBlockSize: '10.25rem', padding: 'var(--space-1)', background: 'var(--surface)' }}>
      <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isReadOnly />
    </div>
  ),
}

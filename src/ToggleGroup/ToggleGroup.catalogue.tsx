// ToggleGroup in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { ToggleGroup } from './ToggleGroup'

const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'map', label: 'Map' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'chart', label: 'Chart' },
]

const DEVICES = [
  { id: 'north-mast', label: 'North mast', detail: '433 MHz' },
  { id: 'roof', label: 'Roof', detail: '868 MHz' },
  { id: 'garage', label: 'Garage', detail: '1090 MHz', status: 'offline' },
  { id: 'shed', label: 'Shed', detail: '144.800 MHz' },
]

const LONG = [
  { id: 'suppliers', label: 'Suppliers and contracts' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'distribution', label: 'Distribution centres by region' },
]

export const states: CatalogueEntry['states'] = [
  { name: 'row', render: ({ testId }) => <ToggleGroup label="View" items={VIEWS} defaultValue="map" testId={testId} /> },
  { name: 'row, items with detail and status, one disabled', render: ({ testId }) => <ToggleGroup label="Rate" items={[{ id: 'low', label: 'Low', detail: '8 kHz' }, { id: 'mid', label: 'Mid', detail: '16 kHz' }, { id: 'high', label: 'High', detail: '48 kHz', status: 'busy', isDisabled: true }]} defaultValue="mid" testId={testId} /> },
  { name: 'pending', render: ({ testId }) => <ToggleGroup label="View" items={VIEWS} value="map" isPending testId={testId} /> },
  { name: 'scroll', render: ({ testId }) => <ToggleGroup label="Device" variant="scroll" items={DEVICES} defaultValue="north-mast" testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <ToggleGroup label="View" items={VIEWS} defaultValue="list" isDisabled testId={testId} /> },
  { name: 'long labels wrap between words, and the row takes a second line', render: ({ testId }) => (
    <div style={{ maxWidth: '16rem' }}>
      <ToggleGroup label="Reports" items={LONG} defaultValue="suppliers" testId={testId} />
    </div>
  ) },
  { name: 'scroll, in a narrow place: the end that hides items fades', render: ({ testId }) => (
    <div style={{ maxWidth: '18rem' }}>
      <ToggleGroup label="Device" variant="scroll" items={DEVICES} defaultValue="north-mast" testId={testId} />
    </div>
  ) },
  { name: 'a filter that can be off: none pressed', render: ({ testId }) => <ToggleGroup label="Length" items={[{ id: 'short', label: 'Short' }, { id: 'medium', label: 'Medium' }, { id: 'long', label: 'Long' }]} allowsNone testId={testId} /> },
  { name: 'scroll, pending', render: ({ testId }) => <ToggleGroup label="Device" variant="scroll" items={DEVICES} value="roof" isPending testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <ToggleGroup
      label="View"
      items={[
        { id: 'list', label: 'List' },
        { id: 'map', label: 'Map' },
        { id: 'timeline', label: 'Timeline' },
      ]}
      defaultValue="map"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <ToggleGroup label="View" items={VIEWS.slice(0, 2)} defaultValue="map" />,
}

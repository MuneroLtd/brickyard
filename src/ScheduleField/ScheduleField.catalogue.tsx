// ScheduleField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { ScheduleField } from './ScheduleField'

const LABEL = 'Send the report'

export const states: CatalogueEntry['states'] = [
  { name: 'every week, with a hint', render: ({ testId }) => <ScheduleField name="schedule" label={LABEL} timeZone="Europe/London" description="By email." defaultValue={{ repeats: 'week', days: ['mon', 'thu'], time: '09:00' }} testId={testId} /> },
  { name: 'every day, at a time the clocks skip and repeat', render: ({ testId }) => <ScheduleField label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '01:30' }} testId={testId} /> },
  { name: 'every month, in another time zone', render: ({ testId }) => <ScheduleField label={LABEL} timeZone="America/New_York" defaultValue={{ repeats: 'month', day: 'last', time: '17:00' }} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <ScheduleField label={LABEL} timeZone="Europe/London" testId={testId} /> },
  {
    name: 'invalid as a whole',
    render: ({ testId }) => <ScheduleField label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} errorMessage="Your plan sends one report a week. Choose Every week." testId={testId} />,
  },
  { name: 'read-only', render: ({ testId }) => <ScheduleField label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'week', days: ['mon'], time: '09:00' }} isReadOnly testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <ScheduleField label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} isDisabled testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <ScheduleField name="schedule" label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <ScheduleField label={LABEL} timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} />,
}

// FieldGroup in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { useState } from 'react'
import * as v from 'valibot'
import { Button } from '../Button/Button'
import type { CatalogueEntry } from '../component-index'
import { DateTimeField } from '../DateTimeField/DateTimeField'
import { Form } from '../Form/Form'
import { formSchema } from '../formSchema'
import { NumberField } from '../NumberField/NumberField'
import { Select } from '../Select/Select'
import { StatusLine } from '../StatusLine/StatusLine'
import { TextField } from '../TextField/TextField'
import { FieldGroup } from './FieldGroup'

const COUNTRIES = [
  { id: 'fr', label: 'France' },
  { id: 'gb', label: 'United Kingdom' },
]

// The recipe "A date range" of the README. A day is submitted as 2026-12-28, so two of them compare as text.
const booking = formSchema(
  v.object({
    stay: v.pipe(
      v.object({ from: v.string(), to: v.string() }),
      v.check(({ from, to }) => from <= to, 'Choose a last day that is not before the first day.'),
    ),
  }),
)

function DateRange({ testId }: { readonly testId: string | undefined }) {
  const [saved, setSaved] = useState<string | null>(null)
  return (
    <Form schema={booking} onSubmit={(_data, _event, { stay }) => setSaved(`Sent: ${stay.from} to ${stay.to}.`)}>
      <FieldGroup label="Stay" name="stay" description="Both days are included." layout="row" testId={testId}>
        <DateTimeField label="First day" name="stay.from" granularity="day" timeZone="Europe/London" defaultValue="2027-03-12" isRequired errorMessage="Enter the first day." />
        <DateTimeField label="Last day" name="stay.to" granularity="day" timeZone="Europe/London" defaultValue="2027-03-09" isRequired errorMessage="Enter the last day." />
      </FieldGroup>
      <div>
        <Button type="submit" variant="primary">
          Ask for these days
        </Button>
      </div>
      <StatusLine message={saved} />
    </Form>
  )
}

export const states: CatalogueEntry['states'] = [
  {
    name: 'stack',
    render: ({ testId }) => (
      <FieldGroup label="Delivery address" description="Where the order goes." testId={testId}>
        <TextField label="Street" />
        <TextField label="Postcode" width="s" />
        <Select label="Country" options={COUNTRIES} defaultValue="gb" />
      </FieldGroup>
    ),
  },
  {
    name: 'row',
    render: ({ testId }) => (
      <FieldGroup label="Opening hours" layout="row" testId={testId}>
        <TextField label="From" width="s" defaultValue="09:00" />
        <TextField label="To" width="s" defaultValue="17:00" />
      </FieldGroup>
    ),
  },
  {
    name: 'error',
    render: ({ testId }) => (
      <FieldGroup label="Opening hours" description="Use the 24-hour clock." layout="row" errorMessage="Choose an end after the start." testId={testId}>
        <TextField label="From" width="s" defaultValue="17:00" />
        <TextField label="To" width="s" defaultValue="09:00" isInvalid />
      </FieldGroup>
    ),
  },
  {
    name: 'disabled',
    render: ({ testId }) => (
      <FieldGroup label="Print size" description="Set by the paper you chose." layout="row" isDisabled testId={testId}>
        <NumberField label="Width" unit="mm" defaultValue={210} />
        <NumberField label="Height" unit="mm" defaultValue={297} />
      </FieldGroup>
    ),
  },
  { name: 'a date range, checked by a schema', render: ({ testId }) => <DateRange testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <FieldGroup
      label="Opening hours"
      description="Use the 24-hour clock."
      name="hours"
      layout="row"
      testId={testId}
    >
      <TextField
        label="From"
        name="from"
        width="s"
      />
      <TextField
        label="To"
        name="to"
        width="s"
      />
    </FieldGroup>
  ),
}

/** Its small picture, in a list of components: two short boxes under one question. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <FieldGroup label="Opening hours" layout="row">
      <TextField label="From" width="xs" defaultValue="09:00" />
      <TextField label="To" width="xs" defaultValue="17:00" />
    </FieldGroup>
  ),
}

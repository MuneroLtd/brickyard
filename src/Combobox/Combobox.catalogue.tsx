// Combobox in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Combobox } from './Combobox'

const PEOPLE = [
  { id: 'ada', label: 'Ada Lovelace', description: 'Finance' },
  { id: 'alan', label: 'Alan Turing', description: 'Packing' },
  { id: 'grace', label: 'Grace Hopper' },
  { id: 'old', label: 'Old account', isDisabled: true },
]

/** Presses the button that opens the list, once, by key: a scripted click is taken for a screen reader's and waits a frame. */
const open = (root: HTMLElement | null) => {
  if (!root || root.dataset.pressed) return
  root.dataset.pressed = 'true'
  const button = root.querySelector('button[aria-haspopup]')
  for (const type of ['keydown', 'keyup']) button?.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true, cancelable: true }))
}

export const states: CatalogueEntry['states'] = [
  { name: 'empty, with a hint', render: ({ testId }) => <Combobox label="Assignee" description="Who packs the order." options={PEOPLE} testId={testId} /> },
  { name: 'chosen', render: ({ testId }) => <Combobox label="Assignee" options={PEOPLE} defaultValue="grace" testId={testId} /> },
  {
    name: 'open, with a chosen option',
    render: ({ testId }) => (
      <div ref={open}>
        <Combobox label="Assignee" options={PEOPLE} defaultValue="ada" testId={testId} />
      </div>
    ),
  },
  {
    name: 'open, loading',
    render: ({ testId }) => (
      <div ref={open}>
        <Combobox label="Assignee" options={[]} filter="none" isBusy loadingText="Looking for people…" testId={testId} />
      </div>
    ),
  },
  {
    name: 'open, loading more',
    render: ({ testId }) => (
      <div ref={open}>
        <Combobox label="Assignee" options={PEOPLE} filter="none" isBusy loadingText="Looking for people…" testId={testId} />
      </div>
    ),
  },
  {
    name: 'open, nothing found',
    render: ({ testId }) => (
      <div ref={open}>
        <Combobox label="Assignee" options={[]} emptyText="Nobody has that name." testId={testId} />
      </div>
    ),
  },
  {
    name: 'failed',
    render: ({ testId }) => (
      <Combobox
        label="Assignee"
        options={[]}
        filter="none"
        error={
          <LoadFailure title="The people could not be loaded." onRetry={() => undefined}>
            Check the connection, then try again.
          </LoadFailure>
        }
        testId={testId}
      />
    ),
  },
  { name: 'invalid', render: ({ testId }) => <Combobox label="Assignee" options={PEOPLE} isInvalid errorMessage="Choose who packs it." testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <Combobox label="Assignee" options={PEOPLE} defaultValue="ada" isDisabled testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <Combobox label="Assignee" options={PEOPLE} defaultValue="ada" isReadOnly testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Combobox
      name="assignee"
      label="Assignee"
      options={[
        { id: 'ada', label: 'Ada Lovelace' },
        { id: 'grace', label: 'Grace Hopper' },
      ]}
      emptyText="Nobody has that name."
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <Combobox label="Assignee" options={PEOPLE} defaultValue="grace" />,
}

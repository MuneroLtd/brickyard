// DiffView in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { useId, useRef, useState } from 'react'
import { Button } from '../Button/Button'
import { Cluster } from '../Cluster/Cluster'
import type { CatalogueEntry } from '../component-index'
import { Form } from '../Form/Form'
import { RadioGroup } from '../RadioGroup/RadioGroup'
import { Stack } from '../Stack/Stack'
import { StatusLine } from '../StatusLine/StatusLine'
import { TextField } from '../TextField/TextField'
import { DiffView } from './DiffView'

const BEFORE = `Hello,

Your order is ready to collect.
We are open from 9 to 5.

Bring this email with you, or the order's number.
We keep an order for 14 days.
After that, we put it back on the shelf.
You can ask us to post it instead.
Posting costs £4.
It takes two working days.
We do not post glass.
If something is wrong, tell us.
We answer the same day.
We mend what we can.
We refund the rest.
Please keep the box.
It is made of card.
It can be recycled.
The paper inside is recycled too.
Tell us if a part is missing.
We send it the next day.
There is a map on our site.
The door is on the left.
There are two steps.
Ring the bell if you need help.

The shop`
const AFTER = BEFORE.replace('from 9 to 5', 'from 10 to 6').replace('We do not post glass.\n', '').replace('The shop', 'The shop\nMill Lane, Leeds')

// The recipe "Two versions in conflict" of the README: the text both people started from, and what each made of it.
const NOTE = 'Ring the bell.\nLeave boxes by the door.\nCall Mira with questions.'
const VERSIONS = [
  { id: 'priya', revision: '7', who: 'Priya’s version', when: 'saved today at 14:02', text: NOTE.replace('by the door', 'in the office') },
  { id: 'sam', revision: '8', who: 'Sam’s version', when: 'saved today at 14:05', text: NOTE.replace('Ring the bell.', 'Ring the bell twice.').replace('by the door', 'in the yard') },
] as const

function Conflict({ testId }: { readonly testId: string | undefined }) {
  const id = useId()
  const box = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const [keep, setKeep] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [saved, setSaved] = useState<string | null>(null)
  return (
    <Form onSubmit={(data) => setSaved(`Saved. Sent with revisions ${data.getAll('revision').join(' and ')}.`)}>
      <Stack gap="4">
        <p>Priya and Sam changed this note at the same time. Both versions are saved.</p>
        {VERSIONS.map((version) => (
          <Stack gap="2" key={version.id}>
            <h2 id={`${id}-${version.id}`}>
              {version.who}, {version.when}
            </h2>
            <DiffView labelledBy={`${id}-${version.id}`} before={NOTE} after={version.text} testId={version.id === 'priya' ? testId : undefined} />
            <input type="hidden" name="revision" value={version.revision} />
          </Stack>
        ))}
        <RadioGroup
          name="keep"
          label="Which text should the note have?"
          description="The other versions stay in the note’s history."
          options={[...VERSIONS.map((version) => ({ value: version.id as string, label: version.who })), { value: 'new', label: 'A new text, from both' }]}
          value={keep}
          onChange={setKeep}
          isRequired
          errorMessage="Choose a text for the note."
        />
        {keep === 'new' ? (
          <Stack gap="2">
            <TextField name="text" label="New text" multiline value={draft} onChange={setDraft} inputRef={box} isRequired errorMessage="Write the new text." />
            {draft === '' ? (
              <Cluster gap="2">
                {VERSIONS.map((version) => (
                  <Button
                    key={version.id}
                    onPress={() => {
                      setDraft(version.text)
                      box.current?.focus()
                    }}
                  >
                    Start from {version.who}
                  </Button>
                ))}
              </Cluster>
            ) : null}
          </Stack>
        ) : null}
        <div>
          <Button type="submit" variant="primary">
            Save the note
          </Button>
        </div>
        <StatusLine message={saved} />
      </Stack>
    </Form>
  )
}

export const states: CatalogueEntry['states'] = [
  { name: 'lines added, removed and folded', render: ({ testId }) => <DiffView label="Changes to the email" before={BEFORE} after={AFTER} testId={testId} /> },
  { name: 'side by side, where there is room', render: ({ testId }) => <DiffView label="Changes to the email" before={BEFORE} after={AFTER} layout="split" testId={testId} /> },
  { name: 'markup, and characters that cannot be seen', render: ({ testId }) => <DiffView label="Changes to the page" before={'<b>Total</b>\nif (a != b) {'} after={'<script>alert(1)</script>\nif (a !== b\u202E) {'} testId={testId} /> },
  { name: 'a new text', render: ({ testId }) => <DiffView label="The new note" before="" after={'Ask for the blue door.\n\n\tRing twice.'} testId={testId} /> },
  { name: 'a very long line', render: ({ testId }) => <DiffView label="Changes to the data" before="[]" after={'[' + '"mug","coffee",'.repeat(300) + '"tea"]'} testId={testId} /> },
  { name: 'no changes', render: ({ testId }) => <DiffView label="Changes to the email" before={BEFORE} after={BEFORE} testId={testId} /> },
  { name: 'only the line breaks differ', render: ({ testId }) => <DiffView label="Changes to the email" before={BEFORE} after={BEFORE.replaceAll('\n', '\r\n')} testId={testId} /> },
  { name: 'two versions in conflict', render: ({ testId }) => <Conflict testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => <DiffView label="Changes to the greeting" before={'Hello,\nYour mug is ready.'} after={'Hello Mira,\nYour mug is ready.'} testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <DiffView label="Changes to the greeting" before={'Hello,\nYour mug is ready.'} after={'Hello Mira,\nYour mug is ready.'} />,
}

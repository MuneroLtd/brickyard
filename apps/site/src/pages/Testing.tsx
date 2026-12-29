// Testing (/testing/): for the developer of an app built with Brickyard. It opens on a small form at work, the data-state
// of each part read from the page, and the Playwright test that waits for one of them; then docs/TESTING.md in the
// order a developer needs it (Guide.tsx).
import { useEffect, useRef, useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Form } from '@munero/brickyard/Form'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { TextField } from '@munero/brickyard/TextField'
import { useStates } from './front/useStates'
import { Guide, type GuidePageProps } from './Guide'
import styles from './Guide.module.css'

const AT_REST = { 'note.add.title': 'idle', 'note.add.save': 'idle', 'note.add.status': 'empty' } as const
const IDS = Object.keys(AT_REST) as (keyof typeof AT_REST)[]
/** How long a save takes here: long enough to see the button's pending state. */
const SAVE_MS = 1500

const PRESS = "await page.getByRole(\n  'button', { name: 'Save note' }\n).click()"
const WAIT = "await expect(\n  page.getByTestId('note.add.status')\n).toHaveAttribute(\n  'data-state', 'success'\n)"

function Live() {
  const root = useRef<HTMLDivElement>(null)
  const states = useStates(root, AT_REST)
  const [title, setTitle] = useState('Sign cut off')
  const [step, setStep] = useState<'rest' | 'saving' | 'saved'>('rest')
  useEffect(() => {
    if (step !== 'saving') return undefined
    const timer = setTimeout(() => setStep('saved'), SAVE_MS)
    return () => clearTimeout(timer)
  }, [step])
  const said = {
    rest: 'Press Save note. The marked step waits for success.',
    saving: 'The button is pending and the status is still empty, so the test waits.',
    saved: 'The status is success, so the test passes.',
  }[step]
  return (
    <div ref={root} className={styles.live}>
      <div className={styles.half}>
        <div className={styles.part}>
          <Form onSubmit={() => setStep('saving')} testId="note.add">
            <TextField
              name="title"
              label="Title"
              value={title}
              onChange={(value) => {
                setTitle(value)
                setStep((was) => (was === 'saved' ? 'rest' : was))
              }}
              isRequired
              errorMessage="Enter a title."
              testId="note.add.title"
            />
            <Button type="submit" variant="primary" isPending={step === 'saving'} testId="note.add.save">
              Save note
            </Button>
            <div className={styles.status}>
              <StatusLine message={step === 'saved' ? 'Note saved.' : null} testId="note.add.status" />
            </div>
          </Form>
        </div>
        <dl className={`${styles.part} ${styles.facts}`} aria-label="The data-state of each part now">
          {IDS.map((id) => (
            <div key={id}>
              <dt>{id}</dt>
              <dd data-shows={states[id]} data-testid="testing.live.state">
                {states[id]}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={`${styles.half} ${styles.part} ${styles.test}`}>
        <p className={styles.label}>The Playwright test</p>
        <pre role="group" tabIndex={0} aria-label="The Playwright test">
          <code>{PRESS}</code>
          <code data-waits="">{WAIT}</code>
        </pre>
        <p role="status" className={styles.say} data-testid="testing.live.said">
          {said}
        </p>
      </div>
    </div>
  )
}

/** The field whose test IDs the table under it lists (docs/TESTING.md; Testing.test.tsx holds the two together). */
const FIELD = <TextField label="Reference" description="On the delivery note." isInvalid errorMessage="Enter the reference." testId="orders.card.ref" />

export function Testing(props: GuidePageProps) {
  return <Guide {...props} id="testing" path="/testing/" live={<Live />} shown={{ 'find-an-element': FIELD }} testId="testing.page" />
}

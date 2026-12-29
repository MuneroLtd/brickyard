// Form in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { TextField } from '../TextField/TextField'
import { Form } from './Form'
import styles from './Form.module.css'

export const states: CatalogueEntry['states'] = [
  {
    name: 'idle',
    render: ({ testId }) => (
      <Form onSubmit={() => undefined} testId={testId}>
        <TextField name="title" label="Title" isRequired />
        <Button type="submit" variant="primary">Save note</Button>
      </Form>
    ),
  },
  {
    name: 'pending',
    render: ({ testId }) => (
      <Form onSubmit={() => undefined} isPending testId={testId}>
        <TextField name="title" label="Title" />
        <Button type="submit" variant="primary" isPending>Saving…</Button>
      </Form>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Form
      onSubmit={() => undefined}
      testId={testId}
    >
      <TextField
        name="title"
        label="Title"
        isRequired
        errorMessage="Enter a title."
      />
      <TextField
        name="note"
        label="Note"
        description="What is wrong, and where."
        multiline
        markOptional
      />
      <Button type="submit" variant="primary">
        Save note
      </Button>
    </Form>
  ),
}

/** Its small picture, in a list of components: the error summary, which a form shows after a refused submit. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div className={styles.summary}>
      <p className={styles.title}>There is a problem</p>
      <ul className={styles.list}>
        <li>
          <span className={styles.link}>Enter a title</span>
        </li>
      </ul>
    </div>
  ),
}

// BrickyardProvider in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Card } from '../Card/Card'
import { Button } from '../Button/Button'
import { BrickyardProvider } from './BrickyardProvider'

export const states: CatalogueEntry['states'] = [
  {
    name: 'test mode, around a page',
    render: () => (
      <BrickyardProvider testMode>
        <p>The app.</p>
      </BrickyardProvider>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: () => (
    <BrickyardProvider>
      <Card title="Your app" actions={<Button variant="primary">Save</Button>}>
        <p>Everything inside takes the theme, the language and the router from the provider.</p>
      </Card>
    </BrickyardProvider>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <pre>
      <code>{'<BrickyardProvider>\n  <App />\n</BrickyardProvider>'}</code>
    </pre>
  ),
}

// Prose in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Prose } from './Prose'

export const states: CatalogueEntry['states'] = [
  {
    name: 'an article',
    render: ({ testId }) => (
      <Prose testId={testId}>
        <h2>Before you set out</h2>
        <p>The path is about 9 km.</p>
        <ul>
          <li>Water</li>
          <li>A map</li>
        </ul>
        <p>
          Check the forecast for <code>NW-RIDGE</code> first:
        </p>
        <pre>
          <code>forecast --area NW-RIDGE --days 2</code>
        </pre>
      </Prose>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Prose as="article" testId={testId}>
      <h2>Getting started</h2>
      <p>
        Rinse the kettle, fill it to the line
        and boil it twice before the first cup.
      </p>
      <ul>
        <li>Use fresh water.</li>
        <li>
          Set the dial to <code>100</code>.
        </li>
      </ul>
    </Prose>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <Prose>
      <p>Before you set out:</p>
      <ul>
        <li>Water</li>
        <li>A map</li>
      </ul>
    </Prose>
  ),
}

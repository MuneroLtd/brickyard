// Avatar in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { AVATAR_PICTURE } from '../../apps/catalog/src/media'
import { Cluster } from '../Cluster/Cluster'
import { Row, RowList } from '../RowList/RowList'
import { Avatar } from './Avatar'

/** An abstract square picture (water, a hill and a sun), drawn as an SVG data URL so the state needs no file. */
const PICTURE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1f4e6b"/><path d="M0 44c10-6 22-6 32 0s22 6 32 0v20H0z" fill="#7fb7d6"/><circle cx="44" cy="20" r="9" fill="#f2c14e"/></svg>',
)}`

/** A picture that can never load: the initials stay and the state is error. */
const BROKEN = 'data:image/png;base64,broken'

export const states: CatalogueEntry['states'] = [
  { name: 'two initials', render: ({ testId }) => <Avatar initials="TW" testId={testId} /> },
  { name: 'one initial', render: ({ testId }) => <Avatar initials="M" testId={testId} /> },
  { name: 'three letters, clamped to two', render: ({ testId }) => <Avatar initials="NJL" testId={testId} /> },
  { name: 'letters with combining accents', render: ({ testId }) => <Avatar initials={'E\u0301O\u0304'} testId={testId} /> },
  { name: 'an emoji sequence', render: ({ testId }) => <Avatar initials={'\u{1F469}\u{1F3FD}\u200D\u{1F527}'} testId={testId} /> },
  { name: 'a picture', render: ({ testId }) => <Avatar initials="HL" src={PICTURE} testId={testId} /> },
  { name: 'a broken picture', render: ({ testId }) => <Avatar initials="OK" src={BROKEN} testId={testId} /> },
  {
    name: 'beside its name in a RowList row',
    render: ({ testId }) => (
      <RowList label="People">
        <Row id="p1" start={<Avatar initials="M" testId={testId} />} title="Mira" meta="Owner" />
        <Row id="p2" start={<Avatar initials="TW" />} title="Tomasz Wierzbicki-Lindqvist" meta="Billing" />
      </RowList>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <RowList label="People and suppliers">
      <Row
        id="mira"
        start={
          <Avatar
            initials="M"
            testId={testId}
          />
        }
        title="Mira"
        meta="Owner"
      />
      <Row
        id="harbour"
        start={
          <Avatar
            initials="HL"
            src={AVATAR_PICTURE}
            testId="places.harbour-avatar"
          />
        }
        title="Harbour Lane"
        meta="Supplier"
      />
    </RowList>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <Cluster gap="2">
      <Avatar initials="TW" />
      <Avatar initials="M" />
    </Cluster>
  ),
}

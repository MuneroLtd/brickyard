// AppBar in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Link } from '../Link/Link'
import { Popover } from '../Popover/Popover'
import { Row, RowList } from '../RowList/RowList'
import { IconButton } from '../IconButton/IconButton'
import { MARK } from '../../apps/catalog/src/media'
import { Icon } from '../Icon/Icon'
import { Button } from '../Button/Button'
import { StatusLine } from '../StatusLine/StatusLine'
import { AppBar } from './AppBar'

const LONG_NAME = 'Alexandra Wilhelmina Konstantinopoulou-Fitzgerald of the Northern Harbour Photography and Printmaking Collective'

export const states: CatalogueEntry['states'] = [
  { name: 'brand only', render: ({ testId }) => <AppBar name="Atlas" homeHref="/" testId={testId} /> },
  { name: 'text width, lined up with a text column', render: ({ testId }) => <AppBar name="Atlas" homeHref="/" width="text" testId={testId} /> },
  {
    name: 'brand, context and actions',
    render: ({ testId }) => (
      <AppBar name="Atlas" homeHref="/" actions={<Button size="sm">Sign out</Button>} testId={testId}>
        <span>Acme Ltd</span>
      </AppBar>
    ),
  },
  {
    name: 'a long name on the account button, held to one line',
    render: ({ testId }) => (
      <AppBar
        name="Atlas"
        homeHref="/"
        actions={
          <Popover
            trigger={
              <Button variant="quiet" icon={<Icon name="user" />} lineClamp={1}>
                {LONG_NAME}
              </Button>
            }
            title={LONG_NAME}
          >
            <Button>Sign out</Button>
          </Popover>
        }
        testId={testId}
      />
    ),
  },
  {
    name: 'a status: before the actions, and a row of its own on a compact bar',
    render: ({ testId }) => <AppBar name="Atlas" homeHref="/" status={<StatusLine message="3 of 8 photos ready" />} actions={<Button size="sm">Sign out</Button>} testId={testId} />,
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <AppBar
      name="Atlas"
      homeHref="/"
      logo={<img src={MARK} alt="" />}
      actions={
        <Button
          variant="quiet"
          icon={<Icon name="user" />}
        >
          Sam
        </Button>
      }
      testId={testId}
    >
      <Popover
        trigger={
          <Button
            variant="quiet"
            detail="Project"
            iconEnd={
              <Icon
                name="chevron-down"
                size="sm"
              />
            }
          >
            Harbour
          </Button>
        }
        title="Workspaces"
      >
        <RowList label="Workspaces">
          <Row
            id="harbour"
            href="/w/harbour"
            title="Harbour"
            meta="Project"
            isSelected
          />
          <Row
            id="beacon"
            href="/w/beacon"
            title="Beacon"
            meta="Campaign"
          />
        </RowList>
        <Link
          href="/workspaces"
          variant="standalone"
        >
          All workspaces
        </Link>
      </Popover>
    </AppBar>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <AppBar name="Atlas" actions={<IconButton label="Search" icon={<Icon name="search" />} />} />,
}

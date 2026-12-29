# AppBar

The bar across the top of an app or site: the brand, where you are, and the actions at the end.

Status: stable, added in 0.4.0.

## When to use
- AppShell's header slot: the product's mark, the workspace or project switcher, the account.
- `status`: what is going on, seen from every page (how far a job is, a lost connection). It sits before the actions, and takes a full row under them on a compact bar.
- A content or marketing site's header: the logo, the section links in a nav, one call to action.
- A workspace, project or account switcher in the context slot: a Popover whose trigger is a quiet Button with the current one's picture (`icon`), name (the label), kind (`detail`) and a chevron (`iconEnd`); inside, a RowList of the others (name, kind as `meta`, a worded Tag in `end`) and an "All …" link.

## When not to
- The app's main sections (rail or tab bar): use AppNav.
- The top of one page: its h1 and actions: use PageHeader.

## Example
```tsx
import { AppBar } from '@munero/brickyard/AppBar'
import { Button } from '@munero/brickyard/Button'
import { Icon } from '@munero/brickyard/Icon'
import { Link } from '@munero/brickyard/Link'
import { Popover } from '@munero/brickyard/Popover'
import { Row, RowList } from '@munero/brickyard/RowList'

<AppBar
  name="Atlas"
  homeHref="/"
  logo={<img src="/mark.svg" alt="" />}
  actions={
    <Button
      variant="quiet"
      icon={<Icon name="user" />}
    >
      Sam
    </Button>
  }
  testId="app.bar"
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
```

## Props: AppBarProps
- `name`: `string`, required. The product's name ("Atlas", "Ledger"): the brand link's name.
- `logo`: `ReactNode`. The logo before the name, decorative (the name names the link).
- `homeHref`: `string`, default `/`. Where the brand goes: the app's home.
- `children`: `ReactNode`. The context after the brand: a switcher (Popover), breadcrumbs, or section links (a Cluster of Links in a nav).
- `status`: `ReactNode`. What is going on, before the actions: a StatusLine, a Tag. On a compact bar (a phone) it takes a full row of its own, under the brand and the actions.
- `actions`: `ReactNode`. At the end: the account, sign-in, one call to action.
- `width`: `AppBarWidth`, default `full`. The column the row sits in: full spans the window (an app frame); text, page or wide line the brand and links up with a Container of that width below (a content site). The bar's surface still spans its parent.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the bar
- `.home`: the brand link
- `.context`: the context slot
- `.status`: the status slot
- `.actions`: the actions slot

```ts
await page.getByTestId('app.bar.home').click()
await expect(page).toHaveURL('/')
await page.getByRole('button', { name: 'Harbour, Project' }).click()
await page.getByRole('dialog', { name: 'Workspaces' }).getByRole('link', { name: 'All workspaces' }).click()
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`. Under 30rem it hides the name beside a logo.

Keyboard, roles and accessibility: [the full page](../src/AppBar/README.md), also at https://brickyard.munero.co.uk/components/appbar/.

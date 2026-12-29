# AppShell

The frame of an app's page: header, navigation, main part and an optional aside, arranged by the room there is.

Status: stable, added in 0.4.0.

## When to use
- Once per app screen, around everything. Put AppNav in `nav`.
- A page with one main action (send, publish, save) the user must reach from anywhere on a long page: pass it as `actionBar`. One action and at most one short line, on one row: the bar is an inline-size container, so leave the line out where it cannot share the row with the action (e.g. `@container (width < 22rem)`). With a Split side that holds the action on wide screens, give that Split `sideSticky` and the same action as `sideAction`: the action is then in exactly one place at every width.

## When not to
- A sidebar inside one page's content: use Split.

## Example
```tsx
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Container } from '@munero/brickyard/Container'
import { Icon } from '@munero/brickyard/Icon'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Stack } from '@munero/brickyard/Stack'

<AppShell
  header={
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
    />
  }
  nav={
    <AppNav
      items={pages}
      currentId="projects"
    />
  }
  aside={
    <Card title="Due this week">
      <KeyValue items={dueThisWeek} />
    </Card>
  }
  testId="app.shell"
>
  <Container>
    <Stack gap="4">
      <PageHeader
        title="Projects"
        sub="3 open"
        actions={
          <Button variant="primary">
            New project
          </Button>
        }
      />
      <Card
        title="Open projects"
        padding="none"
      >
        <RowList label="Open projects">
          {projects.map((p) => (
            <Row
              key={p.id}
              id={p.id}
              href={p.href}
              title={p.name}
              meta={p.client}
              end={<ProjectTag of={p} />}
            />
          ))}
        </RowList>
      </Card>
    </Stack>
  </Container>
</AppShell>
```

Yours to write:
- `pages`: `readonly AppNavItem[]`
- `dueThisWeek`: `readonly KeyValueItem[]`
- `projects`: `readonly { id: string; name: string; href: string; client: string }[]`
- `ProjectTag`: `(props: { of: { id: string } }) => ReactNode`

## Props: AppShellProps
- `header`: `ReactNode`. The top bar: the app's mark, the page or workspace switcher, the account. Rendered in a header (banner).
- `nav`: `ReactNode`. The navigation, usually an AppNav (layout auto).
- `aside`: `ReactNode`. Secondary content beside main on large widths, below it otherwise. Rendered in an aside (complementary).
- `asideLabel`: `string`, default `More`. The aside's accessible name.
- `mainTheme`: `ThemeId`. A theme for the main area only (and everything opened from it), while the header, nav and aside keep the app's: e.g. a client's or a section's own look inside a neutral app frame. The main area paints that theme's ground. A shipped theme, or one of the provider's `themes`.
- `headerSpan`: `"full" | "main"`, default `full`. With a rail: `full` puts the header across the top, over the rail and main (an app bar whose mark and workspace switcher scope everything below); `main` keeps it over main only, beside a full-height rail.
- `skipLabel`: `string`, default `Skip to main content`. The skip link's words.
- `actionBar`: `ReactNode`. The page's action, kept on screen: one action and at most one short line, on one row (the bar is an inline-size container, so the line can leave where it cannot share the row, e.g. a bar under 22rem). Rendered in a named section after the aside, stuck to the bottom of the window (directly on the tab bar on a phone), in every layout except while a Split with `sideSticky` in the shell has its side pinned side by side (put the same action in that Split's `sideAction`). On a window under 30rem tall it is not sticky: it sits at the end of the page.
- `actionBarLabel`: `string`, default `Page actions`. The action bar's accessible name.
- `children`: `ReactNode`, required. The main content.

## Types
- `ThemeId = "munero" | (string & {})`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the frame
- `.skip`: the skip link
- `.header`: header (banner)
- `.nav`: the navigation slot
- `.main`: main
- `.aside`: aside (complementary)
- `.action-bar`: the action bar: section (region) named by actionBarLabel

```ts
await page.keyboard.press('Tab'); await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
await expect(page.getByTestId('app.shell')).toHaveAttribute('data-layout', 'stacked')
await expect(page.getByTestId('app.shell.action-bar')).toBeVisible()
await expect(page.getByRole('region', { name: 'Page actions' })).toContainText('Publish')
```

## States
`data-state` on the root: `idle` (data-layout stacked|rail|rail-aside, data-bp, data-has-action-bar while the bar is rendered).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- The action bar is as wide as the page area it stands in.

Keyboard, roles and accessibility: [the full page](../src/AppShell/README.md), also at https://brickyard.munero.co.uk/components/appshell/.

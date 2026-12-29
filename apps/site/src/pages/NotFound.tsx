// Not found: what any address the site has no page for answers with (404.html), the h1 first because EmptyState's
// title is not a heading. Old catalogue addresses never get here: /components/ sends them on (redirect.ts).
import { Button } from '@munero/brickyard/Button'
import { Container } from '@munero/brickyard/Container'
import { EmptyState } from '@munero/brickyard/EmptyState'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Stack } from '@munero/brickyard/Stack'
import styles from './DocLayout.module.css'

export function NotFound() {
  return (
    <Container width="page">
      <div className={styles.text}>
      <Stack gap="section">
        <PageHeader title="Page not found" testId="notfound.header" />
        <EmptyState
          size="page"
          title="There is no page at this address."
          action={
            <Button href="/" variant="primary" testId="notfound.empty.home">
              Go to the home page
            </Button>
          }
          testId="notfound.empty"
        >
          Every component is listed at /components/.
        </EmptyState>
      </Stack>
      </div>
    </Container>
  )
}

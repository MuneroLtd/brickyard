// How to start, on the colour of the main action. Two readers copy one thing each: a person the command, an AI agent the
// address of its file. The command has the width of the page, because it is the one thing to take away.
import { Button } from '@munero/brickyard/Button'
import { Container } from '@munero/brickyard/Container'
import { Icon } from '@munero/brickyard/Icon'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Theme } from '@munero/brickyard/Theme'
import { tid } from '@munero/brickyard/testing'
import latest from 'virtual:brickyard/latest-release'
import { AGENT_FILE, INSTALL, NPM_PAGE, PEERS } from '../../install'
import { useCopy } from '../../useCopy'
import styles from './InstallBand.module.css'

/** "2026-12-03" as "3 December 2026", the same on the server and in any browser time zone. */
const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

/** One thing to copy, in one box with its Copy button: the box is what is copied. */
function CopyBox({ text, what, testId, isLarge = false }: { readonly text: string; readonly what: string; readonly testId: string; readonly isLarge?: boolean }) {
  const { copy, message, messageKey } = useCopy(text, what)
  return (
    <div>
      <Theme colorScheme="light" surface={false}>
        <div className={styles.box} data-size={isLarge ? 'large' : undefined} data-testid={tid(testId, 'box')}>
          <pre className={styles.command} dir="ltr">
            <code>{text}</code>
          </pre>
          <Button icon={<Icon name="copy" size="sm" />} onPress={copy} aria-label={`Copy ${what}`} testId={tid(testId, 'copy')}>
            Copy
          </Button>
        </div>
      </Theme>
      <StatusLine message={message} messageKey={messageKey} tone="neutral" testId={tid(testId, 'status')} />
    </div>
  )
}

export function InstallBand() {
  return (
    <div className={styles.band}>
      <Container width="page">
        <section className={styles.install} aria-labelledby="install" data-testid="site.install">
          <h2 id="install" className={styles.title}>
            Install
          </h2>
          <div className={styles.whole}>
            <CopyBox text={INSTALL} what="the install command" testId="site.install" isLarge />
          </div>
          <div className={styles.text}>
            <h3 className={styles.sub}>What you need</h3>
            <p>
              React 19 (<code>react {PEERS.react}</code> and <code>react-dom {PEERS['react-dom']}</code>) and a bundler that handles CSS imports, such as Vite or Next.js. Types are included, and the licence
              is MIT.
            </p>
            <p>
              <a href="/start/">Get started</a> adds the stylesheet, the provider and your first component. To change the look, <a href="/docs/theming/">make your own theme</a>. The package is <a href={NPM_PAGE}>@munero/brickyard on npm</a>.
            </p>
          </div>
          <div className={styles.text}>
            <h3 className={styles.sub}>For an AI agent</h3>
            <p>
              Give it the address of <a href="/llms.txt">llms.txt</a>, which lists the components and how to use and test them.
            </p>
            <CopyBox text={AGENT_FILE} what="the address of llms.txt" testId="site.agent" />
          </div>
          <p className={styles.news} data-testid="site.whats-new">
            <a href={latest.href}>What changed in version {latest.version}</a>, released <time dateTime={latest.date}>{longDate(latest.date)}</time>. A change that breaks a stable
            component comes only in a major release; an experimental component may change in any release.
          </p>
        </section>
      </Container>
    </div>
  )
}

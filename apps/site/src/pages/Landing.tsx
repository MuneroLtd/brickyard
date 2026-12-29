// The front page (/). Its reader is a front-end developer choosing components for a React app they must also test. In
// order: what it is, with the state a test waits for, large, and the button that changes it (front/FirstView.tsx); a
// form's parts, each beside its state (LiveParts); what AAA covers, with the contrast measured in both schemes
// (BothSchemes), and what it leaves to the app; more of the set as two finished screens (AtWork); how to install it, for a person and an AI agent, and what is
// new (InstallBand). One primary action; the npm install command in the Install section only; no decoration: everything
// drawn is a component at work. The component count, version and date come from index.json and CHANGELOG.md at build
// time. Its frame is FrontFrame.tsx.
import { useRef } from 'react'
import { Container } from '@munero/brickyard/Container'
import { Link } from '@munero/brickyard/Link'
import facts from 'virtual:brickyard/index-facts'
import { AtWork } from './front/AtWork'
import { BothSchemes } from './front/BothSchemes'
import { FirstView } from './front/FirstView'
import { InstallBand } from './front/InstallBand'
import { LiveParts } from './front/LiveParts'
import { AT_REST } from './front/parts'
import { useBoarding } from './front/useBoarding'
import { useStates } from './front/useStates'
import styles from './Landing.module.css'

export function Landing() {
  const page = useRef<HTMLDivElement>(null)
  const boarding = useBoarding()
  const states = useStates(page, AT_REST)
  return (
    <div ref={page} className={styles.page}>
      <FirstView boarding={boarding} state={states['ferry.ramp']} />
      <Container width="page">
        <section className={`${styles.section} ${styles.beside}`} aria-labelledby="states">
          <div className={styles.head}>
            <h2 id="states" className={styles.title}>
              Each part reports its own state
            </h2>
            <div className={styles.text}>
              <p>The message is empty, so its field reports an error. Write one, send it, and watch each data-state change. You give a component one test ID, and its parts take theirs from it.</p>
              <Link href="/testing/" variant="standalone">
                How to test an app built with Brickyard
              </Link>
            </div>
          </div>
          <LiveParts states={states} />
        </section>
      </Container>
      <section aria-labelledby="aaa">
        <Container width="page">
          <div className={`${styles.section} ${styles.lead}`}>
            <div className={styles.head}>
              <h2 id="aaa" className={styles.title}>
                What AAA covers
              </h2>
              <div className={styles.text}>
                <p>Text contrast is at least 7:1, in light and in dark. The ratios below are measured from the theme's own colours. Controls are at least 44 by 44 px, and keyboard focus is always visible.</p>
              </div>
            </div>
          </div>
        </Container>
        <BothSchemes />
        <Container width="page">
          <p className={styles.check}>
            You still check reading level, section headings, and sign language or audio description for video. <a href="/docs/overview/#accessibility-wcag-22-aaa">What the components do for each criterion</a>
          </p>
        </Container>
      </section>
      <Container width="page">
        <section className={styles.section} aria-labelledby="work">
          <div className={styles.head}>
            <h2 id="work" className={styles.title}>
              More of the {facts.components} components, at work
            </h2>
            <div className={styles.text}>
              <p>Two screens, two themes, one set of components. Every control works.</p>
              <Link href="/components/" variant="standalone">
                See all {facts.components} components
              </Link>
            </div>
          </div>
          <AtWork />
        </section>
      </Container>
      <InstallBand />
    </div>
  )
}

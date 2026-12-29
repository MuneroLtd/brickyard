// Get started (/start/): docs/START.md, the steps from install to a first passing test. The install command and the
// README's Use example are copyable blocks; the component of the first test is the file examples/FirstTest.tsx, which
// Start.test.tsx runs, and it holds the markdown to that file, to README.md and to package.json.
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import { CopyCode } from '../CopyCode'
import { CopyPage } from '../CopyPage'
import { type GuidePageProps, split, Words } from './Guide'
import { OnThisPage } from '../OnThisPage'
import styles from './Guide.module.css'
import { FoldedContents, SidePage } from './SidePage'

/** The sections whose first code block has a Copy button, by heading id: what the button says it copies. */
const COPIED: Readonly<Record<string, { readonly what: string; readonly testId: string }>> = {
  install: { what: 'the install command', testId: 'start.install' },
  'use-it': { what: 'the example', testId: 'start.use' },
}

export function Start({ doc, markdown }: GuidePageProps) {
  const { intro, sections } = split(doc)
  return (
    <SidePage side={<OnThisPage items={doc.toc} isQuiet testId="start.toc" />} testId="start.layout">
      <Stack gap="section">
        <Stack gap="4">
          <div className={styles.title}>
            <PageHeader
              title={doc.title}
              actions={
                <div className={styles.copy}>
                  <CopyPage text={markdown} href="/start/index.md" testId="start.copy-page" />
                </div>
              }
              testId="start.header"
            />
          </div>
          <Prose size="lg">
            <Words nodes={intro} />
          </Prose>
          <FoldedContents items={doc.toc} testId="start.contents" />
        </Stack>
        {sections.map(({ id, title, nodes }) => {
          const copied = COPIED[id]
          const code = nodes.find((n) => n.type === 'code')
          return copied && code ? (
            <CopyCode key={id} id={id} title={title} text={code.value} what={copied.what} size="lg" testId={copied.testId}>
              <Prose size="lg">
                <Words nodes={nodes.filter((n) => n !== code && n.type !== 'heading')} />
              </Prose>
            </CopyCode>
          ) : (
            <Prose key={id} size="lg" as="section">
              <Words nodes={nodes} />
            </Prose>
          )
        })}
      </Stack>
    </SidePage>
  )
}

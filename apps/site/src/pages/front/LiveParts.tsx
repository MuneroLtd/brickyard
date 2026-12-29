// One small form, one part to a row: the part itself, working, then the state it has now, read from the page, and the
// test ID and component a test would name. It opens part way through (one message sent, the next not yet written), so
// the parts already differ.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Code } from '@munero/brickyard/Code'
import { Link } from '@munero/brickyard/Link'
import { Select } from '@munero/brickyard/Select'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Switch } from '@munero/brickyard/Switch'
import { TextField } from '@munero/brickyard/TextField'
import styles from './LiveParts.module.css'
import { PARTS, type PartId, type States } from './parts'

const LANGUAGES = [
  { id: 'cy', label: 'Welsh' },
  { id: 'ga', label: 'Irish' },
  { id: 'gd', label: 'Scottish Gaelic' },
] as const

const SEND_MS = 1200

/** The messages to tonight's passengers; the words cannot change while they are being sent. */
function useMessage() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [text, setText] = useState('')
  const [isTranslated, setTranslated] = useState(false)
  const [isSending, setSending] = useState(false)
  const [sent, setSent] = useState(1)
  useEffect(() => () => clearTimeout(timer.current), [])
  const isEmpty = text.trim() === ''
  return {
    text,
    setText,
    isEmpty,
    isTranslated,
    setTranslated,
    isSending,
    sent,
    send: () => {
      if (isEmpty || isSending) return
      setSending(true)
      timer.current = setTimeout(() => {
        setSending(false)
        setSent((n) => n + 1)
      }, SEND_MS)
    },
  }
}

export function LiveParts({ states }: { readonly states: States }) {
  const message = useMessage()
  const live: Readonly<Record<PartId, ReactNode>> = {
    'message.text': (
      <TextField
        label="Message to passengers"
        value={message.text}
        onChange={message.setText}
        isReadOnly={message.isSending}
        isInvalid={message.isEmpty}
        errorMessage="Write a message to send."
        testId="message.text"
      />
    ),
    'message.translate': (
      <Switch isSelected={message.isTranslated} onChange={message.setTranslated} testId="message.translate">
        Send a translation too
      </Switch>
    ),
    'message.language': <Select label="Language" options={LANGUAGES} defaultValue="cy" isDisabled={!message.isTranslated} testId="message.language" />,
    'message.send': (
      <Button isPending={message.isSending} onPress={message.send} testId="message.send">
        {message.isSending ? 'Sending…' : 'Send message'}
      </Button>
    ),
    'message.status': <StatusLine message={message.isSending ? null : `Messages sent tonight: ${message.sent}`} messageKey={message.sent} testId="message.status" />,
  }
  return (
    <ul role="list" className={styles.parts} data-testid="site.live.states">
      {PARTS.map((part) => (
        <li key={part.id} className={styles.part} data-key={part.id}>
          <div className={styles.live}>{live[part.id]}</div>
          <span className={styles.id}>
            <Code>{part.id}</Code>
          </span>
          <span className={styles.says}>
            <span className={styles.state} data-shows={states[part.id]}>
              {states[part.id]}
            </span>
            {/* On and off is not a data-state: a test reads it with toBeChecked(). */}
            {part.id === 'message.translate' ? <span className={styles.also}>{message.isTranslated ? 'checked' : 'not checked'}</span> : null}
          </span>
          <span className={styles.component}>
            <Link href={`/components/${part.component.toLowerCase()}/`} variant="standalone">
              {part.component}
            </Link>
          </span>
        </li>
      ))}
    </ul>
  )
}

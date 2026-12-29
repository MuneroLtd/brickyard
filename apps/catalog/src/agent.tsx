// An agent under a person's control, on one page: it asks for access, proposes changes, does the ones that are approved
// in a run that can be paused and stopped, and what it did can be undone. The server is made up and lives in this file;
// what it does here (check what was granted, stop between two changes, undo) is what a real one has to do.
import { AccessGrant, type AccessGrantChoice, type AccessPermission } from '@munero/brickyard/AccessGrant'
import { type ActivityEvent, ActivityTrail } from '@munero/brickyard/ActivityTrail'
import { Card } from '@munero/brickyard/Card'
import { type Change, ChangeSet, type ChangeStatus } from '@munero/brickyard/ChangeSet'
import { Container } from '@munero/brickyard/Container'
import { Link } from '@munero/brickyard/Link'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { type RunStatus, RunView } from '@munero/brickyard/RunView'
import { Stack } from '@munero/brickyard/Stack'
import { type Step, StepList } from '@munero/brickyard/StepList'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import './examples.css'

const ASSISTANT = { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' } as const
const MIRA = { kind: 'human', name: 'Mira Novak' } as const
const ZONE = 'Europe/London'

const PERMISSIONS: readonly AccessPermission[] = [
  { id: 'prices', label: 'Change prices', target: 'Spring price list', risk: { level: 'standard' } },
  { id: 'labels', label: 'Print shelf labels', target: 'Leith shop', risk: { level: 'standard' } },
  { id: 'email', label: 'Email customers', target: 'Customers with an open order', risk: { level: 'high', reason: 'An email cannot be called back.' } },
]
/** What it proposes for each permission. It proposes nothing that it was not allowed to do. */
const PROPOSALS: Readonly<Record<string, Change & { readonly done: string }>> = {
  prices: { id: 'prices', revision: '1', title: 'Raise the price of 12 products', done: 'Raised 12 prices', target: 'Spring price list', effects: ['12 prices go up by 4%.', 'Open orders keep the old price.'], reversibility: 'undoable', risk: { level: 'standard' }, requestedBy: ASSISTANT },
  labels: { id: 'labels', revision: '1', title: 'Print new shelf labels', done: 'Printed 12 shelf labels', target: 'Leith shop', effects: ['12 labels are sent to the printer.'], reversibility: 'permanent', risk: { level: 'standard' }, requestedBy: ASSISTANT },
  email: { id: 'email', revision: '1', title: 'Email 340 customers', done: 'Emailed 340 customers', target: 'Customers with an open order', effects: ['Each one gets the new prices.'], reversibility: 'permanent', risk: { level: 'high', reason: 'An email cannot be called back.' }, requestedBy: ASSISTANT },
}
const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
const now = () => new Date().toISOString()

/** Where to go when a part is finished: the next part may be off the screen. */
function Next({ to, children }: { readonly to: string; readonly children: ReactNode }) {
  return (
    <p className="demo-text">
      <Link href={`#${to}`} variant="standalone">
        {children}
      </Link>
    </p>
  )
}

interface Run {
  readonly ids: readonly string[]
  readonly status: RunStatus
  readonly detail?: string
  readonly startedAt: string
  readonly endedAt?: string
}

/** The page as the catalogue shows it. The site gives the example its own heading and words (apps/site, Examples). */
export function AgentPage() {
  return (
    <Container testId="agent.page">
      <Stack gap="section">
        <PageHeader title="An agent under control" sub="from the request for access to the undo" />
        <p className="demo-text">
          An agent asks for access, proposes changes, makes the ones you approve, and one of them can be undone. The server on this page is made up: in your app, the server checks what was granted, stops the work and does the undo.
        </p>
        <AgentExample />
      </Stack>
    </Container>
  )
}

export function AgentExample() {
  const [access, setAccess] = useState<{ status: 'waiting' | 'granted' | 'denied' | 'revoked'; granted?: readonly string[]; endsAt?: string | null; sending?: AccessGrantChoice }>({ status: 'waiting' })
  const [changes, setChanges] = useState<readonly Change[]>([])
  const [run, setRun] = useState<Run>()
  const [events, setEvents] = useState<readonly ActivityEvent[]>([])
  /** What the made-up server was asked for. It is read between two changes, so a change is never cut in half. */
  const asked = useRef<{ want: 'go' | 'pause' | 'stop'; ids: string[]; isOn: boolean; isHere: boolean }>({ want: 'go', ids: [], isOn: false, isHere: true })
  useEffect(() => {
    const server = asked.current
    server.isHere = true
    return () => {
      server.isHere = false
    }
  }, [])

  const setChange = (id: string, status: ChangeStatus) => setChanges((all) => all.map((c) => (c.id === id ? { ...c, status } : c)))
  const setEvent = (id: string, over: Partial<ActivityEvent>) => setEvents((all) => all.map((e) => (e.id === id ? { ...e, ...over } : e)))
  const log = (event: Omit<ActivityEvent, 'at'>) => setEvents((all) => [{ ...event, at: now() }, ...all])

  const start = async (ids: readonly string[]) => {
    const server = asked.current
    // Approved while a run is on: that run does it too.
    if (server.isOn) {
      server.ids.push(...ids)
      setRun((r) => r && { ...r, ids: [...server.ids] })
      return
    }
    server.want = 'go'
    server.ids = [...ids]
    server.isOn = true
    setRun({ ids, status: 'running', startedAt: now() })
    const isWanted = (want: 'pause' | 'stop') => server.want === want
    let done = 0
    for (const id of server.ids) {
      while (isWanted('pause') && server.isHere) {
        setRun((r) => (r && r.status !== 'paused' ? { ...r, status: 'paused' } : r))
        await pause(100)
      }
      if (isWanted('stop') || !server.isHere) break
      setChange(id, 'applying')
      await pause(2000)
      const proposal = PROPOSALS[id]
      if (!proposal) continue
      setChange(id, 'applied')
      log({ id, actor: ASSISTANT, action: proposal.done, target: proposal.target, ...(proposal.reversibility === 'undoable' ? { undo: { status: 'available' } } : {}) })
      done += 1
    }
    server.isOn = false
    const isWhole = done === server.ids.length
    for (const id of server.ids.slice(done)) setChange(id, 'skipped')
    setRun((r) => r && { ...r, status: isWhole ? 'done' : 'stopped', endedAt: now(), detail: isWhole ? 'All of it is done.' : `${done} of ${server.ids.length} changes were made. They are kept.` })
  }
  const ask = (want: 'go' | 'pause' | 'stop', status: RunStatus) => async () => {
    await pause(400)
    // The run may have ended in the meantime. Then there is nothing to stop.
    if (!asked.current.isOn) return
    asked.current.want = want
    setRun((r) => r && { ...r, status })
  }

  const steps: readonly Step[] = (run?.ids ?? []).map((id) => {
    const change = changes.find((c) => c.id === id)
    const status = change?.status === 'applied' ? 'done' : change?.status === 'applying' ? 'current' : change?.status === 'skipped' ? 'stopped' : 'next'
    return { id, name: change?.title ?? id, status }
  })
  const isDecided = changes.length > 0 && changes.every((c) => c.status !== undefined && c.status !== 'waiting')
  const hasEnded = run?.status === 'done' || run?.status === 'stopped'

  return (
      <Stack gap="section">
        <Card title="1. Access" region headingId="agent-access">
          <Stack gap="4">
            <AccessGrant
              requestedBy={ASSISTANT}
              reason="To bring the spring prices up to date"
              permissions={PERMISSIONS}
              periods={[{ id: 'hour', label: 'For 1 hour' }, { id: 'open', label: 'Until I remove it', isOpenEnded: true }]}
              timeZone={ZONE}
              revokeEffect="It stops after the change it is making. Changes it has made stay."
              status={access.status}
              granted={access.granted}
              endsAt={access.endsAt}
              pendingChoice={access.sending}
              onGrant={async ({ permissions, period }) => {
                await pause(600)
                setAccess({ status: 'granted', granted: permissions, endsAt: period === 'open' ? null : new Date(Date.now() + 3_600_000).toISOString() })
                log({ id: 'granted', actor: MIRA, action: 'Granted access', target: ASSISTANT.name })
                setChanges(permissions.flatMap((id) => PROPOSALS[id] ?? []))
              }}
              onDeny={async () => {
                await pause(600)
                setAccess({ status: 'denied' })
                log({ id: 'denied', actor: MIRA, action: 'Denied access', target: ASSISTANT.name })
              }}
              onRevoke={async () => {
                await pause(600)
                setAccess({ status: 'revoked' })
                log({ id: 'revoked', actor: MIRA, action: 'Revoked access', target: ASSISTANT.name })
                // Without access, nothing that waits can be approved, and the run goes no further.
                setChanges((all) => all.map((c) => (c.status === undefined || c.status === 'waiting' ? { ...c, status: 'expired', statusDetail: 'Access was revoked.' } : c)))
                if (asked.current.isOn) {
                  asked.current.want = 'stop'
                  setRun((r) => r && { ...r, status: 'stopping' })
                }
              }}
              testId="agent.access"
            />
            {changes.length > 0 ? <Next to="agent-changes">Go to the changes it proposes</Next> : null}
          </Stack>
        </Card>
        <Card title="2. Changes" region headingId="agent-changes">
          <Stack gap="4">
            {access.status === 'waiting' || changes.length === 0 ? (
              <p className="demo-text">Nothing is proposed before access is granted.</p>
            ) : (
              <ChangeSet
                label="Changes to the spring prices"
                changes={changes}
                ifOneFails="continues"
                onSend={async (decisions) => {
                  await pause(600)
                  for (const d of decisions) setChange(d.id, d.choice === 'approve' ? 'approved' : 'rejected')
                  const approved = decisions.filter((d) => d.choice === 'approve').map((d) => d.id)
                  if (approved.length > 0) void start(approved)
                }}
                testId="agent.changes"
              />
            )}
            {run ? <Next to="agent-run">Go to the run</Next> : null}
          </Stack>
        </Card>
        <Card title="3. The run" region headingId="agent-run">
          <Stack gap="4">
            {run ? (
              <RunView
                name="Update the spring prices"
                status={run.status}
                statusDetail={run.detail}
                timeZone={ZONE}
                startedBy={ASSISTANT}
                startedAt={run.startedAt}
                endedAt={run.endedAt}
                onPause={ask('pause', 'pausing')}
                onResume={ask('go', 'running')}
                onStop={ask('stop', 'stopping')}
                testId="agent.run"
              >
                <StepList label="Changes in this run" steps={steps} testId="agent.steps" />
              </RunView>
            ) : (
              <p className="demo-text">{isDecided ? 'Nothing was approved, so nothing runs.' : 'It starts when a change is approved.'}</p>
            )}
            {hasEnded ? <Next to="agent-activity">Go to the activity</Next> : null}
          </Stack>
        </Card>
        <Card title="4. Activity" region headingId="agent-activity">
          <ActivityTrail
            label="Activity of the assistant"
            timeZone={ZONE}
            events={events}
            onUndo={async (id) => {
              setEvent(id, { undo: { status: 'pending' } })
              await pause(900)
              setEvent(id, { undo: undefined, undone: { by: MIRA, at: now() } })
              log({ id: `undid-${id}`, actor: MIRA, action: 'Put 12 prices back', target: 'Spring price list' })
            }}
            testId="agent.activity"
          />
        </Card>
      </Stack>
  )
}

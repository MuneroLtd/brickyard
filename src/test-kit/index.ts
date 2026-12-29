// The test kit (@munero/brickyard/test-kit), for Vitest and Testing Library: the one way a test makes a user-event
// instance. setupUser() is userEvent.setup() tied to the test that called it, so a test that ends, above all by timing
// out, stops its user rather than leaving it typing into the next test. An app's Vitest setup file installs it:
//
//   // vitest.config.ts: test.setupFiles: ['./src/test/setup.ts']; in that file:
//   import { installTestKit } from '@munero/brickyard/test-kit'
//   installTestKit()
//
// and a test calls `const user = setupUser()` where it called userEvent.setup().
//
// Needs Vitest 3.2.0 or later and @testing-library/user-event ^14.5.0, devDependencies of the app (not peer
// dependencies of Brickyard: docs/OVERVIEW.md -> What the Node-side subpaths run inside). It checks them when it loads: it throws
// on an older one, checks user-event by its API where it cannot read a version (Vitest's browser mode included), warns
// once if it can read no Vitest, and refuses a test whose context has no signal (Vitest before 3.2.0).
//
// Why: user-event does not see Vitest's timeout. A test that times out in the middle of `user.type` keeps pressing keys
// after Vitest has moved on, and the following tests fail on keys they never pressed: one timeout reads as several
// unrelated bugs. user-event waits before every key and pointer step after the first, by its `delay` (0 unless given),
// and calls `advanceTimers` with that delay at the start of each wait (testing-library.com/docs/user-event/options,
// advanceTimers and delay). This instance's `advanceTimers` lets the wait end only while its test is running. When the
// test times out, the wait rejects with the reason and the action stops before its next step; when it ends, a wait
// already running never settles (a call the test forgot to await is dropped in silence), and a wait that starts later
// (a call made in an onTestFinished hook) rejects at once, naming why.
//
// The check runs when the wait's own timer fires, not when the wait starts, so a timeout that lands mid-wait still
// stops the next key: user-event schedules its timer just before calling `advanceTimers`, so this one, on the same
// clock with the same delay, fires after it, and only microtasks run between the check and the key it guards. Fake
// timers keep that order: both timers are faked, and the test's own `advanceTimers` (vi.advanceTimersByTime) fires them
// in order. Vitest aborts a test's signal the moment it times out (vitest.dev/guide/test-context, signal; 3.2+).
import * as userEventModule from '@testing-library/user-event'
import type { Options, UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach } from 'vitest'
import { checkPeerFloors, peerFloorError } from '../internal/peerFloors'

const userEvent = userEventModule.default

/**
 * What the kit runs inside: Vitest 3.2.0 or later, the first to abort a test's signal the moment it times out
 * (vitest.dev/guide/test-context, signal), which is what stops a test's users; and user-event ^14.5.0, the first to
 * export the Options and UserEvent types the kit's own are built on. Not peer dependencies (an optional peer made every
 * app's Vitest and user-event count as production: src/internal/peerFloors.ts), so the kit checks them when it loads.
 */
const ENTRY = '@munero/brickyard/test-kit'
const VITEST = { name: 'vitest', range: '>=3.2.0' }
const USER_EVENT = {
  name: '@testing-library/user-event',
  range: '^14.5.0',
  // Without Node's built-ins (Vitest's browser mode) the version cannot be read: 14.5.0 is the first to add the named
  // userEvent export beside the default one (dist/esm/index.js of 14.4.3 and 14.5.0), and setup() is what the kit calls.
  detect: (): string | null => {
    if (typeof (userEventModule.default as Partial<typeof userEvent> | undefined)?.setup !== 'function') return 'found one whose default export has no setup()'
    return 'userEvent' in userEventModule ? null : 'found one without the named userEvent export, which 14.5.0 added'
  },
}

// Vitest's version is checked from its package.json here where Node's built-ins exist, and by the test's signal in
// beginTest everywhere (a browser included).
checkPeerFloors(ENTRY, [VITEST, USER_EVENT], import.meta.url)

/**
 * The lifetimes of the tests running now, one per attempt, by the test's signal: every test has its own, so tests that
 * run concurrently each keep theirs. A retry or repeat of a test reuses its signal: Vitest 4.1 creates a test's context,
 * and its signal, once per test (@vitest/runner 4.1.12, createTestContext and runTest's retry loop, read 2026-11-30;
 * vitest.dev/guide/test-context says each retry gets a new signal, which this version does not do), so each attempt
 * replaces the lifetime its previous attempt left under that key.
 */
const running = new Map<AbortSignal, Lifetime>()

/** Why a user stops when its test has ended. */
const ENDED = 'the test that set this user up has ended'

/**
 * One test's lifetime: `stop` aborts with the test's signal (it timed out: the user's next wait rejects, as the
 * awaiting test has failed), and `ended` is set when the test ends: a wait already running never settles, so a call the
 * test left in flight is dropped in silence (as userEvent.setup() let it finish in silence) rather than becoming an
 * unhandled rejection, and a wait that starts afterwards rejects at once.
 */
interface Lifetime {
  readonly stop: AbortController
  ended: boolean
}

/**
 * Starts the lifetime the users set up in a test share (installTestKit calls it before each test, with the test's
 * signal). It ends when the test ends ({@link endTest}) or as soon as Vitest aborts the test's signal, which it does
 * the moment the test times out, before any afterEach hook runs.
 */
export function beginTest(signal: AbortSignal): void {
  // Vitest 3.2.0 is the first to give a test's context its signal; read by shape, as jsdom swaps the global AbortSignal.
  const given = signal as Partial<AbortSignal> | undefined
  if (typeof given?.aborted !== 'boolean' || typeof given.addEventListener !== 'function') {
    throw peerFloorError(ENTRY, [{ floor: VITEST, seen: 'found one whose test context has no signal, which 3.2.0 added' }])
  }
  const stop = new AbortController()
  // A signal already aborted when an attempt begins is a previous attempt's: that attempt timed out and this is its
  // retry. This attempt's users run, and stop when it ends (endTest), since the signal cannot abort a second time.
  if (!signal.aborted) signal.addEventListener('abort', () => stop.abort(signal.reason), { once: true })
  running.set(signal, { stop, ended: false })
}

/**
 * Ends the lifetime of the test with this signal (installTestKit calls it after each test): its users stop, and a call
 * still in flight is dropped (it never settles). With no signal, every running test's lifetime ends.
 */
export function endTest(signal?: AbortSignal): void {
  const ended = signal === undefined ? [...running.values()] : [running.get(signal)]
  for (const lifetime of ended) if (lifetime !== undefined) lifetime.ended = true
  if (signal === undefined) running.clear()
  else running.delete(signal)
}

/**
 * Installs the kit in a Vitest setup file: beginTest with each test's signal before it, endTest with the same signal
 * after it (both hooks receive the test's context: vitest.dev/api/hooks). Call it once, at the top level of a file in
 * `test.setupFiles`.
 */
export function installTestKit(): void {
  beforeEach(({ signal }) => {
    beginTest(signal)
  })
  afterEach(({ signal }) => {
    endTest(signal)
  })
}

/** userEvent.setup()'s options, with `delay` a number: a `null` delay skips the waits the stop works through. */
export type SetupUserOptions = Omit<Options, 'delay'> & { readonly delay?: number }

/** The part of Vitest's test context the kit reads: the test's signal, and its own finish hook. */
export interface TestLifetimeContext {
  readonly signal: AbortSignal
  readonly onTestFinished?: (fn: () => void) => void
}

/** The lifetime a user belongs to: its test's, from the context when given, else the one test running. */
function lifetimeFor(context: TestLifetimeContext | undefined): Lifetime {
  if (context !== undefined) {
    const known = running.get(context.signal)
    if (known !== undefined) return known
    if (context.onTestFinished === undefined) {
      throw new Error("setupUser(options, context) is given a context that is not a running test's: pass the test's own context, or install the kit with installTestKit() in a setup file")
    }
    beginTest(context.signal)
    context.onTestFinished(() => endTest(context.signal))
    return lifetimeFor(context)
  }
  const [only, ...others] = running.values()
  if (only === undefined) throw new Error('setupUser() is called inside a test, which the user it makes belongs to (and installTestKit() runs in a setup file)')
  if (others.length > 0) {
    throw new Error("setupUser() is called while tests run concurrently, so it cannot tell which test is calling: pass the test's context, setupUser(options, context) (e.g. it.concurrent('…', async (context) => …)), so the user belongs to its own test")
  }
  return only
}

/**
 * userEvent.setup() for the running test. `delay` must be a number (user-event's default is 0). A test on fake timers
 * passes its `advanceTimers` as it would to userEvent.setup(). A test that runs concurrently passes its own context
 * (Vitest's global hooks cannot tell concurrent tests apart: vitest.dev/api/hooks, onTestFinished). Throws outside a
 * running test, or without a context while tests run concurrently.
 */
export function setupUser(options: SetupUserOptions = {}, context?: TestLifetimeContext): UserEvent {
  const lifetime = lifetimeFor(context)
  const { advanceTimers, ...rest } = options
  return userEvent.setup({
    ...rest,
    advanceTimers: async (delay) => {
      // A wait that starts after the test has ended belongs to a call made after it (an onTestFinished hook): that call
      // rejects at once, naming why. Only a wait already running when the test ended is dropped (it never settles).
      if (lifetime.ended) throw new Error(ENDED)
      const step = new Promise<void>((resolve, reject) => {
        globalThis.setTimeout(() => {
          if (lifetime.stop.signal.aborted) reject(lifetime.stop.signal.reason as Error)
          else if (!lifetime.ended) resolve()
        }, delay)
      })
      await Promise.all([advanceTimers?.(delay), step])
    },
  })
}

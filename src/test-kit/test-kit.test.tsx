// The test kit (@munero/brickyard/test-kit): a test that times out while user-event is still typing must not type into
// the test after it. user-event does not see Vitest's timeout, so without a stop its keystrokes carry on after Vitest
// has moved on, and the next test fails on keys it never pressed: one timeout reads as several unrelated bugs.
// setupUser() stops them; src/test/setup.ts installs the kit (installTestKit), as an app's setup file does.
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { beginTest, endTest, setupUser } from './index'

// Far more keys than the timeout lets user-event type: each key waits a timer turn first (its default `delay` of 0),
// and Node's timers fire no sooner than 1 ms, so these take 10 s or more on any host.
const LONG_TEXT = 'x'.repeat(10_000)

describe('a user set up in a test that times out mid-typing', () => {
  // `fails`: the timeout is this test's expected outcome, so it passes by timing out.
  it.fails('times out while it is still typing', { timeout: 100 }, async () => {
    const user = setupUser()
    render(<input aria-label="Box" />)
    await user.type(screen.getByRole('textbox', { name: 'Box' }), LONG_TEXT)
  })

  it('presses no key in the test after it', async () => {
    const keys: string[] = []
    const record = (event: KeyboardEvent): void => {
      keys.push(event.key)
    }
    document.addEventListener('keydown', record, true)
    try {
      // Each key the test above still had to type waits one timer turn, so a leaking user would press about one key
      // per turn here, however loaded the host is: both run on the same timers.
      for (let turn = 0; turn < 50; turn++) await new Promise((resolve) => setTimeout(resolve, 0))
      expect(keys).toEqual([])
    } finally {
      document.removeEventListener('keydown', record, true)
    }
  })
})

describe('a user whose test times out while it waits between two keys', () => {
  it('presses no key after the timeout, not even the one it was waiting to press', async () => {
    // Vitest's timeout is a timer that aborts the test's signal, and it can fire while user-event is waiting on its
    // own timer before the next key. This test's own signal stands in for Vitest's, aborted from a timer set while the
    // third key is pressed: it fires after that key, during the wait before the fourth, which a check made only as
    // each wait starts would let through.
    const timeout = new AbortController()
    beginTest(timeout.signal)
    const user = setupUser({}, { signal: timeout.signal })
    render(<input aria-label="Box" />)
    const box = screen.getByRole('textbox', { name: 'Box' })
    const afterTimeout: string[] = []
    let pressed = 0
    box.addEventListener('keydown', (event) => {
      if (timeout.signal.aborted) afterTimeout.push(event.key)
      else if (++pressed === 3) setTimeout(() => timeout.abort(new Error('timed out')), 0)
    })

    try {
      await expect(user.type(box, LONG_TEXT)).rejects.toThrow('timed out')
      expect(afterTimeout).toEqual([])
      expect(box).toHaveValue('xxx')
    } finally {
      endTest(timeout.signal)
    }
  })
})

describe('setupUser', () => {
  it('types and clicks as userEvent.setup() does while its test runs', async () => {
    const user = setupUser()
    const pressed = vi.fn()
    render(
      <>
        <input aria-label="Box" />
        <button type="button" onClick={pressed}>
          Save
        </button>
      </>,
    )
    await user.type(screen.getByRole('textbox', { name: 'Box' }), 'hello')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('textbox', { name: 'Box' })).toHaveValue('hello')
    expect(pressed).toHaveBeenCalledOnce()
  })

  it("passes a fake-timer test's advanceTimers through, with a delay", async () => {
    // shouldAdvanceTime: Testing Library's async wrapper ends each action on a setTimeout(0) it advances only under
    // Jest's fake timers (@testing-library/react dist/pure.js, jestFakeTimersAreEnabled), so under Vitest's fully fake
    // timers plain userEvent.setup({ advanceTimers }) hangs too (measured 2026-11-30, with and without the kit).
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const advance = vi.fn((ms: number) => {
        vi.advanceTimersByTime(ms)
      })
      const user = setupUser({ advanceTimers: advance, delay: 25 })
      render(<input aria-label="Box" />)
      await user.type(screen.getByRole('textbox', { name: 'Box' }), 'abc')
      expect(screen.getByRole('textbox', { name: 'Box' })).toHaveValue('abc')
      expect(advance).toHaveBeenCalledWith(25)
    } finally {
      vi.useRealTimers()
    }
  })

  it('refuses to make a user outside a running test, naming why', ({ signal }) => {
    endTest()
    try {
      expect(() => setupUser()).toThrow(/inside a test/)
    } finally {
      beginTest(signal)
    }
  })
})

/** A box of its own, outside Testing Library's render: its cleanup after one concurrent test unmounts every render. */
function ownBox(label: string): HTMLInputElement {
  const box = document.createElement('input')
  box.setAttribute('aria-label', label)
  document.body.append(box)
  return box
}

/** A meeting point for two concurrent tests: each waits until both have reached it. */
function meeting(): () => Promise<void> {
  let arrived = 0
  let open: () => void = () => undefined
  const both = new Promise<void>((resolve) => {
    open = resolve
  })
  return async () => {
    arrived += 1
    if (arrived === 2) open()
    await both
  }
}

// Vitest runs these two at once. Its global hooks do not know which concurrent test is running ("If you are running
// tests concurrently, you should always use onTestFinished hook from the test context since Vitest doesn't track
// concurrent tests in global hooks", vitest.dev/api/hooks, onTestFinished, read 2026-11-30), so a concurrent test hands
// setupUser its own context, and each user lives and stops with its own test.
describe.concurrent('users in two tests that run at the same time', () => {
  const meet = meeting()

  // Hover, not typing: two users typing at once share the document's one focus, so each would type into the other's box.
  it('the test that ends first stops only its own user', async ({ signal, onTestFinished, expect }) => {
    await meet()
    const box = ownBox('Short')
    const entered = vi.fn()
    box.addEventListener('pointerenter', entered)
    try {
      const user = setupUser({}, { signal, onTestFinished })
      await user.hover(box)
      await user.unhover(box)
      expect(entered).toHaveBeenCalledTimes(1)
    } finally {
      box.remove()
    }
  })

  it('the other test goes on to the end after the first has ended', async ({ signal, onTestFinished, expect }) => {
    await meet()
    const box = ownBox('Long')
    const entered = vi.fn()
    box.addEventListener('pointerenter', entered)
    try {
      const user = setupUser({ delay: 20 }, { signal, onTestFinished })
      for (let pass = 0; pass < 10; pass++) {
        await user.hover(box)
        await user.unhover(box)
      }
      expect(entered).toHaveBeenCalledTimes(10)
    } finally {
      box.remove()
    }
  })
})

describe.concurrent('setupUser() without a context while two tests run', () => {
  const meet = meeting()
  let checked: () => void = () => undefined
  const done = new Promise<void>((resolve) => {
    checked = resolve
  })

  it('refuses, naming the form that works', async ({ expect }) => {
    await meet()
    try {
      expect(() => setupUser()).toThrow(/concurrently.*setupUser\(options, context\)/)
    } finally {
      checked()
    }
  })

  it('(the other test, running meanwhile)', async () => {
    await meet()
    await done
  })
})

// A call a test forgets to await is still in its last wait when the test ends. userEvent.setup() let it finish in
// silence; ending it with a rejection would fail the run on an unhandled rejection, so the kit drops it instead: it
// never settles and presses nothing more. A test that times out still rejects its call (the between-keys test above).
describe('a call still in flight when its test ends', () => {
  it('is dropped, not rejected, and does nothing more', async () => {
    const own = new AbortController()
    beginTest(own.signal)
    const box = ownBox('Floating')
    const entered = vi.fn()
    box.addEventListener('pointerenter', entered)
    const settled = vi.fn()
    try {
      const user = setupUser({ delay: 300 }, { signal: own.signal })
      // Left in flight, as a test that forgets an await leaves it.
      user.hover(box).then(
        () => settled('resolved'),
        (error: unknown) => settled('rejected', error),
      )
      while (entered.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
      endTest(own.signal)
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(settled).not.toHaveBeenCalled()
      expect(entered).toHaveBeenCalledTimes(1)
    } finally {
      endTest(own.signal)
      box.remove()
    }
  })
})

// A call made after the test has ended (in an onTestFinished hook, which Vitest runs after the afterEach hooks that end
// the kit's lifetime) is not in flight: it rejects at once, naming why, as it did before the kit dropped in-flight calls.
describe('a call made after its test has ended', () => {
  it('rejects at once, naming why', ({ onTestFinished }) => {
    const user = setupUser()
    const box = ownBox('After')
    onTestFinished(async () => {
      try {
        await expect(user.click(box)).rejects.toThrow('the test that set this user up has ended')
      } finally {
        box.remove()
      }
    }, 3000)
  })
})

// Vitest 4.1 makes a test's context, and with it its signal, once per test, and a retry reuses it: after a timed-out
// attempt the signal stays aborted (@vitest/runner 4.1.12, createTestContext and runTest's retry loop). The retry's users
// must still work. Only the first attempt times out, by waiting on a promise that never settles: the attempt number is
// the test's `task.result.retryCount` (the context's `task` is the test, vitest.dev/guide/test-context; runTest raises
// `retryCount` before each retry, @vitest/runner 4.1.12). The retry's own work (render, type two keys) took at most
// 1152 ms in five runs on a shared host at load 50 to 69, so the 6000 ms timeout leaves it more than five times that.
describe('a test retried after an attempt timed out', () => {
  it('gets users that work on the retry', { retry: 1, timeout: 6000 }, async ({ task }) => {
    if ((task.result?.retryCount ?? 0) === 0) await new Promise<never>(() => undefined)
    const user = setupUser()
    render(<input aria-label="Retried" />)
    const box = screen.getByRole('textbox', { name: 'Retried' })
    await user.type(box, 'ok')
    expect(box).toHaveValue('ok')
  })
})

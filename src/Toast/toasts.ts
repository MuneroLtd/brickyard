// The messages a ToastRegion shows, held outside React: the work that ends may belong to no screen that is still open (a
// finished request, a socket's message), so whatever hears of it can call `toasts.show` with no hook and no provider.
// Nothing here has a clock: a message leaves when a person closes it, or when the app does.

export type ToastTone = 'neutral' | 'success' | 'danger'

/** One thing to do about the message: go somewhere (`href`) or act (`onPress`). Either closes it. */
export type ToastAction = { readonly label: string; readonly href: string } | { readonly label: string; readonly onPress: () => void }

export interface ToastMessage {
  /** Names the piece of work, so that its next message takes the place of its last one ("export-march"). One is made up if you give none. */
  readonly id?: string
  /** What happened, in words that make sense on any page: "The March export is ready." Never "Success". */
  readonly title: string
  /** One more sentence: the reason, or what happens next. */
  readonly text?: string
  /** danger is a failure: it is announced at once and stands first. The others wait for a pause. @default neutral */
  readonly tone?: ToastTone
  /** One thing to do about it. It must be possible elsewhere too. */
  readonly action?: ToastAction
}

export interface ShownToast extends ToastMessage {
  readonly id: string
  readonly tone: ToastTone
  /** Differs each time a message is shown, so that one with the same id and words is announced again. */
  readonly turn: number
}

export interface Toasts {
  /** Shows a message, newest first, and gives back its id. Call it in the browser: on a server it does nothing. */
  readonly show: (message: ToastMessage) => string
  /** Closes one message, for when it is no longer true. */
  readonly close: (id: string) => void
  /** Closes them all. */
  readonly closeAll: () => void
  /** What is shown now: failures first, then the rest, each newest first. */
  readonly list: () => readonly ShownToast[]
  /** Calls back after each change; returns the way to stop. */
  readonly subscribe: (onChange: () => void) => () => void
}

export function createToasts(): Toasts {
  let shown: readonly ShownToast[] = []
  let turn = 0
  const listeners = new Set<() => void>()
  const set = (next: readonly ShownToast[]) => {
    shown = [...next.filter((t) => t.tone === 'danger'), ...next.filter((t) => t.tone !== 'danger')]
    for (const listener of listeners) listener()
  }
  return {
    show(message) {
      turn += 1
      const id = message.id ?? `toast-${turn}`
      // A server keeps this module between requests: a message held there would reach another person.
      if (typeof document !== 'undefined') set([{ ...message, id, tone: message.tone ?? 'neutral', turn }, ...shown.filter((t) => t.id !== id)])
      return id
    },
    close(id) {
      if (shown.some((t) => t.id === id)) set(shown.filter((t) => t.id !== id))
    },
    closeAll() {
      if (shown.length) set([])
    },
    list: () => shown,
    subscribe(onChange) {
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
      }
    },
  }
}

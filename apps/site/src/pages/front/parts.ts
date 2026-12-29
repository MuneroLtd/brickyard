// The parts whose data-state the front page reads from itself (useStates.ts), each with the state it has when the page
// opens, which is what the static page says.

/** The rows of the live list: one form's parts, in the order they are used. The form opens after a first message. */
export const PARTS = [
  { id: 'message.text', component: 'TextField', atRest: 'error' },
  { id: 'message.translate', component: 'Switch', atRest: 'idle' },
  { id: 'message.language', component: 'Select', atRest: 'disabled' },
  { id: 'message.send', component: 'Button', atRest: 'idle' },
  { id: 'message.status', component: 'StatusLine', atRest: 'success' },
] as const

export type PartId = (typeof PARTS)[number]['id']
export type States = Readonly<Record<PartId | 'ferry.ramp', string>>

/** `ferry.ramp` is the last step of the first view's example: its state is the large word. */
export const AT_REST = { 'ferry.ramp': 'idle', ...Object.fromEntries(PARTS.map((p) => [p.id, p.atRest])) } as States

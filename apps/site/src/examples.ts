// The Examples section (/examples/): whole screens made of Brickyard's components. A `frame` is a page with a bar, a menu
// and a main of its own, so it is shown in a window; the others are part of the page (pages/Example.tsx).
export interface ExampleEntry {
  readonly id: string
  readonly label: string
  readonly about: string
  /** The components to look at in it. */
  readonly uses: readonly string[]
  /** The catalogue page that shows it alone. */
  readonly frame?: 'shell' | 'site'
}

export const EXAMPLES: readonly ExampleEntry[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    about: 'Widgets that the reader can add, remove, move and resize. The layout is saved in this browser.',
    uses: ['WidgetGrid', 'Widget', 'KeyValue', 'Meter', 'Progress'],
  },
  {
    id: 'agent',
    label: 'Agent control',
    about: 'An agent asks for access, proposes changes and makes the ones you approve. One of them can be undone. The server here is made up: in your app, the server checks what was granted, stops the work and does the undo.',
    uses: ['AccessGrant', 'ChangeSet', 'RunView', 'StepList', 'ActivityTrail'],
  },
  { id: 'app', label: 'App page', about: 'A project page with a menu beside it, which becomes a tab bar on a phone.', uses: ['AppShell', 'AppBar', 'AppNav', 'Split', 'RowList'], frame: 'shell' },
  { id: 'publication', label: 'Publication', about: 'The front page of a magazine, with its sections in the bar.', uses: ['AppBar', 'Card', 'Prose', 'Figure', 'MediaTile'], frame: 'site' },
]

export const examplePath = (id: string) => `/examples/${id}/`

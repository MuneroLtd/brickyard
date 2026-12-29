// Keymap in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
// It renders no element of its own (a document listener and its children), so the index records no root.
import type { CatalogueEntry } from '../component-index'
import { Kbd } from '../Kbd/Kbd'
import { EscapeLayer, KeymapProvider } from './Keymap'

const BINDINGS = [{ id: 'mute', key: 'm', shift: false, repeat: false, description: 'Mute' }] as const

export const states: CatalogueEntry['states'] = [
  {
    name: 'a provider around a page',
    render: () => (
      <KeymapProvider bindings={BINDINGS}>
        <p>The app.</p>
      </KeymapProvider>
    ),
  },
  {
    name: 'an escape layer around a panel of the app',
    render: () => (
      <KeymapProvider bindings={BINDINGS}>
        <EscapeLayer onEscape={() => undefined} modal={false}>
          <p>A panel Esc closes first.</p>
        </EscapeLayer>
      </KeymapProvider>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: () => (
    <KeymapProvider bindings={BINDINGS}>
      <p>
        <Kbd keys="m" /> mutes, wherever you are in the app.
      </p>
    </KeymapProvider>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <pre>
      <code>{"useKeyBinding(\n  'mute',\n  toggleMute,\n)"}</code>
    </pre>
  ),
}

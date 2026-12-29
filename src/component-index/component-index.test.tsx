// The component index kit is an instrument: each check is watched failing here on the failure it exists to catch.
import { describe, expect, it } from 'vitest'
import { tid } from '../utils'
import { catalogueName, catalogueRoot, type CatalogueState, measureComponent, staleComponents } from './index'

const one = (render: CatalogueState['render']): { readonly states: readonly CatalogueState[] } => ({ states: [{ name: 'only', render }] })

describe('the component index kit', () => {
  it('measures the root role, roles, parts, data-state and React Aria state attributes', () => {
    const measured = measureComponent(
      'SaveBox',
      one(({ testId }) => (
        <div data-testid={tid(testId)} data-state="pending" role="group" aria-label="Save">
          <button type="button" data-testid={tid(testId, 'save')} aria-disabled="true">
            Save
          </button>
        </div>
      )),
    )
    expect(measured.rootRoles).toEqual(['group'])
    expect(measured.roles).toEqual(['button', 'group'])
    expect(measured.testIdParts).toEqual(['save'])
    expect(measured.dataStates).toEqual(['pending'])
    expect(measured.stateAttributes).toEqual(['aria-disabled'])
    expect(measured.states[0]?.name).toBe('only')
  })

  it("leaves out React Aria's live announcer, which stays on the page after the component that spoke", () => {
    const announcer = document.createElement('div')
    announcer.dataset.liveAnnouncer = 'true'
    announcer.innerHTML = '<div role="log" aria-live="polite"></div>'
    document.body.prepend(announcer)
    const quiet = measureComponent('Quiet', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle" role="group" aria-label="Quiet" />))
    announcer.remove()
    expect(quiet.roles).toEqual(['group'])
    const chat = measureComponent('Chat', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle" role="log" aria-label="Chat" />))
    expect(chat.roles).toEqual(['log'])
  })

  it("records each part's data-state values per state and in total: the root's left to dataStates, parts without one left out", () => {
    const measured = measureComponent('Uploads', {
      states: [
        {
          name: 'sending',
          render: ({ testId }) => (
            <ul data-testid={tid(testId)} data-state="pending">
              <li data-testid={tid(testId, 'file')} data-state="success">a.png</li>
              <li data-testid={tid(testId, 'file')} data-state="loading">b.png</li>
              <li data-testid={tid(testId, 'note')}>Two files</li>
            </ul>
          ),
        },
        {
          name: 'failed',
          render: ({ testId }) => (
            <ul data-testid={tid(testId)} data-state="error">
              <li data-testid={tid(testId, 'file')} data-state="error">a.png</li>
              <li data-testid={tid(testId, 'retry')} data-state="idle">Try again</li>
            </ul>
          ),
        },
      ],
    })
    expect(measured.states.map((s) => s.partDataStates)).toEqual([{ file: ['loading', 'success'] }, { file: ['error'], retry: ['idle'] }])
    expect(measured.partDataStates).toEqual({ file: ['error', 'loading', 'success'], retry: ['idle'] })
    expect(measured.dataStates).toEqual(['error', 'pending'])
  })

  it('names the root catalogue.<kebab> and reads a component name from its catalogue path', () => {
    expect(catalogueRoot('TypedConfirm')).toBe('catalogue.typed-confirm')
    expect(catalogueName('./TypedConfirm/TypedConfirm.catalogue.tsx')).toBe('TypedConfirm')
    expect(() => catalogueName('./TypedConfirm/Other.catalogue.tsx')).toThrow(/is not <Name>\/<Name>\.catalogue\.tsx/)
  })

  it('refuses a data-testid rendered without a testId', () => {
    expect(() => measureComponent('Leaky', one(({ testId }) => <div data-testid={testId ?? 'leaky.box'} data-state="idle" />))).toThrow(/renders test IDs without a testId: leaky\.box/)
  })

  it("lets React Aria's own test IDs through, and nothing else off the scheme", () => {
    expect(() => measureComponent('Layered', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle"><div data-testid="underlay" /></div>))).not.toThrow()
    expect(() => measureComponent('Odd', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle"><div data-testid={testId === undefined ? undefined : `${testId}.Part`} /></div>))).toThrow(/off the scheme: catalogue\.odd\.Part/)
  })

  it('refuses a test ID outside the root', () => {
    expect(() => measureComponent('Wide', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle"><span data-testid={testId === undefined ? undefined : 'elsewhere.thing'} /></div>))).toThrow(/outside its root: elsewhere\.thing/)
  })

  it("refuses a data-state that is not one of the documented seven, anywhere in the tree", () => {
    expect(() => measureComponent('Opened', one(({ testId }) => <div data-testid={tid(testId)} data-state="idle"><span data-state="open" /></div>))).toThrow(/data-state values that are not .*: open/)
  })

  it('refuses a root without data-state', () => {
    expect(() => measureComponent('Bare', one(({ testId }) => <div data-testid={tid(testId)} />))).toThrow(/catalogue\.bare \(only\): the root carries no data-state/)
  })

  it('refuses a component with no states', () => {
    expect(() => measureComponent('Empty', { states: [] })).toThrow(/no states/)
  })

  it('names the components a stale index differs on, for a list or a keyed index', () => {
    const before = JSON.stringify({ components: [{ name: 'A', x: 1 }, { name: 'B', x: 1 }] })
    const after = JSON.stringify({ components: [{ name: 'A', x: 1 }, { name: 'B', x: 2 }, { name: 'C', x: 1 }] })
    expect(staleComponents(before, after)).toEqual(['B', 'C'])
    expect(staleComponents(JSON.stringify({ components: { A: 1 } }), JSON.stringify({ components: { A: 2 } }))).toEqual(['A'])
    expect(staleComponents(undefined, after)).toEqual(['A', 'B', 'C'])
  })
})

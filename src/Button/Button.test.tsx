import { render, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { setupUser } from '../test-kit'
import { type FormEvent, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Icon } from '../Icon'
import { expectNoAxeViolations } from '../test/a11y'
import { type ConditionCheck, cascaded } from '../test/css'
import { Button } from './Button'

describe('Button', () => {
  it('renders a button named by its label, secondary by default, with test ID and data-state', async () => {
    render(<Button testId="notes.save">Save note</Button>)
    const button = screen.getByRole('button', { name: 'Save note' })
    expect(button).toHaveAttribute('data-variant', 'secondary')
    expect(button).toHaveAttribute('data-testid', 'notes.save')
    expect(button).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it.each(['primary', 'secondary', 'danger', 'quiet'] as const)('keeps the %s look class', (variant) => {
    render(<Button variant={variant}>Go</Button>)
    expect(screen.getByRole('button')).toHaveClass(`by-Button-${variant}`)
  })

  it('marks hover, keyboard focus and press, and runs the action once on release', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(<Button onPress={onPress}>Delete note</Button>)
    const button = screen.getByRole('button')
    await user.hover(button)
    expect(button).toHaveAttribute('data-hovered')
    await user.tab()
    expect(button).toHaveAttribute('data-focus-visible')
    await user.keyboard('{Enter}')
    expect(onPress).toHaveBeenCalledTimes(1)
    await user.keyboard(' ')
    expect(onPress).toHaveBeenCalledTimes(2)
  })

  it('pending: refuses a second press, keeps focus, says what is happening, data-state=pending', async () => {
    const user = setupUser()
    const save = vi.fn()
    function Save() {
      const [pending, setPending] = useState(false)
      return (
        <Button
          variant="primary"
          isPending={pending}
          onPress={() => {
            save()
            setPending(true)
          }}
        >
          {pending ? 'Saving note…' : 'Save note'}
        </Button>
      )
    }
    render(<Save />)
    const button = screen.getByRole('button', { name: 'Save note' })
    await user.click(button)
    await user.click(button)
    await user.keyboard('{Enter}')
    expect(save).toHaveBeenCalledTimes(1)
    expect(button).toHaveAccessibleName('Saving note…')
    expect(button).toHaveAttribute('data-state', 'pending')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveFocus()
  })

  it('disabled: exposed as disabled, ignores presses, data-state=disabled', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(
      <Button isDisabled onPress={onPress}>
        Replay
      </Button>,
    )
    const button = screen.getByRole('button')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-state', 'disabled')
    await user.click(button)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('with href: a link with the same look', async () => {
    render(
      <Button href="/orders/7" variant="primary" testId="dashboard.order-card.open">
        Open order
      </Button>,
    )
    const link = screen.getByRole('link', { name: 'Open order' })
    expect(link).toHaveAttribute('href', '/orders/7')
    expect(link).toHaveClass('by-Button-primary')
    expect(link).toHaveAttribute('data-testid', 'dashboard.order-card.open')
    await expectNoAxeViolations()
  })

  it('an icon is decorative: the name is the label only', () => {
    render(<Button icon={<svg aria-hidden="true" />}>Download</Button>)
    expect(screen.getByRole('button')).toHaveAccessibleName('Download')
  })

  it('marks data-pressed while the pointer is down', async () => {
    const user = setupUser()
    render(<Button>Hold</Button>)
    const button = screen.getByRole('button')
    await user.pointer({ keys: '[MouseLeft>]', target: button })
    expect(button).toHaveAttribute('data-pressed')
    await user.pointer({ keys: '[/MouseLeft]', target: button })
    expect(button).not.toHaveAttribute('data-pressed')
  })

  it('with href and isPending: no navigation, aria-disabled, data-state=pending; ARIA props kept', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(
      <>
        <Button href="/export" isPending onPress={onPress} aria-describedby="why" testId="test.b">
          Exporting…
        </Button>
        <p id="why">Your export is being prepared.</p>
      </>,
    )
    const link = screen.getByTestId('test.b')
    expect(link).toHaveAttribute('data-state', 'pending')
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveAccessibleDescription('Your export is being prepared.')
    await user.click(link)
    expect(onPress).not.toHaveBeenCalled()
  })
  describe('lineClamp', () => {
    const NAME = 'Alexandrakonstantinopoulou Fitzgerald of the Northern Harbour Photography Collective'

    it('holds the label and the detail to one line and keeps every word in the accessible name', async () => {
      const { container } = render(<Button lineClamp={1} detail="Photographer and printmaker" testId="t.b">{NAME}</Button>)
      const button = screen.getByRole('button', { name: `${NAME}, Photographer and printmaker` })
      expect(button).toHaveAttribute('data-line-clamp', '1')
      for (const part of [screen.getByText(NAME, { exact: false, selector: 'span' }), screen.getByTestId('t.b.detail')]) {
        expect(cascaded(part, 'Button', '-webkit-line-clamp', conditionsIn({ hover: true, narrowContainer: false }))).toBe('1')
        expect(cascaded(part, 'Button', 'overflow', conditionsIn({ hover: true, narrowContainer: false }))).toBe('hidden')
      }
      await expectNoAxeViolations(container)
    })

    it('under 30rem the detail is still hidden from sight only', () => {
      render(<Button lineClamp={1} detail="Printmaker" testId="t.b">{NAME}</Button>)
      const detail = screen.getByTestId('t.b.detail')
      for (const [prop, value] of [['position', 'absolute'], ['width', '1px'], ['clip-path', 'inset(50%)']] as const) {
        expect(cascaded(detail, 'Button', prop, conditionsIn({ hover: true, narrowContainer: true }))).toBe(value)
      }
    })

    it('a link takes it too', () => {
      render(<Button lineClamp={1} href="/people/1" testId="t.b">{NAME}</Button>)
      expect(screen.getByRole('link', { name: NAME })).toHaveAttribute('data-line-clamp', '1')
    })

    it('without it the label wraps', () => {
      render(<Button testId="t.b">{NAME}</Button>)
      const label = screen.getByText(NAME)
      expect(screen.getByTestId('t.b')).not.toHaveAttribute('data-line-clamp')
      expect(cascaded(label, 'Button', '-webkit-line-clamp', conditionsIn({ hover: true, narrowContainer: false }))).toBeUndefined()
      expect(cascaded(label, 'Button', 'overflow', conditionsIn({ hover: true, narrowContainer: false }))).toBeUndefined()
    })

    it('one line only: 2 does not type-check', () => {
      // @ts-expect-error a button's label is held to one line or not at all
      render(<Button lineClamp={2}>{NAME}</Button>)
    })
  })

  describe('iconEnd and detail', () => {
    it('iconEnd comes after the label, hidden from assistive tech; the name is the label alone', () => {
      render(
        <Button iconEnd={<Icon name="chevron-down" size="sm" />} testId="test.b">
          Atlas
        </Button>,
      )
      const button = screen.getByRole('button', { name: 'Atlas' })
      const label = screen.getByText('Atlas')
      const endSlot = screen.getByTestId('test.b.icon-end')
      expect(endSlot).toHaveAttribute('aria-hidden', 'true')
      expect(label.compareDocumentPosition(endSlot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(button.lastElementChild).toBe(endSlot)
    })

    it('iconEnd works on the link variant and while pending', () => {
      const { unmount } = render(
        <Button href="/projects" iconEnd={<Icon name="chevron-right" size="sm" />} testId="test.l">
          All projects
        </Button>,
      )
      const link = screen.getByRole('link', { name: 'All projects' })
      expect(link.lastElementChild).toBe(screen.getByTestId('test.l.icon-end'))
      unmount()
      render(
        <Button isPending iconEnd={<Icon name="chevron-down" size="sm" />} testId="test.p">
          Switching…
        </Button>,
      )
      expect(screen.getByTestId('test.p')).toHaveAttribute('data-state', 'pending')
      expect(screen.getByTestId('test.p').lastElementChild).toBe(screen.getByTestId('test.p.icon-end'))
    })

    it('detail follows the label and is part of the name, after a separator; passes axe', async () => {
      render(
        <Button variant="quiet" icon={<img src="/mark.svg" alt="" />} detail="Project" iconEnd={<Icon name="chevron-down" size="sm" />} testId="test.s">
          Harbour
        </Button>,
      )
      const button = screen.getByRole('button', { name: 'Harbour, Project' })
      const detail = screen.getByTestId('test.s.detail')
      expect(detail).toHaveTextContent('Project')
      expect(screen.getByText('Harbour').compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(detail.compareDocumentPosition(screen.getByTestId('test.s.icon-end')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(button).toContainElement(detail)
      await expectNoAxeViolations()
    })

    it('no detail, no iconEnd: no empty parts', () => {
      render(<Button testId="test.b">Save</Button>)
      expect(screen.queryByTestId('test.b.detail')).toBeNull()
      expect(screen.queryByTestId('test.b.icon-end')).toBeNull()
    })
  })

  it('with href and download: a link that saves the file instead of opening it, with or without a suggested name', () => {
    render(
      <>
        <Button href="/brand/logo.png" download>
          Download
        </Button>
        <Button href="/brand/logo.png" download="harbour-logo.png">
          Download logo
        </Button>
        <Button href="/brand/logo.png">Open logo</Button>
      </>,
    )
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', '')
    expect(screen.getByRole('link', { name: 'Download logo' })).toHaveAttribute('download', 'harbour-logo.png')
    expect(screen.getByRole('link', { name: 'Open logo' })).not.toHaveAttribute('download')
  })

  it('a pending Button that goes away (its dialog closed) leaves no announcement pointing at it (axe role-img-alt)', async () => {
    const user = setupUser()
    function Host({ pending, shown }: { readonly pending: boolean; readonly shown: boolean }) {
      return shown ? (
        <Button isPending={pending} testId="draft.save">
          {pending ? 'Saving draft…' : 'Save draft'}
        </Button>
      ) : null
    }
    // React Aria announces a focused button going pending with a node in its live region that is named by the button.
    const pointingAt = (id: string) => [...document.querySelectorAll('[data-live-announcer] [aria-labelledby]')].filter((n) => n.getAttribute('aria-labelledby')?.split(' ').includes(id))
    const dangling = () => [...document.querySelectorAll('[data-live-announcer] [aria-labelledby]')].filter((n) => (n.getAttribute('aria-labelledby') ?? '').split(' ').every((t) => !document.getElementById(t)))
    const { rerender } = render(<Host pending={false} shown />)
    await user.tab()
    rerender(<Host pending shown />)
    const id = screen.getByTestId('draft.save').id
    expect(pointingAt(id)).toHaveLength(1)
    rerender(<Host pending shown={false} />)
    await waitFor(() => expect(dangling()).toEqual([]))
    const result = await axe.run(document.body, { runOnly: { type: 'rule', values: ['role-img-alt'] } })
    expect(result.violations.flatMap((v) => v.nodes.map((n) => n.html))).toEqual([])
  })
  it('an announcement React Aria adds after the Button is gone (its first one waits 100 ms) is dropped as soon as it lands', async () => {
    const user = setupUser()
    function Host({ pending, shown }: { readonly pending: boolean; readonly shown: boolean }) {
      return shown ? (
        <Button isPending={pending} testId="draft.approve">
          {pending ? 'Approving…' : 'Approve'}
        </Button>
      ) : null
    }
    const { rerender } = render(<Host pending={false} shown />)
    await user.tab()
    rerender(<Host pending shown />)
    const id = screen.getByTestId('draft.approve').id
    // the dialog closes in the same tick the button stops being there
    rerender(<Host pending shown={false} />)
    // what React Aria's LiveAnnouncer does when its delayed first announcement fires: a role=img child named by ids
    const log = document.querySelector('[data-live-announcer] [aria-live="assertive"]')
    expect(log).not.toBeNull()
    const late = document.createElement('div')
    late.setAttribute('role', 'img')
    late.setAttribute('aria-labelledby', id)
    log!.appendChild(late)
    await waitFor(() => expect(late.isConnected).toBe(false))
    const result = await axe.run(document.body, { runOnly: { type: 'rule', values: ['role-img-alt'] } })
    expect(result.violations.flatMap((v) => v.nodes.map((n) => n.html))).toEqual([])
  })
})

// The danger look in every state. jsdom applies no stylesheet, so this resolves the cascade over Button.module.css as
// vitest loads it (src/test/css.ts cascaded) for a real danger Button whose state attributes are set in each of the 64
// combinations, in each environment its conditions name: a state rule that repaints danger in another colour, on the
// button or on a part inside it, is the regression this guards. Forced colours are left out on purpose: there the
// system palette replaces every author colour.
const STATES = ['data-hovered', 'data-pressed', 'data-focus-visible', 'data-pending', 'data-disabled', 'aria-disabled'] as const
type StateAttribute = (typeof STATES)[number]

const everyStateCombination: readonly (readonly StateAttribute[])[] = Array.from({ length: 2 ** STATES.length }, (_, mask) => STATES.filter((_, bit) => (mask >> bit) & 1))

interface Environment {
  readonly hover: boolean
  readonly narrowContainer: boolean
}
const ENVIRONMENTS: readonly Environment[] = [false, true].flatMap((hover) => [false, true].map((narrowContainer) => ({ hover, narrowContainer })))

function conditionsIn(env: Environment): ConditionCheck {
  return (kind, condition) => {
    if (kind === 'media' && condition === '(hover: hover)') return env.hover
    if (kind === 'media' && condition === '(forced-colors: active)') return false
    if (kind === 'container' && condition === '(max-width: 30rem)') return env.narrowContainer
    throw new Error(`the danger matrix does not model @${kind} ${condition}: add it to conditionsIn`)
  }
}

function paint(el: Element, env: Environment) {
  const holds = conditionsIn(env)
  return {
    color: cascaded(el, 'Button', 'color', holds),
    background: cascaded(el, 'Button', 'background-color', holds),
    border: cascaded(el, 'Button', 'border-color', holds),
  }
}

function setStates(el: Element, on: readonly StateAttribute[]) {
  for (const attribute of STATES) {
    if (!on.includes(attribute)) el.removeAttribute(attribute)
    else el.setAttribute(attribute, 'true')
  }
}

function renderDangerWithEveryPart() {
  render(
    <Button variant="danger" icon={<Icon name="trash" size="sm" />} detail="Antenna" iconEnd={<Icon name="chevron-down" size="sm" />} testId="test.danger">
      Delete
    </Button>,
  )
  const button = screen.getByTestId('test.danger')
  // Every element inside the button: the label, the separator, the detail and both icon slots (and their SVGs).
  const parts = [...button.querySelectorAll('*')]
  return { button, parts }
}

// Danger at rest and while pending, and refused (aria-disabled with a disabledReason): the words stay danger, and the fill and
// border carry the dimming, so the element is never faded as a whole (its focus ring keeps full strength).
const REST_DANGER = { color: 'var(--danger)', background: 'var(--danger-soft)', border: 'var(--danger)' }
const REFUSED_DANGER = { color: 'var(--danger)', background: 'color-mix(in srgb, var(--danger-soft) 55%, var(--surface))', border: 'color-mix(in srgb, var(--danger) 55%, var(--surface))' }

describe('Button danger: the look in all 64 combinations of hovered, pressed, focus-visible, pending, disabled and aria-disabled', () => {
  it('the matrix names the attributes React Aria sets on a danger Button, and reads its real classes', async () => {
    const user = setupUser()
    const { rerender } = render(<Button variant="danger">Delete antenna</Button>)
    const button = screen.getByRole('button', { name: 'Delete antenna' })
    expect(button.className.split(' ')).toEqual(['by-Button-button', 'by-Button-danger'])
    await user.hover(button)
    expect(button).toHaveAttribute('data-hovered')
    await user.tab()
    expect(button).toHaveAttribute('data-focus-visible')
    await user.pointer({ keys: '[MouseLeft>]', target: button })
    expect(button).toHaveAttribute('data-pressed')
    await user.pointer({ keys: '[/MouseLeft]', target: button })
    rerender(
      <Button variant="danger" isPending>
        Deleting antenna…
      </Button>,
    )
    expect(button).toHaveAttribute('data-pending')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    rerender(
      <Button variant="danger" isDisabled>
        Delete antenna
      </Button>,
    )
    expect(button).toHaveAttribute('data-disabled')
  })

  it('the cascade it reads tells looks apart: secondary is ink on surface, raised on hover where hover exists', () => {
    render(<Button testId="test.secondary">Save</Button>)
    const button = screen.getByTestId('test.secondary')
    const env = { hover: true, narrowContainer: false }
    expect(paint(button, env)).toEqual({ color: 'var(--ink)', background: 'var(--surface)', border: 'var(--border-control)' })
    button.setAttribute('data-hovered', 'true')
    expect(paint(button, env).background).toBe('var(--surface-raised)')
    expect(paint(button, { ...env, hover: false }).background).toBe('var(--surface)')
  })

  it('there are 64 combinations, each distinct', () => {
    expect(new Set(everyStateCombination.map((states) => states.join(' '))).size).toBe(64)
  })

  it.each(everyStateCombination.map((states) => [states.join(' ') || 'rest', states] as const))('keeps danger words, and its border on danger-soft (dimmed while refused, not while pending): %s', (_name, states) => {
    const { button, parts } = renderDangerWithEveryPart()
    expect(parts.length).toBeGreaterThanOrEqual(5)
    setStates(button, states)
    const expected = states.includes('aria-disabled') && !states.includes('data-pending') ? REFUSED_DANGER : REST_DANGER
    for (const env of ENVIRONMENTS) {
      expect(paint(button, env), JSON.stringify(env)).toEqual(expected)
      for (const part of parts) {
        // A part inherits the button's colour unless a rule repaints it; it never gets a fill or a border of its own.
        const p = paint(part, env)
        const where = `${part.tagName.toLowerCase()}.${String(part.getAttribute('class'))} ${JSON.stringify(env)}`
        expect([undefined, 'var(--danger)'], where).toContain(p.color)
        expect(p.background, where).toBeUndefined()
        expect(p.border, where).toBeUndefined()
      }
    }
  })
})

// disabledReason: the button keeps its tab stop and refuses the press,
// and a line under the row says why. A refused press points at the reason ("Not yet:" on the line, the same words in a
// polite live region) until the reason is met.
describe('Button disabledReason: focusable, refuses the press, says why', () => {
  const REASON = 'Waits for Finance to approve: 2 of 3 approvals so far.'

  it('aria-disabled, reached by Tab, data-state=disabled; part reason whose id joins the caller\'s aria-describedby; passes axe', async () => {
    const user = setupUser()
    render(
      <>
        <Button testId="report.actions.save">Save draft</Button>
        <Button variant="primary" disabledReason={REASON} aria-describedby="report-note" testId="report.actions.publish">
          Publish report
        </Button>
        <p id="report-note">Publishing sends the report to the board.</p>
      </>,
    )
    const button = screen.getByRole('button', { name: 'Publish report' })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('data-state', 'disabled')
    expect(button).toHaveAttribute('type', 'button')
    const reason = screen.getByTestId('report.actions.publish.reason')
    expect(reason).toHaveTextContent(REASON)
    expect(reason.id).not.toBe('')
    expect(button.getAttribute('aria-describedby')?.split(' ')).toEqual(['report-note', reason.id])
    expect(button).toHaveAccessibleDescription(`Publishing sends the report to the board. ${REASON}`)
    // The reason is not inside the button (it is not part of the name), and it follows it in the DOM.
    expect(button).not.toContainElement(reason)
    expect(button.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.tab()
    await user.tab()
    expect(button).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('refuses a click, a tap, Enter and Space: no press handler runs', async () => {
    const user = setupUser()
    const handlers = { onPress: vi.fn(), onPressStart: vi.fn(), onPressEnd: vi.fn(), onPressUp: vi.fn(), onPressChange: vi.fn() }
    render(
      <Button {...handlers} disabledReason={REASON} testId="report.actions.publish">
        Publish report
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Publish report' })
    await user.click(button)
    await user.pointer({ keys: '[TouchA]', target: button })
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled()
  })

  it('refuses a form submit: a submit button with a reason is type=button, so neither a press nor Enter in a field submits', async () => {
    const user = setupUser()
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <label>
          Title <input name="title" />
        </label>
        <label>
          Summary <input name="summary" />
        </label>
        <Button type="submit" variant="primary" disabledReason={REASON} testId="report.form.publish">
          Publish report
        </Button>
      </form>,
    )
    const button = screen.getByRole('button', { name: 'Publish report' })
    expect(button).toHaveAttribute('type', 'button')
    await user.click(button)
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Q3{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('pending wins: data-state=pending, the reason is not rendered and no longer describes the button', () => {
    render(
      <Button variant="primary" isPending disabledReason={REASON} aria-describedby="report-note" testId="report.actions.publish">
        Publishing…
      </Button>,
    )
    const button = screen.getByTestId('report.actions.publish')
    expect(button).toHaveAttribute('data-state', 'pending')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByTestId('report.actions.publish.reason')).toBeNull()
    expect(button).toHaveAttribute('aria-describedby', 'report-note')
  })

  it('a refused press points at the reason: "Not yet:" on the line, marked data-attention, and the same words in a polite live region, until the reason is met', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    function Report({ reason }: { readonly reason: string | undefined }) {
      return (
        <Button variant="primary" onPress={onPress} disabledReason={reason} testId="report.actions.publish">
          Publish report
        </Button>
      )
    }
    const { rerender } = render(<Report reason={REASON} />)
    const button = screen.getByRole('button', { name: 'Publish report' })
    const reason = screen.getByTestId('report.actions.publish.reason')
    const live = screen.getByRole('status')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toBeEmptyDOMElement()
    expect(reason).not.toHaveAttribute('data-attention')
    await user.click(button)
    expect(reason).toHaveTextContent(`Not yet: ${REASON}`)
    expect(reason).toHaveAttribute('data-attention')
    expect(live).toHaveTextContent(`Not yet: ${REASON}`)
    expect(button).toHaveAccessibleDescription(`Not yet: ${REASON}`)
    // A second refused press says it again: the live region's words are replaced, not left as they were.
    const first = live.firstElementChild
    button.focus()
    await user.keyboard('{Enter}')
    expect(live).toHaveTextContent(`Not yet: ${REASON}`)
    expect(live.firstElementChild).not.toBe(first)
    expect(onPress).not.toHaveBeenCalled()
    // A reason that changes while it holds keeps the answer.
    rerender(<Report reason="Waits for Finance to approve: 3 of 4 approvals so far." />)
    expect(screen.getByTestId('report.actions.publish.reason')).toHaveTextContent('Not yet: Waits for Finance to approve: 3 of 4 approvals so far.')
    // The reason is met: the line goes, and the same button, still focused, acts.
    expect(button).toHaveFocus()
    rerender(<Report reason={undefined} />)
    expect(screen.getByRole('button', { name: 'Publish report' })).toBe(button)
    expect(button).toHaveFocus()
    expect(screen.queryByTestId('report.actions.publish.reason')).toBeNull()
    expect(button).not.toHaveAttribute('aria-disabled')
    expect(button).toHaveAttribute('data-state', 'idle')
    expect(button).not.toHaveAttribute('aria-describedby')
    await user.click(button)
    expect(onPress).toHaveBeenCalledTimes(1)
    // A new reason later starts without the answer.
    rerender(<Report reason={REASON} />)
    expect(screen.getByTestId('report.actions.publish.reason')).toHaveTextContent(REASON)
    expect(screen.getByTestId('report.actions.publish.reason')).not.toHaveTextContent('Not yet:')
    expect(screen.getByTestId('report.actions.publish.reason')).not.toHaveAttribute('data-attention')
    await expectNoAxeViolations()
  })

  it('onRefusedPress: told of each refused press (click, Enter, Space), and the caller answers in its place', async () => {
    const user = setupUser()
    const onRefusedPress = vi.fn()
    const onPress = vi.fn()
    render(
      <Button onPress={onPress} onRefusedPress={onRefusedPress} disabledReason={REASON} testId="report.actions.publish">
        Publish report
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Publish report' })
    await user.click(button)
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onRefusedPress).toHaveBeenCalledTimes(3)
    expect(onPress).not.toHaveBeenCalled()
    expect(screen.getByTestId('report.actions.publish.reason')).toHaveTextContent(REASON)
    expect(screen.getByTestId('report.actions.publish.reason')).not.toHaveTextContent('Not yet:')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('two refused buttons in a row: each reason follows its own button and describes only it', () => {
    render(
      <div>
        <Button disabledReason="Export PDF waits for the charts to finish rendering." testId="report.actions.export">
          Export PDF
        </Button>
        <Button variant="primary" disabledReason="Publish waits for Finance to approve." testId="report.actions.publish">
          Publish report
        </Button>
      </div>,
    )
    expect(screen.getByRole('button', { name: 'Export PDF' })).toHaveAccessibleDescription('Export PDF waits for the charts to finish rendering.')
    expect(screen.getByRole('button', { name: 'Publish report' })).toHaveAccessibleDescription('Publish waits for Finance to approve.')
    const export_ = screen.getByTestId('report.actions.export.reason')
    const publish = screen.getByTestId('report.actions.publish.reason')
    expect(export_.compareDocumentPosition(publish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('with href: a span role=link, in the tab order, aria-disabled, no href, not followed; the reason as with the button; passes axe', async () => {
    const user = setupUser()
    const onPress = vi.fn()
    render(
      <>
        <Button href="/reports/q3/final" onPress={onPress} disabledReason="The final version opens once it is published." testId="report.links.final">
          Open the final version
        </Button>
      </>,
    )
    const link = screen.getByRole('link', { name: 'Open the final version' })
    expect(link.tagName).toBe('SPAN')
    expect(link).not.toHaveAttribute('href')
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveAttribute('data-state', 'disabled')
    expect(link).toHaveAccessibleDescription('The final version opens once it is published.')
    await user.tab()
    expect(link).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.click(link)
    expect(onPress).not.toHaveBeenCalled()
    expect(screen.getByTestId('report.links.final.reason')).toHaveTextContent('Not yet: The final version opens once it is published.')
    await expectNoAxeViolations()
  })

  it('with href: the reason met on a focused link hands focus to the <a href> that replaces the span, and back when a reason arrives (2.4.3)', async () => {
    const user = setupUser()
    function Final({ reason }: { readonly reason: string | undefined }) {
      return (
        <>
          <Button testId="report.actions.save">Save draft</Button>
          <Button href="/reports/q3/final" disabledReason={reason} testId="report.links.final">
            Open the final version
          </Button>
        </>
      )
    }
    const { rerender } = render(<Final reason="The final version opens once it is published." />)
    await user.tab()
    await user.tab()
    const span = screen.getByTestId('report.links.final')
    expect(span.tagName).toBe('SPAN')
    expect(span).toHaveFocus()
    rerender(<Final reason={undefined} />)
    const anchor = screen.getByTestId('report.links.final')
    expect(anchor.tagName).toBe('A')
    expect(anchor).toHaveAttribute('href', '/reports/q3/final')
    expect(document.activeElement).toBe(anchor)
    rerender(<Final reason="The final version is being regenerated." />)
    const again = screen.getByTestId('report.links.final')
    expect(again.tagName).toBe('SPAN')
    expect(document.activeElement).toBe(again)
  })

  it('with href: a reason met while focus is elsewhere leaves focus where it is', async () => {
    const user = setupUser()
    function Final({ reason }: { readonly reason: string | undefined }) {
      return (
        <>
          <Button testId="report.actions.save">Save draft</Button>
          <Button href="/reports/q3/final" disabledReason={reason} testId="report.links.final">
            Open the final version
          </Button>
        </>
      )
    }
    const { rerender } = render(<Final reason="The final version opens once it is published." />)
    await user.tab()
    const save = screen.getByRole('button', { name: 'Save draft' })
    expect(save).toHaveFocus()
    rerender(<Final reason={undefined} />)
    expect(save).toHaveFocus()
  })

  it('with href and no reason: an ordinary link that goes somewhere, no reason part', () => {
    render(
      <Button href="/reports/q3/final" testId="report.links.final">
        Open the final version
      </Button>,
    )
    expect(screen.getByRole('link', { name: 'Open the final version' })).toHaveAttribute('href', '/reports/q3/final')
    expect(screen.queryByTestId('report.links.final.reason')).toBeNull()
  })

  describe('the look (Button.module.css, read through the cascade)', () => {
    const wide = { hover: true, narrowContainer: false }
    it('a refused button is never faded as a whole: the fill and border carry the dimming, the label stays at AAA', () => {
      render(
        <>
          <Button variant="primary" disabledReason={REASON} testId="t.primary">Publish</Button>
          <Button disabledReason={REASON} testId="t.secondary">Export</Button>
          <Button variant="quiet" disabledReason={REASON} testId="t.quiet">Archive</Button>
          <Button variant="danger" disabledReason={REASON} testId="t.danger">Delete</Button>
          <Button variant="primary" isPending testId="t.pending">Publishing…</Button>
        </>,
      )
      for (const id of ['t.primary', 't.secondary', 't.quiet', 't.danger', 't.pending']) {
        expect(cascaded(screen.getByTestId(id), 'Button', 'opacity', conditionsIn(wide)), id).toBeUndefined()
      }
      expect(paint(screen.getByTestId('t.primary'), wide)).toEqual({ color: 'var(--ink-muted)', background: 'var(--surface-raised)', border: 'var(--border)' })
      expect(paint(screen.getByTestId('t.pending'), wide)).toEqual({ color: 'var(--on-action)', background: 'var(--action)', border: 'var(--action-edge)' })
      expect(screen.getByTestId('t.pending').querySelector('.by-Button-waiting')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.getByTestId('t.primary').querySelector('.by-Button-waiting')).toBeNull()
      expect(paint(screen.getByTestId('t.secondary'), wide)).toEqual({ color: 'var(--ink-muted)', background: 'var(--surface)', border: 'color-mix(in srgb, var(--border-control) 55%, var(--surface))' })
      expect(paint(screen.getByTestId('t.quiet'), wide).color).toBe('var(--ink-muted)')
      expect(paint(screen.getByTestId('t.danger'), wide)).toEqual(REFUSED_DANGER)
    })

    it('a refused button shows no hover change', () => {
      render(
        <>
          <Button variant="primary" disabledReason={REASON} testId="t.primary">Publish</Button>
          <Button disabledReason={REASON} testId="t.secondary">Export</Button>
          <Button variant="quiet" disabledReason={REASON} testId="t.quiet">Archive</Button>
        </>,
      )
      for (const id of ['t.primary', 't.secondary', 't.quiet']) {
        const button = screen.getByTestId(id)
        const before = paint(button, wide)
        button.setAttribute('data-hovered', 'true')
        expect(paint(button, wide), id).toEqual(before)
        expect(cascaded(button.querySelector('.by-Button-label')!, 'Button', 'text-decoration', conditionsIn(wide)), id).toBeUndefined()
      }
    })

    it('a label breaks between words, not inside one; only a word of more than 20 characters may break, and then the button keeps a width that holds it', () => {
      render(
        <>
          <Button testId="t.short">Download everything</Button>
          <Button testId="t.count">Show {'all'} {12} results</Button>
          <Button testId="t.long">Donaudampfschifffahrtsgesellschaft</Button>
          <Button href="/projects" detail="Donaudampfschifffahrtsgesellschaft" testId="t.detail">Project</Button>
        </>,
      )
      const read = (id: string, prop: string) => cascaded(screen.getByTestId(id).querySelector('.by-Button-label')!, 'Button', prop, conditionsIn(wide))
      for (const id of ['t.short', 't.count']) {
        expect(read(id, 'overflow-wrap'), id).toBe('break-word')
        expect(cascaded(screen.getByTestId(id), 'Button', 'min-width', conditionsIn(wide)), id).toBeUndefined()
      }
      for (const id of ['t.long', 't.detail']) {
        expect(read(id, 'overflow-wrap'), id).toBe('anywhere')
        expect(cascaded(screen.getByTestId(id), 'Button', 'min-width', conditionsIn(wide)), id).toBe('min(100%, calc(4 * var(--size-target)))')
      }
    })

    it('a truly disabled button (isDisabled) keeps its dimmed look', () => {
      render(<Button isDisabled testId="t.disabled">Publish</Button>)
      expect(cascaded(screen.getByTestId('t.disabled'), 'Button', 'opacity', conditionsIn(wide))).toBe('0.55')
    })

    it('the reason: caption type in muted ink, capped at the reading measure, a line of its own under the row; after a refused press, body ink and semibold', async () => {
      const user = setupUser()
      render(<Button disabledReason={REASON} testId="t.b">Publish</Button>)
      const reason = screen.getByTestId('t.b.reason')
      const line = reason.parentElement!
      const read = (el: Element, prop: string) => cascaded(el, 'Button', prop, conditionsIn(wide))
      expect(read(line, 'flex-basis')).toBe('100%')
      expect(read(line, 'order')).toBe('1')
      expect(read(line, 'justify-content')).toBe('inherit')
      expect(read(reason, 'color')).toBe('var(--ink-muted)')
      expect(read(reason, 'font')).toBe('var(--type-caption)')
      expect(read(reason, 'max-inline-size')).toBe('var(--size-measure)')
      await user.click(screen.getByRole('button', { name: 'Publish' }))
      expect(read(reason, 'color')).toBe('var(--ink)')
      expect(read(reason, 'font-weight')).toBe('var(--font-weight-semibold)')
    })
  })
})

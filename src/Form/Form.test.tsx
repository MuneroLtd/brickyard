import { render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { setupUser } from '../test-kit'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { CheckboxGroup } from '../Checkbox'
import { NumberField } from '../NumberField'
import { TextField } from '../TextField'
import { Form } from './Form'

/** Three refused fields (two required, one with a pattern too), as a sign-in with a one-time code has. */
function SignInForm() {
  return (
    <Form testId="test.sign-in">
      <TextField name="username" label="Username" isRequired errorMessage="Enter your username." />
      <TextField name="password" label="Password" type="password" isRequired errorMessage="Enter your password." />
      <TextField name="code" label="Code" isRequired pattern="[0-9]{6}" errorMessage="Enter the 6 digits your authenticator app shows." />
      <Button type="submit">Sign in</Button>
    </Form>
  )
}

const SIGN_IN_ERRORS = ['Enter your username.', 'Enter your password.', 'Enter the 6 digits your authenticator app shows.']

/** The summary lists every refused field in the fields' order, each link to its own input, and has focus. */
async function expectEveryRefusedField() {
  const summary = await screen.findByTestId('test.sign-in.summary')
  await waitFor(() => expect(summary).toHaveFocus())
  const links = screen.getAllByRole('link')
  expect(links.map((l) => l.textContent)).toEqual(SIGN_IN_ERRORS)
  const inputs = ['Username', 'Password', 'Code'].map((name) => screen.getByLabelText(name, { selector: 'input' }))
  expect(links.map((l) => l.getAttribute('href'))).toEqual(inputs.map((i) => '#' + i.id))
  expect(screen.getByTestId('test.sign-in')).toHaveAttribute('data-state', 'error')
}

function NoteForm({ onSubmit = vi.fn(), validationErrors }: { readonly onSubmit?: (d: FormData) => void; readonly validationErrors?: Record<string, string> }) {
  return (
    <Form onSubmit={(d) => onSubmit(d)} validationErrors={validationErrors} testId="review.note-form">
      <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." testId="review.note-form.title" />
      <TextField name="text" label="Note" multiline isRequired errorMessage="Say what is wrong in the frame." testId="review.note-form.text" />
      <Button type="submit" variant="primary">
        Save note
      </Button>
    </Form>
  )
}

describe('Form', () => {
  it('submits form data when valid', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<NoteForm onSubmit={onSubmit} />)
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Sign cut off')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'The sign is cut off at 00:41.')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect((onSubmit.mock.calls[0]?.[0] as FormData).get('title')).toBe('Sign cut off')
    expect(screen.queryByTestId('review.note-form.summary')).toBeNull()
  })

  it('a failed submit: inline errors on each field, and a focused summary listing them as links; passes axe', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<NoteForm onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    expect(onSubmit).not.toHaveBeenCalled()
    const summary = await screen.findByTestId('review.note-form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(screen.getByRole('heading', { name: 'There is a problem' })).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['Enter a title for the note.', 'Say what is wrong in the frame.'])
    expect(screen.getByTestId('review.note-form.title.error')).toHaveTextContent('Enter a title for the note.')
    expect(screen.getByTestId('review.note-form')).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('review.note-form.title')).toHaveAttribute('data-state', 'error')
    await user.click(links[1]!)
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('summaryTitle as a function: it is given the errors listed, and holds them until the next submit', async () => {
    const user = setupUser()
    const title = vi.fn(({ count }: { count: number }) => `${count} ${count === 1 ? 'problem' : 'problems'} to fix`)
    render(
      <Form summaryTitle={title} testId="test.titled">
        <TextField name="title" label="Title" isRequired errorMessage="Enter a title." />
        <TextField name="text" label="Note" isRequired errorMessage="Enter a note." />
        <Button type="submit">Save</Button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { name: '2 problems to fix' })).toBeInTheDocument()
    expect(title).toHaveBeenLastCalledWith({ count: 2, errors: ['Enter a title.', 'Enter a note.'] })
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Harbour')
    await user.tab()
    expect(screen.getByRole('heading', { name: '2 problems to fix' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { name: '1 problem to fix' })).toBeInTheDocument()
  })

  it('by keyboard: Enter in a field submits, the refused submit focuses the summary, Enter on its link focuses the field', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<NoteForm onSubmit={onSubmit} />)
    await user.click(screen.getByRole('textbox', { name: /Title/ }))
    await user.keyboard('{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    const summary = await screen.findByTestId('review.note-form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    await user.tab()
    expect(screen.getByRole('link', { name: 'Enter a title for the note.' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('textbox', { name: /Title/ })).toHaveFocus()
  })

  it('server errors appear on their fields by name and in the summary', async () => {
    render(<NoteForm validationErrors={{ title: 'A note with this title already exists.' }} />)
    expect(await screen.findByTestId('review.note-form.title.error')).toHaveTextContent('A note with this title already exists.')
    const summary = await screen.findByTestId('review.note-form.summary')
    expect(summary).toHaveTextContent('A note with this title already exists.')
  })

  it('pending: aria-busy, data-state=pending', () => {
    render(
      <Form isPending testId="test.f">
        <Button type="submit">Save</Button>
      </Form>,
    )
    expect(screen.getByTestId('test.f')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.f')).toHaveAttribute('data-state', 'pending')
  })

  it('a group error in the summary links to the group and focuses its first checkbox', async () => {
    const user = setupUser()
    render(
      <Form testId="test.f">
        <CheckboxGroup label="Projects" isRequired options={[{ value: 'a', label: 'Project A' }, { value: 'b', label: 'Project B' }]} errorMessage="Choose at least one project." testId="test.f.projects" />
        <Button type="submit">Save</Button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const link = await screen.findByRole('link', { name: 'Choose at least one project.' })
    await user.click(link)
    expect(screen.getByRole('checkbox', { name: 'Project A' })).toHaveFocus()
  })

  it('pending refuses a submit (Enter in a field does not call onSubmit)', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(
      <Form isPending onSubmit={onSubmit}>
        <TextField name="t" label="Title" />
        <Button type="submit">Save</Button>
      </Form>,
    )
    await user.type(screen.getByRole('textbox'), 'x{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('after a fix, a resubmit submits and clears the summary', async () => {
    const user = setupUser()
    const onSubmit = vi.fn()
    render(<NoteForm onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    await screen.findByTestId('review.note-form.summary')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'T')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'N')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('review.note-form.summary')).toBeNull()
    expect(screen.getByTestId('review.note-form')).toHaveAttribute('data-state', 'idle')
  })

  it('lists every refused field, in order, each linked to its input; focused; passes axe', async () => {
    const user = setupUser()
    render(<SignInForm />)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await expectEveryRefusedField()
    await expectNoAxeViolations()
  })

  // In a browser React Aria commits a field's error over two renders (the second from an effect), and the next frame
  // can come between them; jsdom's act() flushes both first. These two pin that the summary does not depend on when
  // the browser paints: it lists what the fields report, not what the DOM held at one frame.
  it('lists every refused field when the next frame comes before the fields have rendered their errors', async () => {
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(performance.now())
      return 0
    })
    try {
      const user = setupUser()
      render(<SignInForm />)
      await user.click(screen.getByRole('button', { name: 'Sign in' }))
      await expectEveryRefusedField()
    } finally {
      frame.mockRestore()
    }
  })

  it('shows and focuses the summary even when no frame comes (a background tab)', async () => {
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
    try {
      const user = setupUser()
      render(<SignInForm />)
      await user.click(screen.getByRole('button', { name: 'Sign in' }))
      await expectEveryRefusedField()
    } finally {
      frame.mockRestore()
    }
  })

  it('server errors are listed in the fields order, whatever order they arrive in', async () => {
    render(
      <Form validationErrors={{ code: 'That code has expired.', username: 'No account has this username.' }} testId="test.f">
        <TextField name="username" label="Username" />
        <TextField name="code" label="Code" />
      </Form>,
    )
    const summary = await screen.findByTestId('test.f.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['No account has this username.', 'That code has expired.'])
  })

  it('a field that is fixed and resubmitted with another still refused leaves only that one listed', async () => {
    const user = setupUser()
    render(<SignInForm />)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await expectEveryRefusedField()
    await user.type(screen.getByLabelText('Username', { selector: 'input' }), 'ada')
    await user.type(screen.getByLabelText('Password', { selector: 'input' }), 'secret')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['Enter the 6 digits your authenticator app shows.']))
    await waitFor(() => expect(screen.getByTestId('test.sign-in.summary')).toHaveFocus())
  })
})

/** A number the page checks itself (validate() from the committed value). After one refused press its error shows,
 *  and is registered with the Form, before Save is pressed again. */
function LimitForm() {
  const [value, setValue] = useState(12)
  return (
    <Form testId="test.limit">
      <NumberField name="retries" label="Retries, at most" value={value} onChange={setValue} validate={(n) => (n > 40 ? 'Retries: enter 3 to 40.' : null)} testId="test.limit.retries" />
      <Button type="submit">Save limit</Button>
    </Form>
  )
}

/** Every element that takes focus from here on, by test ID or tag. */
function recordFocus(): string[] {
  const moves: string[] = []
  const onFocus = (event: FocusEvent) => {
    const el = event.target as HTMLElement
    moves.push(el.tagName === 'BUTTON' ? 'BUTTON' : (el.closest('[data-testid]')?.getAttribute('data-testid') ?? el.tagName))
  }
  document.addEventListener('focusin', onFocus, true)
  return moves
}

describe('Form: focus on a refused submit', () => {
  // In a browser, a user's click or Enter runs a microtask checkpoint between the invalid event's listeners (HTML,
  // "clean up after running script"), so React renders and focuses the summary inside React's own listener, and React
  // Aria's listener on the same input, which runs next, then moves focus to the first invalid field: the summary ends
  // unfocused (0.7.0, Firefox and Chromium alike). jsdom runs no checkpoint there, so the end state here is right
  // either way; what shows the fault is the field taking focus at all. GOV.UK: focus moves to the summary, once.
  it('moves focus once, to the summary, never to the field, when the field already shows its error', async () => {
    const user = setupUser()
    render(<LimitForm />)
    const box = screen.getByRole('textbox', { name: /Retries/ })
    await user.clear(box)
    await user.type(box, '41')
    await user.click(screen.getByRole('button', { name: 'Save limit' }))
    expect(await screen.findByTestId('test.limit.retries.error')).toHaveTextContent('Retries: enter 3 to 40.')
    const moves = recordFocus()
    await user.click(screen.getByRole('button', { name: 'Save limit' }))
    const summary = await screen.findByTestId('test.limit.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(moves.filter((m) => m !== 'BUTTON')).toEqual(['test.limit.summary'])
  })

  it('every refused press moves focus to the summary again, and only there', async () => {
    const user = setupUser()
    render(<NoteForm />)
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    const summary = await screen.findByTestId('review.note-form.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    const moves = recordFocus()
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    await waitFor(() => expect(screen.getByTestId('review.note-form.summary')).toHaveFocus())
    expect(screen.getByTestId('review.note-form.summary')).toBe(summary)
    expect(moves.filter((m) => m !== 'BUTTON')).toEqual(['review.note-form.summary'])
  })

  it('with errorSummary off, React Aria still focuses the first refused field', async () => {
    const user = setupUser()
    render(
      <Form errorSummary={false} testId="test.f">
        <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." />
        <Button type="submit">Save</Button>
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus()
    expect(screen.queryByTestId('test.f.summary')).toBeNull()
  })

  it('a plain input that is not a React Aria field keeps the browser’s own refusal', async () => {
    const user = setupUser()
    render(
      <Form testId="test.f">
        <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." />
        <input name="code" aria-label="Code" required />
        <Button type="submit">Save</Button>
      </Form>,
    )
    // Read after React's listener on the input (added when React created it), which runs the Form's onInvalid.
    let prevented: boolean | null = null
    screen.getByRole('textbox', { name: 'Code' }).addEventListener('invalid', (event) => (prevented = event.defaultPrevented))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(prevented).toBe(false)
  })

  it('keeps the same summary, focused once, when a field’s error is replaced by the server’s', async () => {
    const user = setupUser()
    function Replaced() {
      const [errors, setErrors] = useState<Record<string, string>>({})
      return (
        <Form validationErrors={errors} onSubmit={() => undefined} testId="test.r">
          <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." />
          <Button onPress={() => setErrors({ title: 'A note with this title already exists.' })}>Server says</Button>
          <Button type="submit">Save</Button>
        </Form>
      )
    }
    render(<Replaced />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const summary = await screen.findByTestId('test.r.summary')
    await waitFor(() => expect(summary).toHaveFocus())
    const removed: Node[] = []
    const observer = new MutationObserver((records) => records.forEach((r) => removed.push(...r.removedNodes)))
    observer.observe(screen.getByTestId('test.r'), { childList: true })
    await user.click(screen.getByRole('button', { name: 'Server says' }))
    await waitFor(() => expect(summary).toHaveTextContent('A note with this title already exists.'))
    observer.disconnect()
    expect(removed).not.toContain(summary)
    expect(screen.getByTestId('test.r.summary')).toBe(summary)
  })
})

import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef, StrictMode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Form } from '../Form'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { ruleWith } from '../test/css'
import { SecretField } from './SecretField'

const SECRET = 'correct-horse-7'
const box = (name = 'Password') => screen.getByLabelText<HTMLInputElement>(name)
const show = () => screen.getByRole('button', { name: 'Show password' })

describe('SecretField', () => {
  it('a masked box named by its visible label, described by its hint, with parts; passes axe', async () => {
    render(<SecretField label="Password" purpose="current-password" description="At least 12 characters." testId="account.password" />)
    expect(box()).toHaveAttribute('type', 'password')
    expect(box()).toHaveAccessibleDescription('At least 12 characters.')
    expect(screen.getByTestId('account.password.input')).toBe(box())
    expect(screen.getByTestId('account.password.label')).toHaveTextContent('Password')
    expect(screen.getByTestId('account.password.description')).toHaveTextContent('At least 12 characters.')
    expect(screen.getByTestId('account.password.reveal')).toBe(show())
    expect(screen.getByTestId('account.password')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it.each([
    ['current-password', 'current-password', true],
    ['new-password', 'new-password', true],
    ['secret', 'off', false],
  ] as const)('purpose %s: autocomplete %s, a reveal button at first: %s', (purpose, autocomplete, reveals) => {
    render(<SecretField label="Password" purpose={purpose} />)
    expect(box()).toHaveAttribute('autocomplete', autocomplete)
    expect(screen.queryAllByRole('button')).toHaveLength(reveals ? 1 : 0)
  })

  it('canReveal overrules what the purpose says, either way', () => {
    const { rerender } = render(<SecretField label="API key" purpose="secret" canReveal />)
    expect(screen.getByRole('button')).toHaveAccessibleName('Show value')
    rerender(<SecretField label="API key" purpose="new-password" canReveal={false} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('the button shows and hides the value, says what it will do, and keeps focus', async () => {
    const user = setupUser()
    render(<SecretField label="Password" purpose="current-password" testId="account.password" />)
    await user.type(box(), SECRET)
    await user.click(show())
    expect(box()).toHaveAttribute('type', 'text')
    expect(box()).toHaveValue(SECRET)
    expect(screen.getByTestId('account.password')).toHaveAttribute('data-revealed', 'true')
    const hide = screen.getByRole('button', { name: 'Hide password' })
    expect(hide).toHaveFocus()
    await expectNoAxeViolations()
    await user.keyboard(' ')
    expect(box()).toHaveAttribute('type', 'password')
    expect(box()).toHaveValue(SECRET)
    expect(screen.getByTestId('account.password')).not.toHaveAttribute('data-revealed')
    expect(show()).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(box()).toHaveAttribute('type', 'text')
  })

  it('both words can be replaced', async () => {
    const user = setupUser()
    render(<SecretField label="Passwort" purpose="current-password" revealLabel="Passwort anzeigen" hideLabel="Passwort verbergen" />)
    await user.click(screen.getByRole('button', { name: 'Passwort anzeigen' }))
    expect(screen.getByRole('button')).toHaveAccessibleName('Passwort verbergen')
  })

  it('the box comes before the button in the tab order', async () => {
    const user = setupUser()
    render(<SecretField label="Password" purpose="current-password" />)
    await user.tab()
    expect(box()).toHaveFocus()
    await user.tab()
    expect(show()).toHaveFocus()
  })

  it('shown, the value is never sent to a spell checker, corrected or capitalised', () => {
    render(<SecretField label="Password" purpose="current-password" />)
    expect(box()).toHaveAttribute('spellcheck', 'false')
    expect(box()).toHaveAttribute('autocapitalize', 'none')
    expect(box()).toHaveAttribute('autocorrect', 'off')
  })

  it('there is no button to copy it, and the browser’s own reveal is off', () => {
    render(<SecretField label="Password" purpose="current-password" />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(ruleWith('::-ms-reveal', 'display')?.rule.style.display).toBe('none')
  })
})

describe('SecretField: the value stays out of the markup', () => {
  // React writes a controlled input's value to its value attribute, where a stylesheet, a page snapshot or a session
  // recorder reads it.
  const silent = () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => undefined))
    onTestFinished(() => spies.forEach((spy) => spy.mockRestore()))
    return () => JSON.stringify(spies.flatMap((spy) => spy.mock.calls.map((call) => call.map(String))))
  }

  it('typed, shown, hidden, refused and submitted: in no attribute, id, error or log', async () => {
    const logged = silent()
    const user = setupUser()
    render(
      <Form onSubmit={() => undefined}>
        <SecretField name="password" label="Password" purpose="new-password" pattern="[0-9]+" errorMessage="Use digits only." testId="account.password" />
        <button type="submit">Save</button>
      </Form>,
    )
    const absent = () => expect(document.documentElement.outerHTML).not.toContain(SECRET)
    await user.type(box(), SECRET)
    absent()
    await user.click(show())
    absent()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByTestId('account.password.error')).toHaveTextContent('Use digits only.')
    absent()
    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    absent()
    expect(box()).toHaveValue(SECRET)
    expect(logged()).not.toContain(SECRET)
  })

  it.each(['value', 'defaultValue'] as const)('given as %s: the box holds it and the markup does not', (prop) => {
    const { rerender } = render(<SecretField label="Password" purpose="current-password" {...{ [prop]: SECRET }} />)
    expect(box()).toHaveValue(SECRET)
    expect(document.documentElement.outerHTML).not.toContain(SECRET)
    rerender(<SecretField label="Password" purpose="current-password" {...{ [prop]: SECRET }} isInvalid errorMessage="Not right." />)
    expect(document.documentElement.outerHTML).not.toContain(SECRET)
  })

  it('the server’s HTML does not hold a value it is given; the box has it once the page runs', async () => {
    const field = <SecretField label="Password" purpose="current-password" defaultValue={SECRET} />
    const html = renderToString(field)
    expect(html).toContain('type="password"')
    expect(html).not.toContain(SECRET)
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const root = await act(async () => hydrateRoot(host, field))
    onTestFinished(() => {
      act(() => root.unmount())
      host.remove()
    })
    expect(box()).toHaveValue(SECRET)
  })

  it('what a person or a password manager put in the box before the page ran is kept', async () => {
    const onChange = vi.fn()
    const field = (
      <StrictMode>
        <SecretField label="Password" purpose="current-password" onChange={onChange} />
      </StrictMode>
    )
    const host = document.createElement('div')
    host.innerHTML = renderToString(field)
    document.body.append(host)
    box().value = SECRET
    const root = await act(async () => hydrateRoot(host, field))
    onTestFinished(() => {
      act(() => root.unmount())
      host.remove()
    })
    expect(box()).toHaveValue(SECRET)
    expect(onChange).toHaveBeenCalledWith(SECRET)
  })
})

describe('SecretField in a form', () => {
  it('submits under its name; Enter in the box submits; it hides again', async () => {
    const user = setupUser()
    const onSubmit = vi.fn((data: FormData) => data.get('password'))
    render(
      <Form onSubmit={onSubmit}>
        <SecretField name="password" label="Password" purpose="current-password" />
        <button type="submit">Sign in</button>
      </Form>,
    )
    await user.type(box(), SECRET)
    await user.click(show())
    expect(onSubmit).not.toHaveBeenCalled()
    await user.type(box(), '{Enter}')
    expect(onSubmit).toHaveReturnedWith(SECRET)
    expect(box()).toHaveAttribute('type', 'password')
    expect(show()).toBeInTheDocument()
  })

  it('a refused submit keeps it as it was, says why, and lists the error', async () => {
    const user = setupUser()
    render(
      <Form onSubmit={() => undefined} testId="account.form">
        <SecretField name="password" label="Password" purpose="current-password" isRequired errorMessage="Enter your password." testId="account.password" />
        <button type="submit">Sign in</button>
      </Form>,
    )
    await user.click(show())
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(box()).toHaveAttribute('aria-invalid', 'true')
    expect(box()).toHaveAttribute('type', 'text')
    expect(box()).toHaveAccessibleDescription('Enter your password.')
    expect(screen.getByTestId('account.password')).toHaveAttribute('data-state', 'error')
    await user.click(screen.getByRole('link', { name: 'Enter your password.' }))
    expect(box()).toHaveFocus()
    await expectNoAxeViolations()
  })

  it('a reset puts back what it began with, hidden', async () => {
    const user = setupUser()
    render(
      <form>
        <SecretField label="Password" purpose="current-password" defaultValue="first" />
        <button type="reset">Reset</button>
      </form>,
    )
    await user.type(box(), '-more')
    await user.click(show())
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await vi.waitFor(() => expect(box()).toHaveAttribute('type', 'password'))
    expect(box()).toHaveValue('first')
    // Unchanged since: the browser still empties the box, and the field fills it again.
    await user.click(show())
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await vi.waitFor(() => expect(box()).toHaveAttribute('type', 'password'))
    expect(box()).toHaveValue('first')
  })
})

describe('SecretField: its value', () => {
  it('pasting works', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<SecretField label="API key" purpose="secret" onChange={onChange} />)
    await user.click(box('API key'))
    await user.paste(SECRET)
    expect(box('API key')).toHaveValue(SECRET)
    expect(onChange).toHaveBeenLastCalledWith(SECRET)
  })

  it('a password manager filling the box is a change', () => {
    const onChange = vi.fn()
    render(<SecretField label="Password" purpose="current-password" onChange={onChange} />)
    fireEvent.change(box(), { target: { value: SECRET } })
    expect(onChange).toHaveBeenLastCalledWith(SECRET)
    expect(box()).toHaveValue(SECRET)
  })

  it('controlled: the box follows the app, and what the app refuses goes back', async () => {
    const user = setupUser()
    function Short() {
      const [value, setValue] = useState('')
      return (
        <>
          <SecretField
            label="Password"
            purpose="new-password"
            value={value}
            onChange={(next) => {
              if (next.length <= 3) setValue(next)
            }}
          />
          <button type="button" onClick={() => setValue('')}>
            Clear
          </button>
        </>
      )
    }
    render(<Short />)
    await user.type(box(), 'abcdddd')
    expect(box()).toHaveValue('abc')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(box()).toHaveValue('')
  })

  it('inputRef is the box', () => {
    const ref = createRef<HTMLInputElement>()
    render(<SecretField label="Password" purpose="current-password" inputRef={ref} />)
    expect(ref.current).toBe(box())
  })

  it('disabled: the box and the button; read-only: marked, still shown on request', async () => {
    const user = setupUser()
    const { rerender } = render(<SecretField label="Password" purpose="current-password" isDisabled testId="account.password" />)
    expect(box()).toBeDisabled()
    expect(show()).toBeDisabled()
    expect(screen.getByTestId('account.password')).toHaveAttribute('data-state', 'disabled')
    rerender(<SecretField label="Password" purpose="current-password" isReadOnly value={SECRET} testId="account.password" />)
    expect(box()).toHaveAttribute('readonly')
    expect(screen.getByTestId('account.password')).toHaveAttribute('data-readonly', 'true')
    await user.click(show())
    expect(box()).toHaveAttribute('type', 'text')
  })

  it('markOptional says so, only where it is not required', () => {
    const { rerender } = render(<SecretField label="API key" purpose="secret" markOptional />)
    expect(box('API key (optional)')).toBeInTheDocument()
    rerender(<SecretField label="API key" purpose="secret" markOptional isRequired />)
    expect(box('API key')).toBeRequired()
  })
})

// The README's date range recipe, as its catalogue state draws it.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { states } from './FieldGroup.catalogue'
import meta from './meta.json'

const recipe = states.find((state) => state.name.startsWith('a date range'))
const show = () => render(<>{recipe?.render({ testId: 'booking.stay' })}</>)
const send = () => screen.getByRole('button', { name: 'Ask for these days' })
const part = (field: string, name: RegExp) => {
  const found = screen.getAllByRole('spinbutton', { name }).find((el) => el.closest('[role=group]')?.getAttribute('aria-labelledby')?.split(' ').some((id) => document.getElementById(id)?.textContent === field))
  if (!found) throw new Error('no ' + String(name) + ' in ' + field)
  return found
}
const RULE = 'Choose a last day that is not before the first day.'

describe('a date range', () => {
  it('the rule about both days is an error of the group, linked from the summary; passes axe', async () => {
    const user = setupUser()
    show()
    expect(screen.getByRole('group', { name: 'Stay' })).toHaveAccessibleDescription('Both days are included.')
    await user.click(send())
    expect(screen.getByRole('group', { name: 'Stay' })).toHaveAccessibleDescription(expect.stringContaining(RULE) as string)
    expect(screen.getByTestId('booking.stay')).toHaveAttribute('data-state', 'error')
    await user.click(screen.getByRole('link', { name: RULE }))
    expect(screen.getAllByRole('spinbutton')[0]).toHaveFocus()
    await expectNoAxeViolations()
  })

  it.each([
    ['First day', '09', 'Sent: 2027-03-09 to 2027-03-09.'],
    ['Last day', '14', 'Sent: 2027-03-12 to 2027-03-14.'],
  ])('put right in either day (%s), it is sent', async (field, day, sent) => {
    const user = setupUser()
    show()
    await user.click(send())
    await user.click(part(field, /^day/))
    await user.keyboard(day)
    await user.click(send())
    expect(screen.getByRole('status')).toHaveTextContent(sent)
    expect(screen.queryByRole('link', { name: RULE })).toBeNull()
  })

  it('the README has it, and says that the server decides', () => {
    const note = meta.notes.find((text) => text.startsWith('**A date range**'))
    expect(note).toContain(RULE)
    expect(note).toContain('the server decides')
  })
})

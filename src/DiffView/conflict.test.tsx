// The README's recipe for two versions in conflict, as its catalogue state draws it.
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { states } from './DiffView.catalogue'
import meta from './meta.json'

const recipe = states.find((state) => state.name === 'two versions in conflict')
const show = () => render(<>{recipe?.render({ testId: 'note.changes' })}</>)
const save = () => screen.getByRole('button', { name: 'Save the note' })
const said = () => screen.getAllByRole('status').map((el) => el.textContent).join(' ')

describe('two versions in conflict', () => {
  it('each version is compared with the text both started from, under a heading that names it; passes axe', async () => {
    show()
    const priya = screen.getByRole('table', { name: 'Priya’s version, saved today at 14:02' })
    const sam = screen.getByRole('table', { name: 'Sam’s version, saved today at 14:05' })
    expect(within(priya).getByRole('row', { name: '2 Added Leave boxes in the office.' })).toBeInTheDocument()
    expect(within(sam).getByRole('row', { name: '2 Added Leave boxes in the yard.' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('nothing is chosen for the person, and Save says so', async () => {
    const user = setupUser()
    show()
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('The other versions stay in the note’s history.')
    await user.click(save())
    expect(screen.getByRole('link', { name: 'Choose a text for the note.' })).toBeInTheDocument()
    expect(said()).not.toContain('Saved')
  })

  it('Save sends both revisions', async () => {
    const user = setupUser()
    show()
    await user.click(screen.getByRole('radio', { name: 'Sam’s version' }))
    await user.click(save())
    expect(said()).toContain('Saved. Sent with revisions 7 and 8.')
  })

  it('a new text starts empty, can start from either version, and is kept when the choice changes', async () => {
    const user = setupUser()
    show()
    await user.click(screen.getByRole('radio', { name: 'A new text, from both' }))
    const box = () => screen.getByRole('textbox', { name: 'New text' })
    expect(box()).toHaveValue('')
    await user.click(save())
    expect(screen.getByRole('link', { name: 'Write the new text.' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start from Sam’s version' }))
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('Ring the bell twice.\nLeave boxes in the yard.\nCall Mira with questions.')
    expect(screen.queryByRole('button', { name: /^Start from/ })).toBeNull()
    await user.type(box(), ' Thank you.')
    await user.click(screen.getByRole('radio', { name: 'Priya’s version' }))
    await user.click(screen.getByRole('radio', { name: 'A new text, from both' }))
    expect(box()).toHaveValue('Ring the bell twice.\nLeave boxes in the yard.\nCall Mira with questions. Thank you.')
    await user.click(save())
    expect(said()).toContain('Saved.')
  })

  it('the README has it: neither version is lost silently, and the server decides', () => {
    const note = meta.notes.find((text) => text.startsWith('**Two versions in conflict**'))
    expect(note).toContain('Neither version is lost silently')
    expect(note).toContain('The server decides')
    expect(note).toContain('refuses when either revision has moved on')
  })
})

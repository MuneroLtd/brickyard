import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { Icon } from './Icon'
import { AlertIcon, ArrangeIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, CloseIcon, EditIcon, GripIcon, InfoIcon, MinusIcon, PlusIcon, SearchIcon, SuccessIcon, TrashIcon, UndoIcon } from '../internal/icons'
import { ICON_NAMES, ICON_PATHS, ICON_STROKES } from './paths'

describe('Icon', () => {
  it('is decorative by default: aria-hidden, the glyph named in data-name', async () => {
    render(
      <p>
        <Icon name="download" size="sm" testId="file.icon" /> Download
      </p>,
    )
    const svg = screen.getByTestId('file.icon')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('data-name', 'download')
    expect(svg).toHaveAttribute('data-size', 'sm')
    expect(svg.querySelector('path')).toHaveAttribute('d', ICON_PATHS.download)
    await expectNoAxeViolations()
  })

  it('with a label it is an image with that name', async () => {
    render(<Icon name="bell" label="Has new messages" />)
    expect(screen.getByRole('img', { name: 'Has new messages' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('names are kebab-case; every glyph is a well-formed path and no two names draw the same glyph', () => {
    for (const n of ICON_NAMES) {
      expect(n).toMatch(/^[a-z]+(-[a-z]+)*$/)
      expect(ICON_PATHS[n]).toMatch(/^M[\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/)
    }
    const byPath = new Map<string, string[]>()
    for (const n of ICON_NAMES) byPath.set(ICON_PATHS[n], [...(byPath.get(ICON_PATHS[n]) ?? []), n])
    expect([...byPath.values()].filter((names) => names.length > 1)).toEqual([])
  })

  it('components draw their own icons from the same set: the same path and stroke as <Icon>', () => {
    const internal = { close: CloseIcon, 'chevron-down': ChevronDownIcon, 'chevron-left': ChevronLeftIcon, check: CheckIcon, minus: MinusIcon, plus: PlusIcon, search: SearchIcon, alert: AlertIcon, info: InfoIcon, 'circle-check': SuccessIcon, grip: GripIcon, move: ArrangeIcon, undo: UndoIcon, trash: TrashIcon, edit: EditIcon } as const
    for (const [name, Glyph] of Object.entries(internal) as [keyof typeof internal, (typeof internal)[keyof typeof internal]][]) {
      const { container, unmount } = render(
        <>
          <Glyph size={14} />
          <Icon name={name} />
        </>,
      )
      const [own, shared] = Array.from(container.querySelectorAll('svg'))
      expect(own?.querySelector('path')?.getAttribute('d')).toBe(ICON_PATHS[name])
      expect(own?.getAttribute('stroke-width')).toBe(shared?.getAttribute('stroke-width'))
      expect(own?.getAttribute('stroke-width')).toBe(String(ICON_STROKES[name] ?? 1.75))
      expect(own).toHaveAttribute('width', '14')
      expect(own).toHaveAttribute('aria-hidden', 'true')
      unmount()
    }
  })
})

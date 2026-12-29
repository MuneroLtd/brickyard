import { render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { Dialog } from '../Dialog'
import { expectNoAxeViolations } from '../test/a11y'
import { Grid } from '../Grid'
import { harbour } from '../../examples/harbour/harbour'
import { withWidth } from '../test/width'
import { useTheme } from './context'
import { Theme } from './Theme'
import { THEMES, type ThemeEntry } from './themes.gen'

function Probe({ id }: { readonly id: string }) {
  const t = useTheme()
  return <span data-testid={id}>{`${t.theme}/${t.colorScheme}/${t.density}/${t.info?.breakpoints.expanded}`}</span>
}

describe('Theme', () => {
  it('the provider puts the theme, scheme and density on <html>', () => {
    render(
      <BrickyardProvider theme="harbour" themes={[harbour]} colorScheme="dark" density="compact">
        <Probe id="p" />
      </BrickyardProvider>,
    )
    const html = document.documentElement
    expect(html).toHaveAttribute('data-by-theme', 'harbour')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(html).toHaveAttribute('data-density', 'compact')
    expect(screen.getByTestId('p')).toHaveTextContent('harbour/dark/compact/900')
  })

  it('defaults: munero, system scheme (no data-theme), comfortable (no data-density)', () => {
    render(<BrickyardProvider><Probe id="p" /></BrickyardProvider>)
    const html = document.documentElement
    expect(html).toHaveAttribute('data-by-theme', 'munero')
    expect(html).not.toHaveAttribute('data-theme')
    expect(html).not.toHaveAttribute('data-density')
  })

  it('nests: each prop inherits unless set, and the subtree carries the full resolved state', async () => {
    render(
      <BrickyardProvider theme="munero" themes={[harbour]} colorScheme="light">
        <Theme theme="harbour" testId="test.outer">
          <Probe id="outer-probe" />
          <Theme colorScheme="dark" density="compact" testId="test.inner">
            <Probe id="inner-probe" />
            <Theme theme="munero" testId="test.innermost">
              <p>Back to Munero, still dark and compact.</p>
            </Theme>
          </Theme>
        </Theme>
      </BrickyardProvider>,
    )
    const outer = screen.getByTestId('test.outer')
    expect(outer).toHaveAttribute('data-by-theme', 'harbour')
    expect(outer).toHaveAttribute('data-theme', 'light')
    expect(outer).not.toHaveAttribute('data-density')
    const inner = screen.getByTestId('test.inner')
    expect(inner).toHaveAttribute('data-by-theme', 'harbour')
    expect(inner).toHaveAttribute('data-theme', 'dark')
    expect(inner).toHaveAttribute('data-density', 'compact')
    expect(screen.getByTestId('inner-probe')).toHaveTextContent('harbour/dark/compact')
    const innermost = screen.getByTestId('test.innermost')
    expect(innermost).toHaveAttribute('data-by-theme', 'munero')
    expect(innermost).toHaveAttribute('data-theme', 'dark')
    expect(innermost).toHaveAttribute('data-density', 'compact')
    await expectNoAxeViolations()
  })

  it('switches at runtime: a new prop restyles the same element', () => {
    const { rerender } = render(<Theme theme="munero" testId="test.t" />, { wrapper: ({ children }) => <BrickyardProvider themes={[harbour]}>{children}</BrickyardProvider> })
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-by-theme', 'munero')
    rerender(<Theme theme="harbour" colorScheme="dark" testId="test.t" />)
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-by-theme', 'harbour')
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-theme', 'dark')
  })

  it('a dialog opened inside a themed subtree is portalled with that theme', () => {
    render(
      <BrickyardProvider theme="munero" themes={[harbour]}>
        <Theme theme="harbour" colorScheme="dark">
          <Dialog title="Delete note?" isOpen onOpenChange={() => undefined} testId="test.confirm">
            <p>It goes for good.</p>
          </Dialog>
        </Theme>
      </BrickyardProvider>,
    )
    const scrim = screen.getByTestId('test.confirm.scrim')
    expect(scrim).toHaveAttribute('data-by-theme', 'harbour')
    expect(scrim).toHaveAttribute('data-theme', 'dark')
  })

  describe("an app's own theme, listed on the provider", () => {
    it('is set by the provider, and useTheme gives its own label and breakpoints', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      function Info() {
        return <pre data-testid="info">{JSON.stringify(useTheme().info)}</pre>
      }
      render(<BrickyardProvider theme="harbour" themes={[harbour]}><Info /></BrickyardProvider>)
      expect(document.documentElement).toHaveAttribute('data-by-theme', 'harbour')
      expect(JSON.parse(screen.getByTestId('info').textContent ?? '')).toEqual({
        id: 'harbour',
        label: 'Harbour',
        description: '',
        breakpoints: { medium: 560, expanded: 900, large: 1280, xlarge: 1720 },
      })
      expect(warn).not.toHaveBeenCalled()
    })

    it('has one info object, on every call and every render, for as long as its entry is the same', () => {
      const seen: unknown[] = []
      function Keep() {
        const { info } = useTheme()
        useEffect(() => { seen.push(info) })
        return null
      }
      const ui = (themes: readonly ThemeEntry[]) => <BrickyardProvider theme="harbour" themes={themes}><Keep /><Keep /></BrickyardProvider>
      const { rerender } = render(ui([harbour]))
      rerender(ui([harbour]))
      expect(seen.length).toBeGreaterThanOrEqual(4)
      expect(new Set(seen).size).toBe(1)
      rerender(ui([{ ...harbour, label: 'Port' }]))
      expect(seen.at(-1)).toMatchObject({ label: 'Port' })
    })

    it('nests in a shipped theme and a shipped theme in it, each with its own breakpoints', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      render(
        <BrickyardProvider theme="munero" colorScheme="dark" themes={[harbour]}>
          <Probe id="page" />
          <Theme theme="harbour" density="compact" testId="test.own">
            <Probe id="own" />
            <Theme colorScheme="light">
              <Probe id="deeper" />
              <Theme theme="munero">
                <Probe id="back" />
              </Theme>
            </Theme>
          </Theme>
        </BrickyardProvider>,
      )
      expect(screen.getByTestId('page')).toHaveTextContent('munero/dark/comfortable/840')
      expect(screen.getByTestId('own')).toHaveTextContent('harbour/dark/compact/900')
      expect(screen.getByTestId('deeper')).toHaveTextContent('harbour/light/compact/900')
      expect(screen.getByTestId('back')).toHaveTextContent('munero/light/compact/840')
      expect(screen.getByTestId('test.own')).toHaveAttribute('data-by-theme', 'harbour')
      expect(warn).not.toHaveBeenCalled()
    })

    it('moves the size classes: one width, two themes, two classes', () => {
      withWidth(870)
      render(
        <BrickyardProvider theme="munero" themes={[harbour]}>
          <Grid columns={{ compact: 1 }} testId="test.munero">a</Grid>
          <Theme theme="harbour"><Grid columns={{ compact: 1 }} testId="test.harbour">b</Grid></Theme>
        </BrickyardProvider>,
      )
      expect(screen.getByTestId('test.munero')).toHaveAttribute('data-bp', 'expanded')
      expect(screen.getByTestId('test.harbour')).toHaveAttribute('data-bp', 'medium')
    })

    it('an open dialog inside it is portalled with that theme', () => {
      render(
        <BrickyardProvider themes={[harbour]}>
          <Theme theme="harbour">
            <Dialog title="Delete note?" isOpen onOpenChange={() => undefined} testId="test.confirm"><p>It goes for good.</p></Dialog>
          </Theme>
        </BrickyardProvider>,
      )
      expect(screen.getByTestId('test.confirm.scrim')).toHaveAttribute('data-by-theme', 'harbour')
    })
  })

  describe('an id that is neither shipped nor listed', () => {
    it.each([
      ['the provider', <BrickyardProvider key="p" theme="harbor" themes={[harbour]}><Probe id="p" /></BrickyardProvider>],
      ['a nested Theme', <BrickyardProvider key="t" themes={[harbour]}><Theme theme="harbor"><Probe id="p" /></Theme></BrickyardProvider>],
    ])('on %s: warns once in development, naming the id and the list, and has no info', (_, ui) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { rerender } = render(ui)
      rerender(ui)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('Theme "harbor" is not listed')
      expect(warn.mock.calls[0]?.[0]).toContain('Listed: harbour, munero.')
      expect(screen.getByTestId('p')).toHaveTextContent('harbor/system/comfortable/undefined')
    })

    it("layout stays compact at any width: never another theme's breakpoints", () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      withWidth(1900)
      render(<BrickyardProvider theme="harbor"><Grid columns={{ compact: 1 }} testId="test.grid">a</Grid></BrickyardProvider>)
      expect(screen.getByTestId('test.grid')).toHaveAttribute('data-bp', 'compact')
    })

    it('says nothing in a production build', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      render(<BrickyardProvider theme="harbor">x</BrickyardProvider>)
      expect(warn).not.toHaveBeenCalled()
      vi.unstubAllEnvs()
    })
  })

  it('the generated theme list names every shipped theme with its breakpoints', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['munero'])
    for (const t of THEMES) expect(t.breakpoints.medium).toBeLessThan(t.breakpoints.expanded)
  })
})

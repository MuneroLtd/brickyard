'use client'
// Shared by the layout primitives (P54–P60): the space steps a gap can take, the window size classes, and the hook that
// tells a component which size class its own container is in, using the theme's breakpoints (so a theme can move
// them, and a component adapts to the space it is given, not to the screen).
import { type RefObject, useLayoutEffect, useState } from 'react'
import { useTheme } from '../Theme/context'

/** A gap or padding: a step of the theme's space scale. */
export type Space = 'none' | 'px' | '0-5' | '1' | '1-5' | '2' | '2-5' | '3' | '4' | '4-5' | '5' | '6' | '7' | '8' | 'gutter' | 'section'

/** Window size classes (Android/M3): compact < medium < expanded < large < xlarge, measured on the container. */
export type Breakpoint = 'compact' | 'medium' | 'expanded' | 'large' | 'xlarge'
export const BREAKPOINTS: readonly Breakpoint[] = ['compact', 'medium', 'expanded', 'large', 'xlarge']

export function breakpointFor(width: number, bp: { readonly medium: number; readonly expanded: number; readonly large: number; readonly xlarge: number }): Breakpoint {
  if (width >= bp.xlarge) return 'xlarge'
  if (width >= bp.large) return 'large'
  if (width >= bp.expanded) return 'expanded'
  if (width >= bp.medium) return 'medium'
  return 'compact'
}

/**
 * The size class of `width`, given the class it was in. With a `deadBand`, a container reads as a smaller class only
 * once it is that many px under the start of the class it is in, so a width change its own content causes (a scrollbar
 * that appears as a Disclosure opens) cannot flip it back and forth. Growing still switches at the class's start.
 */
export function settleBreakpoint(previous: Breakpoint | null, width: number, bp: Parameters<typeof breakpointFor>[1], deadBand = 0): Breakpoint {
  const next = breakpointFor(width, bp)
  if (deadBand <= 0 || previous === null || BREAKPOINTS.indexOf(next) >= BREAKPOINTS.indexOf(previous)) return next
  const held = breakpointFor(width + deadBand, bp)
  return BREAKPOINTS.indexOf(held) < BREAKPOINTS.indexOf(previous) ? held : previous
}

/** A theme nobody listed has no known breakpoints (useTheme): no width starts a class, so it stays compact. */
const NO_BREAKPOINTS = { medium: Infinity, expanded: Infinity, large: Infinity, xlarge: Infinity }

export interface ContainerBreakpointOptions {
  /** Px under a class's start before the container reads as the class below (settleBreakpoint). @default 0 */
  readonly deadBand?: number
}

/**
 * The size class of `ref`'s own width, kept current with a ResizeObserver. Measured before paint, so the first frame
 * is already right. It is the layout width: a parent's transform (a scaled preview) does not change it. Without a ResizeObserver (old engines, jsdom) it measures once per element. The element is
 * re-read after every render: a component that changes element (Grid's `as`) gets a new node behind the same ref,
 * and the new node is measured and observed in its place, before paint. With `initial` null it is null until the
 * first measurement, so a component can tell "not measured yet" (a server render) from a measured compact.
 */
export function useContainerBreakpoint(ref: RefObject<HTMLElement | null>, initial?: Breakpoint, options?: ContainerBreakpointOptions): Breakpoint
export function useContainerBreakpoint(ref: RefObject<HTMLElement | null>, initial: null, options?: ContainerBreakpointOptions): Breakpoint | null
export function useContainerBreakpoint(ref: RefObject<HTMLElement | null>, initial: Breakpoint | null = 'compact', options: ContainerBreakpointOptions = {}): Breakpoint | null {
  const { info } = useTheme()
  const { medium, expanded, large, xlarge } = info?.breakpoints ?? NO_BREAKPOINTS
  const deadBand = options.deadBand ?? 0
  const [bp, setBp] = useState<Breakpoint | null>(initial)
  const [el, setEl] = useState<HTMLElement | null>(null)
  // No dependency list on purpose: the node behind the ref can change on any render (an `as` change), and only
  // re-reading it after each one catches that. It sets state only when the node changed, so it cannot loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render by design (see above)
  useLayoutEffect(() => {
    if (ref.current !== el) setEl(ref.current)
  })
  useLayoutEffect(() => {
    if (!el) return
    const measure = () => setBp((previous) => settleBreakpoint(previous, el.offsetWidth, { medium, expanded, large, xlarge }, deadBand))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el, medium, expanded, large, xlarge, deadBand])
  return bp
}

/** The value for the current breakpoint from a per-breakpoint map: the nearest one at or below it. */
export function atBreakpoint<T>(value: T | Partial<Record<Breakpoint, T>>, bp: Breakpoint, fallback: T): T {
  if (value === null || typeof value !== 'object') return value as T
  const map = value as Partial<Record<Breakpoint, T>>
  for (let i = BREAKPOINTS.indexOf(bp); i >= 0; i -= 1) {
    const v = map[BREAKPOINTS[i] as Breakpoint]
    if (v !== undefined) return v
  }
  return fallback
}

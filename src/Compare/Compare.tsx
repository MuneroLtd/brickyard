'use client'
// Compare: two whole pictures shown together so they can be compared (a design against its result, a reference against
// a render, an old version against a new one). Two Figures, each with an alt and a label under its frame, sharing one
// ratio, fit and ground so both frames are the same size and shape. The pair sits side by side when its own box is
// wide enough (the theme's medium breakpoint, measured as Grid measures it) and stacks below that, never by the
// viewport. No reveal slider: both uses need both whole frames. Any score or verdict is the app's
// caption; Compare draws none of its own.
import { type ReactNode, useRef } from 'react'
import { Figure, type FigureGround, type FigureRatio } from '../Figure/Figure'
import { useContainerBreakpoint } from '../internal/layout'
import { tid, type TestIdProps } from '../utils'
import styles from './Compare.module.css'

/** One of the two pictures: src and alt together, so a picture without alt fails tsc. */
export interface CompareImage {
  /** The image URL. */
  readonly src: string
  /** What the picture shows, for people who cannot see it. */
  readonly alt: string
}

/** A fixed shape: auto would let the two frames differ in size. */
export type CompareRatio = Exclude<FigureRatio, 'auto'>
export type CompareLayout = 'auto' | 'side' | 'stacked'

export interface CompareProps extends TestIdProps {
  /** The first picture (the reference, the old version). */
  readonly before: CompareImage
  /** The second picture (the result, the new version). */
  readonly after: CompareImage
  /** The first picture's label, under its frame; it names that frame. @default Before */
  readonly beforeLabel?: ReactNode
  /** The second picture's label, under its frame; it names that frame. @default After */
  readonly afterLabel?: ReactNode
  /** The pair's caption, under both frames (a score or a note is the app's to write here). */
  readonly caption?: ReactNode
  /** Both frames' shape. @default 16/9 */
  readonly ratio?: CompareRatio
  /** contain: each whole picture, letterboxed on the ground. cover: fills the frame, cropping. @default contain */
  readonly fit?: 'contain' | 'cover'
  /** The ground behind both pictures (checker-light or checker-dark for transparent images). @default surface */
  readonly ground?: FigureGround
  /** auto: side by side when its own width reaches the theme's medium breakpoint, stacked below it. @default auto */
  readonly layout?: CompareLayout
  /** Load when near the viewport. @default lazy */
  readonly loading?: 'lazy' | 'eager'
}

export function Compare({
  before,
  after,
  beforeLabel = 'Before',
  afterLabel = 'After',
  caption,
  ratio = '16/9',
  fit = 'contain',
  ground = 'surface',
  layout = 'auto',
  loading = 'lazy',
  testId,
}: CompareProps) {
  const ref = useRef<HTMLElement>(null)
  const bp = useContainerBreakpoint(ref)
  const shown: Exclude<CompareLayout, 'auto'> = layout === 'auto' ? (bp === 'compact' ? 'stacked' : 'side') : layout
  const shared = { ratio, fit, ground, loading } as const
  return (
    <figure ref={ref} className={styles.compare} data-layout={shown} data-testid={tid(testId)} data-state="idle">
      <div className={styles.pair}>
        <Figure src={before.src} alt={before.alt} caption={beforeLabel} {...shared} testId={tid(testId, 'before')} />
        <Figure src={after.src} alt={after.alt} caption={afterLabel} {...shared} testId={tid(testId, 'after')} />
      </div>
      {caption !== undefined ? (
        <figcaption className={styles.caption} data-testid={tid(testId, 'caption')}>
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}

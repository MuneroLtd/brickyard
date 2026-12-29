// Figure: a picture (or a video, an embed) with an optional caption, in a box of a fixed shape so the page does not
// jump while it loads. The ground behind the picture is a choice, because some pictures are drawn for one: a logo made
// for a dark ground stays on a dark ground in light mode too, and a light one on a light ground in dark mode (a theme
// surface would hide it). Content sites use it for article images; apps for thumbnails, frames and previews. An embed
// whose height the app knows (an iframe that reports its content height) uses ratio="auto" with mediaHeight, so the
// app writes no style of its own.
import type { CSSProperties, ReactNode } from 'react'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Figure.module.css'

export type FigureRatio = '16/9' | '4/3' | '3/2' | '1/1' | '9/16' | 'auto'
/** surface: the theme's inset tone. light, dark: fixed in both schemes. checker-light, checker-dark: for transparent images. */
export type FigureGround = 'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'

/** What every Figure takes; an image adds FigureImageProps, other media FigureMediaProps. */
export interface FigureProps extends TestIdProps {
  /** The caption, under the picture (figcaption). */
  readonly caption?: ReactNode
  /** The box's shape; auto follows the picture. @default 16/9 */
  readonly ratio?: FigureRatio
  /** contain: the whole picture, letterboxed on the ground (logos, frames). cover: fills the box, cropping (photos). @default contain */
  readonly fit?: 'contain' | 'cover'
  /** The ground behind the picture. @default surface */
  readonly ground?: FigureGround
  /** Load when near the viewport (images). @default lazy */
  readonly loading?: 'lazy' | 'eager'
}

/** An image: src and alt together, so an image without alt fails tsc (P40). */
export interface FigureImageProps extends FigureProps {
  /** The image URL. */
  readonly src: string
  /** What the image shows, for people who cannot see it; "" only for a purely decorative image. */
  readonly alt: string
  /** Not with an image: `src` is what the figure shows. */
  readonly children?: never
}

/** Media other than an image (a video, an iframe, a canvas), which carries its own accessible name. */
export interface FigureMediaProps extends FigureProps {
  /** The media: fills the box. */
  readonly children: ReactNode
  /**
   * With ratio="auto": the media's height (a number is px, a string any CSS length), for an embed whose height the app
   * knows, such as an iframe that reports its content height. Set on the media box as --by-figure-media-height, which an
   * app may set in its own CSS instead; without either an auto-ratio iframe is 16:9.
   */
  readonly mediaHeight?: number | string
  /** Not with other media: pass the media as children. */
  readonly src?: never
  /** Not with other media: the media carries its own accessible name. */
  readonly alt?: never
}

/** The media height as a custom property, set through the CSSOM (no style attribute in served HTML). */
function mediaHeightStyle(height: number | string | undefined): CSSProperties | undefined {
  if (height === undefined) return undefined
  return { '--by-figure-media-height': typeof height === 'number' ? `${height}px` : height } as CSSProperties
}

export function Figure(props: FigureImageProps | FigureMediaProps) {
  const { src, alt, caption, ratio = '16/9', fit = 'contain', ground = 'surface', loading = 'lazy', testId, children } = props
  const mediaHeight = 'mediaHeight' in props ? props.mediaHeight : undefined
  // The types require alt with src; this catches untyped callers (plain JS, data from a CMS) before an unnamed image ships.
  if (src !== undefined && typeof alt !== 'string') throw new Error('Figure: an image needs alt (say what it shows, or "" if purely decorative).')
  return (
    <figure className={styles.figure} data-testid={tid(testId)} data-state="idle">
      <div className={cx(styles.media, ratio === 'auto' && styles.auto)} data-ratio={ratio} data-ground={ground} data-fit={fit} data-testid={tid(testId, 'media')} style={mediaHeightStyle(mediaHeight)}>
        {src !== undefined ? <img src={src} alt={alt} loading={loading} decoding="async" /> : children}
      </div>
      {caption !== undefined ? (
        <figcaption className={styles.caption} data-testid={tid(testId, 'caption')}>
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}

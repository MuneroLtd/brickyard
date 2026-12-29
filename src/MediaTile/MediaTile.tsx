// MediaTile: one file or asset in a grid (an asset library, a press kit, a downloads page, a file browser): a preview
// on top, then the file's name, its facts in mono and at most one or two actions (Download). The preview is a Figure
// (an image on the ground it was drawn for), a type specimen for a font, or the file's type for anything else.
import { type ReactNode, useId } from 'react'
import { Figure, type FigureGround } from '../Figure/Figure'
import { tid, type TestIdProps } from '../utils'
import styles from './MediaTile.module.css'

export type MediaTilePreview =
  | { readonly kind: 'image'; readonly src: string; readonly alt: string; readonly ground?: FigureGround }
  /** A type specimen: `family` is a CSS font-family the page has loaded (a FontFace or @font-face). */
  | { readonly kind: 'font'; readonly family: string; readonly sample?: string }
  /** Anything else: its type in words (PDF, ZIP, SVG). */
  | { readonly kind: 'file'; readonly label: string }

export interface MediaTileProps extends TestIdProps {
  /** The file's name: the tile's heading. Long names wrap. */
  readonly title: ReactNode
  /** The heading level, so the page outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** The facts, in mono: type, dimensions, size ("PNG · 2560 × 1440 · 312 KB"). */
  readonly meta?: ReactNode
  /** What the preview shows. */
  readonly preview: MediaTilePreview
  /** One or two actions (a Download Button with href). */
  readonly actions?: ReactNode
}

export function MediaTile({ title, headingLevel = 3, meta, preview, actions, testId }: MediaTileProps) {
  const H = `h${headingLevel}` as const
  const headingId = useId()
  return (
    <article className={styles.tile} aria-labelledby={headingId} data-testid={tid(testId)} data-state="idle" data-kind={preview.kind}>
      {preview.kind === 'image' ? (
        <Figure src={preview.src} alt={preview.alt} ratio="4/3" ground={preview.ground ?? 'surface'} testId={tid(testId, 'preview')} />
      ) : (
        <div className={styles.box} data-testid={tid(testId, 'preview')}>
          {preview.kind === 'font' ? (
            <span className={styles.specimen} style={{ fontFamily: preview.family }}>
              {preview.sample ?? 'Aa Bb Cc 123'}
            </span>
          ) : (
            <span className={styles.type}>{preview.label}</span>
          )}
        </div>
      )}
      <div className={styles.body}>
        <H id={headingId} className={styles.title} data-testid={tid(testId, 'title')}>
          {title}
        </H>
        {meta !== undefined ? (
          <p className={styles.meta} data-testid={tid(testId, 'meta')}>
            {meta}
          </p>
        ) : null}
        {actions !== undefined ? (
          <div className={styles.actions} data-testid={tid(testId, 'actions')}>
            {actions}
          </div>
        ) : null}
      </div>
    </article>
  )
}

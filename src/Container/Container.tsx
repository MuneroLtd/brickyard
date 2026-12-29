// Container: a centred column with a maximum width and the theme's gutters (Every Layout's Center; P54). The page's
// content sits in one; `text` keeps running text to a readable measure (WCAG 1.4.8).
import type { ReactNode } from 'react'
import { tid, type TestIdProps } from '../utils'
import styles from './Container.module.css'

export interface ContainerProps extends TestIdProps {
  /** text: the reading measure. page: the theme's page width. wide: wider. full: no maximum. @default page */
  readonly width?: 'text' | 'page' | 'wide' | 'full'
  /** Side padding (the theme's gutter). Off when the container sits inside something already padded. @default true */
  readonly gutters?: boolean
  /** The element. @default div */
  readonly as?: 'div' | 'section' | 'article' | 'main'
  /** The accessible name, for a section or article that needs one. */
  readonly label?: string
  /** What it holds at that width. */
  readonly children?: ReactNode
}

export function Container({ width = 'page', gutters = true, as: Tag = 'div', label, testId, children }: ContainerProps) {
  return (
    <Tag className={styles.container} data-width={width} data-gutters={gutters || undefined} aria-label={label} data-testid={tid(testId)} data-state="idle">
      {children}
    </Tag>
  )
}

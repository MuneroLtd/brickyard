// A plain block, standing for content in the small pictures of the layout components: what they show is where things go.
import type { ReactNode } from 'react'

export function Box({ height = '1.75rem', width, children }: { readonly height?: string; readonly width?: string; readonly children?: ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        placeItems: 'center',
        inlineSize: width,
        minBlockSize: height,
        border: 'var(--border-width-1) solid var(--border-control)',
        borderRadius: 'var(--radius-1)',
        background: 'var(--surface-raised)',
        color: 'var(--ink)',
        font: 'var(--type-caption)',
      }}
    >
      {children}
    </div>
  )
}

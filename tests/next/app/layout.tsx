import type { ReactNode } from 'react'
import '@munero/brickyard/styles.css'

export default function Layout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

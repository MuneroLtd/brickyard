import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../Button'
import { expectNoAxeViolations } from '../test/a11y'
import { MediaTile } from './MediaTile'

describe('MediaTile', () => {
  it('an image on its ground, the name as a heading, the facts and a download; passes axe', async () => {
    render(
      <MediaTile
        title="logo-dark.png"
        meta="PNG · 2560 × 1440 · 312 KB"
        preview={{ kind: 'image', src: '/logo-dark.png', alt: 'Logo for dark grounds', ground: 'dark' }}
        actions={<Button href="/logo-dark.png" size="sm">Download</Button>}
        testId="kit.file"
      />,
    )
    const tile = screen.getByRole('article', { name: 'logo-dark.png' })
    expect(tile).toHaveAttribute('data-kind', 'image')
    expect(within(tile).getByRole('heading', { level: 3 })).toHaveTextContent('logo-dark.png')
    expect(within(tile).getByRole('img', { name: 'Logo for dark grounds' })).toBeInTheDocument()
    expect(screen.getByTestId('kit.file.preview.media')).toHaveAttribute('data-ground', 'dark')
    expect(screen.getByTestId('kit.file.meta')).toHaveTextContent('2560 × 1440')
    expect(within(tile).getByRole('link', { name: 'Download' })).toHaveAttribute('href', '/logo-dark.png')
    await expectNoAxeViolations()
  })

  it('a font specimen in that face, and a file type for anything else', () => {
    render(
      <>
        <MediaTile title="Display.woff2" preview={{ kind: 'font', family: 'Display, sans-serif', sample: 'Hello' }} testId="test.font" />
        <MediaTile title="guide.pdf" headingLevel={4} preview={{ kind: 'file', label: 'PDF' }} testId="test.doc" />
      </>,
    )
    expect(screen.getByText('Hello')).toHaveStyle({ fontFamily: 'Display, sans-serif' })
    expect(screen.getByTestId('test.doc.preview')).toHaveTextContent('PDF')
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('guide.pdf')
  })
})

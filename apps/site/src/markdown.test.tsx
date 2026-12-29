/// <reference types="@testing-library/jest-dom/vitest" />
// A link that is a table cell's only content is a link on its own, not a link
// "in a sentence or block of text", so 2.5.5 Target Size (Enhanced) gives it no inline exception and the renderer draws
// it as Brickyard's standalone Link, 44 px tall from var(--size-target) on the link itself (technique C44). A link in a
// sentence, in a cell or a paragraph, stays inline and takes its size from the line.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Prose } from '@munero/brickyard/Prose'
import { parseMarkdown } from './docs/build'
import { Markdown } from './markdown'

const DOC = [
  'A paragraph with [an inline link](https://example.com/inline) in it.',
  '',
  '| Tell | Source |',
  '| --- | --- |',
  '| Alone | [NN/g: proximity](https://example.com/alone) |',
  '| In words | See [the guide](https://example.com/sentence) for more. |',
  '| Two | [One](https://example.com/one) and [two](https://example.com/two) |',
  '',
].join('\n')

function draw() {
  render(
    <BrickyardProvider>
      <Prose>
        <Markdown root={parseMarkdown(DOC)} />
      </Prose>
    </BrickyardProvider>,
  )
}

describe('the docs markdown renderer', () => {
  it("draws a link that is a table cell's only content as a standalone link", () => {
    draw()
    const alone = screen.getByRole('link', { name: 'NN/g: proximity' })
    expect(alone).toHaveAttribute('href', 'https://example.com/alone')
    expect(alone.className).toMatch(/by-Link-standalone/)
  })

  it('keeps a link inside a sentence inline, in a cell or in a paragraph, and two links sharing a cell inline', () => {
    draw()
    for (const name of ['an inline link', 'the guide', 'One', 'two']) {
      const link = screen.getByRole('link', { name })
      expect(link.className, name).toMatch(/by-Link-inline/)
      expect(link.className, name).not.toMatch(/by-Link-standalone/)
    }
  })
})

// Compare through its package entry: each picture is {src, alt}, so a picture without alt fails tsc, as Figure's does
//. The labels, caption and layout are optional.
import type { CompareProps } from '../../src/Compare'

export const named: CompareProps = {
  before: { src: '/a.png', alt: 'The sketch' },
  after: { src: '/b.png', alt: 'The render' },
  beforeLabel: 'Reference',
  afterLabel: 'Render',
  layout: 'side',
}

export const noAlt: CompareProps = {
  // @ts-expect-error -- the first picture has no alt
  before: { src: '/a.png' },
  after: { src: '/b.png', alt: 'The render' },
}

export const noAfterAlt: CompareProps = {
  before: { src: '/a.png', alt: 'The sketch' },
  // @ts-expect-error -- the second picture has no alt
  after: { src: '/b.png' },
}

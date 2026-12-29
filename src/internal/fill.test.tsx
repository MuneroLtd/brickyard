import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { apart, fill, fillNodes } from './fill'

describe('fill', () => {
  it('fills each place once: what a value holds is only text', () => {
    expect(fill('Open next: {title}', { title: '{count} $& $1 {title}' })).toBe('Open next: {count} $& $1 {title}')
    expect(fill('{count} of {total}', { count: '{total}', total: '9' })).toBe('{total} of 9')
  })

  it('leaves a place that has no value as it is written', () => {
    expect(fill('{count} of {total}', { count: '3' })).toBe('3 of {total}')
    expect(fill('{toString}', {})).toBe('{toString}')
  })

  it('as nodes, each value is in a bdi, drawn as text', () => {
    const { container } = render(<p>{fillNodes('Needs {title}, first', { title: '\u202E<b>x</b>' })}</p>)
    expect(container.textContent).toBe('Needs \u202E<b>x</b>, first')
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('bdi')?.textContent).toBe('\u202E<b>x</b>')
  })

  it('apart closes what it opens', () => {
    expect(apart('abc')).toBe('\u2068abc\u2069')
  })
})

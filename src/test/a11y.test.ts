// The accessibility check every component and page test calls: it works each element's style out once in a run, and
// that changes neither what it finds nor the page it leaves behind.
import { afterEach, describe, expect, it } from 'vitest'
import { expectNoAxeViolations, withStylesKept } from './a11y'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('withStylesKept', () => {
  it('answers a second question about an element with the first answer, and no other element with it', async () => {
    document.head.innerHTML = '<style>code:first-child { display: none }</style>'
    document.body.innerHTML = '<p><code>a</code><code>b</code></p>'
    const [first, second] = [...document.querySelectorAll('code')] as [HTMLElement, HTMLElement]
    await withStylesKept(async () => {
      expect(getComputedStyle(first)).toBe(getComputedStyle(first))
      expect(getComputedStyle(first).display).toBe('none')
      expect(getComputedStyle(second).display).not.toBe('none')
    })
  })

  it('puts the original back, after a check that throws too', async () => {
    const original = window.getComputedStyle
    await withStylesKept(async () => expect(window.getComputedStyle).not.toBe(original))
    expect(window.getComputedStyle).toBe(original)
    await expect(withStylesKept(() => Promise.reject(new Error('stopped')))).rejects.toThrow('stopped')
    expect(window.getComputedStyle).toBe(original)
  })
})

describe('expectNoAxeViolations', () => {
  it('finds a button with no name, and passes once it has one', async () => {
    document.body.innerHTML = '<main><h1>Page</h1><button type="button"></button></main>'
    await expect(expectNoAxeViolations()).rejects.toThrow()
    document.querySelector('button')!.textContent = 'Save'
    await expectNoAxeViolations()
  })
})

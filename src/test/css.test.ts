import { afterEach, describe, expect, it } from 'vitest'
import { focusVisibleOutline, specificity } from './css'

// cascaded() picks the winning rule by these numbers, so a wrong weight would let a state rule lose (or win) silently.
describe('specificity', () => {
  it.each([
    ['.a', 100],
    ['.a[data-hovered]', 200],
    ['.a[aria-disabled="true"][data-pressed]', 300],
    ['.a .b', 200],
    ['.a > img', 101],
    ['#x .a', 10100],
    ['.a:not(.b)', 200],
    ['.a:where(.b, .c)', 100],
    ['.a:is(.b, #c)', 10100],
    ['.a:focus-visible', 200],
    ['.a::before', 101],
    ['*', 0],
  ] as const)('%s weighs %i', (selector, weight) => {
    expect(specificity(selector)).toBe(weight)
  })

  it('refuses a selector it does not understand rather than guessing', () => {
    expect(() => specificity('.a | .b')).toThrow(/not understood/)
  })
})

// focusVisibleOutline() is how a test proves which ring a focused element draws after a pointer press: the component's
// layer beats the reset layer, and inside the reset layer the heavier selector wins.
describe('focusVisibleOutline', () => {
  const base = `@import './fonts.css';
@layer reset, components;
@layer reset {
  :focus-visible { outline: 2px solid red; }
  [data-rac]:focus-visible:not([data-focus-visible]) { outline: none; }
}`
  const none = () => false

  function stage(attrs: Record<string, string>): HTMLButtonElement {
    const style = document.createElement('style')
    style.textContent = '@layer components { .by-Fake-x[data-focus-visible] { outline: 3px solid blue; } }'
    document.head.append(style)
    const el = document.createElement('button')
    el.className = 'by-Fake-x'
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    document.body.append(el)
    el.focus()
    return el
  }

  afterEach(() => {
    document.head.querySelectorAll('style').forEach((s) => s.remove())
    document.body.replaceChildren()
  })

  it('a React Aria element focused by a pointer: the reset layer removes the ring', () => {
    expect(focusVisibleOutline(stage({ 'data-rac': '' }), 'Fake', base, none)).toBe('none')
  })

  it('focused from the keyboard: the component layer draws its own ring', () => {
    expect(focusVisibleOutline(stage({ 'data-rac': '', 'data-focus-visible': 'true' }), 'Fake', base, none)).toBe('3px solid blue')
  })

  it('an element React Aria does not render keeps the global ring', () => {
    expect(focusVisibleOutline(stage({}), 'Fake', base, none)).toBe('2px solid red')
  })

  it('refuses an element that is not focused', () => {
    const el = stage({ 'data-rac': '' })
    el.blur()
    expect(() => focusVisibleOutline(el, 'Fake', base, none)).toThrow(/not focused/)
  })
})

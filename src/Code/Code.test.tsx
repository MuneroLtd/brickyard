import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Prose } from '../Prose'
import { expectNoAxeViolations } from '../test/a11y'
import { declared, styleRules } from '../test/css'
import { Code } from './Code'

const LOOK = ['font-family', 'font-size', 'background', 'padding', 'border-radius'] as const

describe('Code', () => {
  it('is a code element inside the sentence, its text as written, state on data-state; passes axe', async () => {
    render(
      <p>
        Run <Code testId="help.start-command">npm run dev</Code> to start the preview.
      </p>,
    )
    const code = screen.getByTestId('help.start-command')
    expect(code.tagName).toBe('CODE')
    expect(code).toHaveTextContent('npm run dev')
    expect(code).toHaveAttribute('data-state', 'idle')
    expect(code.closest('p')).toHaveTextContent('Run npm run dev to start the preview.')
    await expectNoAxeViolations()
  })

  it('reads as code: the mono face at 0.9em of the text around it, never under --font-size-xs, on a raised tint, from tokens', () => {
    render(<Code testId="test.c">config.yaml</Code>)
    const code = screen.getByTestId('test.c')
    expect(declared(code, 'Code', 'font-family')).toEqual(['var(--font-mono)'])
    // 0.9em alone falls under the smallest text Brickyard sets inside small text (a Notice, a Row's meta, a KeyValue
    // label); --font-size-xs is that floor, 12 px or more in every theme (scripts/component-css.test.mjs).
    expect(declared(code, 'Code', 'font-size')).toEqual(['max(0.9em, var(--font-size-xs))'])
    expect(declared(code, 'Code', 'background')).toEqual(['var(--surface-raised)'])
    expect(declared(code, 'Code', 'border-radius')).toEqual(['var(--radius-1)'])
  })

  it('looks the same inside Prose as outside it: Prose styles none of it, and its own look is Prose inline code', () => {
    render(
      <>
        <p>
          Outside: <Code testId="test.out">retry_after</Code>
        </p>
        <Prose testId="test.doc">
          <p>
            Inside: <Code testId="test.in">retry_after</Code> and plain <code data-testid="plain">retry_after</code>
          </p>
        </Prose>
      </>,
    )
    const inside = screen.getByTestId('test.in')
    const outside = screen.getByTestId('test.out')
    const plain = screen.getByTestId('plain')
    const proseRules = styleRules().filter((r) => r.selectorText.includes('by-Prose-prose'))
    // The comparison must see Prose's own inline-code rule, or "no rule matches" proves nothing.
    const inlineCode = proseRules.filter((r) => plain.matches(r.selectorText) && r.style.getPropertyValue('font-family') !== '')
    expect(inlineCode.length).toBeGreaterThan(0)
    expect(proseRules.filter((r) => inside.matches(r.selectorText))).toEqual([])
    for (const prop of LOOK) {
      expect(declared(inside, 'Code', prop), prop).toEqual(declared(outside, 'Code', prop))
      // Prose's inline code and the Code component agree, so an article and an app's own text match.
      const proseValue = inlineCode.map((r) => r.style.getPropertyValue(prop)).filter((v) => v !== '')
      expect(declared(outside, 'Code', prop), prop).toEqual(proseValue)
    }
  })
})

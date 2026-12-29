// @vitest-environment node
// no-hard-coded-style through ESLint's RuleTester: a colour, a spacing and a text size written in a style prop, each
// with the token to use, and the values that are no such thing.
import { noHardCodedStyle } from './noHardCodedStyle'
import { ruleTester, screen } from '../test/ruleTester'

const style = (object: string) => screen(`<div style={${object}} />`)

ruleTester.run('no-hard-coded-style', noHardCodedStyle, {
  valid: [
    { code: style("{ color: 'var(--ink)', padding: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }") },
    { code: style("{ color: 'currentColor', background: 'transparent', borderColor: 'inherit' }") },
    { code: style("{ margin: 0, padding: '0', gap: '0px', marginInline: 'auto' }") },
    { code: style("{ padding: '1em', margin: '5%', fontSize: '1.2em', fontSize: '120%' }") },
    { code: style("{ width: 320, height: '40px', top: 12, flexGrow: 1, lineHeight: 1.5, opacity: 0.5 }") },
    { code: style("{ margin: 'calc(var(--space-2) * -1)' }") },
    { code: style("{ color: 'var(--brand, #ff0000)', background: 'url(/red.png)' }") },
    { code: style("{ background: 'color-mix(in srgb, var(--accent) 40%, transparent)' }") },
    { code: style("{ '--logview-height': '20rem' }") },
    { code: style('{ gridArea: "red", viewTransitionName: "blue" }') },
    { code: style('styles') },
    { code: style('{ [name]: 12, color: tone, padding: size }') },
    { code: screen('<Chart colour="#fff" />') },
  ],
  invalid: [
    { code: style("{ color: '#333' }"), errors: [{ messageId: 'colour', data: { value: '#333', use: 'var(--ink), var(--ink-muted) or a tone such as var(--danger)' } }] },
    { code: style("{ background: 'white' }"), errors: [{ messageId: 'colour', data: { value: 'white', use: 'var(--surface), var(--bg), var(--surface-raised) or a soft tint such as var(--danger-soft)' } }] },
    { code: style("{ border: '1px solid rgb(0 0 0 / 20%)' }"), errors: [{ messageId: 'colour', data: { value: 'rgb(0 0 0 / 20%)', use: 'var(--border), or var(--border-control) round a control' } }] },
    { code: style("{ boxShadow: '0 1px 2px rgba(0,0,0,.2)' }"), errors: [{ messageId: 'colour' }] },
    { code: style("{ background: 'linear-gradient(var(--bg), oklch(60% 0.1 20))' }"), errors: [{ messageId: 'colour' }] },
    { code: style("{ '--accent': '#f00' }"), errors: [{ messageId: 'colour' }] },
    { code: style('{ padding: 12 }'), errors: [{ messageId: 'space', data: { value: '12', use: 'var(--space-3)' } }] },
    { code: style('{ marginTop: -8 }'), errors: [{ messageId: 'space', data: { value: '-8px', use: 'calc(-1 * var(--space-2))' } }] },
    { code: style("{ gap: '1rem' }"), errors: [{ messageId: 'space', data: { value: '1rem', use: 'var(--space-4-5)' } }] },
    { code: style("{ 'padding-inline-start': '13px' }"), errors: [{ messageId: 'space', data: { value: '13px', use: 'a spacing token, var(--space-1) to var(--space-8)' } }] },
    { code: style("{ margin: 'calc(var(--space-2) + 3px)' }"), errors: [{ messageId: 'space' }] },
    { code: style('{ fontSize: 14 }'), errors: [{ messageId: 'font', data: { value: '14', use: 'var(--font-size-sm)' } }] },
    { code: style("{ font: '600 20px/1.4 Arial' }"), errors: [{ messageId: 'font' }] },
    { code: style("{ color: wide ? '#fff' : 'var(--ink)', padding: wide && 24 }"), errors: [{ messageId: 'colour' }, { messageId: 'space' }] },
    { code: style('{ padding: `${n}px 12px` }'), errors: [{ messageId: 'space' }] },
    { code: style("wide ? { padding: 12 } : undefined"), errors: [{ messageId: 'space' }] },
    { code: style("{ ...base, ...(wide && { color: 'red' }) }"), errors: [{ messageId: 'colour' }] },
    { code: style("{ padding: 12 } as CSSProperties"), errors: [{ messageId: 'space' }] },
  ],
})

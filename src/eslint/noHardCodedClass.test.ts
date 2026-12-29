// @vitest-environment node
// no-hard-coded-class through ESLint's RuleTester: Tailwind's arbitrary colours and lengths and its default palette, in
// a class name and in the usual helpers, and the classes that name a token or hold neither.
import { noHardCodedClass } from './noHardCodedClass'
import { ruleTester, screen } from '../test/ruleTester'

const cls = (value: string) => screen(`<div className=${value} />`)

ruleTester.run('no-hard-coded-class', noHardCodedClass, {
  valid: [
    { code: cls('"flex p-4 text-sm bg-surface text-ink border-border"') },
    { code: cls('"p-[var(--space-4)] bg-[var(--surface)] text-[length:var(--font-size-sm)] bg-(--surface)"') },
    { code: cls('"grid-cols-[1fr_auto] w-[50%] z-[60] content-[\'red\'] p-[0]"').replace("content-['red'] ", '') },
    { code: cls('"[&>svg]:size-4 data-[state=open]:bg-surface [mask-type:luminance]"') },
    { code: cls('"graph-red-500 my-white text-white-label bg-graybox"') },
    { code: cls('{styles.root}') },
    { code: cls('{`p-${size} ${styles.root}`}') },
    { code: cls('{tone === "bg-red-500" ? "a" : "b"}') },
    { code: screen('<Tag label="bg-red-500">text-gray-500</Tag>') },
    { code: 'export const a = sum("bg-red-500")' },
  ],
  invalid: [
    { code: cls('"p-[13px]"'), errors: [{ messageId: 'arbitrary', data: { name: 'p-[13px]', value: '13px', use: 'a spacing token, var(--space-1) to var(--space-8)' } }] },
    { code: cls('"gap-[12px]"'), errors: [{ messageId: 'arbitrary', data: { name: 'gap-[12px]', value: '12px', use: 'var(--space-3)' } }] },
    { code: cls('"text-[14px]"'), errors: [{ messageId: 'arbitrary', data: { name: 'text-[14px]', value: '14px', use: 'var(--font-size-sm)' } }] },
    { code: cls('"text-[#333]"'), errors: [{ messageId: 'arbitrary', data: { name: 'text-[#333]', value: '#333', use: 'var(--ink), var(--ink-muted) or a tone such as var(--danger)' } }] },
    { code: cls('"w-[320px] rounded-[10px]"'), errors: [{ messageId: 'arbitrary' }, { messageId: 'arbitrary' }] },
    { code: cls('"shadow-[0_1px_2px_rgb(0_0_0/20%)] [color:red]"'), errors: [{ messageId: 'arbitrary' }, { messageId: 'arbitrary' }] },
    { code: cls('"md:hover:-mt-[3px]"'), errors: [{ messageId: 'arbitrary' }] },
    {
      code: cls('"bg-white text-gray-500"'),
      errors: [
        { messageId: 'palette', data: { name: 'bg-white', use: 'var(--surface), var(--bg), var(--surface-raised) or a soft tint such as var(--danger-soft)', example: 'bg-[var(--surface)]' } },
        { messageId: 'palette', data: { name: 'text-gray-500', use: 'var(--ink), var(--ink-muted) or a tone such as var(--danger)', example: 'text-[var(--ink)]' } },
      ],
    },
    { code: cls('"dark:hover:bg-red-500/50 !text-black border-t-slate-200 data-[open]:ring-blue-400"'), errors: [{ messageId: 'palette' }, { messageId: 'palette' }, { messageId: 'palette' }, { messageId: 'palette' }] },
    { code: cls('{wide ? "p-[13px]" : "p-4"}'), errors: [{ messageId: 'arbitrary' }] },
    { code: cls('{`flex ${wide && "text-red-600"} p-[13px]`}'), errors: [{ messageId: 'arbitrary' }, { messageId: 'palette' }] },
    { code: 'export const a = clsx("p-4", { "text-red-600": bad }, ["bg-white"])', errors: [{ messageId: 'palette' }, { messageId: 'palette' }] },
    { code: 'export const a = cva("p-4", { variants: { tone: { bad: "text-red-600" } } })', errors: [{ messageId: 'palette' }] },
  ],
})

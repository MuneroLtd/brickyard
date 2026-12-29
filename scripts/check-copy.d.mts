// Types for the parts of scripts/check-copy.mjs a TypeScript test imports (apps/site/src/pages/Landing.test.tsx).

export interface Finding {
  readonly file: string
  readonly line: number
  readonly rule: string
  readonly level: 'fail' | 'warn'
  readonly text: string
}

/** The findings in one built page's HTML. */
export function checkHtml(html: string, options: { readonly file: string; readonly names: readonly string[]; readonly clientRendered: boolean }): Finding[]

/** The component names index.json lists: exempt from every rule. */
export function componentNames(root: string): string[]

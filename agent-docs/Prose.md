# Prose

Long text written as plain HTML, such as an article or Markdown output, set at a comfortable reading width.

Status: stable, added in 0.4.0.

## When to use
- Articles, blog posts, documentation, help pages, policies: headings, paragraphs, lists, quotes, code, tables.
- Markdown or CMS output you cannot add components to.

## When not to
- The page's own h1 and sub-line (keep it outside Prose): use PageHeader.
- Spacing app blocks (cards, forms): use Stack.

## Example
```tsx
import { Prose } from '@munero/brickyard/Prose'

<Prose as="article" testId="article.body">
  <h2>Getting started</h2>
  <p>
    Rinse the kettle, fill it to the line
    and boil it twice before the first cup.
  </p>
  <ul>
    <li>Use fresh water.</li>
    <li>
      Set the dial to <code>100</code>.
    </li>
  </ul>
</Prose>
```

## Props: ProseProps
- `size`: `"md" | "lg"`, default `md`. md: body text. lg: a lede-sized article for reading at leisure.
- `as`: `"section" | "article" | "div"`, default `div`. The element: div, or article for a self-contained piece.
- `codeLabel`: `string`, default `Code`. What assistive technology calls a code block, which is a tab stop. A `pre` with its own `aria-label` keeps it.
- `children`: `ReactNode`, required. HTML content: h2 to h4, p, ul, ol, blockquote, pre, code, hr, table, figure, a.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the text block
- `.(attribute) data-by-scrolls`: on a pre (always) or a table that overflows, which Prose made focusable

```ts
await expect(page.getByTestId('article.body').getByRole('heading', { level: 2 }).first()).toHaveText('Getting started')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Prose/README.md), also at https://brickyard.munero.co.uk/components/prose/.

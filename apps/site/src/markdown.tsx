// A doc's markdown tree as React, for inside Prose. The tree comes finished from the build (docs/build.ts, served by
// docs/plugin.ts): parsed with mdast-util-from-markdown (the phase's micromark/mdast Decision; GFM tables only), its
// headings carrying GitHub's ids and its links already pointing at site paths, so the browser ships no parser. Text
// renders as the plain elements Prose styles; links through Brickyard's Link and inline code through Code. Raw HTML in
// the source never becomes markup: a comment is dropped, as GitHub hides it, and any other HTML is shown as code.
import { Fragment, type ReactNode } from 'react'
import type { Root, RootContent, Table, TableRow } from 'mdast'
import { Code } from '@munero/brickyard/Code'
import { Link } from '@munero/brickyard/Link'

/**
 * A cell's content. A link that is the cell's only content is not a link "in a sentence or block of text", so 2.5.5
 * Target Size (Enhanced) gives it no inline exception: it is Brickyard's standalone Link, 44 px from var(--size-target)
 * on the link itself (technique C44). Anything else renders as it would in a paragraph.
 */
function cellContent(children: readonly RootContent[], render: (nodes: readonly RootContent[]) => ReactNode): ReactNode {
  const [only, ...rest] = children
  if (only?.type === 'link' && rest.length === 0) {
    return (
      <Link variant="standalone" href={only.url}>
        {render(only.children)}
      </Link>
    )
  }
  return render(children)
}

/** The words of a node, for how long they are. */
const wordsOf = (node: RootContent): string => ('value' in node ? node.value : 'children' in node ? node.children.map(wordsOf).join('') : '')

/** Longer than this, a cell holds a sentence and not a value. */
const SENTENCE = 40
/** What a column of sentences keeps on a phone; the table then scrolls. A style, as Prose leaves an element with a class alone. */
const READABLE = '13rem'

function TableNode({ node, render }: { readonly node: Table; readonly render: (nodes: readonly RootContent[]) => ReactNode }) {
  const [head, ...body] = node.children
  const align = (i: number) => node.align?.[i] ?? undefined
  const holdsSentences = (i: number) => body.some((row) => (row.children[i]?.children ?? []).map(wordsOf).join('').length > SENTENCE)
  const cells = (row: TableRow, header: boolean) =>
    row.children.map((cell, i) =>
      header ? (
        <th key={i} scope="col" style={{ textAlign: align(i) ?? undefined, minInlineSize: holdsSentences(i) ? READABLE : undefined }}>
          {render(cell.children)}
        </th>
      ) : (
        <td key={i} style={align(i) ? { textAlign: align(i) ?? undefined } : undefined}>
          {cellContent(cell.children, render)}
        </td>
      ),
    )
  return (
    // eslint-disable-next-line brickyard/prefer-component -- running text: Markdown draws it inside Prose, which styles it
    <table>
      {head ? (
        <thead>
          <tr>{cells(head, true)}</tr>
        </thead>
      ) : null}
      <tbody>
        {body.map((row, i) => (
          <tr key={i}>{cells(row, false)}</tr>
        ))}
      </tbody>
    </table>
  )
}

/** The nodes of a built markdown tree as React elements, for inside Prose. */
export function Markdown({ root }: { readonly root: Root }) {
  const render = (nodes: readonly RootContent[], tight = false): ReactNode =>
    nodes.map((n, i) => {
      switch (n.type) {
        case 'heading': {
          const H = `h${n.depth}` as const
          return (
            <H key={i} id={n.data?.id}>
              {render(n.children)}
            </H>
          )
        }
        case 'paragraph':
          return tight ? <Fragment key={i}>{render(n.children)}</Fragment> : <p key={i}>{render(n.children)}</p>
        case 'text':
          return n.value
        case 'emphasis':
          return <em key={i}>{render(n.children)}</em>
        case 'strong':
          return <strong key={i}>{render(n.children)}</strong>
        case 'delete':
          return <del key={i}>{render(n.children)}</del>
        case 'inlineCode':
          return <Code key={i}>{n.value}</Code>
        case 'break':
          return <br key={i} />
        case 'link':
          return (
            <Link key={i} href={n.url}>
              {render(n.children)}
            </Link>
          )
        case 'code':
          return (
            // The words after a block's language name it, and a named block can be reached to scroll it.
            <pre key={i} {...(n.meta ? { role: 'group', tabIndex: 0, 'aria-label': n.meta } : {})}>
              <code>{n.value}</code>
            </pre>
          )
        case 'blockquote':
          return <blockquote key={i}>{render(n.children)}</blockquote>
        case 'thematicBreak':
          return <hr key={i} />
        case 'list': {
          const items = n.children.map((item, j) => <li key={j}>{render(item.children, !(n.spread || item.spread))}</li>)
          return n.ordered ? (
            <ol key={i} start={n.start && n.start !== 1 ? n.start : undefined}>
              {items}
            </ol>
          ) : (
            <ul key={i}>{items}</ul>
          )
        }
        case 'table':
          return <TableNode key={i} node={n} render={(c) => render(c)} />
        case 'html':
          // Never markup: a comment is hidden, as GitHub hides it; other HTML is shown as written.
          return n.value.trimStart().startsWith('<!--') ? null : <Code key={i}>{n.value}</Code>
        case 'image':
          return n.alt ? <Fragment key={i}>{n.alt}</Fragment> : null
        default:
          return 'children' in n ? <Fragment key={i}>{render(n.children as RootContent[])}</Fragment> : null
      }
    })
  return <>{render(root.children)}</>
}

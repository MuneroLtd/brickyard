// The markdown tree the site renders: what the build (docs/build.ts) makes of a doc and what the page (markdown.tsx)
// draws from it. Parsed with mdast-util-from-markdown (the phase's micromark/mdast Decision; GFM tables only).
import type { Heading, Root, RootContent } from 'mdast'

declare module 'mdast' {
  interface HeadingData {
    /** The heading's id, GitHub's for the whole source file, so an anchor written against the repository still lands. */
    id?: string
  }
}

/** One doc as the build hands it to the page: its title, its tree, and the H2s for the on-this-page list. */
export interface DocTree {
  readonly title: string
  readonly root: Root
  readonly toc: readonly { readonly id: string; readonly label: string }[]
}

/** A node's text, as a heading's id and a page title read it. */
export function textOf(node: RootContent | Root): string {
  if ('value' in node && node.type !== 'html') return node.value
  if ('children' in node) return node.children.map((c) => textOf(c)).join('')
  return ''
}

/** GitHub's heading id: lower case, punctuation dropped, spaces to hyphens; a repeat gets -1, -2 and so on. */
export function headingIds(root: Root): Map<Heading, string> {
  const ids = new Map<Heading, string>()
  const seen = new Map<string, number>()
  const visit = (nodes: readonly RootContent[]) => {
    for (const n of nodes) {
      if (n.type === 'heading') {
        const base = textOf(n)
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\p{M} _-]/gu, '')
          .replace(/ /g, '-')
        const count = seen.get(base) ?? 0
        seen.set(base, count + 1)
        ids.set(n, count ? `${base}-${count}` : base)
      } else if ('children' in n) visit(n.children as RootContent[])
    }
  }
  visit(root.children)
  return ids
}

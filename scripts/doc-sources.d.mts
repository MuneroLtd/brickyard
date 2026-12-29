// Types for scripts/doc-sources.mjs, the one list of the markdown the site publishes.

export interface DocSource {
  /** The page's id: a doc's path is /docs/<id>/, a guide's /<id>/ and the changelog's /changelog/. */
  readonly id: string
  /** The site path, with a slash at each end. */
  readonly path: string
  /** The markdown file, from the repository root. */
  readonly file: string
  /** The name in the docs list and the side list. */
  readonly label: string
  /** One line on the docs index and in the meta description. */
  readonly about: string
}

/** The docs, in the order the docs index and the side list show them. */
export const DOC_SOURCES: readonly DocSource[]

/** The guides: markdown with a page of its own, which adds something live to it. */
export const GUIDE_SOURCES: readonly DocSource[]

/** CHANGELOG.md, at /changelog/. */
export const CHANGELOG_SOURCE: DocSource

/** Repository docs kept off the site on purpose; a link to one is shown as its words without the link. */
export const INTERNAL_DOCS: readonly string[]

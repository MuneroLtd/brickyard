// What the pages take from index.json, in small modules served at build time by apps/site/component-entries.ts.
declare module 'virtual:brickyard/component-entries' {
  /** Every component in index.json, by name: a loader for its entry (index.schema.json holds it to Entry). */
  const loaders: Readonly<Record<string, () => Promise<import('./entries').Entry>>>
  export default loaders
}

declare module 'virtual:brickyard/index-facts' {
  /** The landing page's figures, from index.json. */
  const facts: {
    /** How many components. */
    readonly components: number
    /** How many themes. */
    readonly themes: number
    /** How many example Playwright steps, across every component. */
    readonly steps: number
    /** The package version. */
    readonly version: string
  }
  export default facts
}

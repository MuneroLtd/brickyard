// Each page's markdown twin, served at build time by apps/site/twin-modules.ts.
declare module 'virtual:brickyard/twins' {
  /** Every page with a markdown twin, by its route ("/components/button/"): a loader for the twin's exact text. */
  const loaders: Readonly<Record<string, () => Promise<string>>>
  export default loaders
}

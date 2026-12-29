// The docs the build serves (docs/plugin.ts): one finished tree per doc id in docs/sources.ts.
declare module 'virtual:brickyard-doc/*' {
  const doc: import('./mdast').DocTree
  export default doc
}

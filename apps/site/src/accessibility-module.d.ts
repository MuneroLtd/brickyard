// What apps/site/accessibility-module.ts serves at build time.
declare module 'virtual:brickyard/accessibility' {
  const data: import('../accessibility-module').AccessibilityPageData
  export default data
}

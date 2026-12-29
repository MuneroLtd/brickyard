// Test mode (docs/OVERVIEW.md → AI-native testability, P42): with `data-test-mode` on <html>, nothing animates, transitions or
// scrolls smoothly (styles/base.css), and components read a fixed clock and seed from useBrickyard(). BrickyardProvider
// sets it from its `testMode` prop, and keeps it when the page set it before the app loaded (a Playwright init
// script), so a browser test can turn it on without a test build.

/** The attribute on <html> that turns test mode on. */
export const TEST_MODE_ATTRIBUTE = 'data-test-mode'

/** Whether the page has test mode on: <html> carries `data-test-mode`. False where there is no document (server rendering). */
export function pageHasTestMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.hasAttribute(TEST_MODE_ATTRIBUTE)
}

// The styles of every component, for the dev server only: its pages have no built stylesheets to link. A build links
// them in /components/ itself (page-styles.ts).
import.meta.glob('../../../src/*/*.module.css', { eager: true })

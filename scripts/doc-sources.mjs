// The markdown the site publishes, one entry per page: which repository file it comes from and where it is served; the
// page's title is the file's H1. Plain JavaScript with no imports, so every reader takes
// the one list: the route table (apps/site/src/routes.tsx: the paths, the titles and the docs index), the docs build
// (apps/site/src/docs/build.ts: what to parse and where a link between docs goes) and scripts/gen-llms-txt.mjs (each
// doc's markdown twin, the sitemap and llms.txt), which runs in Node without a TypeScript step. Types: doc-sources.d.mts.

/** The docs, in the order the docs index and the side list show them. */
export const DOC_SOURCES = [
  { id: 'principles', path: '/docs/principles/', file: 'docs/PRINCIPLES.md', label: 'Design rules', about: 'The rules components follow, and the source of each.' },
  { id: 'theming', path: '/docs/theming/', file: 'docs/THEMING.md', label: 'Theming', about: 'Themes, tokens and how to make your own look.' },
  { id: 'inventory', path: '/docs/inventory/', file: 'docs/INVENTORY.md', label: 'Which component to choose', about: 'Every component, why it exists and which one fits.' },
  {
    id: 'overview',
    path: '/docs/overview/',
    file: 'docs/OVERVIEW.md',
    label: 'How Brickyard is built',
    about: 'How components are built, the accessibility standard they are built to and how agents test with them.',
  },
  { id: 'contributing', path: '/docs/contributing/', file: 'docs/CONTRIBUTING.md', label: 'Contributing', about: 'How to propose a change, build it and check it before review.' },
]

/** The guides: markdown with a page of its own, which adds something live to it (apps/site/src/pages/). */
export const GUIDE_SOURCES = [
  { id: 'start', path: '/start/', file: 'docs/START.md', label: 'Get started', about: 'From the styles and the provider to a first component and a first test with Brickyard.' },
  { id: 'testing', path: '/testing/', file: 'docs/TESTING.md', label: 'Testing', about: 'How to test an app built with Brickyard: wait for a state, find an element, test mode, the lint plugin and the test kit.' },
]

/** CHANGELOG.md, at /changelog/. */
export const CHANGELOG_SOURCE = {
  id: 'changelog',
  path: '/changelog/',
  file: 'CHANGELOG.md',
  label: 'Changelog',
  about: 'What changed in every Brickyard release, newest first.',
}

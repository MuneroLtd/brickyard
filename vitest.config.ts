import path from 'node:path'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'
import { accessibilityModule } from './apps/site/accessibility-module'
import { changelogModules } from './apps/site/changelog-modules'
import { componentEntries } from './apps/site/component-entries'
import { themeContrastModule } from './apps/site/theme-contrast'
import { twinModules } from './apps/site/twin-modules'
import { docsPlugin } from './apps/site/src/docs/plugin'
import { sourceAliases } from './apps/source-aliases'

// Test workers: FW_TEST_JOBS when set, else 2, in CI, `npm run check` and a local run alike. Vitest's own default is
// os.availableParallelism() - 1, and what that reports depends on the Node version: under the CI runner's CPU quota
// (systemd CPUQuota=400% on an 8-vCPU VM, no CPU affinity) Node 22 and 24 report 4 and Node 20 reports 8, so the
// engines floor would start 7 jsdom forks on 4 CPUs (measured 16/12/26 with docker --cpus=4 --cpuset-cpus=0-7).
// The quota is already reached: across the jobs of runs 397, 406 and 407 the runner's cgroup was throttled in 11% of
// its CPU periods, and a throttled period stalls every test running. Two forks leave Vitest's main process (which
// transforms and serves the modules) and V8's helper threads room inside 4 CPUs. The machines the suite runs on
// locally cap test workers with FW_TEST_JOBS too (default 2).
const jobs = process.env.FW_TEST_JOBS ?? '2'
const maxWorkers = Number(jobs)
if (!Number.isInteger(maxWorkers) || maxWorkers < 1) throw new Error(`FW_TEST_JOBS must be a whole number of at least 1, not "${jobs}"`)

export default defineConfig({
  // What the landing and component pages take from CHANGELOG.md (apps/site/changelog-modules.ts), each component's
  // index.json entry (component-entries.ts) and the site's docs (virtual:brickyard-doc/<id>), as the site's build
  // serves them, so a test renders a page as the build does.
  plugins: [react(), accessibilityModule(import.meta.dirname), changelogModules(import.meta.dirname), componentEntries(import.meta.dirname), themeContrastModule(), twinModules(import.meta.dirname), docsPlugin(import.meta.dirname)],
  // Brickyard's own imports resolved to its source, as the apps resolve them, so a test can render the landing page.
  resolve: { alias: sourceAliases(import.meta.dirname) },
  css: {
    modules: {
      generateScopedName: (name, filename) => `by-${path.basename(filename).replace(/\.module\.css$/, '')}-${name}`,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs', 'apps/site/src/**/*.test.{ts,tsx}'],
    // ?raw: a test reads a plain stylesheet's text (base.css), which vitest otherwise blanks.
    css: { include: [/\.module\.css$/, /\.css\?raw$/], modules: { classNameStrategy: 'scoped' } },
    testTimeout: 15000,
    // Hooks get the tests' budget: ctl.test.mjs builds git fixtures in beforeAll (about 20 git processes), which
    // ran past vitest's 10 s hook default on the CI runner when it runs two jobs at once (runs 504, 18/12/26).
    hookTimeout: 15000,
    maxWorkers,
    // CI runs `vitest run --changed <sha>` on a branch push (ci/test-scope.conf, package.json "test"), which selects
    // the tests whose import graph reaches a changed file. The tests read these inputs as text and never import them,
    // so the graph cannot see them: a change to one runs the whole suite (vitest's filterTestsBySource).
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      '**/*.md', // README.md and the component READMEs (gen-llms-txt, index, testing, component-index tests)
      '**/*.json', // index.json, index.schema.json, meta.json, page-layout.schema.json, themes/*.tokens.json
      '**/*.css', // scripts/component-css.test.mjs reads stylesheets jsdom cannot parse
      '**/*.sh', // scripts/ctl.test.mjs runs ctl.sh and the scripts it sources
      '**/llms.txt', // scripts/gen-llms-txt.test.mjs compares the committed file
      '**/tests/visual/audit.ts', // scripts/check-visual-audit.test.mjs reads its source
      '**/scripts/*.mjs', // scripts/is-main.test.mjs reads every script's source
      '**/src/*/*.test.tsx', // scripts/index-schema.test.mjs reads each component's tests for the keys they press
      '**/src/eslint/**', // scripts/gen-llms-txt.test.mjs reads the plugin's rule sources
      '**/src/test-kit/**', // src/test-kit/browser.test.ts scans the kit's sources
      '**/Dockerfile', // scripts/staging-image.test.mjs reads the staging image's files
      '**/.dockerignore',
      '**/.gitattributes',
      '**/deploy/nginx.conf',
    ],
  },
})

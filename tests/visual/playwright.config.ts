// The visual suite: clipping, overflow, focus-ring, overlap and target-size checks on the catalogue's stress page
// (apps/catalog/src/stress.tsx) in Chromium, Firefox and WebKit. Run: npm run test:visual (needs the browsers'
// system libraries: npx playwright install --with-deps), or npm run test:visual:docker on a host without them.
import { defineConfig, devices } from '@playwright/test'

const PORT = 5198
// The landing page (apps/site), served beside the catalogue for site.spec.ts.
const SITE_PORT = 5196
// ./ctl.sh visual sets this once it has put this commit's own build in place (./ctl.sh visual-build), checked by its sha.
const build = (script: string) => (process.env.VISUAL_BUILT === '1' ? '' : `npm run ${script} && `)

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/visual',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.VISUAL_WORKERS ? Number(process.env.VISUAL_WORKERS) : '50%',
  timeout: 600_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../../playwright-report/visual' }], ['json', { outputFile: '../../playwright-report/visual.json' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    // The problems list (problems.txt per failing test) is the evidence; a trace of a full audit is too large to help.
    // One press, screenshot or wait: without a limit of its own, one that can never happen holds the browsers for the
    // whole test's ten minutes.
    actionTimeout: 60_000,
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // A run builds the catalogue from this checkout's source (it builds against src/, not a published dist) and serves
  // that build; a shard in CI is given the build of the same commit. Never reuse a server already on the port: it would be an older build, and the suite would
  // pass or fail on code that is not the code under test. If the port is taken, the run stops (--strictPort).
  webServer: [
    {
      command: `${build('catalog:build')}npm run preview -w apps/catalog -- --host 127.0.0.1 --port ${PORT} --strictPort`,
      cwd: '../..',
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `${build('site:build')}npm run preview -w apps/site -- --host 127.0.0.1 --port ${SITE_PORT} --strictPort`,
      cwd: '../..',
      url: `http://127.0.0.1:${SITE_PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
})

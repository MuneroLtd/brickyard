#!/bin/sh
# npm run test:visual:docker [playwright args]: the visual suite (tests/visual) inside Playwright's own image, which
# carries Chromium, Firefox and WebKit with every system library they need. For a host or CI runner without those
# libraries (Firefox and WebKit need GTK and GStreamer; https://playwright.dev/docs/docker). The image tag follows the
# installed @playwright/test, so browsers and test runner always match.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('./node_modules/@playwright/test/package.json').version")
exec docker run --rm --init --ipc=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp -e CI -e VISUAL_WORKERS -e VISUAL_TIMING -e VISUAL_BUILT \
  -v "$PWD":/work -w /work \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  npx playwright test -c tests/visual/playwright.config.ts "$@"

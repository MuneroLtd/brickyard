#!/bin/sh
# scripts/shots-docker.sh <out-dir>: build the catalogue, then run scripts/shots.mjs in Playwright's own image (for a
# host without a browser). The image tag follows the installed @playwright/test. SHOTS_DIST=<dir> draws a folder that is
# already built (apps/site/dist with PATHS=/,/start/) and builds nothing; shots.mjs lists the other settings.
set -eu
cd "$(dirname "$0")/.."
out="${1:?usage: shots-docker.sh <out-dir>}"
dist="${SHOTS_DIST:-}"
if [ -z "$dist" ]; then
  npm run catalog:build >/dev/null
  dist=apps/catalog/dist
fi
version=$(node -p "require('./node_modules/@playwright/test/package.json').version")
mkdir -p "$out"
exec docker run --rm --init --ipc=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e PAGES -e PATHS -e WIDTHS -e BRANDS -e COMPONENTS -e SHOTS_WORKERS \
  -e PLAYWRIGHT=/work/node_modules/playwright/index.mjs \
  -v "$PWD":/work -v "$(cd "$out" && pwd)":/out -w /work \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  node scripts/shots.mjs "$dist" /out

#!/bin/bash
# browser-check-vm.sh [out-dir]: build the catalogue, then run scripts/browser-check.mjs in a Playwright + Chrome image
# on another host, for a machine with no browser. CHECK_HOST (ssh target), CHECK_WORK (a scratch folder there: an
# absolute path of two or more parts, never / or a home folder; only its dist/, out/ and the copied scripts are
# replaced) and CHECK_IMAGE (an image with Playwright at /render/node_modules/playwright and Chrome) say where.
# Results come back to out-dir (default test-results/screens).
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/remote-work.sh
OUT="${1:-test-results/screens}"
HOST="${CHECK_HOST:?set CHECK_HOST}"
WORK="${CHECK_WORK:?set CHECK_WORK}"
IMAGE="${CHECK_IMAGE:?set CHECK_IMAGE}"
check_word CHECK_HOST "$HOST" '^[A-Za-z0-9._@-]+$'
check_work_dir CHECK_WORK "$WORK"
check_word CHECK_IMAGE "$IMAGE" '^[A-Za-z0-9._/:@-]+$'
npm run catalog:build >/dev/null
prepare_work "$HOST" "$WORK" browser-check.mjs axe.min.js
rsync -a apps/catalog/dist/ "$HOST:$WORK/dist/"
rsync -a scripts/browser-check.mjs node_modules/axe-core/axe.min.js "$HOST:$WORK/"
ssh "$HOST" "chown -R 1001:1001 '$WORK/dist' '$WORK/out' '$WORK/browser-check.mjs' '$WORK/axe.min.js' && docker run --rm --network none --shm-size 1g -e PLAYWRIGHT=/render/node_modules/playwright/index.mjs -e CHANNEL=chrome -e AXE=/w/axe.min.js -v '$WORK':/w --entrypoint node '$IMAGE' /w/browser-check.mjs /w/dist /w/out" || STATUS=$?
mkdir -p "$OUT"
rsync -a "$HOST:$WORK/out/" "$OUT/"
exit "${STATUS:-0}"

#!/bin/bash
# scripts/shots-vm.sh <out-dir>: build the catalogue, then run scripts/shots.mjs in a Playwright + Chrome image on
# another host, for a machine with neither a browser nor Docker. SHOTS_HOST (ssh target), SHOTS_WORK (a scratch folder
# there: an absolute path of two or more parts, never / or a home folder; only its dist/, out/ and shots.mjs are
# replaced) and SHOTS_IMAGE (an image with Playwright at /render/node_modules/playwright and Chrome) say where; PAGES
# picks pages (default: all, see shots.mjs).
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/remote-work.sh
OUT="${1:?usage: shots-vm.sh <out-dir>}"
HOST="${SHOTS_HOST:?set SHOTS_HOST}"
WORK="${SHOTS_WORK:?set SHOTS_WORK}"
IMAGE="${SHOTS_IMAGE:?set SHOTS_IMAGE}"
PAGES="${PAGES:-}"
check_word SHOTS_HOST "$HOST" '^[A-Za-z0-9._@-]+$'
check_work_dir SHOTS_WORK "$WORK"
check_word SHOTS_IMAGE "$IMAGE" '^[A-Za-z0-9._/:@-]+$'
check_word PAGES "$PAGES" '^[a-z,-]*$'
npm run catalog:build >/dev/null
prepare_work "$HOST" "$WORK" shots.mjs
rsync -a apps/catalog/dist/ "$HOST:$WORK/dist/"
rsync -a scripts/shots.mjs "$HOST:$WORK/"
ssh "$HOST" "chown -R 1001:1001 '$WORK/dist' '$WORK/out' '$WORK/shots.mjs' && docker run --rm --network none --shm-size 1g -e PAGES='$PAGES' -e PLAYWRIGHT=/render/node_modules/playwright/index.mjs -e CHANNEL=chrome -v '$WORK':/w --entrypoint node '$IMAGE' /w/shots.mjs /w/dist /w/out" || STATUS=$?
mkdir -p "$OUT"
rsync -a "$HOST:$WORK/out/" "$OUT/"
exit "${STATUS:-0}"

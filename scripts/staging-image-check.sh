#!/bin/bash
# scripts/staging-image-check.sh [<rev>]: build the staging image (the root Dockerfile) the way the staging host
# does, from <rev>'s `git archive` (default HEAD; export-ignore applies), run it under the host compose's limits and
# check what it serves. Needs docker, curl, git and node; run it on a docker host, not in CI.
#
#   The run: --read-only, tmpfs at /var/cache/nginx, /var/run and /tmp, --cap-drop ALL with no capability added back
#   (stricter than the host compose, which adds four), no-new-privileges, 64 MB, 64 pids, half a CPU, published on a
#   free loopback port only.
#   The checks: / serves the site's index.html, /components/ the site's component index and /catalogue/ the
#   catalogue's index.html, each 200; an unknown path answers 404 with the site's 404.html; /components/index.json
#   parses and names <rev>'s package.json version; /llms.txt is <rev>'s committed llms.txt byte for byte;
#   /components redirects to /components/ without naming a scheme or port; X-Robots-Tag is noindex;
#   nginx runs as uid 101; the container's settings are the limits above (read back, not assumed); the final image's
#   files hold no node_modules, source, package manifest, git data, npmrc or env file; and the root nginx serves (read
#   from its running configuration) holds exactly the files the build stage staged, none more, none fewer.
#
# Exit: 0 every check passed; 1 a check failed (named); 2 usage. The container, the image and the scratch folder are
# removed on any exit. Builds take minutes: run it detached and wait on its log.
set -euo pipefail

if [ $# -gt 1 ]; then
  echo "usage: scripts/staging-image-check.sh [<rev>]" >&2
  exit 2
fi
REV="${1:-HEAD}"
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
SHA="$(git -C "$ROOT" rev-parse --verify -q "$REV^{commit}")" || {
  echo "staging image check: $REV is not a commit" >&2
  exit 2
}
TAG="brickyard-staging-check:${SHA:0:12}-$$"
NAME="brickyard-staging-check-$$"

WORK="$(mktemp -d)" || exit 1
if [ -z "$WORK" ] || [ ! -d "$WORK" ]; then
  echo "staging image check: no scratch folder" >&2
  exit 1
fi
cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker rmi -f "$TAG" "$TAG-build" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}
pass() { echo "ok: $*"; }

# The context, as the host gets it.
mkdir "$WORK/ctx"
git -C "$ROOT" archive --format=tar -o "$WORK/archive.tar" "$SHA"
tar -x -C "$WORK/ctx" -f "$WORK/archive.tar"
echo "archive of $SHA: $(stat -c %s "$WORK/archive.tar") bytes, $(tar -tf "$WORK/archive.tar" | grep -vc '/$') files"
VERSION="$(node -p 'require(process.argv[1]).version' "$WORK/ctx/package.json")"

echo "building $TAG"
docker build -t "$TAG" "$WORK/ctx"
pass "docker build of $SHA's archive"
# The build stage on its own (its layers are cached by the build above): the staged tree the image must hold, no more.
STAGE_DIR=/home/node/stage
docker build -q --target build -t "$TAG-build" "$WORK/ctx" >/dev/null
docker run --rm --entrypoint sh "$TAG-build" -c "cd $STAGE_DIR && find . -type f | sed 's#^\./##'" >"$WORK/staged.raw" ||
  fail "could not list the build stage's $STAGE_DIR"
LC_ALL=C sort "$WORK/staged.raw" >"$WORK/staged.txt"
[ -s "$WORK/staged.txt" ] || fail "the build stage staged no files"

docker run -d --name "$NAME" \
  --read-only --tmpfs /var/cache/nginx --tmpfs /var/run --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 64m --pids-limit 64 --cpus 0.5 \
  -p 127.0.0.1::80 "$TAG" >/dev/null

# The limits, read back from the container rather than assumed from the command line.
limits="$(docker inspect "$NAME" --format '{{.HostConfig.ReadonlyRootfs}} {{.HostConfig.CapDrop}} {{len .HostConfig.CapAdd}} {{.HostConfig.Memory}} {{.HostConfig.PidsLimit}} {{.HostConfig.SecurityOpt}}')" || fail "could not inspect the container"
[ "$limits" = "true [ALL] 0 67108864 64 [no-new-privileges:true]" ] || fail "container settings are '$limits'"
for t in /var/cache/nginx /var/run /tmp; do
  docker inspect "$NAME" --format '{{json .HostConfig.Tmpfs}}' | grep -q "\"$t\"" || fail "no tmpfs at $t"
done
pass "running read-only, tmpfs at /var/cache/nginx /var/run /tmp, cap_drop ALL with none added, no-new-privileges, 64 MB, 64 pids"

PORT="$(docker port "$NAME" 80/tcp | head -1 | sed 's/.*://')" || fail "could not read the published port"
[ -n "$PORT" ] || fail "no published port"
BASE="http://127.0.0.1:$PORT"
up=0
for _ in $(seq 1 30); do
  if [ "$(docker inspect "$NAME" --format '{{.State.Running}}')" != true ]; then
    docker logs "$NAME" >&2 || true
    fail "the container stopped"
  fi
  if curl -fsS -o /dev/null --max-time 2 "$BASE/" 2>/dev/null; then
    up=1
    break
  fi
  sleep 1
done
[ "$up" = 1 ] || {
  docker logs "$NAME" >&2 || true
  fail "$BASE/ never answered"
}

code() { curl -s -o "${2:-/dev/null}" -w '%{http_code}' --max-time 10 "$BASE$1"; }
# The served root, from the running nginx's own configuration.
ROOT_DIR="$(docker exec "$NAME" nginx -T 2>/dev/null | awk '$1 == "root" { sub(/;$/, "", $2); print $2; exit }')" ||
  fail "could not read nginx's configuration"
[ -n "$ROOT_DIR" ] || fail "nginx's configuration names no root"
served() { docker exec "$NAME" cat "$ROOT_DIR/$1"; }

[ "$(code / "$WORK/root.html")" = 200 ] || fail "/ did not answer 200"
served index.html | cmp -s - "$WORK/root.html" || fail "/ is not the staged site's index.html"
pass "/ 200, the site's index.html ($(stat -c %s "$WORK/root.html") bytes)"

[ "$(code /components/ "$WORK/components.html")" = 200 ] || fail "/components/ did not answer 200"
served components/index.html | cmp -s - "$WORK/components.html" || fail "/components/ is not the site's components/index.html"
cmp -s "$WORK/root.html" "$WORK/components.html" && fail "/components/ serves the same page as /"
pass "/components/ 200, the site's component index ($(stat -c %s "$WORK/components.html") bytes)"

[ "$(code /catalogue/ "$WORK/catalogue.html")" = 200 ] || fail "/catalogue/ did not answer 200"
served catalogue/index.html | cmp -s - "$WORK/catalogue.html" || fail "/catalogue/ is not the catalogue's index.html"
pass "/catalogue/ 200, the catalogue's index.html ($(stat -c %s "$WORK/catalogue.html") bytes)"

[ "$(code /components/index.json "$WORK/index.json")" = 200 ] || fail "/components/index.json did not answer 200"
got="$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).version' "$WORK/index.json")" ||
  fail "/components/index.json does not parse"
[ "$got" = "$VERSION" ] || fail "/components/index.json names $got, package.json $VERSION"
pass "/components/index.json 200, parses, version $got = package.json"

[ "$(code /llms.txt "$WORK/llms.txt")" = 200 ] || fail "/llms.txt did not answer 200"
cmp -s "$WORK/ctx/llms.txt" "$WORK/llms.txt" || fail "/llms.txt differs from the committed llms.txt"
pass "/llms.txt 200, byte for byte the committed llms.txt ($(stat -c %s "$WORK/llms.txt") bytes)"

missing="/no-such-page-$$"
[ "$(code "$missing")" = 404 ] || fail "$missing did not answer 404"
[ "$(code /components/no-such-page "$WORK/404.html")" = 404 ] || fail "/components/no-such-page did not answer 404"
served 404.html | cmp -s - "$WORK/404.html" || fail "a 404 does not carry the site's 404.html"
pass "unknown paths answer 404 with the site's not-found page"

loc="$(curl -s -o /dev/null -D - --max-time 10 "$BASE/components" | tr -d '\r' | awk 'tolower($1) == "location:" { print $2 }')" || fail "/components did not answer"
[ "$loc" = /components/ ] || fail "/components redirects to '$loc', not /components/"
pass "/components redirects to /components/ (no scheme or port)"

headers="$(curl -s -o /dev/null -D - --max-time 10 "$BASE/" | tr -d '\r')" || fail "/ did not answer"
grep -qi '^x-robots-tag: noindex$' <<<"$headers" || fail "X-Robots-Tag is not noindex"
type="$(curl -s -o /dev/null -w '%{content_type}' --max-time 10 "$BASE/llms.txt")" || fail "/llms.txt did not answer"
[ "$type" = "text/plain; charset=utf-8" ] || fail "/llms.txt is $type"
pass "X-Robots-Tag noindex; /llms.txt $type"

# docker top needs a pid column in its ps options.
tops="$(docker top "$NAME" -o pid,uid,comm)" || fail "docker top could not list the container's processes"
uids="$(awk 'NR > 1 { print $2 }' <<<"$tops" | sort -u | tr '\n' ' ')"
[ "$uids" = "101 " ] || fail "processes run as uid(s) $uids, not only 101"
mem="$(docker stats --no-stream --format '{{.MemUsage}}' "$NAME")" || fail "docker stats could not read the container"
pass "every nginx process runs as uid 101; memory $mem"

# The final image's files, from the image itself (a fresh container's filesystem export).
docker create --name "$NAME-files" "$TAG" >/dev/null
docker export "$NAME-files" | tar -t >"$WORK/files.txt" || fail "could not list the image's files"
docker rm "$NAME-files" >/dev/null
forbidden='(^|/)node_modules/|(^|/)\.git/|(^|/)\.npmrc$|(^|/)\.env|(^|/)package(-lock)?\.json$|\.(tsx?|mts|cts)$'
bad="$(grep -E "$forbidden|^${ROOT_DIR#/}/(src|apps|scripts)/" "$WORK/files.txt" || true)"
[ -z "$bad" ] || fail "the image holds files it must not: $(head -5 <<<"$bad" | tr '\n' ' ')"
grep "^${ROOT_DIR#/}/.*[^/]\$" "$WORK/files.txt" | sed "s#^${ROOT_DIR#/}/##" | LC_ALL=C sort >"$WORK/served.txt" || true
served_files="$(wc -l <"$WORK/served.txt")"
[ "$served_files" -gt 0 ] || fail "the image serves no files"
pass "the image holds no node_modules, source, manifest, git, npmrc or env file ($served_files served files)"
extra="$(LC_ALL=C comm -13 "$WORK/staged.txt" "$WORK/served.txt" | tr '\n' ' ')" || fail "could not compare the file lists"
short="$(LC_ALL=C comm -23 "$WORK/staged.txt" "$WORK/served.txt" | tr '\n' ' ')" || fail "could not compare the file lists"
[ -z "$extra$short" ] || fail "$ROOT_DIR is not exactly the staged tree: extra [${extra% }], missing [${short% }]"
pass "$ROOT_DIR holds exactly the build stage's staged tree ($served_files files):"
sed 's/^/  /' "$WORK/served.txt"

echo "staging image check passed: $SHA, version $VERSION"

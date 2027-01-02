#!/bin/bash
# ctl.sh: brickyard's one front door for releasing the package and deploying the site (apps/site at /, its routes
# pre-rendered, the component index at /components/) and the catalogue (apps/catalog at /catalogue/). Every release
# and deploy goes through it, and nothing here copies a site to a host: a release is a pushed annotated tag vX.Y.Z,
# which CI's deploy-live workflow hands to the receivers (publish, then the live deploy), and staging is built
# by the staging host from the merged commit (the root Dockerfile, which runs scripts/site-build.sh).
#
#   ./ctl.sh deploy --target live --tag vX.Y.Z [--dry-run]    brickyard.munero.co.uk: sends vX.Y.Z@<sha> to the deploy receiver; CI
#   ./ctl.sh publish --tag vX.Y.Z [--dry-run]                 the package: sends vX.Y.Z@<sha> to the publish receiver; CI
#   ./ctl.sh release --tag vX.Y.Z                             the Forgejo Release from .publish-record (release.mjs forgejo-release)
#   ./ctl.sh test:unit                                        the unit tests of what changed (npm run test:changed): since
#                                                             TEST_SINCE, and the files TEST_FILES names; with no TEST_SINCE,
#                                                             since the last published release. A pull request and a release
#   ./ctl.sh test:checks                                      the rest of what a release checks (npm run check:rest): the static
#                                                             checks, the builds and the packed package. A release
#                                                             With TEST_DEPTH=release each of the two installs and runs in a
#                                                             container (release_checks), and ci/test-scope.py names the release
#                                                             test:unit compares with; with TEST_LIST=1 each says what it would
#                                                             run and starts nothing
#   ./ctl.sh visual-build --commit <sha>
#   ./ctl.sh visual --commit <sha> --engine <browser> --shard <i>/<n> [--specs "<names>"] [--skip "<names>"] [--dry-run]
#                                                             one shard of the browser suite on that commit; CI, by hand
#   ./ctl.sh deploy --target staging --ref <sha> [--dry-run]  staging: sends <sha>'s tree (git archive) to
#                                                             the staging host's forced command, which builds and serves it; CI, on merge
#   ./ctl.sh help
# A rollback is a deploy-live-dispatch.yml run with an earlier release's tag: it runs deploy --target live --tag.
#
# The release-tag commands (publish --tag, deploy --target live --tag), run by the live workflows:
#   Both refuse (exit 1) before any connection: a tag that is not vX.Y.Z (no pre-release); a tag origin
#   does not hold as an annotated tag (git ls-remote prints no peeled ^{} line); a commit not on origin/main (git
#   merge-base exit 1; any other answer is reported apart, as "could not tell"); in the tag's own run (GITHUB_REF is
#   refs/tags/<tag>) a tag that no longer names GITHUB_SHA, the commit the run tested; and a missing key or known_hosts
#   line. Then each sends the one word vX.Y.Z@<sha> (the commit origin's tag names) and nothing else, stdin /dev/null,
#   to a forced command on the live host:
#   publish --tag: to brickyard-publish@LIVE_HOST with LIVE_PUBLISH_SSH_KEY. The receiver's stdout (status: published or
#     already-published, then the record) is echoed and written to .publish-record in this checkout, the hand-off to
#     release --tag: refused before any connection when that file exists, written only on exit 0.
#   deploy --target live --tag: to deploy@LIVE_HOST with LIVE_DEPLOY_SSH_KEY, then served_check on LIVE_URL (/,
#     /components/, /catalogue/ and /components/index.json answer 200, and index.json names X.Y.Z), LIVE_CHECK_TRIES
#     times, 3 s apart.
#   The receiver's exit passes through (0 done; 1 refused or failed; 2 the word refused; 3 the deploy failed and its
#   point-back is unconfirmed: look at the site now); ssh's own 255 becomes 1. LIVE_KNOWN_HOSTS serves both keys; the
#   key and the known_hosts line live in a private temp folder removed on any exit. LIVE_HOST (required),
#   LIVE_URL (default https://brickyard.munero.co.uk) and LIVE_CHECK_TRIES (default 5) are configuration, not
#   secrets. --dry-run checks the tag and prints the word and the host; it needs no key and opens no connection.
# release --tag vX.Y.Z: node scripts/release.mjs forgejo-release X.Y.Z --record-file .publish-record, its exit passed
#   through; refused when .publish-record is missing (without it, release.mjs forgejo-release X.Y.Z reads the registry).
#
# visual-build: builds the catalogue and the site of the commit named, in .visual-run, and leaves them in visual-build/
#   with the commit's sha, for the shards of visual to serve. visual uses them only when the sha is its own; else it
#   builds its own.
# visual: runs one shard of tests/visual in one browser (chromium, firefox, webkit) on the commit named, checked out in
#   .visual-run (a worktree, removed on any exit) with its own npm ci --ignore-scripts, in Playwright's image, two
#   workers. --specs names the spec files to run (button site-axe), --skip those to leave out; a name the commit does not
#   have is refused. visual-evidence/ gets the log, the counts per spec file (scripts/visual-counts.mjs), Playwright's
#   JSON report (visual.json, for npm run accessibility:record) and, when a test failed, the HTML report. Exit: Playwright's own, or 1 when the counts do not agree with it. --dry-run prints the files it
#   would run and starts nothing.
#
# deploy --target staging --ref <sha>:
#   Refuses a ref that is not a commit, one not on origin/main, and a checkout that is not the ref (CI checks out the
#   merged commit with its full history). Sends `deploy-staging brickyard <sha>` with the commit's git archive on stdin
#   to deploy@STAGING_HOST, whose key can run nothing else (the staging-deploy forced command), then waits until
#   served_check passes in commit mode: X-Staging-Commit is <sha>, /, /components/, /catalogue/ and
#   /components/index.json answer 200, that index.json parses, and X-Robots-Tag carries noindex. The key
#   (STAGING_DEPLOY_SSH_KEY) and the host's known_hosts line (STAGING_KNOWN_HOSTS) arrive in the environment and live
#   in a private temp folder removed on any exit. STAGING_HOST and STAGING_URL (both required) and
#   STAGING_CHECK_TRIES (default 20, 3 s apart) are configuration, not secrets. --dry-run checks the ref and names what
#   it would send; it needs no key and opens no connection. Exit: 0 served; 1 refused or a check failed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
. "$SCRIPT_DIR/scripts/remote-work.sh"

DEFAULT_BRANCH=main
STAGING_APP=brickyard

usage() { sed -n '2,/^# A rollback is /p' "$0" | sed 's/^# \{0,1\}//'; }
die() { echo "$*" >&2; exit "${EXIT:-1}"; }

# served_version <url>: the version the served components/index.json names; empty when unreachable or unparseable.
served_version() {
  curl -fsS --max-time 20 -H 'Cache-Control: no-cache' "$1/components/index.json?deploy=$$-$RANDOM" 2>/dev/null |
    node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).version))' 2>/dev/null
}

# header_of <url> <name>: the last value of response header <name> (lower case) for <url>; empty when absent.
header_of() {
  curl -sS --max-time 20 -o /dev/null -D - -H 'Cache-Control: no-cache' "$1?deploy=$$-$RANDOM" 2>/dev/null | tr -d '\r' |
    awk -v h="$2" 'BEGIN { FS = ": " } tolower($1) == h { v = $2 } END { print v }' || true
}

# served_check <url> <expect> <path>...: what a deploy must see once it has landed, one function for both targets.
#   version:<x.y.z> (live): every path answers 200 and components/index.json names that version.
#   commit:<sha> (staging): X-Staging-Commit is <sha>, every path answers 200, components/index.json parses and
#   X-Robots-Tag carries noindex.
# Prints each check that passed; on the first that fails, prints "<target> check failed: <what>" and returns 1.
served_check() {
  local base="$1" expect="$2" label p code v h
  shift 2
  case "$expect" in
    version:*) label=live ;;
    commit:*) label=staging ;;
    *) die "served_check: unknown expectation '$expect'" ;;
  esac
  if [ "$label" = staging ]; then
    h="$(header_of "$base/" x-staging-commit)"
    if [ "$h" != "${expect#commit:}" ]; then
      echo "staging check failed: X-Staging-Commit is '$h', not ${expect#commit:}" >&2
      return 1
    fi
    echo "staging: $base/ X-Staging-Commit $h"
  fi
  for p in "$@"; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'Cache-Control: no-cache' "$base$p?deploy=$$-$RANDOM" || true)"
    if [ "$code" != 200 ]; then
      echo "$label check failed: $base$p answered $code" >&2
      return 1
    fi
    echo "$label: $base$p 200"
  done
  v="$(served_version "$base" || true)"
  if [ "$label" = live ]; then
    if [ "$v" != "${expect#version:}" ]; then
      echo "live check failed: components/index.json version is ${v:-unreadable}, not ${expect#version:}" >&2
      return 1
    fi
    echo "live: $base/components/index.json version $v"
    return 0
  fi
  if [ -z "$v" ] || [ "$v" = undefined ]; then
    echo "staging check failed: components/index.json does not parse (or names no version)" >&2
    return 1
  fi
  echo "staging: $base/components/index.json parses, version $v"
  h="$(header_of "$base/" x-robots-tag)"
  if [[ ! "$h" =~ (^|[ ,])noindex($|[ ,]) ]]; then
    echo "staging check failed: X-Robots-Tag is '$h', not noindex" >&2
    return 1
  fi
  echo "staging: $base/ X-Robots-Tag $h"
}

# ---------------------------------------------------------------------------------------------------------------------
# The forced-command helper, one for every ssh this script opens with a deploy key (staging, publish, live)

# private_tmp: a fresh private folder in DEPLOY_TMP, refused when mktemp gave none (an empty path would write to /),
# removed on any exit (a global EXIT trap: it runs after the calling function returns or dies).
private_tmp() {
  DEPLOY_TMP="$(mktemp -d)" || die "refusing: no temp folder"
  if [ -z "$DEPLOY_TMP" ] || [ ! -d "$DEPLOY_TMP" ]; then die "refusing: no temp folder"; fi
  trap 'rm -rf "$DEPLOY_TMP"' EXIT
}

# forced_command <user@host> <command> <key> <known_hosts line> <stdin file>: one ssh call with only that key and that
# host key (never an agent's identity, never a host key learnt on the fly), the key written under umask 077 into
# DEPLOY_TMP (private_tmp first). Returns the remote command's exit; ssh's own failure (255) is returned as 1.
forced_command() {
  local dest="$1" command="$2" key="$3" known="$4" input="$5" status=0
  (
    umask 077
    printf '%s\n' "$key" >"$DEPLOY_TMP/key" && printf '%s\n' "$known" >"$DEPLOY_TMP/known_hosts"
  ) || return 1
  ssh -i "$DEPLOY_TMP/key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15 \
    -o UserKnownHostsFile="$DEPLOY_TMP/known_hosts" "$dest" "$command" <"$input" || status=$?
  if [ "$status" = 255 ]; then
    echo "ssh to $dest failed (exit 255: no connection, or the key or the host key was refused)" >&2
    return 1
  fi
  return "$status"
}

# ---------------------------------------------------------------------------------------------------------------------
# The release-tag commands: publish --tag, deploy --target live --tag, release --tag

# release_version <tag>: the X.Y.Z of a release tag vX.Y.Z, or a refusal (exit 1). A pre-release is not a release
# (the dist-tag rule would move latest to it).
release_version() {
  if [[ ! "$1" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    die "refusing TAG='$1': a release tag is vX.Y.Z (no pre-release, no other text)"
  fi
  echo "${1#v}"
}

# release_commit <tag>: the commit origin's annotated tag names, after the checks every release-tag command makes
# before it connects anywhere. Origin is asked, not the local tag (a checkout can hold a tag origin has since moved or
# never had: github.com/actions/checkout/pull/2356); only an annotated tag has a peeled ^{} line (git-ls-remote).
release_commit() {
  local tag="$1" refs own commit status=0
  refs="$(git ls-remote origin "refs/tags/$tag" "refs/tags/$tag^{}")" || die "refusing $tag: could not read the tags on origin"
  own="$(awk -v t="refs/tags/$tag" '$2 == t { print $1 }' <<<"$refs")"
  commit="$(awk -v t="refs/tags/$tag^{}" '$2 == t { print $1 }' <<<"$refs")"
  [ -n "$own" ] || die "refusing $tag: origin holds no tag $tag"
  [ -n "$commit" ] || die "refusing $tag: $tag on origin is a lightweight tag; a release tag is annotated (git tag -a)"
  [[ "$commit" =~ ^[0-9a-f]{40}$ ]] || die "refusing $tag: origin's $tag names '$commit', not a commit id"
  git merge-base --is-ancestor "$commit" "origin/$DEFAULT_BRANCH" 2>/dev/null || status=$?
  case "$status" in
    0) ;;
    1) die "refusing $tag: $tag ($commit) is not on $DEFAULT_BRANCH (origin/$DEFAULT_BRANCH)" ;;
    *) die "refusing $tag: could not tell whether $tag ($commit) is on $DEFAULT_BRANCH (git merge-base exit $status: is the commit fetched? the checkout needs fetch-depth: 0)" ;;
  esac
  # In the tag's own run the commit is the one its suite tested: a tag deleted and pushed again since the run started is
  # refused. A dispatch (the rollback) runs on main and sends what the tag names.
  if [ "${GITHUB_REF:-}" = "refs/tags/$tag" ] && [ "${GITHUB_SHA:-}" != "$commit" ]; then
    die "refusing $tag: $tag names $commit, but this run tested ${GITHUB_SHA:-(no GITHUB_SHA)}: the tag moved during the run; nothing sent, find out why"
  fi
  echo "$commit"
}

# tag_args <command> <args>...: sets TAG and DRY (--dry-run, when <command> takes it) or refuses.
tag_args() {
  local usage="$1"
  shift
  TAG=""
  DRY=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --tag)
        if [ $# -lt 2 ] || [ -z "$2" ]; then die "usage: $usage"; fi
        TAG="$2"
        shift 2
        ;;
      --dry-run)
        [[ "$usage" == *--dry-run* ]] || die "refusing: unknown option '$1'"
        DRY=1
        shift
        ;;
      -*) die "refusing: unknown option '$1'" ;;
      *) die "usage: $usage (refusing '$1': a release is named only by --tag vX.Y.Z)" ;;
    esac
  done
  [ -n "$TAG" ] || die "usage: $usage"
}

# live_config: LIVE_HOST, LIVE_URL and LIVE_CHECK_TRIES, checked.
live_config() {
  [ -n "${LIVE_HOST:-}" ] || die "refusing: LIVE_HOST is not set"
  LIVE_URL="${LIVE_URL:-https://brickyard.munero.co.uk}"
  LIVE_CHECK_TRIES="${LIVE_CHECK_TRIES:-5}"
  check_word LIVE_HOST "$LIVE_HOST" '^[A-Za-z0-9.-]+$' || exit 1
  check_word LIVE_URL "$LIVE_URL" '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$' || exit 1
  check_word LIVE_CHECK_TRIES "$LIVE_CHECK_TRIES" '^[1-9][0-9]?$' || exit 1
}

# receiver_failed <what> <status>: exit with the receiver's status, saying what it means.
receiver_failed() {
  local what="$1" status="$2" meaning
  case "$status" in
    2) meaning="the receiver refused the word" ;;
    3) meaning="the deploy failed and the receiver could not confirm the site points back at the previous release: look at the site now" ;;
    *) meaning="refused or failed; the receiver's output above says why" ;;
  esac
  EXIT="$status" die "$what failed (exit $status): $meaning"
}

cmd_publish() {
  local version commit word record="$SCRIPT_DIR/.publish-record" status=0
  tag_args "./ctl.sh publish --tag vX.Y.Z [--dry-run]" "$@"
  version="$(release_version "$TAG")"
  live_config
  commit="$(release_commit "$TAG")"
  word="$TAG@$commit"
  [ ! -e "$record" ] ||
    die "refusing $TAG: .publish-record already exists (an earlier publish's record): release it with ./ctl.sh release --tag $TAG, or remove it"
  if [ "$DRY" = 1 ]; then
    echo "dry run: would send $word to brickyard-publish@$LIVE_HOST and write its record to .publish-record"
    return 0
  fi
  [ -n "${LIVE_PUBLISH_SSH_KEY:-}" ] || die "refusing: LIVE_PUBLISH_SSH_KEY is not set"
  [ -n "${LIVE_KNOWN_HOSTS:-}" ] || die "refusing: LIVE_KNOWN_HOSTS is not set"
  private_tmp
  echo "publish: $word on brickyard-publish@$LIVE_HOST ($version)"
  forced_command "brickyard-publish@$LIVE_HOST" "$word" "$LIVE_PUBLISH_SSH_KEY" "$LIVE_KNOWN_HOSTS" /dev/null >"$DEPLOY_TMP/record" ||
    status=$?
  cat "$DEPLOY_TMP/record"
  [ "$status" = 0 ] || receiver_failed "publish of $word (no record written)" "$status"
  grep -qE '^status: (published|already-published)$' "$DEPLOY_TMP/record" ||
    die "publish of $word: the receiver exited 0 but printed no status: published or status: already-published line; no record written"
  (
    set -o noclobber
    cat "$DEPLOY_TMP/record" >"$record"
  ) || die "publish of $word: .publish-record appeared during the run; the record is above"
  echo "publish: the record is in .publish-record"
}

deploy_live_tag() {
  local version commit word status=0
  tag_args "./ctl.sh deploy --target live --tag vX.Y.Z [--dry-run]" "$@"
  version="$(release_version "$TAG")"
  live_config
  commit="$(release_commit "$TAG")"
  word="$TAG@$commit"
  if [ "$DRY" = 1 ]; then
    echo "dry run: would send $word to deploy@$LIVE_HOST, then check that $LIVE_URL serves $version"
    return 0
  fi
  [ -n "${LIVE_DEPLOY_SSH_KEY:-}" ] || die "refusing: LIVE_DEPLOY_SSH_KEY is not set"
  [ -n "${LIVE_KNOWN_HOSTS:-}" ] || die "refusing: LIVE_KNOWN_HOSTS is not set"
  private_tmp
  echo "deploy: $word on deploy@$LIVE_HOST"
  forced_command "deploy@$LIVE_HOST" "$word" "$LIVE_DEPLOY_SSH_KEY" "$LIVE_KNOWN_HOSTS" /dev/null || status=$?
  [ "$status" = 0 ] || receiver_failed "live deploy of $word" "$status"
  local try=1
  until served_check "$LIVE_URL" "version:$version" / /components/ /catalogue/ /components/index.json; do
    if [ "$try" -ge "$LIVE_CHECK_TRIES" ]; then exit 1; fi
    try=$((try + 1))
    sleep 3
  done
  echo "deployed $TAG ($commit) to $LIVE_URL"
}

cmd_release() {
  local version
  tag_args "./ctl.sh release --tag vX.Y.Z" "$@"
  version="$(release_version "$TAG")"
  [ -f "$SCRIPT_DIR/.publish-record" ] ||
    die "refusing $TAG: no .publish-record (./ctl.sh publish --tag $TAG writes it); without it, node scripts/release.mjs forgejo-release $version reads the record from the registry"
  node "$SCRIPT_DIR/scripts/release.mjs" forgejo-release "$version" --record-file .publish-record
}

# The image a release's checks run in: the Node version the staging image and the publish receiver build with.
CHECKS_IMAGE=node:22.24.0-bookworm@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63

# release_checks <npm script>: the install and one part of a release's checks, in a container. They run the
# dependencies' code, and on this forge the runner puts the run's login into every step's environment: dropping the variables here would leave them in
# the parent processes, which a program of the same user can read. The container sees none of those processes, is handed
# no login, and works on a clone that is deleted afterwards, so nothing it writes is read outside.
release_checks() {
  private_tmp
  git clone --quiet --no-hardlinks "$SCRIPT_DIR" "$DEPLOY_TMP/src"
  docker run --rm --init --user "$(id -u):$(id -g)" --cap-drop ALL --security-opt no-new-privileges \
    -e HOME=/tmp -e CI -e TEST_SINCE -e TEST_FILES -v "$DEPLOY_TMP/src":/work -w /work "$CHECKS_IMAGE" \
    bash -c 'npm ci --ignore-scripts && npm run "$1"' bash "$1"
}

# cmd_test <unit|checks>: one part of what a release checks. A pull request runs test:unit by the same name.
cmd_test() {
  local part="$1" script answer release=0
  shift
  [ $# = 0 ] || die "usage: ./ctl.sh test:$part (it takes no arguments: TEST_SINCE and TEST_FILES say what test:unit compares with and adds)"
  case "$part" in
    unit) script=test:changed ;;
    checks) script=check:rest ;;
  esac
  [ "${TEST_DEPTH:-}" != release ] || release=1
  if [ "$release" = 1 ] && [ "$part" = unit ]; then
    answer="$(python3 -I ci/test-scope.py release)" || die "ci/test-scope.py did not say what this release tests (its message is above)"
    TEST_SINCE="$(sed -n 's/^since=//p' <<<"$answer")"
    TEST_FILES="$(sed -n 's/^tests=//p' <<<"$answer")"
    [ -n "$TEST_SINCE" ] || die "ci/test-scope.py named no commit to compare with. A Test-All: line in the tag's message does that, and this repository has no run of every test. A pushed tag is never moved or pushed again: release the next version, with no such line in its tag's message"
    export TEST_SINCE TEST_FILES
  fi
  # Only the question above needs the forge login and the depth, so nothing started below inherits either.
  unset FORGE_TOKEN FORGEJO_TOKEN GITHUB_TOKEN TEST_DEPTH
  if [ "${TEST_LIST:-}" = 1 ]; then
    if [ "$part" = unit ]; then
      node scripts/test-changed.mjs --list
    else
      echo "test:checks: would run npm run $script, whose one test file is src/index.test.tsx (index:check)"
    fi
    return
  fi
  if [ "$release" = 1 ]; then
    release_checks "$script"
  else
    npm run "$script"
  fi
}

# ---------------------------------------------------------------------------------------------------------------------
# deploy --target staging

deploy_staging() {
  local ref="" dry=0 sha host url tries bytes s
  while [ $# -gt 0 ]; do
    case "$1" in
      --ref)
        ref="${2:-}"
        shift $(($# >= 2 ? 2 : 1))
        ;;
      --dry-run)
        dry=1
        shift
        ;;
      *) die "refusing: unknown option '$1'" ;;
    esac
  done
  [ -n "$ref" ] || die "usage: ./ctl.sh deploy --target staging --ref <sha> [--dry-run] (deploy --target staging needs --ref <sha>)"
  host="${STAGING_HOST:-}"
  url="${STAGING_URL:-}"
  [ -n "$host" ] || die "refusing: STAGING_HOST is not set"
  [ -n "$url" ] || die "refusing: STAGING_URL is not set"
  tries="${STAGING_CHECK_TRIES:-20}"
  check_word STAGING_HOST "$host" '^[A-Za-z0-9.-]+$' || exit 1
  check_word STAGING_URL "$url" '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$' || exit 1
  check_word STAGING_CHECK_TRIES "$tries" '^[1-9][0-9]?$' || exit 1

  cd "$(git rev-parse --show-toplevel)"
  sha="$(git rev-parse --verify -q "$ref^{commit}")" || die "refusing: $ref is not a commit here"
  git merge-base --is-ancestor "$sha" "origin/$DEFAULT_BRANCH" 2>/dev/null ||
    die "refusing: $ref ($sha) is not on $DEFAULT_BRANCH (origin/$DEFAULT_BRANCH)"
  [ "$(git rev-parse HEAD)" = "$sha" ] || die "refusing: the checkout is not $ref (HEAD is $(git rev-parse HEAD))"
  if [ "$dry" = 0 ]; then
    [ -n "${STAGING_DEPLOY_SSH_KEY:-}" ] || die "refusing: STAGING_DEPLOY_SSH_KEY is not set"
    [ -n "${STAGING_KNOWN_HOSTS:-}" ] || die "refusing: STAGING_KNOWN_HOSTS is not set"
  fi

  private_tmp
  git archive --format=tar -o "$DEPLOY_TMP/site.tar" "$sha"
  bytes="$(stat -c %s "$DEPLOY_TMP/site.tar")"
  if [ "$dry" = 1 ]; then
    echo "dry run: would send deploy-staging $STAGING_APP $sha ($bytes bytes) to deploy@$host, then check $url"
    return 0
  fi
  echo "staging: deploy-staging $STAGING_APP $sha on $host ($bytes bytes)"
  forced_command "deploy@$host" "deploy-staging $STAGING_APP $sha" "$STAGING_DEPLOY_SSH_KEY" "$STAGING_KNOWN_HOSTS" "$DEPLOY_TMP/site.tar" ||
    {
      s=$?
      EXIT=$s die "staging deploy of $sha failed: deploy-staging on $host exited $s"
    }

  local try=1
  until served_check "$url" "commit:$sha" / /components/ /catalogue/ /components/index.json; do
    if [ "$try" -ge "$tries" ]; then exit 1; fi
    try=$((try + 1))
    sleep 3
  done
  echo "staging serves $sha at $url"
}

cmd_deploy() {
  local target=""
  if [ "${1:-}" = --target ]; then
    target="${2:-}"
    shift $(($# >= 2 ? 2 : 1))
  fi
  case "$target" in
    live) deploy_live_tag "$@" ;;
    staging) deploy_staging "$@" ;;
    *) EXIT=2 die "usage: ./ctl.sh deploy --target live|staging … (./ctl.sh help)" ;;
  esac
}

# The commit's full sha, or an exit that says why not: visual_sha <command> <commit>
visual_sha() {
  [[ "$2" =~ ^[0-9a-f]{7,40}$ ]] || die "$1: --commit takes a commit's sha, not '$2'"
  git rev-parse --verify --quiet "$2^{commit}" || die "$1: no commit $2 in this checkout"
}

# The commit checked out in .visual-run with its packages, removed on any exit: visual_checkout <command> <sha>
visual_checkout() {
  local run="$SCRIPT_DIR/.visual-run"
  [ ! -e "$run" ] || die "$1: $run exists: another run, or one that was killed (git worktree remove --force .visual-run)"
  trap 'git -C "$SCRIPT_DIR" worktree remove --force "$SCRIPT_DIR/.visual-run"' EXIT
  git worktree add --quiet --detach "$run" "$2"
  (cd "$run" && npm ci --ignore-scripts --no-audit --no-fund)
}

visual_build_files() { find "$SCRIPT_DIR/visual-build/catalog" "$SCRIPT_DIR/visual-build/site" -type f | wc -l; }

cmd_visual_build() {
  if [ $# -ne 2 ] || [ "$1" != --commit ]; then die "visual-build: takes --commit <sha> (./ctl.sh help)"; fi
  local sha run="$SCRIPT_DIR/.visual-run" out="$SCRIPT_DIR/visual-build"
  sha=$(visual_sha visual-build "$2")
  visual_checkout visual-build "$sha"
  (cd "$run" && npm run catalog:build && npm run site:build)
  rm -rf "$out"
  mkdir -p "$out"
  cp -r "$run/apps/catalog/dist" "$out/catalog"
  cp -r "$run/apps/site/dist" "$out/site"
  # Last, and with the number of files: a build or a download that stopped half way is never served.
  printf '%s %s\n' "$sha" "$(visual_build_files)" >"$out/commit"
  echo "visual-build: $sha"
}

# Puts visual-build/ in place when it is this commit's, whole, and the commit's own suite can take it: visual_use_build <sha>
visual_use_build() {
  local run="$SCRIPT_DIR/.visual-run" from="$SCRIPT_DIR/visual-build" name
  [ -f "$from/commit" ] && [ -d "$from/catalog" ] && [ -d "$from/site" ] || return 1
  [ "$(cat "$from/commit")" = "$1 $(visual_build_files)" ] || return 1
  grep -q VISUAL_BUILT "$run/tests/visual/playwright.config.ts" || return 1
  grep -q VISUAL_BUILT "$run/scripts/visual-docker.sh" || return 1
  for name in catalog site; do
    # Called in an if, where set -e is off: a copy that fails is said here.
    rm -rf "$run/apps/$name/dist" && cp -r "$from/$name" "$run/apps/$name/dist" || return 1
  done
}

cmd_visual() {
  local commit="" engine="" shard="" specs="" skip="" dry=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --dry-run) dry=1; shift ;;
      --commit | --engine | --shard | --specs | --skip)
        [ $# -ge 2 ] || die "visual: $1 needs a value"
        printf -v "${1#--}" '%s' "$2"
        shift 2
        ;;
      *) die "visual: unknown argument $1 (./ctl.sh help)" ;;
    esac
  done
  local sha
  sha=$(visual_sha visual "$commit")
  [[ "$engine" =~ ^(chromium|firefox|webkit)$ ]] || die "visual: --engine is chromium, firefox or webkit, not '$engine'"
  if ! [[ "$shard" =~ ^([1-9][0-9]?)/([1-9][0-9]?)$ ]] || [ "${BASH_REMATCH[1]}" -gt "${BASH_REMATCH[2]}" ]; then
    die "visual: --shard is <i>/<n>, not '$shard'"
  fi
  [[ "$specs $skip" =~ ^[a-z0-9\ -]*$ ]] || die "visual: --specs and --skip take spec file names (button site-axe)"

  local all name
  all=$(git ls-tree --name-only "$sha" tests/visual/ | sed -n 's|^tests/visual/\(.*\)\.spec\.ts$|\1|p')
  for name in $specs $skip; do
    grep -qx -- "$name" <<<"$all" || die "visual: $sha has no tests/visual/$name.spec.ts"
  done
  local files=()
  for name in ${specs:-$all}; do
    case " $skip " in *" $name "*) ;; *) files+=("/tests/visual/$name.spec.ts") ;; esac
  done
  [ ${#files[@]} -gt 0 ] || die "visual: no spec file is left to run"
  echo "visual: $sha, $engine, shard $shard, ${#files[@]} spec files"
  if [ -n "$dry" ]; then
    printf '%s\n' "${files[@]}"
    return 0
  fi

  local run="$SCRIPT_DIR/.visual-run" out="$SCRIPT_DIR/visual-evidence" rc=0 built=""
  visual_checkout visual "$sha"
  rm -rf "$out"
  mkdir -p "$out"
  if visual_use_build "$sha"; then
    built=1
    echo "visual: serves the build it was given"
  else
    echo "visual: builds its own"
  fi
  (cd "$run" && CI=1 VISUAL_WORKERS=2 VISUAL_BUILT="$built" sh scripts/visual-docker.sh "${files[@]}" "--project=$engine" "--shard=$shard") 2>&1 |
    tee "$out/visual.log" || rc=$?
  node scripts/visual-counts.mjs "$out/visual.log" | tee "$out/visual-counts.tsv" || [ "$rc" != 0 ] || rc=1
  # What scripts/accessibility.mjs record reads for the site's accessibility page.
  if [ -f "$run/playwright-report/visual.json" ]; then cp "$run/playwright-report/visual.json" "$out/visual.json"; fi
  if [ "$rc" != 0 ] && [ -d "$run/playwright-report/visual" ]; then cp -r "$run/playwright-report/visual" "$out/report"; fi
  return "$rc"
}

case "${1:-help}" in
  visual-build)
    shift
    cmd_visual_build "$@"
    ;;
  visual)
    shift
    cmd_visual "$@"
    ;;
  deploy)
    shift
    cmd_deploy "$@"
    ;;
  publish)
    shift
    cmd_publish "$@"
    ;;
  release)
    shift
    cmd_release "$@"
    ;;
  test:unit | test:checks)
    part="${1#test:}"
    shift
    cmd_test "$part" "$@"
    ;;
  help | -h | --help) usage ;;
  *)
    usage >&2
    exit 2
    ;;
esac

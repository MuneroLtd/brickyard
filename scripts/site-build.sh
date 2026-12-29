#!/bin/bash
# shellcheck shell=bash
# scripts/site-build.sh: build brickyard's site (apps/site, served at /: every route pre-rendered, the component
# index and its index.json at /components/) and catalogue (apps/catalog, served at /catalogue/) and stage the served
# tree, checked. One copy of these steps for every build of the served tree: the root Dockerfile's build stage runs it:
#
#   scripts/site-build.sh <source> <stage>    in <source>, a checkout whose dependencies are installed (npm ci): npm run
#                                             build, site:build and catalog:build, then the served tree into <stage>
#
# The staged tree must hold index.html, 404.html, components/index.html, components/index.json and
# catalogue/index.html, and that index.json must name <source>'s package.json version, so an empty or broken build
# can never reach a deploy. Exit: 0 staged; 1 refused or a build failed.
#
# Every step checks its own status (`|| return 1`): a function called in a condition runs with set -e off.

# site_build <source>: the library, the site and the catalogue, as `npm run check:build` builds them.
site_build() {
  (cd "$1" && npm run build && npm run site:build && npm run catalog:build) || return 1
}

# site_stage <source> <stage> <version>: the site at the root of <stage>, the catalogue under catalogue/, then the
# check. <stage> may exist only if it is empty.
site_stage() {
  local src="$1" stage="$2" version="$3" f built
  mkdir -p "$stage" || return 1
  if [ -n "$(ls -A "$stage")" ]; then
    echo "refusing $version: the stage folder $stage is not empty" >&2
    return 1
  fi
  cp -a "$src/apps/site/dist/." "$stage/" || return 1
  if [ -e "$stage/catalogue" ]; then
    echo "refusing $version: the site build has its own catalogue/, which the catalogue would overwrite" >&2
    return 1
  fi
  mkdir "$stage/catalogue" || return 1
  cp -a "$src/apps/catalog/dist/." "$stage/catalogue/" || return 1
  for f in index.html 404.html components/index.html components/index.json catalogue/index.html; do
    if [ ! -s "$stage/$f" ]; then
      echo "refusing $version: the build has no $f" >&2
      return 1
    fi
  done
  built="$(node -p 'require(process.argv[1]).version' "$stage/components/index.json")" || return 1
  if [ "$built" != "$version" ]; then
    echo "refusing $version: the built components/index.json says $built" >&2
    return 1
  fi
}

# site_build_and_stage <source> <stage>: both, checked against <source>'s package.json version.
site_build_and_stage() {
  local src="$1" stage="$2" version
  version="$(node -p 'require(process.argv[1]).version' "$src/package.json")" || return 1
  site_build "$src" || return 1
  site_stage "$src" "$stage" "$version" || return 1
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  set -euo pipefail
  if [ $# -ne 2 ]; then
    echo "usage: scripts/site-build.sh <source> <stage>" >&2
    exit 1
  fi
  site_build_and_stage "$1" "$2" || exit 1
  echo "staged $2"
fi

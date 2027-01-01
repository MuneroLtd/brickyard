#!/usr/bin/env python3
"""test-scope.py — what a change runs: the affected tests, never a whole suite for a change or a release.

    test-scope.py [--config ci/test-scope.conf] [--base REF] [--head REF] [--event EVENT] [--ref REF]
                  [--labels a,b] [--format text|json|github] [--allow-default]
    test-scope.py release       (what a release tests; ./ctl.sh test and test:e2e run it, see RELEASE)
    test-scope.py selection [--of N]   (a runner's file list on stdin, passed on unless it is nearly the whole suite)
    test-scope.py slow SUITE REPORT... [--record]   (a suite's slowest tests from its JUnit reports; a new one over the limit needs a reason)
    test-scope.py gate          (in the aggregate gate job: reads NEEDS and SKIP from the environment)
    test-scope.py init          (prints the default config, the starting point of a project's list)
    test-scope.py check [--config ci/test-scope.conf]   (every area glob matches a tracked file)

One script for CI and for a local run, so the PR job and whoever is at the keyboard make the same
decision from the same list. Python standard library only; it shells out to git and nothing else. Every
project carries the same file, byte for byte, at ci/test-scope.py; what is its own is ci/test-scope.conf beside it.

THE DECISION
  * pull_request, a branch push, a dispatch and a local run are decided from the diff. A schedule (a nightly, where the
    project has one) runs everything: full=true, e2e=in-depth, every area and self-test on. Anything else does so on the maintainer's word alone:
    --test-all "<the maintainer's words>, <date>" (a dispatch's input), or a line "Test-All: <the maintainer's words>, <date>" in a
    commit message (a dispatch reads none). The line is a record of the maintainer's words; this script checks its form and does not
    verify that the maintainer said them. In commit messages the newest valid line counts, so a bad or repeated one needs no
    rewritten history; with only invalid ones the scope is refused. What a release tests is the release subcommand's to say (RELEASE).
  * A dispatch takes --base (the workflow gives origin/<default branch> when the input is empty) and --cases, the test
    files that must run whatever the diff says (the planned cases). A case that is no tracked test
    file, or that no area maps, is exit 2; so is a dispatch with an empty diff and no case.
  * In CI the event and the ref are the runner's own: GITHUB_EVENT_NAME and GITHUB_REF (set by both
    forges for every step: GitHub's default environment variables; forgejo/runner act/runner/
    run_context.go withGithubEnv) override the defaults, and an --event that disagrees with
    GITHUB_EVENT_NAME is exit 2 (a hardcoded --event push would decide a nightly from an empty diff).
    A ref under refs/tags/ (or GITHUB_REF_TYPE=tag) is exit 2 on a push: a release has its own answer.
  * Diff events need an available base and head. A branch push uses origin/<default branch>.
    An empty diff selects no jobs unless it has a full override. A PR checkout with no commits
    after the merge base, an unavailable diff, or an unsupported event such as pull_request_target
    fails the scope step (exit 2).
  * The changed files are `git diff --no-renames --name-only -z <merge-base>..<head>` (a rename
    counts as its old and its new path; -z keeps non-ASCII names unquoted); a local run adds the
    working tree's changes and untracked files. Then:
      - a "Test-All: <the maintainer's words>, <date>" line in a commit message selects the full suite. The label
        test-scope:full and a "Test-Scope: full" line (values may be comma- or space-separated) ask for it and are exit 2
        without that line;
      - a changed path selects each [area NAME] whose globs or e2e: specs match and each [self-test]
        whose own input globs match. These matches take priority over [ignore];
      - a remaining path outside [ignore] selects the nearest directory area(s). A glob like
        src/api/**/*.py defines src/api as a fallback directory. A literal file path maps that
        file. A path with no area reports "unmapped: <path>" and leaves the area jobs selected
        by the other changes. Each job runs if any of its areas are selected;
      - the browser tests are the specs the change adds or edits (a changed snapshot is an edit of its spec), and a
        dispatch's cases. When it adds or edits none and touches an area that is not "e2e: none" (with [list-alone] also a file
        no area maps, or code the browser tests share), the e2e: files of [short-list]. Nothing else: the areas' e2e: lines, and
        the specs that import or read a changed file, are the release's; reasons names the areas whose specs wait for it. A spec
        the change adds or edits that no area holds, or only areas with no browser job, is exit 2: no job would run it;
      - a browser spec is a .spec or .test file that an e2e: line names, or one in a folder called e2e or playwright. There a
        .test file is a unit test when the e2e: globs that reach the folder say .spec and none says .test: tests/e2e/clean-up.test.ts
        beside tests/e2e/*.spec.ts. It runs by name in the jobs of the area whose test: line names it; with no such line, exit 2;
      - [e2e-in-depth] paths and content regexes apply to changed files selected by an area with
        e2e: specs (an old config with [always-full]: to every changed file, as before). The label test-scope:e2e-in-depth or trailer "Test-Scope: e2e-in-depth" can
        also select e2e=in-depth: more engines for the specs chosen, never more specs. The default is e2e=quick (Chromium desktop);
      - the [any-change] jobs (the cheap gates: lint, typecheck, build) run when any changed path is
        outside [ignore] or owned by an [area] or [self-test] (a content file an area owns still
        builds): a prose-docs, plan or tracker-only change runs only the scope job and the gate.

STANDS ON — a push that since the pull request's last green run changed only records and leaf tests runs those tests
  alone, and names that run. Every other push, and any doubt, gets the whole pull request's selection as above. It
  holds only while that run's commit is in this head's history with the same merge base and nothing failed or was run
  again, in it or since; where a condition fails, reasons says which.

OUTPUT KEYS (--format github prints key=value lines for $GITHUB_OUTPUT; json prints one object)
  full          true|false
  e2e           quick|in-depth|none (no browser test is chosen: E2E_DEPTH=none starts none, and the [e2e-in-depth] jobs are in skip; a
                touched area with no spec in the change and none in [short-list] is reported as NOT TESTED in a browser)
  since         the merge-base sha on an affected run; empty on a full run alone (a test command reads an
                empty TEST_SINCE as "run everything")
  graph         on|off (TEST_GRAPH): on, the runner adds what its own import graph selects since that sha; off, tests is the
                whole list ([list-alone], STANDS ON)
  tests         space-separated test files to run beside what the runner selects since that sha (TEST_FILES): what the areas'
                folder: and test: lines name for a changed file;
                the changed test files; the tests that import or read a changed file no runner follows (a
                stylesheet, a JSON or Python file, a deleted one); and, when a file no selector traces (a manifest,
                lockfile, runner config, migration or CI file: UNTRACED_GLOBS, an [every-page] path, or a legacy
                [always-full] one) turns an area on, the test: files of [short-list]
  e2e_specs     space-separated spec FILES (existing at the head) for the quick E2E pass: the change's own and a
                dispatch's cases, else the e2e: files of [short-list] (THE DECISION); empty with e2e=none is no spec, with full=true every
                spec. e2e=in-depth runs the same files on every project
  stands_on     "run <id> at <sha>", the green run that tested the rest (STANDS ON); else empty
  skip          JSON list of the job ids the change filter turned off: the only skips the gate passes
  reasons       one line with the decision, unmapped paths and any deprecation warning. The GitHub
                format also logs diagnostics to stderr for workflows that redirect stdout.

CONFIG (ci/test-scope.conf) — sections of glob lines; # starts a comment
  [ignore]             paths whose change runs no job (prose docs, the plan, the tracker) unless an
                       [area] or [self-test] maps them directly
  [e2e-in-depth]       paths, and "content: <regex>" lines, whose change runs every engine/device;
                       "job: <id>" names a browser job: this depth turns it on, also when no area names it,
                       and with no spec chosen the gate passes its skip
  [area NAME]          the paths of one area; "job: <id>" (repeatable) names the jobs this area's
                       filter may skip; "e2e: <glob>" names the E2E specs that cover it, which a release of a change in it runs;
                       "e2e: none - <reason>" says that no browser test covers it, and why;
                       "folder: <folders>" (src/components/*): a change to any file in such a folder, a text or a
                       stylesheet too, runs every test in that folder, and the area owns what is in it;
                       "test: <glob>" names the unit or integration tests a change in the area runs, for a tie
                       that no text in the test shows
  [every-page]         paths whose change reaches every page (shared styles, tokens, the base components):
                       a change to one runs the unit tests that read it and the [short-list]
  [short-list]         "e2e: <glob>" and "test: <glob>" lines: the few specs that together show the shared parts (what a pull
                       request with no browser test of its own runs),
                       and the few unit or integration tests, that stand in where a change cannot be traced;
                       "always: <glob>" lines: the short tests that hold the repository's texts to their rules (they
                       read many files, by a pattern), which run on every change outside [ignore]
  [list-alone]         the tests are this script's list alone: the runner's import graph is left out (graph=off), because a
                       much-used module makes it reach most tests from a small change. Its lines name the shared files
                       (globs, often none): a change to one runs the tests of each file that imports it itself, no further.
                       A code file with tests in its folder: folder runs those, and the output names the other tests that
                       import it; any other runs the tests that import or name it. A file nothing was found for is named
                       NOT TESTED; browser specs are no test of a code file outside their folders. Go and Rust files
                       stay with the package selector. A string in a test
                       then has to say which file it means: a bare name several files carry is the root's, the one beside the
                       test or the one in a folder the test names; "**/*.ts" is no file; each match dropped is printed.
                       Code that the browser tests share (in a folder of mostly browser tests) and that is not named
                       here runs on a release the e2e: files of [short-list], not every spec that imports it; the output names it.
                       Without the section the graph stays on
  [release]            "stop-at: 50%": this project's own limit, 1% to 80% (the default): a release whose selection reaches
                       this share of the browser tests, or of the other test files, stops;
                       "nightly-engines: <chromium firefox webkit>": the engines the nightly runs its browser tests
                       in, when not Chromium alone (RELEASE, a base with no earlier release)
  [self-test NAME]     a heavy self-test's own inputs (globs) and its "job: <id>" lines; such a job
                       is named in no other section
  [any-change]         "job: <id>" lines only: jobs that run on any change outside [ignore]
  Globs: ** spans directories, * and ? stay inside one path segment, [abc] is a class and {a,b} an
  alternation; a pattern with no / matches at any depth; a pattern with no wildcard also matches
  everything under it as a directory. A leading ! (negation) is refused, not ignored.
  Regions: in an [area] or [self-test], "<path> fn:<name>" maps one top-level shell function of a
  literal repository path (from "name() {", "function name {", "function name() {" or the subshell form
  "name() (" at column 0, or "name()" or "name() # c" with "{" or "(" alone on the next line, to its
  closing line, which must be a bare "}" (or ")") at column 0; here-doc bodies and strings running over
  line ends are text, not structure), "<path> job:<id>" one job of a workflow (from "  <id>:" under the
  top-level "jobs:", an &anchor or *alias after the key allowed, to the next key at that indent, or the
  end of jobs:), and "<path> rest" the bodies of the file's unmapped functions or jobs. Lines are
  numbered as git numbers them (on newlines alone). For a file some region names, the diff is read by
  line, on the base version for removed lines and the head version for added ones; when unsure it
  selects more, never fewer: a line inside a region (blank and # lines are content too) selects the
  sections naming that region; a line strictly inside the body of an unmapped function or job (after its
  header or key line, before its closing line or the next job key) selects the "rest" sections when the
  file has a rest line and every region is bounded on that side; anything else (every function's header,
  opening and closing line, any line at the job indent, any line outside jobs: or outside every function,
  a mode change, a change with no text line such as a binary file, the file added or removed) selects
  every section naming the file in any form. When the file's functions (in order, with their bounded state)
  or job ids differ between base and head, every section naming it. An edit to a function or job also
  selects the sections of every function or job reaching it, transitively: a call by name (a ${X:-name}
  or ${X-name} default included), a nested definition replacing it, a needs: (or needs.<id>) naming it,
  with "rest" standing for the unmapped ones; an edit to a function a top-level line names (outside a
  case ... esac on an argument, "$1" or cmd="${1:-help}" then "$cmd", a comment, a quoted here-doc, or unquoted here-doc text with no $( or `; the code after
  a closing esac on its line counts), or to one it reaches, selects every section naming the file, since
  the top level runs on every invocation. A dispatcher, a bounded function the top level hands its
  arguments (main "$@") that holds a case on one of them ("$1", or cmd="${1:-help}" then "$cmd") and that no
  other function names, is read like a top-level case: it does not reach a function only those arms name, so
  an edit to one command selects that command's sections; its other calls (a case on "$(uname)" included),
  and an edit to its own lines, still select every section naming the file. A
  changed line naming a function counts as an edit to it; an edit inside a YAML anchor's node (its line
  and block, and the indentless "- " sequence of a "key: &x") selects the sections of each job holding an
  alias of it. Indirect calls ("$CMD", source, eval, . /dev/stdin <<'EOF'), names built by concatenation,
  and two functions one case arm names are not linked; a phantom "case x in" (in an unquoted echo) is
  read as a case. A function the scope cannot bound (its "}" after a command
  on one line, a closing "} >log", a column-0 command before the brace, a << no here-doc reading
  explains, a string running over a line end, a name defined twice, a header with no "{" or "(", or any
  function after an unreadable top-level here-doc) has no span. A glob that matches the file still
  selects its section as a whole. A region file is never unmapped or ignored.

  For one release [always-full] is accepted with a deprecation warning. Its paths use the normal
  mappings first. A legacy path with no mapping selects the existing [area] job lists, as a file no
  selector traces; [e2e-in-depth] applies to every changed file, as it did. Self-tests
  still require their own inputs.

CHECK (test-scope.py check) — every [area], e2e:, [every-page] and [short-list] glob must match a tracked file; every region
  line must name a tracked file holding that function or job, bounded; in a file a region maps, every
  top-level function (fn:) or job (job:) is named by a region unless the file has a rest line (exit 1 names
  each finding). A helper or a YAML anchor needs no mapping under its callers' or aliases' sections: decide
  follows callers and aliases.
  Unused optional globs in the other lists appear as notes.

RELEASE (test-scope.py release) — the tests a release runs: those of what changed, never a whole suite.
  The base is the nearest earlier tag of exactly the form vX.Y.Z in HEAD's
  history (a tag on HEAD itself is not earlier) whose own release run ended green; a red one is passed over, because
  what failed there or never ran must stay in the selection. With none, the newest commit in that history with a green
  nightly (a scheduled run) of a workflow that calls this script; a dispatch tests a part, so it never counts. Both are
  asked of the forge (GITHUB_API_URL, GITHUB_REPOSITORY, FORGE_TOKEN). With none, the tag's message names the first sprint's start, "Test-Base: <full sha>".
  The short list runs too where the base proves nothing: in the engines the nightly does not run (nightly-engines),
  and in every one, with the unit half, after Test-Base.
  Before the tag exists, RELEASE_MESSAGE_FILE names the file with the message it will carry (ask
  at the head to be tagged, so a stop costs no version number); on a tag it is not read.
  "Test-All: <the maintainer's words>, <date>" in the message runs everything. Only the maintainer asks for that: no variable
  and no default does it, and nobody else writes the line from their own judgement: it is a record of the maintainer's words that
  this script does not verify. A tag's message has one such line, and one Test-Base: line, at most. stdout:
    run        specs (the files in e2e_specs) | none (no browser test) | all (Test-All: since and tests are empty)
    e2e        engines (desktop Chromium, Firefox and WebKit) | in-depth (every project: a change the
               [e2e-in-depth] list names) | none
    e2e_specs  the spec files, space-separated
    since      the base commit: TEST_SINCE for the unit and integration runners, which trace imports themselves
    graph      on | off: with off ([list-alone]) they trace nothing, and tests is the whole list
    tests      unit and integration test files to run beside that (TEST_FILES)
    areas      the [area] sections a counted change is in: a suite with no selector of its own (ctest, swift test) runs
               nothing when its area is not among them, and stops for the maintainer when it is
    self_tests the [self-test] sections whose tooling changed since the base (all of them with Test-All): the checks of
               ctl.sh, of the workflow files and of the conformance rules run for these and for no others
    base       what the base is, and its commit
    covers     what the base stands for: unit, integration, and the engines whose browser tests ran there
    untested   changed files that no test names or covers, but for tooling: a file a [self-test] holds and no [area] does; the log says NOT TESTED for each. With graph=on a code file the
               runner alone can trace is not among them: the log names it as left to the runner's import graph
    reason     one line
  stderr is the record for the log: how many commits back the base is, the tags passed over, each deleted test file; a stop
  prints what was known by then. The short list runs, beside the tests that read or import the file (readers),
  for a change that cannot be traced: an [every-page] path; the build (EVERY_PAGE_GLOBS), whatever its area says; what
  decides a release's tests (decides_release); a path no section maps; and, browser half only, a file the specs share,
  a path none of whose areas names a browser test unless each says "e2e: none", or an [every-page] glob that
  matches no file. A migration or the like (UNTRACED_GLOBS) runs the unit half.
  [ignore] is the base's: a path this release added to the list still counts, and the log says so.
  Not counted: a manifest or lockfile whose only change is the project's own version (version_only), and a file
  named CHANGELOG or CHANGES (.md or no extension), unless [every-page] names it without a wildcard.
  Exit 2, nothing tested and the release stopped, with a message for whoever runs the release: a shallow checkout (its tags are
  missing); git or the forge does not say what changed; no base at all; a needed half of [short-list] is missing;
  a Test-Base outside the history or with no change after it, or a Test-All without words and date; the selection is
  (nearly) the whole suite (NEARLY_ALL, or the project's own [release] stop-at; the share is always printed). readers finds a file by the name a test writes out, so
  a name put together at run time is missed; that is what the short list is for, and a nightly where the project has one.

SELECTION (test-scope.py selection) — a runner may widen its own selection (vitest runs everything when a changed file
  matches forceRerunTriggers). List the files first, pass the list through this, and run exactly what comes out: exit 2
  and nothing on stdout when it is (nearly) every unit and integration test file git tracks, or every one of --of N.
  It counts files; where Vitest's cache or a .test_durations file is at hand it also prints the share of time.

GATE (test-scope.py gate) — NEEDS is ${{ toJSON(needs) }}, SKIP is the scope job's skip output.
  Every needed job must be success, or skipped AND listed in SKIP; failure, cancelled, or a skip the
  filter did not decide (a job skipped because something it needs failed) fails the gate.

Exit codes: 0 decided (or gate green, or check clean), 1 gate red or check findings, 2 could not run (no config without --allow-default,
a bad config line, bad arguments).
BLIND SPOT: path globs and line regexes are a cruder selector than a model trained on test history
(Machalica et al., arXiv 1810.05286), and a pull request's browser tests are fewer still: what they miss, a release tests;
a night too, where the project has one.
"""
from __future__ import annotations

import argparse
import functools
import json
import os
import posixpath
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from typing import NamedTuple
from xml.etree import ElementTree

try:
    import tomllib
except ImportError:   # Python < 3.11: a TOML manifest is then never "only the version"
    tomllib = None

DIFF_EVENTS = {"pull_request", "local", "push", "workflow_dispatch"}
FULL_EVENTS = {"schedule"}
SPEC = re.compile(r"\.(spec|test)\.[cm]?[jt]sx?$")
BROWSER_FOLDER = re.compile(r"(?:^|/)(?:e2e|playwright)/")
LABEL_FULL, LABEL_DEPTH = "test-scope:full", "test-scope:e2e-in-depth"
LEGACY_WARNING = "warning: [always-full] is deprecated; map its paths in [area] or [self-test] sections"
# Files no affected-test selector traces to a test (jest --changedSince, vitest --changed, pytest --testmon, the Go
# and Rust package selectors): manifests, lockfiles, a runner's config, migrations and CI files. One of these runs the tests that name
# it and the [short-list], never a whole suite.
UNTRACED_GLOBS = (
    "package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "pnpm-workspace.yaml",
    "yarn.lock", "bun.lock", "bun.lockb", "*.lock", "go.mod", "go.sum", "go.work", "go.work.sum",
    "Cargo.toml", "pyproject.toml", "requirements*.txt", "setup.cfg", "Pipfile", "composer.json", "Gemfile",
    "{vite,jest}*.config.*", "conftest.py", "pytest.ini", "tox.ini", "phpunit.xml*",
    "**/migrations/**", "**/migration/**", ".github/**", ".forgejo/**", ".gitea/**", "ci/**",
)

# RELEASE: what reaches every page whatever the project's list says: dependencies, the build, the browser tests'
# own setup. An area's "e2e: none" does not take a file off this list: nobody checked that promise for a new
# version of a dependency.
EVERY_PAGE_GLOBS = (
    "package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "pnpm-workspace.yaml",
    "yarn.lock", "bun.lock", "bun.lockb", "*.lock", "go.mod", "go.sum", "Cargo.toml", "pyproject.toml",
    "requirements*.txt", "Pipfile", "composer.json", "Gemfile", ".npmrc", ".nvmrc", ".node-version",
    "{vite,next,nuxt,astro,svelte,webpack,rollup,rspack,rsbuild,tsup,babel,postcss,tailwind,playwright}*.config.*",
    ".babelrc*", ".browserslistrc", ".postcssrc*", "tsconfig*.json", "jsconfig.json",
    "Dockerfile*", "*.Dockerfile", "Containerfile*", ".dockerignore",
)
# RELEASE: what decides a release's tests (decides_release)
RULE_FILES = ("ci/test-scope.conf", "ci/test-scope.py")
FLOW_FILE = re.compile(r"^\.(?:forgejo|gitea|github)/")
TAG_FLOW = re.compile(r"\btags\b|\bworkflow_call\b")
TEST_PART = re.compile(r"E2E_DEPTH|TEST_DEPTH|test-scope\.py|playwright\s+test\b")
WORKFLOW = re.compile(r"\.(?:forgejo|gitea|github)/workflows/[^/]+\.ya?ml")
RELEASE_TAG = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")
CHANGELOG = re.compile(r"(?:^|/)(?:CHANGELOG|CHANGES)(?:\.md)?$")
SNAPSHOT = re.compile(r"^(.+\.(?:spec|test)\.[cm]?[jt]sx?)-snapshots/")
PAGE_FILE = re.compile(r"\.(?:tsx|jsx|vue|svelte|astro|css|scss|sass|less|html)$|(?:^|/)(?:components|pages)/")
NO_EVERY_PAGE = ("ci/test-scope.conf has no [every-page] section, so a change to a shared file runs only its own area's tests: "
                 "name the files whose change reaches every page there (shared styles, tokens, base components)")
# a unit or integration test file, by the names the common runners look for
TEST_FILE = re.compile(r"\.(?:spec|test)\.[cm]?[jt]sx?$|(?:^|/)test_[^/]+\.py$|_test\.(?:py|go|exs?|cc|cpp)$|Test\.php$|_spec\.rb$|(?:^|/)tests/[^/]+\.rs$|\.test\.sh$")
# source a runner's own selection follows from the diff (vitest --changed, jest --changedSince, the Go and Rust selectors)
TRACED = re.compile(r"\.(?:[cm]?[jt]sx?|vue|svelte|astro|go|rs)$")
# of these, what the Go and Rust recipes test by package from the diff, with [list-alone] too
PACKAGED = re.compile(r"\.(?:go|rs)$")
# A selection this near the whole suite stops the release (nearly_all). ASSUMPTION, not measured: from four fifths on,
# choosing saves almost nothing and the choice itself is suspect; under 20 files most of a suite is a normal answer. Not
# lower: past it a release needs the maintainer's word, and one that touches half the tests is still a selection. A project that
# measured its own releases sets a lower one: [release] stop-at.
NEARLY_ALL, SMALL_SUITE = 80, 20
# slow: how many tests the list names, and the share of a suite's recorded tests that a new one may be as slow as. The limit
# in seconds is the project's own measurement; both numbers here are ASSUMPTIONS (the slowest one in a hundred is an exception).
SLOWEST, SLOW_RANK = 10, 99
# STANDS ON: the plan and the tracker; test files that are used by an import or a class name alone (a Go or Rust test shares
# code with its package unseen); the states of a run that speak of no failure
RECORD = re.compile(r"(?:plan|\.sdlc|\.beads)/")
# a ticket's own criteria and test plan: a proof made before they changed does not count, so its tests run again
TICKET_PLAN = re.compile(r"plan/stories/[1-9][0-9]*/")
LEAF = re.compile(SPEC.pattern + r"|(?:^|/)test_[^/]+\.py$|_test\.py$|Test\.php$")
NOT_RED = {"success", "running", "waiting", "blocked", "cancelled", "skipped"}
ENGINES = ("chromium", "firefox", "webkit")

DEFAULT_CONF = """\
# ci/test-scope.conf — what a change runs on a pull request. Read by ci/test-scope.py in CI and by
# a local run. A schedule always runs everything. A release reads it through ./ctl.sh test*.
# Map this project's inputs to jobs. Include workflows, test harness scripts, shared config,
# package manifests and lockfiles, auth and migrations. No test selector traces a manifest, lockfile, migration or
# CI file: one runs the tests that name it and the [short-list], never a whole suite.

[ignore]
# changes that run no job: prose docs, the plan and the tracker. A path an [area] owns runs that area
# whatever this list says. Map any docs a build reads (docs/openapi.yaml, src/content/**/*.md).
# .beads/** and .sdlc/** are a tracker's own metadata, where the project has one.
docs/**/*.md
/*.md
plan/**
.beads/**
.sdlc/**
LICENSE*
.editorconfig
.gitattributes

[e2e-in-depth]
# job: e2e-matrix
# styling, layout and responsive code
**/*.css
**/*.scss
**/*.sass
**/*.less
**/styles/**
tailwind.config.*
postcss.config.*
**/layout/**
**/layouts/**
# animation and motion
**/motion/**
**/animations/**
# the browser matrix and the e2e harness
playwright.config.*
**/e2e/support/**
# browser-API use and engine-sensitive CSS, by content of the added or removed lines
content: @media|@container|matchMedia\\(|prefers-(reduced-motion|color-scheme|contrast)
content: @keyframes|\\banimation(-[a-z]+)?\\s*:|\\btransition(-[a-z]+)?\\s*:|requestAnimationFrame|\\.animate\\(|view-transition|startViewTransition
content: navigator\\.(clipboard|mediaDevices|storage|share|permissions|serviceWorker)|\\b(local|session)Storage\\b|indexedDB|getUserMedia|MediaRecorder|<video\\b|<audio\\b
content: FileReader|showOpenFilePicker|showSaveFilePicker|type=["']file["']|DataTransfer|\\bBlob\\(
content: \\.focus\\(|focus-visible|focus-within|focus-trap|\\btabindex\\b|\\binert\\b|IntersectionObserver|ResizeObserver|position:\\s*sticky|\\b[dsl]vh\\b

# What reaches every page: a change to one of these also runs the [short-list]. Dependencies, the build config and
# the browser test setup count by themselves.
# [every-page]
# src/styles/**
# src/components/base/**
#
# The few tests that stand in for everything when a change cannot be traced: 5 to 10 browser specs that together show
# the shared parts, and a few unit or integration tests that load the most. A release that needs it and has none stops.
# [short-list]
# e2e: tests/e2e/smoke/*.spec.ts
# test: src/app.test.ts
# the short tests that hold the repository's texts to their rules: they run on every change
# always: scripts/changelog.test.mjs
#
# Tests from this list alone, without the runner's import graph: for a project whose shared modules make that graph reach
# most tests from any change. Name here the shared files whose importers' tests must run, and give the areas folder: lines.
# [list-alone]
# src/internal/**
#
# Only when the nightly runs its browser tests in more than Chromium.
# [release]
# nightly-engines: chromium firefox webkit
# A release whose selection reaches this share stops for a maintainer (80% without the line; set it from measured releases).
# stop-at: 50%
#
# The cheap gates (lint, typecheck, build): they run on any change outside [ignore].
# [any-change]
# job: checks
#
# CI's own heavy self-tests run only when their own inputs change (and on the full runs).
# [self-test workflows]
# job: ci-selftest
# .github/workflows/**
# ci/test-scope.{conf,py}
# scripts/ctl/test-ci.sh
#
# Areas: name each job and the paths that affect it. Put lockfiles in their package's area.
# A shared ctl.sh or workflow maps by region: "<path> fn:<function>" or "<path> job:<job id>", and
# "<path> rest" for the bodies of the unmapped functions or jobs (name every function or job, or add rest).
# Each area says what a release's browser tests are (a pull request runs its own, else the [short-list]): "e2e: <specs>", or "e2e: none - <reason>".
# [area backend]
# job: test-backend
# e2e: none - no page reads it directly; tests/api covers it
# src/backend/**
# src/backend/uv.lock
# ctl.sh fn:test_backend
# .github/workflows/ci.yml job:test-backend
#
# [area frontend]
# job: test-frontend
# job: e2e
# e2e: tests/e2e/**/*.spec.ts
# src/frontend/**
# /package-lock.json
# every test in a component's own folder, when anything in it changed (its text or stylesheet too)
# folder: src/frontend/components/*
# a test that no text ties to these files
# test: src/frontend/usage.test.ts
#
# [area migrations]
# job: test-backend
# job: e2e
# db/migrations/**
"""


class ConfError(Exception):
    pass


class ScopeError(Exception):
    pass


def expand_braces(p: str) -> list[str]:
    m = re.search(r"\{([^{}]*)\}", p)
    if not m:
        return [p]
    out = []
    for alt in m.group(1).split(","):
        out += expand_braces(p[:m.start()] + alt + p[m.end():])
    return out


def glob_body(p: str) -> str:
    out, i = "", 0
    while i < len(p):
        c = p[i]
        if p.startswith("**/", i):
            out += "(?:.*/)?"; i += 3; continue
        if p.startswith("**", i):
            out += ".*"; i += 2; continue
        if c == "[":
            j = p.find("]", i + 2)
            if j < 0:
                raise ConfError(f"unclosed [ in {p!r}")
            cls = p[i + 1:j]
            cls = re.sub(r"([\\\[&|~])", r"\\\1", "^" + cls[1:] if cls[:1] == "!" else cls)
            out += "[" + re.sub(r"^(\^?)-(?=-)", r"\1\\-", cls) + "]"   # "[--a]": from "-" to "a", said without Python's warning
            i = j + 1; continue
        out += "[^/]*" if c == "*" else "[^/]" if c == "?" else re.escape(c)
        i += 1
    return out


class Glob:
    """A path glob: ** spans directories, * ? and [..] stay inside a segment, {a,b} alternates; no /
    = any depth; no wildcard = the path itself or everything under it."""
    def __init__(self, text: str):
        self.text = p = text.strip()
        if p.startswith("!"):
            raise ConfError(f"{p!r}: negation is not supported — leave the path out, or list it in [ignore]")
        if p.endswith("/"):
            p += "**"
        parts = []
        self.directories: set[str] = set()
        if not any(ch in p for ch in "*?[{"):
            anchored = "/" in p
            parts.append(("" if anchored else "(?:.*/)?") + re.escape(p.lstrip("/")) + "(?:/.*)?")
        else:
            alts = expand_braces(p)
            for alt in alts:
                wildcard = re.search(r"[?*\[]", alt)
                if wildcard:
                    directory = alt[:wildcard.start()].rpartition("/")[0].lstrip("/")
                    if directory:
                        self.directories.add(directory)
                parts.append(("" if "/" in alt.rstrip("/") else "(?:.*/)?") + glob_body(alt.lstrip("/")))
        try:
            self.rx = re.compile("^(?:" + "|".join(parts) + ")$")
        except re.error as e:   # [s-e]
            raise ConfError(f"{p!r}: {e}")

    def search(self, path: str):
        return self.rx.search(path)


REGION_LINE = re.compile(r"(\S+)\s+(?:([a-z]+):\s*(\S+)|(rest))")
REGION_NAME = {"fn": re.compile(r"[A-Za-z_][\w:.-]*"), "job": re.compile(r"[A-Za-z_][\w-]*")}


class Region:
    """One part of one file: "<path> fn:<name>" a top-level shell function, "<path> job:<id>" a workflow job,
    "<path> rest" every line of the file outside its named regions."""
    def __init__(self, path: str, kind: str | None, name: str | None, rest: str | None = None):
        kind, name = (kind, name) if not rest else ("rest", "")
        shown = f"{path} rest" if kind == "rest" else f"{path} {kind}:{name}"
        if kind not in REGION_NAME and kind != "rest":
            raise ConfError(f"'{shown}': a region is fn:<function>, job:<job id> or rest")
        if any(ch in path for ch in "*?[{") or path.endswith("/"):
            raise ConfError(f"'{shown}': a region names one file, not a glob or a directory")
        if kind != "rest" and not REGION_NAME[kind].fullmatch(name):
            raise ConfError(f"'{shown}': {name!r} is not a {'function name' if kind == 'fn' else 'job id'}")
        self.path, self.kind, self.name = path.lstrip("/"), kind, name
        self.text = shown

    def parts(self, lines: list[str]) -> dict[str, tuple[int, int] | None]:
        """Every part of this region's kind in this version of the file (see shell_functions, workflow_jobs)."""
        return shell_functions(lines) if self.kind == "fn" else workflow_jobs(lines) if self.kind == "job" else {}

    def span(self, lines: list[str]) -> tuple[int, int] | None:
        """The region's first and last line (1-based) in this version of the file, or None when it has none or
        it cannot be bounded with confidence."""
        return self.parts(lines).get(self.name)


def lines_of(text: str) -> list[str]:
    """A file's lines as git numbers them: split on \\n alone. str.splitlines() also splits on \\f, \\v, \\x1c-\\x1e,
    \\x85, U+2028, U+2029 and a lone \\r, and would shift every line after one of them."""
    return text.split("\n")


def file_text(p: Path) -> str | None:
    """A file's text with its line ends as they are (Path.read_text() turns a lone \\r into a new line)."""
    return p.read_bytes().decode("utf-8", "replace") if p.is_file() else None


FN_HEAD = re.compile(r"(?:function\s+([A-Za-z_][\w:.-]*)(?:\s*\(\s*\))?|([A-Za-z_][\w:.-]*)\s*\(\s*\))(.*)")
FN_CLOSE = {"{": re.compile(r"\}\s*(#.*)?"), "(": re.compile(r"\)\s*(#.*)?")}
HEREDOC = re.compile(r"""<<(-?)[ \t]*(?:\\([^\s;&|<>()'"\\]+)|'([^']*)'|"([^"\\$`]*)"|([^\s;&|<>()'"\\]+))(?=[\s;&|<>()]|$)""")


def scan(line: str, q: str | None) -> tuple[str | None, list[tuple[str, bool]], bool, str]:
    """Read one shell line starting in quote state q (None, "'", '"' or "$'"). Returns the state at its end (not
    None: a string runs on to the next line), the here-docs it opens [(delimiter, strip tabs, delimiter quoted:
    a body bash does not expand)], whether a <<
    could not be read as a here-doc (<<< is a here-string, not one), and the line's code before a # comment."""
    docs, bad, i, n = [], False, 0, len(line)
    while i < n:
        c = line[i]
        if q == "'":
            q = None if c == "'" else q
        elif q in ('"', "$'"):
            if c == "\\":
                i += 1
            elif c == q[-1]:
                q = None
        elif c == "\\":
            i += 1
        elif c in "'\"":
            q = c
        elif line.startswith("$'", i):
            q, i = "$'", i + 1
        elif c == "#" and (i == 0 or line[i - 1] in " \t;&|()"):
            return q, docs, bad, line[:i]
        elif line.startswith("<<<", i):
            i += 2
        elif line.startswith("<<", i):
            m = HEREDOC.match(line, i)
            if m:
                docs.append((next(g for g in m.groups()[1:] if g is not None), m.group(1) == "-", m.group(5) is None))
                i = m.end()
                continue
            bad, i = True, i + 1
        i += 1
    return q, docs, bad, line


def doc_ends(l: str, term: str, tabs: bool) -> bool:
    """Whether line l ends a here-doc with this delimiter (<<- strips leading tabs; a CRLF file's \\r is ignored)."""
    return (l.lstrip("\t") if tabs else l).rstrip("\r") == term


def shell_structure(lines: list[str]) -> list[tuple[str, int, int, int | None]]:
    """Every top-level function of a shell file, in order: (name, header line, opening line, closing line), 1-based.
    The opening line holds the "{" or "(" (the header's own line, or the next one); the closing line is None when
    the function cannot be bounded with confidence: its closing line is not a bare "}" (or ")" for a subshell
    body) at column 0, e.g. "  echo a; }" or "} >log"; a column-0 command comes first; it never closes; it holds a
    << that is not a readable here-doc, or a string running over a line end; its header is not followed by a
    "{" or "("; or an unreadable here-doc came before it at the top level. Here-doc bodies and multi-line
    strings are text, not structure: a "}" or "name() {" inside one closes or opens nothing."""
    return list(parsed_shell("\n".join(lines)))


@functools.lru_cache(maxsize=64)
def parsed_shell(text: str) -> tuple[tuple[str, int, int, int | None], ...]:
    """shell_structure's parse, once per text: every region of a file asks for it."""
    lines = lines_of(text)
    out: list[tuple[str, int, int, int | None]] = []
    docs: list[tuple[str, bool, bool]] = []
    q: str | None = None
    lost = False   # a top-level << no here-doc reading explains: nothing after it can be bounded

    def in_doc(l: str) -> bool:
        if not docs:
            return False
        if doc_ends(l, *docs[0][:2]):
            docs.pop(0)
        return True

    def feed(l: str) -> bool:
        """Read one line of code; True when it holds a << no here-doc reading explains."""
        nonlocal q
        q, opened, bad, _ = scan(l, q)
        docs.extend(opened)
        return bad

    i, n = 0, len(lines)
    while i < n:
        l = lines[i]
        if in_doc(l):
            i += 1
            continue
        m = FN_HEAD.fullmatch(l.rstrip()) if q is None else None
        if not m:
            if feed(l):
                lost = True
            i += 1
            continue
        name, after = m.group(1) or m.group(2), m.group(3)
        _, _, _, code = scan(after, None)
        code, j, opener, opened_at = code.strip(), i + 1, None, i + 1
        if not code:   # "name()" or "name() # c", with its "{" or "(" alone on a later line
            while j < n and not lines[j].strip():
                j += 1
            if j < n and lines[j].strip() in ("{", "("):
                opener, opened_at, j = lines[j].strip(), j + 1, j + 1
        elif code[0] == "{" or (code[0] == "(" and not code.startswith("((")):
            opener = code[0]
        if opener is None:   # a header this reading does not understand: no span, and read the line as code
            out.append((name, i + 1, i + 1, None))
            feed(l)
            i += 1
            continue
        unsure = feed(after if opened_at == i + 1 else lines[opened_at - 1]) or lost
        body = code[1:].strip() if opened_at == i + 1 else ""
        if opened_at == i + 1 and q is None and not docs and (
                re.search(r"(?:^|[;&])\s*\}\s*$", body) if opener == "{" else body.endswith(")")):
            out.append((name, i + 1, i + 1, None if unsure else i + 1))   # name() { ...; } on one line
            i = j
            continue
        last = None
        while j < n:
            b = lines[j]
            if in_doc(b):
                j += 1
                continue
            if q is not None:   # inside a string that runs over line ends: text, and the function is unsure
                unsure = True
                feed(b)
                j += 1
                continue
            if b.startswith("}" if opener == "{" else ")"):
                last = j + 1 if FN_CLOSE[opener].fullmatch(b.rstrip()) else None
                j += 1
                break
            if b.strip() and not b[0].isspace() and not b.startswith("#"):
                break   # a column-0 command before any closing line: read it again at the top level
            if feed(b):
                unsure = True
            j += 1
        out.append((name, i + 1, opened_at, None if unsure else last))
        i = j
    return tuple(out)


def shell_functions(lines: list[str]) -> dict[str, tuple[int, int] | None]:
    """Every top-level function -> its header and closing line (1-based), or None when it cannot be bounded (see
    shell_structure) or the name is defined twice."""
    out: dict[str, tuple[int, int] | None] = {}
    for name, first, _, last in shell_structure(lines):
        out[name] = None if name in out or last is None else (first, last)
    return out


JOB_KEY = re.compile(r"""(['"]?)([^'"\s:#][^'"\s:]*)\1\s*:(?:\s+[&*][^\s#]+)?\s*(?:#.*)?""")


def workflow_structure(lines: list[str]) -> tuple[list[tuple[str, int, int]], set[int]]:
    """The jobs of a workflow, in order: (job id, key line, last line), 1-based, the last line being the one before
    the next job key or the end of the top-level jobs:; and every line at the job indent (keys and comments). A
    line at the job indent that is not a plain key (a flow mapping) means no jobs are read at all."""
    def code(l: str) -> bool:
        return bool(l.strip()) and not l.lstrip().startswith("#")
    top = next((i for i, l in enumerate(lines) if re.fullmatch(r"jobs:\s*(#.*)?", l.rstrip())), None)
    if top is None:
        return [], set()
    starts, at_indent, indent, end = [], set(), None, len(lines)
    for i in range(top + 1, len(lines)):
        l = lines[i]
        width = len(l) - len(l.lstrip(" "))
        if not code(l):
            if l.strip() and width == indent:
                at_indent.add(i + 1)
            continue
        if indent is None:
            indent = width
        if width == 0 or width < indent:
            end = i   # the end of jobs:
            break
        if width == indent:
            m = JOB_KEY.fullmatch(l.strip())
            if not m:
                return [], set()
            starts.append((m.group(2), i))
            at_indent.add(i + 1)
    jobs = [(name, i + 1, starts[k + 1][1] if k + 1 < len(starts) else end) for k, (name, i) in enumerate(starts)]
    return jobs, at_indent


def workflow_jobs(lines: list[str]) -> dict[str, tuple[int, int] | None]:
    """Every job of a workflow -> its key line and last line (see workflow_structure); a job key that appears
    twice -> None."""
    out: dict[str, tuple[int, int] | None] = {}
    for name, first, last in workflow_structure(lines)[0]:
        out[name] = None if name in out else (first, last)
    return out


def key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def parse_conf(text: str) -> dict:
    conf = {"legacy-paths": None, "ignore": [], "e2e-in-depth": [], "content": [], "depth-jobs": [], "areas": {},
            "self-tests": {}, "any-change": [], "every-page": [], "short-e2e": [], "short-test": [], "short-always": [], "nightly-engines": ["chromium"], "stop-at": NEARLY_ALL, "list-alone": None, "slow-tests": []}
    section, seen_keys = None, set()
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.split(" #", 1)[0].strip() if not raw.lstrip().startswith("content:") else raw.strip()
        if not line or line.startswith("#"):
            continue
        m = re.fullmatch(r"\[(always-full|ignore|e2e-in-depth|any-change|every-page|short-list|list-alone|slow-tests|release|(area|self-test)\s+([\w.-]+))\]", line)
        if m:
            section = m.group(1) if not m.group(3) else (m.group(2), m.group(3))
            if section == "always-full":
                section = "legacy-paths"
                if conf[section] is None:
                    conf[section] = []
            elif section == "list-alone":
                conf[section] = conf[section] or []   # the section by itself says it, with no line under it
            elif isinstance(section, tuple):
                kind, name = section
                if key(name) in seen_keys:
                    raise ConfError(f"line {n}: [{kind} {name}] has the output key area_{key(name)} another area or self-test already uses")
                seen_keys.add(key(name))
                (conf["areas"] if kind == "area" else conf["self-tests"])[name] = {"globs": [], "jobs": [], "e2e": [], "regions": [], "none": None, "folders": [], "tests": []}
            continue
        if line.startswith("["):
            raise ConfError(f"line {n}: unknown section {line}")
        if section is None:
            raise ConfError(f"line {n}: a pattern before any [section]")
        if section == "slow-tests":   # a test's name may hold anything, " #" and ":" too
            if not re.search(r"\S - \S", raw):
                raise ConfError(f"line {n}: [slow-tests] takes '<test, as the list prints it> - <why it must be slow>'")
            conf[section].append(raw.strip())
            continue
        key_, _, val = line.partition(":")
        kv = key_.strip() if _ and re.fullmatch(r"content|job|e2e|test|folder|always|nightly-engines|stop-at", key_.strip()) else None
        val = val.strip()
        region = REGION_LINE.fullmatch(line) if not kv else None
        try:
            if region and not isinstance(section, tuple):
                raise ConfError(f"'{line}' maps a region to jobs: it belongs in an [area] or [self-test]")
            if region:
                sec = (conf["areas"] if section[0] == "area" else conf["self-tests"])[section[1]]
                sec["regions"].append(Region(*region.groups()))
            elif isinstance(section, tuple):
                a = (conf["areas"] if section[0] == "area" else conf["self-tests"])[section[1]]
                if kv == "job":
                    a["jobs"].append(val)
                elif kv == "e2e" and section[0] == "area" and re.match(r"none\b(?![/.])", val):
                    why = re.fullmatch(r"none\s+-\s+(\S.*)", val)
                    if not why:
                        raise ConfError("'e2e: none' needs its reason on the line: e2e: none - <why no browser test covers it>")
                    a["none"] = why.group(1)
                elif kv == "e2e" and section[0] == "area":
                    a["e2e"].append(Glob(val))
                elif kv == "test" and section[0] == "area":
                    a["tests"].append(Glob(val))
                elif kv == "folder" and section[0] == "area":
                    folder = "/" + val.strip("/")
                    if folder == "/" or "**" in folder:
                        raise ConfError(f"'folder: {val}' names the folders themselves, one level by one: folder: src/components/*")
                    a["folders"].append(Glob(folder))
                    a["globs"].append(Glob(folder + "/**"))   # what is in the folder is the area's
                elif kv:
                    raise ConfError(f"'{kv}:' is not valid in [{section[0]} {section[1]}]")
                else:
                    a["globs"].append(Glob(line))
            elif section == "short-list":
                if kv not in ("e2e", "test", "always"):
                    raise ConfError("[short-list] takes 'e2e: <glob>', 'test: <glob>' and 'always: <glob>' lines")
                conf[f"short-{kv}"].append(Glob(val))
            elif section == "release":
                if kv == "stop-at":
                    share = re.fullmatch(r"(\d{1,2})%", val)
                    if not share or not 1 <= int(share.group(1)) <= NEARLY_ALL:
                        raise ConfError(f"'stop-at: {val}' is not 1% to {NEARLY_ALL}%: a project may stop its releases sooner, never later")
                    conf["stop-at"] = int(share.group(1))
                elif kv != "nightly-engines" or not val.split() or set(val.split()) - set(ENGINES):
                    raise ConfError("[release] takes 'stop-at: <n>%' and 'nightly-engines:' with one or more of " + ", ".join(ENGINES))
                else:
                    conf["nightly-engines"] = [e for e in ENGINES if e in val.split()]
            elif section == "any-change":
                if kv != "job":
                    raise ConfError("[any-change] takes only 'job: <id>' lines (its jobs run on any change outside [ignore])")
                conf["any-change"].append(val)
            elif section == "e2e-in-depth":
                if kv == "content":
                    try:
                        conf["content"].append(re.compile(val))
                    except re.error as e:
                        raise ConfError(f"bad content regex: {e}")
                elif kv == "job":
                    conf["depth-jobs"].append(val)
                elif kv:
                    raise ConfError(f"'{kv}:' is not valid in [e2e-in-depth]")
                else:
                    conf["e2e-in-depth"].append(Glob(line))
            else:
                if kv:
                    raise ConfError(f"'{kv}:' is not valid in [{section}]")
                conf[section].append(Glob(line))
        except ConfError as e:
            raise ConfError(f"line {n}: {e}")
    for name, a in conf["areas"].items():
        if a["none"] and a["e2e"]:
            raise ConfError(f"[area {name}] names browser tests and says e2e: none: keep one")
    for name, s in conf["self-tests"].items():
        if not s["jobs"] or not (s["globs"] or s["regions"]):
            raise ConfError(f"[self-test {name}] needs a 'job:' line and its own input globs or regions")
        others = {j for a in conf["areas"].values() for j in a["jobs"]} | set(conf["any-change"]) | set(conf["depth-jobs"]) \
            | {j for o, t in conf["self-tests"].items() if o != name for j in t["jobs"]}
        both = sorted(set(s["jobs"]) & others)
        if both:
            raise ConfError(f"[self-test {name}] job '{both[0]}' is named in another section too: a self-test runs on its own inputs alone")
    return conf


def filter_jobs(conf: dict) -> set[str]:
    """Every job id the change filter may skip."""
    return ({j for a in list(conf["areas"].values()) + list(conf["self-tests"].values()) for j in a["jobs"]}
            | set(conf["any-change"]) | set(conf["depth-jobs"]))


def git(*args: str) -> str:
    r = subprocess.run(["git", *args], capture_output=True, check=True)
    return r.stdout.decode("utf-8", errors="replace")


def names(*args: str) -> list[str]:
    out = git(*args)
    return [f for f in out.split("\0") if f]


def matches(globs: list[Glob], path: str) -> bool:
    return any(g.search(path) for g in globs)


def glob_owners(sections: dict, path: str) -> set[str]:
    return {name for name, a in sections.items() if matches(a["globs"] + a["e2e"], path)}


def region_owners(sections: dict, path: str) -> set[str]:
    return {name for name, a in sections.items() if any(r.path == path for r in a["regions"])}


def path_owners(sections: dict, path: str) -> set[str]:
    """The sections that name the path in any form: a glob, an e2e: glob or a region of it."""
    return glob_owners(sections, path) | region_owners(sections, path)


@functools.lru_cache(maxsize=None)
def glob_words(text: str) -> tuple[tuple[Glob, str], ...]:
    """What a glob with a wildcard in its file name says of a folder: (any file of the folders it reaches, "spec" or "test"), for
    each alternative that has the word. A line that names one file says nothing of the others."""
    out = []
    for alt in expand_braces(text):
        folder, slash, name = alt.rpartition("/")
        word_ = re.search(r"\.(spec|test)\b", name)
        if word_ and re.search(r"[*?\[]", name):
            out.append((Glob(f"{folder}{slash}*"), word_.group(1)))
    return tuple(out)


def is_browser(conf: dict, path: str) -> bool:
    """A browser test: a spec an area or the [short-list] names as e2e:, or one in a folder called e2e or playwright, except a
    .test file where the e2e: globs that reach the folder say .spec and none says .test."""
    kind = SPEC.search(path)
    if not kind:
        return False
    globs = [g for a in conf["areas"].values() for g in a["e2e"]] + conf["short-e2e"]
    if matches(globs, path):
        return True
    if not BROWSER_FOLDER.search(path):
        return False
    return kind.group(1) == "spec" or {w for g in globs for folder, w in glob_words(g.text) if folder.search(path)} != {"spec"}


def beside_specs(conf: dict, path: str) -> bool:
    """A unit test in a folder called e2e or playwright (is_browser says why it is none of the browser's)."""
    return bool(SPEC.search(path) and BROWSER_FOLDER.search(path)) and not is_browser(conf, path)


def test_line_areas(conf: dict, path: str) -> set[str]:
    """The areas with a job whose test: line names the file."""
    return {n for n, a in conf["areas"].items() if a["jobs"] and matches(a["tests"], path)}


def unit_areas(conf: dict, path: str) -> set[str]:
    """The areas whose job runs a unit test beside browser specs: a test: line says so, a glob of the folder does not."""
    return test_line_areas(conf, path) if beside_specs(conf, path) else set()


def unrun(conf: dict, chosen: set[str]) -> list[str]:
    """What no job would run: each unit test beside browser specs that no area's test: line names."""
    return [f"no [area] with a job names {f} on a test: line, so no job would run it: it is a unit test, as the e2e: globs of its folder say .spec. "
            f"Add the line \"test: {f}\" to the area whose job runs it, or, if it is a browser test, \"e2e: {f}\" to an area whose job runs the browser tests" for f in sorted(chosen) if beside_specs(conf, f) and not unit_areas(conf, f)]


def contents(revision: str, paths: list[str]) -> dict[str, str]:
    """The text of each path at the revision, in one git process."""
    paths = [p for p in paths if "\n" not in p]
    if not paths:
        return {}
    asked = "".join(f"{revision}:{p}\n" for p in paths).encode()
    raw = subprocess.run(["git", "cat-file", "--batch"], input=asked, capture_output=True, check=True).stdout
    out, at = {}, 0
    for p in paths:
        end = raw.index(b"\n", at)
        head = raw[at:end].split()
        at = end + 1
        if len(head) == 3 and head[1] == b"blob":
            out[p] = raw[at:at + int(head[2])].decode("utf-8", "replace")
            at += int(head[2]) + 1
    return out


QUOTED = re.compile(r"""(["'`])((?:(?!\1)[^\\\n]|\\.){1,300})\1""")


class Names:
    """Which of the given paths does a string in a file's text name: relative to that file or to the root, by its last
    folders, by its bare name, by an import without the extension, or by a glob that matches it? Every way to write a
    path is worked out once, so a string costs a lookup and not a comparison with each path.
    With tracked (every file of the commit) a string has to say which file it means ([list-alone]: what it names is the
    whole answer there, so a loose match is a test run for nothing): a bare name that several files carry is the one at
    the root or beside the file, a glob with no plain name in it ("**/*.tsx") is none, and ./x.js may be x.ts."""
    def __init__(self, paths: list[str], tracked: set[str] | None = None):
        self.paths, self.exact = paths, tracked is not None
        seen: set[str] = set()
        self.several = {b for b in map(posixpath.basename, tracked or ()) if b in seen or seen.add(b)}
        self.whole: dict[str, set[str]] = {}    # a path as it may be written in full
        self.ends: dict[str, set[str]] = {}     # its last folders and name
        self.bare: dict[str, set[str]] = {}
        self.globs: dict[str, set[str]] = {}
        self.dropped: dict[str, set[str]] = {}   # string: the paths it might have meant, since the caller last emptied it
        for path in paths:
            forms = {path, re.sub(r"\.[^./]+$", "", path) if TRACED.search(path) or path.endswith((".py", ".php")) else path}
            forms |= {re.sub(r"/index$", "", w) for w in forms}
            self.bare.setdefault(posixpath.basename(path), set()).add(path)
            for w in forms:
                self.whole.setdefault(w, set()).add(path)
                while "/" in w:
                    self.ends.setdefault(w, set()).add(path)
                    w = w.partition("/")[2]

    def by_glob(self, q: str) -> set[str]:
        if q not in self.globs:
            hit: set[str] = set()
            try:
                if "/" in q.strip("/") or self.exact and q.startswith("/"):
                    g = Glob(re.sub(r"^(?:\.{1,2}/)+", "**/", q))
                    hit = {p for p in self.paths if g.search(p)}
            except ConfError:
                pass   # no glob after all
            if re.fullmatch(r"\*\.[\w.]+", q):
                hit |= {p for p in self.paths if p.endswith(q[1:])}
            self.globs[q] = hit
        return self.globs[q]

    def named(self, quoted: str, file: str) -> set[str]:
        """The paths that a quoted string in the file names."""
        q = quoted.partition("?")[0].rpartition("}")[2].strip()   # "x.css?raw"; `${dir}/x.css`
        if self.exact and "[" in q and "*" not in q and (literal := self.plain(q, file)):
            return literal   # app/[id]/page
        if "*" in q or "[" in q:
            if self.exact and q.startswith("."):
                return self.by_glob("/" + posixpath.normpath(posixpath.join(posixpath.dirname(file), q))) | self.by_glob("/" + posixpath.normpath(q))
            elif self.exact and all(re.search(r"[*?\[]", part) for part in q.split("/") if part):
                self.dropped.setdefault(q, set()).update(self.by_glob(q))
                return set()
            return self.by_glob(q)
        return self.plain(q, file)

    def plain(self, q: str, file: str) -> set[str]:
        if self.exact and re.search(r"\.[cm]?jsx?$", q):
            source = re.sub(r"\.[cm]?jsx?$", "", q)
            if "/" in source:
                return self.at(source, file) | self.at(q, file)
        return self.at(q, file)

    def at(self, q: str, file: str) -> set[str]:
        if q.startswith("."):
            beside = posixpath.normpath(posixpath.join(posixpath.dirname(file), q))
            return self.whole.get(beside, set()) | self.whole.get(posixpath.normpath(q), set())
        q = re.sub(r"^[@~#][\w-]*/", "", q).strip("/")
        hit = (self.ends if "/" in q else self.bare).get(q, set())
        if q in self.several:
            meant = {p for p in hit if p == q or posixpath.dirname(p) == posixpath.dirname(file)}
            if hit - meant:
                self.dropped.setdefault(q, set()).update(hit - meant)
            return meant
        return hit


def imports_module(line: str, path: str) -> bool:
    """A Python or PHP import line that names the module: from app.orders import x, from app import orders, use App\\Orders;"""
    stem = posixpath.splitext(path)[0]
    if path.endswith(".py"):
        stem = stem.removesuffix("/__init__")
        folder, _, name = stem.replace("/", ".").rpartition(".")
        dotted = re.search(r"^\s*(?:from|import)\s+([\w.]+)", line)
        said = dotted.group(1).lstrip(".") if dotted else ""
        full = f"{folder}.{name}".strip(".")
        return bool(said) and (full == said or full.endswith("." + said) and "." in said
                               or bool(folder) and (folder == said or folder.endswith("." + said)) and bool(re.search(rf"\bimport\b.*\b{re.escape(name)}\b", line)))
    return path.endswith(".php") and bool(re.search(rf"^\s*use\s+[\w\\]*\\{re.escape(posixpath.basename(stem))}\b", line))


def relative_modules(text: str, file: str) -> set[str]:
    """The files that a Python file's relative imports may mean: from .orders import x, from . import orders."""
    out = set()
    for m in re.finditer(r"(?m)^[ \t]*from[ \t]+(\.+)([\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n#]*)", text):
        folder = posixpath.join(posixpath.dirname(file), *[".."] * (len(m.group(1)) - 1), *m.group(2).split("."))
        for stem in [folder, *(posixpath.join(folder, n) for n in re.findall(r"\w+", m.group(3)))]:
            out |= {posixpath.normpath(stem + ".py"), posixpath.normpath(posixpath.join(stem, "__init__.py"))}
    return out


def stylesheets(text: str, file: str) -> set[str]:
    """The files that @import, @use and @forward may mean, url() and Sass's partials and index files too."""
    out = set()
    for m in re.finditer(r"@(?:import|use|forward)\s+([^;{}]+)", text):
        for url, quoted in re.findall(r"""url\(\s*["']?([^"')]+)|["']([^"'\n]+)["']""", m.group(1)):
            folder, name = posixpath.split(posixpath.normpath(posixpath.join(posixpath.dirname(file), (url or quoted).strip())))
            for stem in (name, "_" + name, f"{name}/index", f"{name}/_index"):
                out |= {posixpath.join(folder, stem + ext) for ext in ("", ".scss", ".sass", ".css", ".less")}
    return out


def named_after(test: str, path: str) -> bool:
    """A test beside a file and named after it: run.test.mjs, run_test.go or test_run.py for run.mjs, run.go or run.py.
    A script a test starts as a program is imported by nobody."""
    (folder, _, name), (where, _, file) = test.rpartition("/"), path.rpartition("/")
    stem = file.partition(".")[0]
    return folder == where and bool(stem) and test != path and name.startswith((f"{stem}.", f"{stem}_test.", f"test_{stem}."))


def readers(paths: list[str], revision: str, tests: list[str], tracked: set[str] | None = None, dropped: dict[tuple[str, str], set[str]] | None = None) -> dict[str, set[str]]:
    """For each path, the test files whose text imports or names it (tracked: see Names), or that are named after it.
    A bare name also means the file in a folder that another string of the test names: join(root, "src", "button", "README.md").
    dropped takes each test and string with the paths it was not counted for.
    Direct only: a test that reaches the file through another module is the runner's own selection to find."""
    found: dict[str, set[str]] = {p: set() for p in paths}
    if not paths:
        return found
    names, modules = Names(paths, tracked), [p for p in paths if p.endswith((".py", ".php"))]
    for test, text in contents(revision, tests).items():
        hit = {p for p in paths if named_after(test, p)}
        quoted = {m.group(2) for m in QUOTED.finditer(text)}
        for q in quoted:
            hit |= names.named(q, test)
        if names.dropped:
            folders = {posixpath.basename(q.rstrip("/")) for q in quoted}
            hit |= {p for q, ps in names.dropped.items() if "*" not in q for p in ps if posixpath.basename(posixpath.dirname(p)) in folders}
            if dropped is not None:
                dropped.update({(test, q): ps - hit for q, ps in names.dropped.items() if ps - hit})
            names.dropped = {}
        if modules:
            lines = {l for l in text.splitlines() if re.match(r"\s*(?:from|import|use)\s", l)}
            hit |= {p for p in modules if any(imports_module(l, p) for l in lines)}
            if tracked is not None:
                hit |= found.keys() & relative_modules(text, test)
        for p in hit - {test}:
            found[p].add(test)
    return found


IMPORT = re.compile(r"""(?:\bfrom|\bimport|\brequire)\s*\(?\s*(["'])([^"'\n]+)\1""")


def importers(paths: list[str], revision: str, tracked: set[str]) -> dict[str, set[str]]:
    """For each path, the files that import it themselves."""
    found: dict[str, set[str]] = {p: set() for p in paths}
    if not paths:
        return found
    names, modules = Names(paths, tracked), [p for p in paths if p.endswith((".py", ".php"))]
    sources = sorted(f for f in tracked if TRACED.search(f) or f.endswith((".css", ".scss", ".sass", ".less", ".py", ".php")))
    for file, text in contents(revision, sources).items():
        hit: set[str] = set()
        for m in IMPORT.finditer(text):
            hit |= names.named(m.group(2), file)
        if modules and file.endswith((".py", ".php")):
            hit |= {p for p in modules if any(imports_module(l, p) for l in text.splitlines())} | found.keys() & relative_modules(text, file)
        hit |= found.keys() & stylesheets(text, file)
        for p in hit - {file}:
            found[p].add(file)
    return found


def folder_of(conf: dict, path: str) -> str | None:
    """The outermost folder holding the path that a folder: line names."""
    globs = [g for a in conf["areas"].values() for g in a["folders"]]
    parts = path.split("/")[:-1]
    return next((f for f in ("/".join(parts[:n]) for n in range(1, len(parts) + 1)) if matches(globs, f)), None)


def mapped_tests(conf: dict, owners: dict[str, set[str]], revision: str, tracked: set[str], test_files: set[str]) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """For each changed path (with the areas that own it) the tests ci/test-scope.conf ties to it: all in the folder its
    folder: line names, its areas' test: files, those named after it and, for a file on the [list-alone] list, the same
    folder and name rules for each file that imports it. Second answer: the unit tests of the folder: line's folder. That
    line alone says that a file's tests are kept there; a test of the same name or an area's test: line does not."""
    alone = conf["list-alone"] is not None
    units = {f for f in test_files if not is_browser(conf, f)}

    def beside(path: str) -> set[str]:
        folder = folder_of(conf, path)
        return {f for f in test_files if folder and f.startswith(folder + "/") or named_after(f, path) and (alone or f in units)}

    of_area = {name: {f for f in tracked if matches(a["tests"], f)} for name, a in conf["areas"].items() if a["tests"]}
    near = {p: beside(p) for p in owners}
    out = {p: near[p].union(*(of_area.get(o, ()) for o in by)) for p, by in owners.items()}
    for p, users in importers([p for p in owners if matches(conf["list-alone"] or [], p)], revision, tracked).items():
        for user in users:
            out[p] |= {user} if user in test_files else beside(user)
    return out, {p: near[p] & units if folder_of(conf, p) else set() for p in owners}


def set_apart(conf: dict, read: dict[str, set[str]], mapped: dict[str, set[str]], own: dict[str, set[str]], here: set[str]) -> dict[str, set[str]]:
    """With [list-alone]: for each code file with tests in its folder: folder, the other tests that import or name it, taken out of
    read. Many tests import a much-used component to test something else; the output names those that do not run."""
    if conf["list-alone"] is None:
        return {}
    apart = {p: read[p] - mapped[p] for p in read if own.get(p) and p in here and TRACED.search(p)}
    for p in apart:
        read[p] = read[p] & mapped[p]
    return apart


def apart_notes(apart: dict[str, set[str]], chosen: set[str]) -> list[str]:
    return [f"{p} has tests in its own folder; NOT RUN, though they import or name it: {', '.join(left)}" for p, by in sorted(apart.items()) if (left := sorted(by - chosen))]


def is_tested(conf: dict, path: str, by: set[str], specs: set[str], folders: set[str]) -> bool:
    """Is one of these tests the path's? With [list-alone] a browser spec is none for a code file outside the browser
    tests' own folders: it shows a page, and nobody checked that the page reaches this file."""
    code = conf["list-alone"] is not None and TRACED.search(path) and not any(path.startswith(d + "/") for d in folders)
    return bool(by - specs if code else by)


def dropped_notes(dropped: dict[tuple[str, str], set[str]], chosen: set[str]) -> list[str]:
    return [f"not counted as a reader: {test} writes '{q}', which could be {', '.join(sorted(ps)[:3])}{f' and {len(ps) - 3} more' if ps[3:] else ''}"
            + ("; it runs anyway" if test in chosen else "; it does NOT run: write the path from the root in it, or give the file's area a test: line")
            for (test, q), ps in sorted((k, sorted(v)) for k, v in dropped.items())]


def packaged_notes(paths: list[str]) -> list[str]:
    return [f"left to the Go or Rust package selector, which [list-alone] does not change: {', '.join(paths)}"] if paths else []


def browser_folders(specs: set[str], tracked: set[str], alone: bool) -> set[str]:
    """The folders of browser tests: those under e2e or playwright and, with [list-alone], those holding more specs than
    other files."""
    files, tests = (Counter(posixpath.dirname(f) for f in fs) for fs in (tracked, specs))
    return {d for d, n in tests.items() if d and (BROWSER_FOLDER.search(d + "/") or alone and 2 * n > files[d])}


def short_list_stands_in(conf: dict, read: dict[str, set[str]], specs: set[str], folders: set[str]) -> dict[str, set[str]]:
    """With [list-alone]: the browser specs taken out of read for each helper they share (code in a folder of browser tests
    that [list-alone] does not name). Most specs import such a helper, so its importers are nearly the whole suite."""
    if conf["list-alone"] is None:
        return {}
    helpers = {p for p in read if TRACED.search(p) and p not in specs and any(p.startswith(d + "/") for d in folders) and not matches(conf["list-alone"], p)}
    out = {p: read[p] & specs for p in helpers}
    for p in helpers:
        read[p] = read[p] - specs
    return out


def helper_notes(stood: dict[str, set[str]], chosen: set[str], what: str = "the [short-list]") -> list[str]:
    return [f"{p} is shared by the browser tests and [list-alone] does not name it: {what} stands in for the {len(by)} that import it"
            + (f"; NOT RUN: {', '.join(left[:3])}{f' and {len(left) - 3} more' if left[3:] else ''}" if (left := sorted(by - chosen)) else "")
            for p, by in sorted(stood.items())]


def nearest_areas(directories: dict[str, set[str]], path: str) -> set[str]:
    directory = path.rpartition("/")[0]
    while directory:
        if directory in directories:
            return directories[directory]
        directory = directory.rpartition("/")[0]
    return set()


def numbered_lines(patch: str) -> list[tuple[str, int, str]]:
    """The removed ("-", base line number) and added ("+", head line number) lines of a unified diff, read by
    hunk: a line '++i' is content."""
    out, in_hunk, old, new = [], False, 0, 0
    for l in patch.split("\n"):
        if l.startswith("diff --git"):
            in_hunk = False
            continue
        if l.startswith("@@"):
            m = re.match(r"@@ -(\d+)(?:,\d+)? \+(\d+)", l)
            old, new = (int(m.group(1)), int(m.group(2))) if m else (0, 0)
            in_hunk = True
            continue
        if in_hunk and l[:1] == "-":
            out.append(("-", old, l[1:])); old += 1
        elif in_hunk and l[:1] == "+":
            out.append(("+", new, l[1:])); new += 1
        elif in_hunk and l[:1] == " ":
            old += 1; new += 1
    return out


def changed_lines(patch: str) -> list[str]:
    """The added and removed lines of a unified diff."""
    return [text for _, _, text in numbered_lines(patch)]


def blob(revision: str, path: str) -> str | None:
    try:
        return git("cat-file", "blob", f"{revision}:{path}")
    except subprocess.CalledProcessError:
        return None


def region_view(sections: dict, path: str, lines: list[str]) -> tuple[list, set[int], set[int], bool]:
    """One version of a region-mapped file: each (section, region, span); the structure lines (every function's
    header, opening and closing line, and every line at the job indent, mapped or not); the lines the "rest"
    sections may take (strictly inside the body of a bounded function or job no region names); and whether
    every named region has a span in it."""
    spans = [(name, r, r.span(lines)) for name, a in sections.items() for r in a["regions"]
             if r.path == path and r.kind != "rest"]
    named = {(r.kind, r.name) for _, r, _ in spans}
    kinds = {r.kind for _, r, _ in spans}
    edges, bodies = set(), set()
    if "fn" in kinds:
        funcs = shell_functions(lines)
        for name, first, opened, last in shell_structure(lines):
            edges |= {first, opened} | ({last} if last else set())
            if funcs.get(name) and ("fn", name) not in named:
                bodies |= set(range(opened + 1, last))
    if "job" in kinds:
        jobs, at_indent = workflow_structure(lines)
        edges |= at_indent
        found = workflow_jobs(lines)
        for name, first, last in jobs:
            if found.get(name) and ("job", name) not in named:
                bodies |= set(range(first + 1, last + 1)) - at_indent
    return spans, edges, bodies, all(sp for _, _, sp in spans)


def word(name: str) -> re.Pattern:
    """A function or job name read as a word: not part of a longer name. A parameter default before it, with
    or without the colon (${X:-name}, ${X-name}, and the =, + and ? forms), still leaves it a word."""
    return re.compile(rf"(?:\$\{{[!#]?(?:[A-Za-z_]\w*|\d+|[@*#?$!-])(?:\[[^\]]*\])?:?[-=+?]|(?<=:[-=+?])|(?<![\w:.-])){re.escape(name)}(?![\w:.-])")


def defines(name: str) -> re.Pattern:
    """A shell definition of the function: "name()" or "function name"."""
    return re.compile(rf"function\s+{re.escape(name)}(?![\w:.-])|(?<![\w:.-]){re.escape(name)}\s*\(\s*\)")


TOP = ("top", "the file's top level")   # the part standing for a shell file's top-level code
CASE_OPEN = re.compile(r"(?:^|[\s;&|(])case\s+\S+\s+in(?=[\s;]|$)")
CASE_CLOSE = re.compile(r"(?:^|[\s;&|)])esac(?=[\s;&|)]|$)")


POSITIONAL = r"""["']?\$\{?[1-9@*]"""   # an argument: $1, "${1:-help}", "$@"


def argument_subject(lines: list[str]) -> re.Pattern:
    """What a case header holds when the case is on an argument: a positional ($1, "${1:-help}"), or a variable
    these lines set from one (cmd="${1:-help}") and from nothing else (ENV=dev, then ENV="$2" under a flag, has a
    value with no argument given)."""
    code = "\n".join(l for l in lines if not l.lstrip().startswith("#"))
    names = set(re.findall(rf"(?<![\w$])([A-Za-z_]\w*)={POSITIONAL}", code))
    names = {a for a in names if not re.search(rf"(?<![\w$]){a}\+?=(?!{POSITIONAL})", code)}
    return re.compile("|".join([POSITIONAL] + [rf"\$\{{?{a}\b" for a in sorted(names)]))


def top_level_code(lines: list[str], spans: list[tuple[int, int]], subject: re.Pattern) -> list[str]:
    """The code of a shell file's top level, which runs on every invocation: each line outside the given function
    spans, before its # comment. Left out: the lines of a case ... esac whose header matches subject (a
    case on an argument, see argument_subject) after its opening line, up to its closing esac (a changed arm line
    already counts as an edit to the function it names; what follows that esac on its line, "esac; fa", is kept;
    the arms of a case on anything else, "$ENV" or "$(uname)", can run on every invocation), the body of a here-doc whose delimiter
    is quoted (<<'EOF' is text), and a line of an unquoted here-doc holding no $( or ` (text unless it runs a
    command). A string running over a line end is read as code: when unsure, run more."""
    inside = {n for a, b in spans for n in range(a, b + 1)}
    out: list[str] = []
    docs: list[tuple[str, bool, bool]] = []
    q: str | None = None
    depth = 0
    for n, l in enumerate(lines, 1):
        if n in inside:
            continue
        if docs:
            term, tabs, quoted = docs[0]
            if doc_ends(l, term, tabs):
                docs.pop(0)
            elif not quoted and not depth and ("$(" in l or "`" in l):
                out.append(l)
            continue
        was = q
        q, opened, _, code = scan(l, q)
        docs.extend(opened)
        # strings blanked to one word of their own length, so a match's offset is the code's
        plain = re.sub(r"""'[^']*'|"(?:[^"\\]|\\.)*\"""", lambda m: '"' + "_" * (len(m.group()) - 2) + '"', code) if was is None else ""
        if q is not None:   # a string left open: a case in it (x="$(case $1 in) closes in it too, unseen
            plain = re.sub(r"""("_*")|["'].*""", lambda m: m.group(1) or "", plain)
        if not depth:
            out.append(code)
        cut = depth > 0
        for at, step in sorted([(m.end(), 1) for m in CASE_OPEN.finditer(plain)
                                if subject.search(code[m.start():m.end()])] + [(m.end(), -1) for m in CASE_CLOSE.finditer(plain)]):
            depth = max(0, depth + step)
            if cut and not depth:
                out.append(code[at:])   # "esac; fa": what follows the closing esac runs at the top level
                cut = False
    return out


NEEDS_KEY = re.compile(r"( *)needs\s*:(.*)")
NEEDS_EXPR = re.compile(r"\bneeds\.([A-Za-z_][\w-]*)")
ANCHOR = re.compile(r"(?:^|[\s\[,{])([&*])([^\s,\[\]{}]+)")


def yaml_anchors(lines: list[str]) -> list[tuple[int, int, str, list[int]]]:
    """Every YAML anchor, in reading order: (first, last line of the anchored node, its name, the lines of the
    aliases that resolve to it). The node runs from the anchor's line to the line before the next code line indented no deeper
    (a key's whole block, or one line for a scalar or a flow collection); a key whose anchor ends its line
    ("steps: &x") also takes an indentless sequence after it ("- " lines at the key's own indent). An alias
    resolves to the latest anchor of its name read before it."""
    out: list[tuple[int, int, str, list[int]]] = []
    latest: dict[str, int] = {}
    for i, l in enumerate(lines, 1):
        if l.lstrip().startswith("#"):
            continue
        for m in ANCHOR.finditer(l):
            if m.group(1) == "*":
                if m.group(2) in latest:
                    out[latest[m.group(2)]][3].append(i)
                continue
            width, end = len(l) - len(l.lstrip(" ")), i
            seq = not l[m.end():].split("#", 1)[0].strip() and l[:m.start(1)].rstrip().endswith(":")
            for j in range(i, len(lines)):
                nxt = lines[j]
                w = len(nxt) - len(nxt.lstrip(" "))
                if nxt.strip() and not nxt.lstrip().startswith("#") and (
                        w < width or w == width and not (seq and re.match(r"-(\s|$)", nxt.lstrip()))):
                    break
                end = j + 1
            latest[m.group(2)] = len(out)
            out.append((i, end, m.group(2), []))
    return out


def region_links(lines: list[str], kinds: set[str]) -> dict:
    """What a change in one version of a region-mapped file reaches beyond its own lines:
      parts    each function or job -> its lines (first, last) and whether it is bounded with confidence (an
               unbounded or twice-defined function spans to the next function's header, its sections unknown);
      deps     each part -> the parts it reaches: a function the body names as a word (a call), a function the
               body defines (a nested "name() {" replaces it when the body runs, so it reaches its definer), a
               job its needs: (or a needs.<id> expression) names; and TOP, the file's top level, reaches each
               function a top-level line names outside a case on an argument (see top_level_code): it runs on every
               invocation, so an edit to such a function, or to one it reaches, selects every section naming
               the file; a dispatcher (main "$@") does not reach a function only the arms of its case on an argument name;
      shape    the functions in order with their bounded state, and the job ids in order: when the two versions
               differ, an edit changed the file's structure (a here-doc swallowing a function, say);
      anchors  each YAML anchor's node and the lines of its aliases."""
    parts: dict[tuple[str, str], list] = {}
    deps: dict[tuple[str, str], set] = {}
    shape: list = []
    anchors: list = []
    if "fn" in kinds:
        structure, funcs = shell_structure(lines), shell_functions(lines)
        shape.append(tuple((name, last is not None) for name, _, _, last in structure))
        for k, (name, first, _, last) in enumerate(structure):
            sure = funcs.get(name) is not None
            end = last if sure else (structure[k + 1][1] - 1 if k + 1 < len(structure) else len(lines))
            p = parts.setdefault(("fn", name), [[], sure])
            p[0].append((first, end))
        for (kind, name), (spans, _) in parts.items():
            body = "\n".join(l for a, b in spans for l in lines[a - 1:b])
            for (_, other) in list(parts):
                if other == name:
                    continue
                if word(other).search(body):
                    deps.setdefault(("fn", name), set()).add(("fn", other))
                if defines(other).search(body):
                    deps.setdefault(("fn", other), set()).add(("fn", name))
        spanned = [sp for spans, _ in parts.values() for sp in spans]
        held = {n for a, b in spanned for n in range(a, b + 1)}
        # a function's own x=$1 says nothing of the top level's x
        top_subject = argument_subject([l for n, l in enumerate(lines, 1) if n not in held])
        top = "\n".join(top_level_code(lines, spanned, top_subject))
        for (_, name) in list(parts):
            if word(name).search(top):
                deps.setdefault(TOP, set()).add(("fn", name))
        # a dispatcher: a function the top level hands its arguments, holding a case on one of them (main() {
        # case "$1" in ... esac; } with main "$@"), is a top-level case one call away. A function only its arms
        # name runs for that arm's command, not on every invocation (a changed arm line counts as an edit to it),
        # so the dispatcher does not reach it. Its calls outside the case still do, and so do the arms of a case
        # on anything else ("$(uname)"), or of a function called with no argument or a fixed one: those can run
        # on every invocation. Only for a bounded dispatcher nothing else names or defines, and for an arm
        # function that does not redefine the dispatcher.
        for d in sorted(deps.get(TOP, set())):
            spans, sure = parts[d]
            if not sure or len(spans) != 1 or any(d in dsts for src, dsts in deps.items() if src not in (TOP, d)):
                continue
            handed = re.compile(rf"(?<![\w:.-]){re.escape(d[1])}[ \t]+{POSITIONAL}")
            if len(handed.findall(top)) != len(word(d[1]).findall(top)):
                continue
            body = lines[spans[0][0] - 1:spans[0][1]]
            subject = argument_subject(body)
            if not any(subject.search(m.group()) for l in body for m in CASE_OPEN.finditer(l)):
                continue
            outside = "\n".join(top_level_code(body, [], subject))
            for o in sorted(deps.get(d, set())):
                arm_body = "\n".join(l for a, b in parts[o][0] for l in lines[a - 1:b])
                if not word(o[1]).search(outside) and not defines(d[1]).search(arm_body):
                    deps[d].discard(o)
    if "job" in kinds:
        jobs, _ = workflow_structure(lines)
        found = workflow_jobs(lines)
        shape.append(tuple(name for name, _, _ in jobs))
        for name, first, last in jobs:
            p = parts.setdefault(("job", name), [[], found.get(name) is not None])
            p[0].append((first, last))
        ids = {name for name, _, _ in jobs}
        for name, first, last in jobs:
            block, needs, at = lines[first:last], set(), None
            for l in block:
                if at is not None:
                    if l.strip() and not l.lstrip().startswith("#") and len(l) - len(l.lstrip(" ")) <= at:
                        at = None
                    else:
                        needs.update(re.findall(r"[A-Za-z_][\w-]*", l.split("#", 1)[0]))
                        continue
                m = NEEDS_KEY.fullmatch(l.rstrip())
                if m:
                    needs.update(re.findall(r"[A-Za-z_][\w-]*", m.group(2).split("#", 1)[0]))
                    at = len(m.group(1))
                needs.update(NEEDS_EXPR.findall(l))
            for other in (needs & ids) - {name}:
                deps.setdefault(("job", name), set()).add(("job", other))
        anchors = yaml_anchors(lines)
    return {"parts": parts, "deps": deps, "shape": tuple(shape), "anchors": anchors}


def holder(links: dict, n: int) -> tuple[str, str] | None:
    """The function or job whose lines hold line n, if any."""
    return next((p for p, (spans, _) in links["parts"].items() if any(a <= n <= b for a, b in spans)), None)


def line_sections(view: tuple, n: int, rest: set[str], naming: set[str]) -> tuple[set[str], str]:
    """The sections a change on line n of this version selects, and how: the regions holding it; else the "rest"
    sections, for a line strictly inside the body of an unmapped function or job when every region is bounded;
    else (a function's header, opening or closing line, any line at the job indent, a top-level line, or a line
    no region can place) every section naming the file. When unsure, run more."""
    spans, edges, bodies, bounded = view
    if n in edges:
        return naming, "opens or closes a function or job"
    inside = {name for name, _, sp in spans if sp and sp[0] <= n <= sp[1]}
    if inside:
        return inside, "inside"
    if rest and bounded and n in bodies:
        return rest, "rest"
    return naming, "is outside every region and every unmapped body"


def region_hits(sections: dict, path: str, mb: str, head: str, local: bool) -> tuple[set[str], str]:
    """The sections a change to a region-mapped file selects, and why (see CONFIG -> Regions)."""
    naming = path_owners(sections, path)
    rest = {name for name, a in sections.items() for r in a["regions"] if r.path == path and r.kind == "rest"}
    if local:
        p = Path(path)
        new = p.read_bytes().decode("utf-8", "replace") if p.is_file() and not p.is_symlink() else None
    else:
        new = blob(head, path)
    old = blob(mb, path)
    if old is None or new is None:
        return naming, f"{path} {'added' if old is None else 'removed'}: every section naming it"
    diff = ["--literal-pathspecs", "diff", "--no-renames", "--unified=0", mb] + ([] if local else [head])
    patch = git(*diff, "--", path)
    changed = numbered_lines(patch)
    if not changed:
        return naming, f"{path}: a change with no text lines (a mode change or a binary file): every section naming it"
    if re.search(r"(?m)^(?:old|new) mode ", patch):
        return naming, f"{path}: its mode changed: every section naming it"
    texts = {"-": lines_of(old), "+": lines_of(new)}
    views = {side: region_view(sections, path, lines) for side, lines in texts.items()}
    kinds = {r.kind for a in sections.values() for r in a["regions"] if r.path == path} - {"rest"}
    links = {side: region_links(lines, kinds) for side, lines in texts.items()}
    if links["-"]["shape"] != links["+"]["shape"]:
        return naming, (f"{path}: its {' and '.join('functions' if k == 'fn' else 'jobs' for k in sorted(kinds))} differ "
                        "between base and head (one added, removed, renamed, swallowed or no longer bounded): every section naming it")
    bounded = views["-"][3] and views["+"][3]
    hit, rested, touched, own = set(), False, set(), set()
    for side, n, text in changed:
        got, how = line_sections(views[side], n, rest, naming)
        if how not in ("inside", "rest"):
            return naming, f"{path}: {'base' if side == '-' else 'head'} line {n} {how}: every section naming it"
        hit |= got
        rested |= how == "rest"
        found = links[side]
        own |= {holder(found, n)} - {None}   # its sections are the line's own, already in hit
        # a changed call counts as an edit to the function it calls ("a) fa" made "a) fb" changes what fa's and fb's
        # jobs run through this line)
        touched |= {p for p in found["parts"] if p[0] == "fn" and word(p[1]).search(text)}
        # an edit inside an anchored node is an edit to every alias of it, and to the anchors holding those
        todo, seen = [n], set()
        while todo:
            at = todo.pop()
            for first, last, _, aliases in found["anchors"]:
                if first <= at <= last:
                    for m in set(aliases) - seen:
                        seen.add(m)
                        todo.append(m)
        for m in sorted(seen):
            owner = holder(found, m)
            if owner:
                touched.add(owner)
                continue
            got, how = line_sections(views[side], m, rest, naming)
            if how not in ("inside", "rest"):
                return naming, (f"{path}: {'base' if side == '-' else 'head'} line {n} is in a YAML anchor whose alias on line {m} "
                                f"{how}: every section naming it")
            hit |= got
    # an edit to a function or job also runs every function or job that reaches it, through calls, nested
    # definitions, needs: and top-level calls, on either version (rest stands for every unmapped one, the top
    # level for every section naming the file)
    reached_by: dict = {}
    for found in links.values():
        for src, dsts in found["deps"].items():
            for d in dsts:
                reached_by.setdefault(d, set()).add(src)
    closure, todo = touched | own, list(touched | own)
    while todo:
        for src in reached_by.get(todo.pop(), ()):
            if src not in closure:
                closure.add(src)
                todo.append(src)
    callers = closure - touched - own
    for p in sorted(closure - own):
        if p == TOP:   # the top level runs on every invocation
            hit |= naming
            continue
        mapped = {name for name, a in sections.items() for r in a["regions"] if r.path == path and (r.kind, r.name) == p}
        sure = all(found["parts"].get(p, [[], True])[1] for found in links.values())
        hit |= mapped if mapped and sure else rest if rest and bounded and sure else naming
    via = f" and what reaches them ({', '.join(sorted(n for _, n in callers))})" if callers else ""
    return hit, f"{path}: changed regions{' and the rest of the file' if rested else ''}{via} select {', '.join(sorted(hit))}"


def e2e_depth_reason(conf: dict, files: set[str], revision: str, local: bool, untracked: set[str]) -> str | None:
    for path in sorted(files):
        if matches(conf["e2e-in-depth"], path):
            return f"{path} is on the e2e-in-depth list"
    if not files or not conf["content"]:
        return None
    paths = ["--", *sorted(files)]
    diff = ["--literal-pathspecs", "diff", "--no-renames", "--unified=0"]
    lines = changed_lines(git(*diff, revision, *paths))
    if local:
        lines += changed_lines(git(*diff, "HEAD", *paths))
        for path in sorted(files & untracked):
            p = Path(path)
            try:
                if p.is_file() and not p.is_symlink():
                    lines += p.read_bytes().decode("utf-8", "replace").splitlines()
            except OSError:
                continue
    for rx in conf["content"]:
        if any(rx.search(line) for line in lines):
            return f"a changed line matches e2e-in-depth content /{rx.pattern[:40]}/"
    return None


def reaches_nothing(conf: dict, path: str, head: str) -> bool:
    """Is a changed file a record, or a leaf test, that no other file names? What cannot be placed is not."""
    areas = conf["areas"]
    owners = path_owners(areas, path)
    test = bool(TEST_FILE.search(path))
    if path in RULE_FILES or FLOW_FILE.match(path) or TICKET_PLAN.match(path) or path_owners(conf["self-tests"], path):   # a self-test's job reads it
        return False
    if test:
        holders = {n for n, a in areas.items() if matches(a["e2e"], path)} or glob_owners(areas, path)
        if not LEAF.search(path) or blob(head, path) is None or not any(areas[n]["jobs"] for n in holders):
            return False
    elif owners:   # by an area that runs nothing
        if not RECORD.match(path) or any(areas[n].get(k) for n in owners for k in ("jobs", "e2e", "tests", "folders")):
            return False
    elif not matches(conf["ignore"], path):
        return False
    name = path.rpartition("/")[2]
    papers = [f":(top,exclude){p}" for p in ("*.md", "plan", ".sdlc", ".beads", "ci/test-scope.conf")]
    return subprocess.run(["git", "grep", "-qwF", "-e", name.rpartition(".")[0] if test else name, head, "--", ":(top)", *papers,
                           f":(top,exclude,literal){path}"], capture_output=True).returncode == 1


def stands_on(conf: dict, base: str, head: str) -> tuple[str, list[str]] | None:
    """(the green run, the files changed since) when they are records and leaf tests alone; None for the first push and for any
    other change; ScopeError where such a push is tested whole all the same."""
    ref, api = os.environ.get("GITHUB_REF", ""), os.environ.get("GITHUB_API_URL", "").rstrip("/")
    pull = re.fullmatch(r"refs/pull/([0-9]+)/head", ref)
    if not pull or not api.endswith("/api/v1"):
        return None
    url = f"{api}/repos/{os.environ['GITHUB_REPOSITORY']}/actions/runs"
    flow = forge_says(f"{url}/{int(os.environ['GITHUB_RUN_ID'])}", "this workflow")["workflow_id"]

    def runs(**ask) -> list[dict]:   # the answer is checked, not the filter trusted
        got = forge_says(f"{url}?" + urllib.parse.urlencode({**ask, "workflow_id": flow, "page": 1, "limit": 50}), flow, "workflow_runs")
        return sorted((r for r in got if r["workflow_id"] == flow), key=lambda r: -r["id"])

    here, later, green = git("rev-parse", f"{head}^{{commit}}").strip(), [], None
    for r in runs(ref=ref):
        if r["trigger_event"] == "pull_request" and r["prettyref"] == f"#{pull[1]}":
            if r["status"] == "success" and r["commit_sha"] != here:
                green = r
                break
            later.append(r)
    if not green:
        return None
    sha = green["commit_sha"]
    said = f"run {green['id']} at {sha}"
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or not holds(sha, head):
        raise ScopeError(f"the green {said} is not in this head's history")
    changed = names("diff", "--no-renames", "--name-only", "-z", sha, head)
    if not all(reaches_nothing(conf, p, head) for p in changed):
        return None
    then = json.loads(green["event_payload"])["pull_request"]["base"]["sha"]
    if git("merge-base", "--all", then, sha) != git("merge-base", "--all", base, head):
        raise ScopeError(f"the green {said} was compared with another merge base")
    for r in later + [green] + [r for r in runs(head_sha=sha) if r["commit_sha"] == sha and r["id"] != green["id"]]:
        jobs = forge_says(f"{url}/{r['id']}/jobs", flow)
        if r["status"] not in NOT_RED or not jobs or any(j["status"] == "failure" or j["attempt"] != 1 for j in jobs):
            raise ScopeError(f"run {r['id']} at {r['commit_sha'][:12]} has a failed job or was run again")
    return said, changed


def decide(conf: dict, event: str, base: str | None, head: str, labels: set[str], ref: str = "", cases: list[str] = [], word: str = "") -> dict:
    areas, selftests = conf["areas"], conf["self-tests"]
    sections = areas | selftests
    legacy_paths = conf["legacy-paths"]
    alone = conf["list-alone"] is not None
    res = {"full": False, "e2e": "quick", "since": "", "graph": "off" if alone else "on", "areas": dict.fromkeys(sections, False),
           "changed": False, "tests": [], "e2e_specs": [], "stands_on": "", "skip": [], "reasons": [],
           "diagnostics": [LEGACY_WARNING] if legacy_paths is not None else []}

    def everything(why: str) -> dict:
        res.update(full=True, e2e="in-depth", since="", e2e_specs=[], changed=True)
        res["areas"] = dict.fromkeys(res["areas"], True)
        res["reasons"].append(why)
        return res

    if event in FULL_EVENTS:
        return everything(f"event {event}: everything runs")
    if ref.startswith("refs/tags/"):
        raise ScopeError(f"{ref} is a tag: what a release tests is `test-scope.py release`'s to say, never this workflow's")
    if word:
        return everything(f"everything runs, on the maintainer's word: {owner_word(word, '--test-all (the input test_all) is given')}")
    if event not in DIFF_EVENTS:
        raise ScopeError(f"event {event} has no supported diff: use pull_request for PR tests")
    if not base:
        raise ScopeError("no base to diff against: pass --base with the pull request base or origin/<default>")
    mb = git("merge-base", base, head).strip()
    revision = f"{mb}..{head}"
    log = git("log", "--format=%B", revision)
    if event == "pull_request" and not log:
        raise ScopeError("no PR commits after the merge base: check out the pull request head or merge commit")
    if event == "workflow_dispatch":
        log = ""   # its inputs say what runs; the messages of a whole sprint are other changes' words
    trailers = []
    for m in re.finditer(r"(?im)^test-scope:[ \t]*(.+)$", log):
        trailers += re.split(r"[\s,]+", m.group(1).strip().lower())
    words = commits_test_all(log)
    if words:
        return everything(f"everything runs, on the maintainer's word: {words}")
    if "full" in trailers or LABEL_FULL in labels:
        raise ScopeError(f"{'the label ' + LABEL_FULL if LABEL_FULL in labels else 'a commit line Test-Scope: full'} asks for a whole run, and no commit message "
                         "carries the maintainer's words for it. Take it off, or, when the maintainer asked, add a commit whose message has the line "
                         "Test-All: <the maintainer's words>, <YYYY-MM-DD>: a record of those words, which this script does not verify")

    files = set(names("diff", "--no-renames", "--name-only", "-z", revision))
    local = event == "local" and head == "HEAD"
    untracked = set()
    if local:
        untracked = set(names("ls-files", "--others", "--exclude-standard", "-z"))
        files.update(names("diff", "--no-renames", "--name-only", "-z", "HEAD"))
        files.update(untracked)

    if event == "pull_request" and not trailers and LABEL_DEPTH not in labels and not e2e_depth_reason(conf, files, revision, False, set()):
        try:
            if green := stands_on(conf, base, head):
                res["stands_on"], res["graph"] = green[0], "off"
                cases = [p for p in green[1] if TEST_FILE.search(p)]
                files = set(green[1]) - set(cases)
                res["reasons"].append(f"stands on {green[0]}: since then only records and leaf tests changed, and these tests alone run")
        except ScopeError as e:
            res["reasons"].append(f"the whole pull request is tested: {e}")
        except (subprocess.CalledProcessError, KeyError, TypeError, ValueError, AttributeError) as e:
            res["reasons"].append(f"the whole pull request is tested: its earlier runs could not be read ({type(e).__name__})")
    if event == "workflow_dispatch" and not files and not cases:
        raise ScopeError(f"nothing changed since {base} and no case is named, so this dispatch would test nothing: give its inputs base "
                         "(the commit to compare with) or cases (test files). Everything runs only on the maintainer's word (test_all)")
    directories = {}
    for name, a in areas.items():
        for g in a["globs"]:
            for directory in g.directories:
                directories.setdefault(directory, set()).add(name)
    legacy_areas = {name for name, a in areas.items() if a["jobs"]}
    untraced_globs = [Glob(g) for g in UNTRACED_GLOBS]
    region_paths = {r.path for a in sections.values() for r in a["regions"]}
    browser_files, owned, shared, search, region_why, unmapped = set(), {}, [], [], [], []
    for path in sorted(files):
        owners = glob_owners(areas, path) | unit_areas(conf, path)
        selftest_owners = glob_owners(selftests, path)
        untraced = matches(untraced_globs, path) or matches(conf["every-page"], path)
        if path in region_paths:
            hit, why = region_hits(sections, path, mb, head, local)
            owners |= hit & areas.keys()
            selftest_owners |= hit & selftests.keys()
            region_why.append(why)
        elif not owners and not selftest_owners:
            if matches(conf["ignore"], path):
                continue
            owners = nearest_areas(directories, path)
            if not owners and matches(legacy_paths or [], path):
                owners, untraced = legacy_areas, True
            if not owners:
                res["diagnostics"].append(f"unmapped: {path}")
                if alone and not TEST_FILE.search(path) and not uncounted(conf, path, mb, head):
                    unmapped.append(path)   # as on a release: the tests that read it, and the short list
        if alone and uncounted(conf, path, mb, head):   # as on a release: its area's jobs run, and no test for it
            res["areas"].update(dict.fromkeys(owners | selftest_owners, True))
            res["changed"] = True
            continue
        if owners and untraced:
            shared.append(path)
        elif owners:
            search.append(path)
        res["changed"] = True
        if owners:
            owned[path] = owners
        for name in owners | selftest_owners:
            res["areas"][name] = True
        if any(areas[name]["e2e"] for name in owners):
            browser_files.add(path)

    res["since"] = mb
    res["reasons"].append(f"{len(files)} changed file(s) since {mb[:10]}")
    res["reasons"] += region_why
    tracked = set(names("ls-tree", "-r", "--name-only", "-z", head)) | untracked
    short_tests = set()
    test_files = {f for f in tracked if TEST_FILE.search(f)}
    from_diff = {name for name, v in res["areas"].items() if v}   # a case brings itself, not its area's other specs
    for case in cases:
        if case not in tracked or not is_browser(conf, case) and case not in test_files:
            raise ScopeError(f"the case {case} is no test file of this commit: name each planned case's file as git has it")
        if stop := unrun(conf, {case}):
            raise ScopeError(stop[0])
        owners = ({n for n, a in areas.items() if matches(a["e2e"], case)} or unit_areas(conf, case) or glob_owners(areas, case)
                  or nearest_areas(directories, case) or not is_browser(conf, case) and test_line_areas(conf, case))
        if not owners:
            raise ScopeError(f"no [area] of ci/test-scope.conf names the case {case}, so no job would run it: add it to the area's {'e2e' if is_browser(conf, case) else 'test'}: line or globs")
        res["changed"] = True
        res["areas"].update(dict.fromkeys(owners, True))
    all_specs = {f for f in tracked if is_browser(conf, f)}
    spec_of = {p: m.group(1) if (m := SNAPSHOT.match(p)) else p for p in files}   # a snapshot is part of its spec
    edited = {spec for p, spec in spec_of.items() if glob_owners(areas, spec) or not matches(conf["ignore"], spec)} & all_specs
    browser_jobs = set(conf["depth-jobs"]).union(*(a["jobs"] for a in areas.values() if a["e2e"]))   # no other job runs a browser test
    for spec in sorted(edited):
        res["changed"] = True   # by its snapshot, which [ignore] may match
        holders = {n for n, a in areas.items() if matches(a["e2e"], spec)} or glob_owners(areas, spec) or nearest_areas(directories, spec)
        if not holders:
            raise ScopeError(f"no [area] of ci/test-scope.conf names the browser test {spec}, so no job would run it: add the line \"e2e: {spec}\" to the area it covers")
        if browser_jobs and not any(browser_jobs & set(areas[n]["jobs"]) for n in holders):
            raise ScopeError(f"[area {'], [area '.join(sorted(holders))}] holds the browser test {spec} and has no job of an area with e2e: lines, or of [e2e-in-depth], "
                             f"so no job would run it: add the line \"e2e: {spec}\" to an area whose job: runs the browser tests")
    if cases:
        res["reasons"].append(f"cases asked for: {', '.join(cases)}")
    # what no runner follows from the diff: a file it cannot trace, and one that is no longer there; with [list-alone] all
    shared += unmapped
    gone = sorted(f for f in files if f not in tracked and TEST_FILE.search(f))
    packaged = [p for p in search if alone and p in tracked and PACKAGED.search(p) and p not in test_files]
    search = [p for p in search if p not in test_files and p not in packaged and not (alone and p in gone) and (alone or p not in tracked or not TRACED.search(p))]
    mapped, near = mapped_tests(conf, {p: by for p, by in owned.items() if not TEST_FILE.search(p)}, head, tracked, test_files)
    dropped: dict[tuple[str, str], set[str]] = {}
    read = readers(shared + search, head, sorted(test_files), tracked if alone else None, dropped)
    apart = set_apart(conf, read, mapped, near, tracked)
    folders = browser_folders(all_specs, tracked, alone)
    stood = short_list_stands_in(conf, read, all_specs, folders)
    named = set().union(*read.values(), *mapped.values())
    if alone:
        res["reasons"].append("the tests are this list alone: [list-alone] leaves out the runner's import graph")
        res["reasons"] += packaged_notes(packaged)
        if gone:
            res["diagnostics"].append(f"DELETED or renamed test, it no longer runs under this name: {', '.join(gone)}")
    pictured = {spec for p, spec in spec_of.items() if spec != p and beside_specs(conf, spec)}
    own = {f for f in (files | pictured) & test_files if not matches(conf["ignore"], f) or glob_owners(sections, f) or unit_areas(conf, f)}
    if own & pictured:
        res["changed"] = True   # by its picture, which [ignore] may match
    if shared:
        short_tests = {f for f in tracked if matches(conf["short-test"], f)}
        res["reasons"].append(f"no test selector traces {', '.join(shared[:5])}{' and more' if len(shared) > 5 else ''}: the tests that name it and the [short-list]'s test: files run")
        if not conf["short-e2e"] and not conf["short-test"]:
            res["diagnostics"].append("ci/test-scope.conf has no [short-list], so nothing stands in for what a shared file reaches: add one")
    beside = {t for t in test_files for f in files if named_after(t, f)}
    always = {f for f in tracked if matches(conf["short-always"], f)} if res["changed"] else set()
    res["tests"] = sorted({f for f in named | own | beside | always | set(cases) if not is_browser(conf, f)} | short_tests)
    if LABEL_DEPTH in labels:
        depth = f"label {LABEL_DEPTH}"
    elif "e2e-in-depth" in trailers:
        depth = "commit trailer Test-Scope: e2e-in-depth"
    else:
        # an old config ([always-full]) keeps its in-depth list for every changed file, as before
        depth_files = files if legacy_paths is not None else browser_files
        depth = e2e_depth_reason(conf, depth_files, revision, local, untracked)
    on = [a for a, v in res["areas"].items() if v]
    on_jobs = {j for name in on for j in sections[name]["jobs"]}
    if res["changed"]:
        on_jobs.update(conf["any-change"])
    selected = [name for name in on if name in from_diff and name in areas and not areas[name]["none"]]
    # as on a release: a changed test runs itself, not all that its area's e2e: line names
    by_code = {name for p, by in owned.items() if not TEST_FILE.search(p) and not is_browser(conf, p) for name in by}
    if alone:
        selected = [name for name in selected if name in by_code]
    # the browser specs the change adds or edits and a dispatch's cases, so a pull request waits for its own tests alone;
    # with none added or edited, the [short-list]. An area's e2e: line, and the specs that read or import a changed file, are the release's
    specs = edited | {f for f in cases if f in all_specs}
    helpers = {p for p in shared + search if alone and TRACED.search(p) and any(p.startswith(d + "/") for d in folders)}
    lacking = sorted(helpers | set(unmapped))
    if not edited and (selected or lacking):
        specs |= {f for f in all_specs if matches(conf["short-e2e"], f)}
        if not specs and all_specs:
            res["diagnostics"].append(f"NOT TESTED in a browser: {', '.join([f'[area {n}]' for n in selected] or lacking)}: the change adds or edits no browser test "
                                      "and [short-list] names none: add one of them")
    waits = (named | {f for n in selected if n in by_code for f in all_specs if matches(areas[n]["e2e"], f)}) & all_specs - specs
    if waits:
        of = {n: None for n in selected if any(matches(areas[n]["e2e"], f) for f in waits)}
        rest = [f for f in sorted(waits) if not any(matches(areas[n]["e2e"], f) for n in of)]
        of |= {n: None for f in rest for n in sorted({n for n, a in areas.items() if matches(a["e2e"], f)} or glob_owners(areas, f))}
        res["reasons"].append(f"browser tests left to the release: {len(waits)} file(s){' of ' if of else ''}{', '.join(f'[area {n}]' for n in of)}")
    res["reasons"] += helper_notes(stood, specs, "the change's own browser test" if edited else "the [short-list]")
    units = test_files - all_specs
    res["reasons"].append(f"picked: {percent(len(specs & all_specs), len(all_specs))} of the browser tests, {percent(len(set(res['tests']) & units), len(units))} of the others"
                          + ("" if alone else " before the runner's own"))
    chosen = set(res["tests"]) | specs
    if stops := unrun(conf, chosen):
        raise ScopeError("; ".join(stops))
    res["diagnostics"] += apart_notes(apart, chosen) + dropped_notes(dropped, chosen)
    if alone:
        # a spec that waits for the release tests nothing here
        lost = [p for p in shared + search if not is_tested(conf, p, (read[p] | mapped.get(p, set())) & chosen, all_specs, folders)
                and not is_tested(conf, p, {f for f in specs if any(matches(areas[o]["e2e"], f) for o in owned.get(p, ()))}, all_specs, folders)
                and not stood.get(p, set()) & specs]
        if lost:
            res["diagnostics"].append(f"NOT TESTED by a test of its own: {', '.join(sorted(lost))}")
    for f in sorted((chosen if alone else specs) - always | {f for f in chosen if beside_specs(conf, f)}):   # a test of an area that did not change needs that area's job
        holders = {n for n, a in areas.items() if matches(a["e2e"], f)} or unit_areas(conf, f) or glob_owners(areas, f) or nearest_areas(directories, f)
        if not holders:
            res["diagnostics"].append(f"{f} is picked and no [area] holds it: it runs only in a job that is on anyway")
        elif not holders & set(on):
            on += sorted(holders)
            res["areas"].update(dict.fromkeys(holders, True))
            on_jobs.update(j for name in holders for j in areas[name]["jobs"])
    res["e2e_specs"] = sorted(specs)
    if not specs:
        res["e2e"] = "none"   # an empty list alone reads as every spec
        on_jobs -= set(conf["depth-jobs"])   # browser jobs by definition: with no spec, a skip the gate passes
        if depth:   # asked for, by a label, a trailer or a changed file
            res["reasons"].append(f"{depth}: no browser test is chosen, so there is nothing to deepen")
    elif depth:
        on_jobs.update(conf["depth-jobs"])
        res["e2e"] = "in-depth"
        res["reasons"].append(depth)
    res["skip"] = sorted(filter_jobs(conf) - on_jobs)
    res["reasons"].append(f"areas on: {', '.join(on) or 'none'}; e2e {res['e2e']}; any-change {str(res['changed']).lower()}")
    return res


def none_notes(conf: dict, tracked: list[str]) -> list[str]:
    """An area that says no browser test covers it, yet holds a component or a page: a note, one per area."""
    out = []
    for name, a in conf["areas"].items():
        page = next((f for f in tracked if PAGE_FILE.search(f) and matches(a["globs"], f)), None) if a["none"] else None
        if page:
            out.append(f"[area {name}] says e2e: none ({a['none']}) but holds {page}: a release that changes it runs no browser test")
    return out


def own_version(path: str, data):
    """A parsed manifest or lockfile (version_only names them) without the project's own version, or None when its
    form is not the known one. In a lockfile the project's own entries are the ones not under node_modules (npm) or with no
    source (Cargo)."""
    name = path.rpartition("/")[2]
    if not isinstance(data, dict):
        return None
    own = []
    if name in ("package.json", "composer.json"):
        own = [data]
    elif name in ("package-lock.json", "npm-shrinkwrap.json"):
        packages = data.get("packages")
        if not isinstance(packages, dict):
            return None
        own = [data] + [v for k, v in packages.items() if "node_modules" not in k.split("/")]
    elif name == "pyproject.toml":
        own = [data.get("project"), (data.get("tool") or {}).get("poetry")]
    elif name == "Cargo.toml":
        own = [data.get("package"), (data.get("workspace") or {}).get("package")]
    elif name == "Cargo.lock":
        own = [p for p in data.get("package", []) if "source" not in p]
    for d in own:
        if isinstance(d, dict) and isinstance(d.get("version"), str):
            del d["version"]
    return json.dumps(data, default=str)   # unsorted: the order of "exports" conditions is behaviour


def uncounted(conf: dict, path: str, base: str, head: str) -> str:
    """Why a changed file asks for no test, or nothing."""
    if version_only(path, base, head):
        return "only the project's own version"
    if CHANGELOG.search(path) and not any(g.text.lstrip("/") == path for g in conf["every-page"]):
        return "a changelog"
    return ""


def version_only(path: str, base: str, head: str) -> bool:
    """The file's only change from base to head is the project's own version. False whenever that is not certain."""
    name = path.rpartition("/")[2]
    toml = name in ("pyproject.toml", "Cargo.toml", "Cargo.lock")
    if not toml and name not in ("package.json", "composer.json", "package-lock.json", "npm-shrinkwrap.json") or toml and tomllib is None:
        return False
    sides = []
    for revision in (base, head):
        text = blob(revision, path)
        try:
            sides.append(own_version(path, (tomllib.loads if toml else json.loads)(text or "")))
        except (ValueError, AttributeError, TypeError):
            return False
    return sides[0] is not None and sides[0] == sides[1]


def earlier_tags() -> list[str]:
    """The vX.Y.Z tags in HEAD's history that are not on HEAD, nearest first: no candidate (-rc.1), no other form."""
    here = git("tag", "--points-at", "HEAD").split()
    earlier = [t for t in git("tag", "--merged", "HEAD").split() if RELEASE_TAG.fullmatch(t) and t not in here]
    return sorted(earlier, key=lambda t: (int(git("rev-list", "--count", f"{t}..HEAD")), [-int(n) for n in t[1:].split(".")]))


def tag_message() -> str:
    """The message of the tag this run is for; before the tag exists, the text in the file RELEASE_MESSAGE_FILE names.
    On a tag that file is never read. A runner's checkout may leave the bare commit under the tag's name, so the
    tag itself is then fetched again; a tag that has no message of its own says nothing."""
    ref = os.environ.get("GITHUB_REF", "")
    if not ref.startswith("refs/tags/") and os.environ.get("GITHUB_REF_TYPE", "") == "tag":
        ref = "refs/tags/" + os.environ.get("GITHUB_REF_NAME", "")
    if not ref.startswith("refs/tags/"):
        name = os.environ.get("RELEASE_MESSAGE_FILE", "")
        return Path(name).read_text(encoding="utf-8") if name else ""
    if git("cat-file", "-t", ref).strip() != "tag":
        own = "refs/test-scope/" + ref[len("refs/tags/"):]
        git("fetch", "-q", "--no-tags", "origin", f"+{ref}:{own}")
        ref = own
    return git("for-each-ref", "--format=%(contents)", ref) if git("cat-file", "-t", ref).strip() == "tag" else ""


def said_lines(message: str, name: str) -> list[str]:
    """The values of the "<name>: ..." lines, in their order."""
    return re.findall(rf"(?im)^{name}:[ \t]*(.*?)[ \t\r]*$", message)


def message_line(message: str, name: str) -> str | None:
    """The value of the one "<name>: ..." line of a tag's message, else None."""
    said = said_lines(message, name)
    if len(said) > 1:
        raise ScopeError(f"the tag's message has {len(said)} {name}: lines: keep one")
    return said[0] if said else None


def owner_word(words: str, where: str) -> str:
    """The maintainer's words that ask for a whole run, with their date: the one form a tag, a commit and a dispatch take."""
    if words.startswith("<") or not re.search(r"\w{2}.*\b(?:\d{4}-\d\d-\d\d|\d{1,2}/\d{1,2}/\d{2,4})\b", words):
        raise ScopeError(f"{where} without the maintainer's words and their date: "
                         "Test-All: <the maintainer's words>, <YYYY-MM-DD>. Only the maintainer asks for a whole run; nobody else writes "
                         "this line from their own judgement: it is a record of the maintainer's words, which this script does not verify")
    return words


def test_all(message: str) -> str | None:
    """The value of a tag's Test-All: line, else None."""
    words = message_line(message, "Test-All")
    return None if words is None else owner_word(words, "the tag's message has a Test-All: line")


def commits_test_all(log: str) -> str | None:
    """The newest valid Test-All: line of a branch's commit messages (git log gives the newest first), else None. A pushed
    message cannot be taken back without rewriting history, so an invalid line stops the scope only when no line is valid."""
    refused = None
    for words in said_lines(log, "Test-All"):
        try:
            return owner_word(words, "a commit message has a Test-All: line")
        except ScopeError as e:
            refused = refused or e
    if refused:
        raise refused
    return None


def holds(sha: str, head: str = "HEAD") -> bool:
    """Is the commit in the head's history? One this clone does not have is not."""
    return subprocess.run(["git", "merge-base", "--is-ancestor", sha, head], capture_output=True).returncode == 0


def forge(why: str) -> tuple[str, str]:
    api, repo = os.environ.get("GITHUB_API_URL", "").rstrip("/"), os.environ.get("GITHUB_REPOSITORY", "")
    if not api or not repo:
        raise ScopeError(f"GITHUB_API_URL and GITHUB_REPOSITORY do not name the forge to ask {why}")
    return api, repo


def forge_says(url: str, flow: str, key: str = ""):
    """What the forge answers about a workflow's runs, or what stands under a key of it."""
    token = os.environ.get("FORGE_TOKEN") or os.environ.get("GITHUB_TOKEN") or ""
    asked = urllib.request.Request(url, headers={"Accept": "application/json", **({"Authorization": f"token {token}"} if token else {})})
    try:
        with urllib.request.urlopen(asked, timeout=30) as r:
            got = json.load(r)
            return (got[key] or []) if key else got
    except urllib.error.HTTPError as e:
        raise ScopeError(f"the forge answered {e.code} for the runs of {flow}" + (": give the step FORGE_TOKEN: ${{ secrets.GITHUB_TOKEN }}"
                         + ("" if "/api/v1/" in url else " and the job actions: read") if e.code in (401, 403, 404) else ""))
    except (OSError, ValueError, KeyError, TypeError) as e:
        raise ScopeError(f"the forge did not say which runs of {flow} are green ({str(e)[:120]})")


def forge_runs(why: str, flow: str, ask: dict, page: int) -> tuple[list[dict], bool]:
    """(the green runs of a workflow file, newest first; is there another page). Forgejo filters by workflow_id on
    /actions/runs (routers/api/v1/repo/action.go ListActionRuns, v17.0.2); GitHub by the workflow's path. Forgejo's
    own "event" is not the trigger: it says push for a scheduled run and nothing for a dispatched one, and its event
    filter goes by it (seen live 2026-12-27), so the trigger is read from trigger_event and never asked for."""
    api, repo = forge(why)
    size, forgejo = 50, api.endswith("/api/v1")
    ask = {k: v for k, v in ask.items() if k != "event" or not forgejo} | {"status": "success", "page": page}
    if forgejo:
        url = f"{api}/repos/{repo}/actions/runs?" + urllib.parse.urlencode({**ask, "workflow_id": flow, "limit": size})
    else:
        url = f"{api}/repos/{repo}/actions/workflows/{urllib.parse.quote(flow)}/runs?" + urllib.parse.urlencode({**ask, "per_page": size})
    runs = forge_says(url, flow, "workflow_runs")
    green = [{"event": r.get("trigger_event") or r.get("event"), "sha": r.get("commit_sha") or r.get("head_sha") or "",
              "ref": r.get("prettyref") or r.get("head_branch")}
             for r in runs if (r.get("conclusion") or r.get("status")) == "success"
             # the answer is checked, not the filter trusted: another workflow's green run says nothing of this one
             and (r.get("workflow_id") if forgejo else str(r.get("path") or "").partition("@")[0].rpartition("/")[2]) == flow]
    return green, len(runs) == size


def release_flows(commit: str) -> list[str]:
    """The workflow files at a commit that run a release's tests on its tag."""
    flows = [f for f in names("ls-tree", "-r", "--name-only", "-z", commit) if WORKFLOW.fullmatch(f)]
    return sorted(f.rpartition("/")[2] for f, text in contents(commit, flows).items()
                  if re.search(r"\btags\b", re.sub(r"(?m)(?:^|(?<=\s))#.*$", "", text))
                  and (f.rpartition("/")[2].startswith("release") or re.search(r"E2E_DEPTH|TEST_DEPTH|ctl\.sh\s+test", text)))


def released_green(tag: str) -> bool:
    """Did every workflow that tests this tag's release end green on it?"""
    commit = git("rev-parse", f"{tag}^{{commit}}").strip()
    flows = release_flows(commit)
    return bool(flows) and all(
        any(r["ref"] in (tag, f"refs/tags/{tag}") and r["sha"] == commit
            for r in forge_runs(f"whether {tag}'s release ended green", flow, {"head_sha": commit}, 1)[0]) for flow in flows)


def last_green() -> tuple[str, str] | None:
    """(sha, what it is) of the newest commit in HEAD's history on which everything ran green: a scheduled run of a
    workflow that this script decides, never a dispatch, which tests a part. None when the forge has none."""
    flows = [f for f in names("ls-tree", "-r", "--name-only", "-z", "HEAD") if WORKFLOW.fullmatch(f)]
    full = sorted({f.rpartition("/")[2] for f, text in contents("HEAD", flows).items()
                   if re.search(r"(?m)^\s+[\"']?schedule[\"']?\s*:", text) and re.search(r"test-scope\.py[\"']?\s+--", text)})
    best = None
    for flow in full:
        for event in sorted(FULL_EVENTS):
            page, more = 1, True
            while more:
                runs, more = forge_runs("for the last green complete run", flow, {"event": event}, page)
                page += 1
                mine = [r["sha"] for r in runs if r["event"] == event and re.fullmatch(r"[0-9a-f]{40,64}", r["sha"]) and holds(r["sha"])]
                for sha in mine:
                    behind = int(git("rev-list", "--count", f"{sha}..HEAD"))
                    if best is None or behind < best[0]:
                        best = (behind, sha, f"the last green complete run ({flow}, {event})")
                if mine:
                    break
    return best[1:] if best else None


class Base(NamedTuple):
    sha: str
    what: str
    engines: tuple[str, ...]   # the browsers whose tests the base stands for
    tested: bool               # did unit and integration tests run green on it?
    passed_over: tuple[str, ...]   # nearer tags whose release did not end green


def release_base(conf: dict, message: str) -> Base:
    """The commit a release is compared with: the nearest earlier tag whose own release ended green. What failed on a
    red tag, or never ran there, must stay in the selection."""
    red = []
    for tag in earlier_tags():
        if released_green(tag):
            return Base(git("rev-parse", f"{tag}^{{commit}}").strip(), tag, ENGINES, True, tuple(red))
        red.append(tag)
    green = last_green()
    if green:
        return Base(*green, tuple(conf["nightly-engines"]), True, tuple(red))
    start = message_line(message, "Test-Base")
    if start is None:
        raise ScopeError("no earlier release that ended green and no green complete run, so nothing says what changed: write the commit the "
                         "first sprint started from in the tag's message, on a line of its own: Test-Base: <full sha>")
    if not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", start) or not holds(start):
        raise ScopeError(f"Test-Base: {start[:64]} is not the full sha of a commit in this release's history")
    if not names("diff", "--no-renames", "--name-only", "-z", f"{start}..HEAD"):
        raise ScopeError(f"Test-Base: nothing changed between {start[:12]} and the commit of this release, so nothing would be tested: "
                         "name the commit the first sprint started from")
    return Base(start, "the first sprint's start (Test-Base)", (), False, tuple(red))


def nearly_all(selected: int, total: int, stop_at: int) -> bool:
    return total >= SMALL_SUITE and 100 * selected >= stop_at * total


def percent(selected: int, total: int) -> str:
    return f"{100 * selected / total:.0f}%" if total else "none"


def refuse_nearly_all(what: str, selected: int, total: int, stop_at: int) -> None:
    if nearly_all(selected, total, stop_at):
        raise ScopeError(f"{selected} of {total} {what} are selected: that is "
                         + (f"(nearly) the whole suite ({percent(selected, total)}), which a release never runs. " if stop_at == NEARLY_ALL else f"{percent(selected, total)}, and this project stops a release from {stop_at}% on (stop-at). ") +
                         "Nothing has run. Map the change more finely in ci/test-scope.conf, or look for a rule of the test runner that "
                         "reruns everything (vitest forceRerunTriggers). The one other way is the maintainer's own word, in the tag's message: "
                         "Test-All: <the maintainer's words>, <date>; nobody else writes it from their own judgement")


def decides_release(path: str, base: str) -> bool:
    """A change to this path since base may change what a release tests: this script and its config; a workflow file
    named release*, or one that runs on tags (or is called) and sets E2E_DEPTH or TEST_DEPTH; of ctl.sh and any other shell script,
    the functions that read the depth, ask this script or start Playwright, and what they call. Read at base and at
    HEAD, so taking the depth out counts too. More than that when it cannot be bounded."""
    if path in RULE_FILES:
        return True
    if not FLOW_FILE.match(path) and path != "ctl.sh" and not path.endswith((".sh", ".bash")):
        return False
    texts = [t for t in (blob(base, path), blob("HEAD", path)) if t is not None]
    code = [re.sub(r"(?m)(?:^|(?<=\s))#.*$", "", t) for t in texts]
    if FLOW_FILE.match(path):
        if path.rpartition("/")[2].startswith("release") or any(re.search("E2E_DEPTH|TEST_DEPTH", t) and TAG_FLOW.search(t) for t in code):
            return True   # a release workflow
        return False
    if not any(TEST_PART.search(t) for t in code):
        return False
    parts = set()
    for t in texts:
        lines = lines_of(t)
        for name, span in shell_functions(lines).items():
            if span and any(TEST_PART.search(l) for l in lines[span[0] - 1:span[1]] if not l.lstrip().startswith("#")):
                parts.add(name)
    if not parts:
        return True
    regions = {"tests": [Region(path, "fn", n) for n in sorted(parts)], "other": [Region(path, None, None, "rest")]}
    sections = {name: {"globs": [], "e2e": [], "regions": r} for name, r in regions.items()}
    return "tests" in region_hits(sections, path, base, "HEAD", False)[0]


def ignored_at(base: str, config: str, log: list[str]) -> list[Glob] | None:
    """The [ignore] list of the config as the base has it, None when it has none that can be read."""
    text = blob(base, config)
    try:
        return None if text is None else parse_conf(text)["ignore"]
    except ConfError as e:
        log.append(f"{config} at the base cannot be read ({e}), so what this release added to [ignore] is not known")
        return None


def decide_release(conf: dict, log: list[str], config: str = "ci/test-scope.conf") -> dict:
    """What a release tests: see RELEASE in the module docstring. log is filled as it goes, so a stop can say what was known."""
    alone = conf["list-alone"] is not None
    graph = "off" if alone else "on"
    areas, selftests = conf["areas"], conf["self-tests"]
    sections = areas | selftests
    if git("rev-parse", "--is-shallow-repository").strip() == "true":
        raise ScopeError("a shallow checkout has no earlier tags: check out with fetch-depth: 0")
    message = tag_message()
    words = test_all(message)
    if words:
        return {"run": "all", "e2e": "in-depth", "e2e_specs": [], "since": "", "graph": graph, "tests": [], "areas": sorted(areas),
                "self_tests": sorted(selftests), "base": "none, everything runs", "covers": "",
                "untested": [], "reason": f"everything runs, on the maintainer's word: {words}"}
    base, what, engines, tested, red = release_base(conf, message)
    files = names("diff", "--no-renames", "--name-only", "-z", f"{base}..HEAD")
    log.append(f"{len(files)} changed file(s) since {what} ({base[:12]}, {git('rev-list', '--count', f'{base}..HEAD').strip()} commit(s) back)")
    log += [f"{t} is passed over: the forge shows no green release run for it" for t in red]
    tracked = names("ls-tree", "-r", "--name-only", "-z", "HEAD")
    here = set(tracked)
    build, untraced = [Glob(g) for g in EVERY_PAGE_GLOBS], [Glob(g) for g in UNTRACED_GLOBS]
    region_paths = {r.path for a in sections.values() for r in a["regions"]}
    all_specs = {f for f in tracked if is_browser(conf, f)}
    unit_files = {f for f in tracked if TEST_FILE.search(f)} - all_specs
    spec_dirs = browser_folders(all_specs, here, alone)
    directories: dict[str, set[str]] = {}
    for name, a in areas.items():
        for g in a["globs"]:
            for d in g.directories:
                directories.setdefault(d, set()).add(name)
    specs, tests, reached, touched, passed, search = set(), set(), set(), set(), [], []
    proofs: set[str] = set()   # the [self-test] sections whose tooling changed
    proved: set[str] = set()   # the changed files that those sections hold and no area does: tooling, which its own check tests
    owned: dict[str, set[str]] = {}   # each counted path and its areas
    was_ignored = ignored_at(base, config, log)
    short_e2e, short_test = [], []   # why each half of the short list runs

    def visit(path: str) -> None:
        if why := uncounted(conf, path, base, "HEAD"):
            return passed.append(f"{path} ({why})")
        touched.update(glob_owners(areas, path))
        proofs.update(glob_owners(selftests, path))   # before the returns below: a check's own test file is tooling too
        snapshot = SNAPSHOT.match(path)
        spec = snapshot.group(1) if snapshot else path
        if is_browser(conf, spec):
            if spec in here:   # a deleted spec has nothing to run
                specs.add(spec)
                reached.add(path)
            return None
        if TEST_FILE.search(path) or beside_specs(conf, spec):   # by its picture too
            if spec in here:
                tests.add(spec)
            return None
        owners, checks = glob_owners(areas, path), glob_owners(selftests, path)
        if path in region_paths:
            hit, _ = region_hits(sections, path, base, "HEAD", False)
            owners, checks = owners | (hit & areas.keys()), checks | (hit & selftests.keys())
        touched.update(owners)
        proofs.update(checks)
        if checks and not owners:
            proved.add(path)
        shared = None
        if decides_release(path, base):
            shared = "decides what a release tests"
        elif matches(conf["every-page"], path):
            shared = "is on the [every-page] list"
        elif matches(build, path):
            shared = "is the build or the browser test setup"
        elif any(path.startswith(d + "/") for d in spec_dirs):
            short_e2e.append(f"{path} is a file the browser tests share")
            return search.append(path)
        elif not owners and not checks:
            if matches(conf["ignore"], path):
                if was_ignored is None or matches(was_ignored, path):
                    return None
                log.append(f"{path} is on the [ignore] list only since this release, so it still counts")
            owners = nearest_areas(directories, path)
            touched.update(owners)
            if not owners:
                shared = "is mapped by no section"
        owned[path] = owners
        if shared:
            short_e2e.append(f"{path} {shared}")
            short_test.append(f"{path} {shared}")
        elif matches(untraced, path):
            if checks and not owners:   # a workflow file or a script whose own self-test covers it
                return None
            short_test.append(f"{path} is traced by no test selector")
        if alone and not PACKAGED.search(path) or shared or path not in here or not TRACED.search(path):
            search.append(path)
        found = {f for f in all_specs if any(matches(areas[o]["e2e"], f) for o in owners)}
        silent = sorted(o for o in owners if not areas[o]["none"])
        if found:
            specs.update(found)
            reached.add(path)
        elif silent and not shared:
            short_e2e.append(f"{path}: no browser test is named for it by [area {'], [area '.join(silent)}]: add e2e: <specs>, or e2e: none - <reason>")
        return None

    for path in files:
        visit(path)
    unproven = [e for e in ENGINES if e not in engines]
    if unproven:
        short_e2e.append(f"nothing before this release ran the browser tests in {', '.join(unproven)}")
    if not tested:
        short_test.append("no earlier release and no complete run was green, so this compares with where the first sprint began")
    dead = [g.text for g in conf["every-page"] if not any(g.search(f) for f in tracked)]
    if dead:
        short_e2e.append(f"{', '.join(dead)} in [every-page] matches no file, so a shared file may be missing from that list")
    log += [f"DELETED or renamed test, it no longer runs under this name: {f}" for f in files
            if f not in here and (is_browser(conf, f) or TEST_FILE.search(f))]
    if passed:
        log.append("not counted: " + ", ".join(passed))
    if not conf["every-page"]:
        log.append(NO_EVERY_PAGE)
    mapped, near = mapped_tests(conf, owned, "HEAD", here, unit_files | all_specs)
    dropped: dict[tuple[str, str], set[str]] = {}
    named = readers(search, "HEAD", sorted(unit_files | all_specs), here if alone else None, dropped)
    apart = set_apart(conf, named, {p: mapped.get(p, set()) for p in named}, near, here)
    stood = short_list_stands_in(conf, named, all_specs, spec_dirs)
    if files:
        tests |= {f for f in unit_files if matches(conf["short-always"], f) or any(named_after(f, p) for p in files)}
    for path, by in named.items():
        tests |= by & unit_files
        specs |= by & all_specs
        if by:
            log.append(f"{path} is read by {', '.join(sorted(by)[:10])}{' and more' if len(by) > 10 else ''}")
    picked_for: dict[str, list[str]] = {}
    for by_path in (mapped, named):
        for path, by in by_path.items():
            for f in by:
                picked_for.setdefault(f, []).append(path)
    tests |= {f for by in mapped.values() for f in by if f not in all_specs}
    specs |= {f for by in mapped.values() for f in by if f in all_specs}
    for kind, why, all_, chosen in (("e2e", short_e2e, all_specs, specs), ("test", short_test, unit_files, tests)):
        if not why or not all_:
            continue
        log += [f"{kind} short list: {w}" for w in why[:20]]
        listed = {f for f in tracked if matches(conf[f"short-{kind}"], f)}
        if not listed:
            raise ScopeError(f"{why[0]}, and ci/test-scope.conf names no file on a '{kind}:' line in [short-list]: name the few tests that stand in for everything")
        chosen |= listed
    untested = sorted(p for p in search if p not in proved and not is_tested(conf, p, named[p] | mapped.get(p, set()), all_specs, spec_dirs)
                      and not (p in reached and is_tested(conf, p, all_specs, all_specs, spec_dirs)) and not stood.get(p, set()) & specs)
    log += helper_notes(stood, specs) + apart_notes(apart, specs | tests) + dropped_notes(dropped, specs | tests) + unrun(conf, tests)
    left = sorted(p for p in owned if p not in search and not mapped[p])
    if alone:
        log.append("the tests are this list alone: [list-alone] in ci/test-scope.conf leaves out the runner's import graph")
        log += packaged_notes([p for p in left if PACKAGED.search(p)])
    elif left:
        log.append(f"left to the runner's import graph, which this list cannot see into: {', '.join(left)}")
    refuse_nearly_all("browser test files", len(specs & all_specs), len(all_specs), conf["stop-at"])
    refuse_nearly_all("unit and integration test files", len(tests & unit_files), len(unit_files), conf["stop-at"])
    depth = e2e_depth_reason(conf, reached, f"{base}..HEAD", False, set()) if specs else None
    covers = ", ".join((["unit", "integration"] if tested else []) + [f"browser tests in {e}" for e in engines]) or "nothing"
    log.append(f"the base stands for: {covers}")
    if reached:
        log.append("changed and covered: " + ", ".join(sorted(reached)))
    return {"run": "specs" if specs else "none", "e2e": ("in-depth" if depth else "engines") if specs else "none",
            "e2e_specs": sorted(specs), "since": base, "graph": graph, "picked_for": picked_for, "tests": sorted(tests), "areas": sorted(touched),
            "self_tests": sorted(proofs), "base": f"{what} {base}", "covers": covers, "untested": untested,
            "reason": f"{len(specs)} of {len(all_specs)} browser test file(s), {len(tests)} test file(s) by name ({percent(len(specs & all_specs), len(all_specs))} of the browser tests, "
                      f"{percent(len(tests & unit_files), len(unit_files))} of the others; from {conf['stop-at']}% on the release stops)" + ("" if alone else f", and what the runners trace since {base[:12]}")
                      + (f"; every project: {depth}" if depth else "")}


def release(conf: dict, config: str) -> int:
    def one(v: str) -> str:
        return v.replace("\r", r"\r").replace("\n", r"\n")

    log: list[str] = []
    try:
        res = decide_release(conf, log, config)
    except ScopeError as e:
        for l in log:
            print("  " + one(l), file=sys.stderr)
        print(f"test-scope release: STOPPED, nothing was tested: {e}", file=sys.stderr)
        return 2
    except (subprocess.CalledProcessError, OSError) as e:
        why = e.stderr.decode("utf-8", "replace").strip()[:120] if getattr(e, "stderr", None) else str(e)
        print(f"test-scope release: STOPPED, nothing was tested: git could not say what changed ({why}). Tell a maintainer; "
              "neither the whole suite nor a pass stands in for the answer", file=sys.stderr)
        return 2

    print(f"test-scope release: " + ("everything" if res["run"] == "all" else f"since {res['base']}"), file=sys.stderr)
    for l in log:
        print("  " + one(l), file=sys.stderr)
    print(f"  runs: {one(res['reason'])}", file=sys.stderr)
    for f in res["e2e_specs"] + res["tests"]:
        by = sorted(set(res["picked_for"].get(f, [])))
        print("    " + one(f) + (f" for {one(by[0])}" + (f" and {len(by) - 1} more" if by[1:] else "") if by else ""), file=sys.stderr)
    for f in res["untested"]:
        print(f"  NOT TESTED by a test of its own: {one(f)}", file=sys.stderr)
    for k in ("run", "e2e", "e2e_specs", "since", "graph", "tests", "areas", "self_tests", "base", "covers", "untested", "reason"):
        print(f"{k}={one(' '.join(res[k]) if isinstance(res[k], list) else res[k])}")
    return 0


def time_share(chosen: list[str]) -> str:
    """"; about N% of the last measured time" when Vitest's own cache or pytest-split's committed times are here."""
    spent: dict[str, float] = {}
    try:
        for f in sorted((p for d in (".", "*") for p in Path(".").glob(f"{d}/node_modules/.vite/vitest/*/results.json")), key=lambda p: p.stat().st_mtime):
            root = f.parents[4]
            for name, r in json.loads(f.read_text())["results"]:   # "<project>:<path>"
                spent[(root / name.partition(":")[2].lstrip("/")).as_posix()] = r["duration"] / 1000
        if Path(".test_durations").is_file():
            for name, seconds in json.loads(Path(".test_durations").read_text()).items():
                spent[name.partition("::")[0]] = spent.get(name.partition("::")[0], 0) + seconds
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
        return ""   # an estimate, never a reason to stop
    mine = sum(s for f, s in spent.items() if any(f == c or c.endswith("/" + f) for c in chosen))
    return f"; about {100 * mine / sum(spent.values()):.0f}% of the last measured time" if sum(spent.values()) else ""


def selection(conf: dict, total: int | None, stop_at: int) -> int:
    """The files a runner says it will run, one per line on stdin, passed on to stdout; exit 2 when they are (nearly)
    the whole suite: total, or the unit and integration test files git tracks."""
    chosen = list(dict.fromkeys(l.strip() for l in sys.stdin if l.strip()))
    try:
        if total is None:
            total = sum(1 for f in names("ls-files", "-z") if TEST_FILE.search(f) and (not BROWSER_FOLDER.search(f) or beside_specs(conf, f)))
        refuse_nearly_all("test files", len(chosen), total, stop_at)
    except (ScopeError, subprocess.CalledProcessError, OSError) as e:
        print(f"test-scope selection: STOPPED: {e}", file=sys.stderr)
        return 2
    print(f"test-scope selection: {len(chosen)} of {total} test files{time_share(chosen)} ({percent(len(chosen), total)} of the files; from {stop_at}% on a release stops)", file=sys.stderr)
    if chosen:
        print("\n".join(chosen))
    return 0


TIMES = "ci/test-times.json"


def junit_times(files: list[str]) -> dict[str, float]:
    """{<file or class>::<test>: seconds} from the runner's own JUnit reports; a skipped test has no time."""
    spent: dict[str, float] = {}
    for f in files:
        try:
            cases = list(ElementTree.parse(f).getroot().iter("testcase"))
        except (OSError, ElementTree.ParseError) as e:
            raise ScopeError(f"{f} is no JUnit report ({e}): the test command writes it")
        for case in cases:
            if case.find("skipped") is None:
                name = " ".join("::".join(filter(None, (case.get("classname") or case.get("file"), case.get("name")))).split())
                try:
                    seconds = float((case.get("time") or "").replace(",", ""))
                except ValueError:
                    raise ScopeError(f"{f} gives no time for {name}")
                spent[name] = max(seconds, spent.get(name, 0.0))
    return spent


def slow(conf: dict, suite: str, reports: list[str], record: bool) -> int:
    """Lists a suite's slowest tests. The suite's recorded times set its limit; a test that is not recorded yet and is over it
    needs a reason in [slow-tests]: exit 1 without one. --record adds this run's times to the record."""
    try:
        spent = junit_times(reports)
        book = json.loads(Path(TIMES).read_text()) if Path(TIMES).is_file() else {}
        known = {n: float(s) for n, s in book.get(suite, {}).items()}
    except (ScopeError, OSError, ValueError, TypeError, AttributeError) as e:
        print(f"test-scope slow: could not run: {e}", file=sys.stderr)
        return 2
    # a name may hold " - ": each reason is for the longest name it starts with, not for a shorter one inside it
    excused = {max(named, key=len) for line in conf["slow-tests"] if (named := [n for n in {*spent, *known} if line.startswith(f"{n} - ")])}
    ranked = sorted(s for n, s in known.items() if n not in excused)   # an excused test does not raise the limit for the others
    limit = ranked[-(-SLOW_RANK * len(ranked) // 100) - 1] if len(ranked) >= SMALL_SUITE else None
    late = {n for n, s in spent.items() if limit is not None and s > limit}
    refused = sorted((n for n in late if n not in known and n not in excused), key=lambda n: -spent[n])
    print(f"{suite}: {len(spent)} tests ran, {sum(spent.values()):.1f} s in all; " + (
        f"a new one may take {limit:.2f} s ({SLOW_RANK}% of the {len(ranked)} recorded tests take no longer)" if limit is not None
        else f"no limit for a new test yet: {len(ranked)} recorded, {SMALL_SUITE} needed (test-scope.py slow {suite} <report> --record)"))
    for n in sorted(spent, key=lambda n: (-spent[n], n))[:SLOWEST]:
        print(f"  {spent[n]:8.2f} s  {n}" + (" (over the limit: " + ("a reason is given" if n in excused else "recorded before" if n in known else "NEW, no reason") + ")" if n in late else ""))
    for n in refused:
        print(f"SLOW: {n} is new and takes {spent[n]:.2f} s, over {suite}'s limit of {limit:.2f} s. Make it faster, or say why it must be "
              f"slow under [slow-tests] in ci/test-scope.conf: {n} - <reason>")
    if refused:
        return 1
    if record:
        book[suite] = dict(sorted({**known, **{n: round(s, 3) for n, s in spent.items()}}.items()))
        Path(TIMES).write_text(json.dumps(dict(sorted(book.items())), indent=1, ensure_ascii=False) + "\n")
        print(f"{suite}: {len(book[suite])} times recorded in {TIMES}; commit it")
    return 0


def region_dead(r: Region, text: str | None) -> str | None:
    """Why a region line maps nothing (its file is missing, holds no such function or job, or cannot bound it),
    else None."""
    if text is None:
        return "no such file"
    if r.kind == "rest":
        return None
    what = "top-level function" if r.kind == "fn" else "job"
    parts = r.parts(lines_of(text))
    if r.name not in parts:
        return f"no {what} {r.name} in it"
    if parts[r.name] is None:
        return (f"{what} {r.name} cannot be bounded: " + ("its closing line is not a bare '}' at column 0, a column-0 "
                "command comes before it, or it is defined twice" if r.kind == "fn" else "it is defined twice"))
    return None


def region_findings(conf: dict, root: Path, tracked: set[str]) -> list[str]:
    """What the region lines get wrong, one line each: a dead region (region_dead); a function or job of a
    region-mapped file that no region names while the file has no "rest" line (an edit to it would select only
    the sections naming the file). A shared helper or a YAML anchor needs no finding: decide runs every
    function or job reaching an edited one, and every job aliasing an edited anchor's node. A false positive
    only adds a finding."""
    out, labels, by_path = [], {}, {}
    sections = conf["areas"] | conf["self-tests"]
    for kind, sec in (("area", conf["areas"]), ("self-test", conf["self-tests"])):
        for name, a in sec.items():
            labels[name] = f"[{kind} {name}]"
            for r in a["regions"]:
                text = file_text(root / r.path) if r.path in tracked else None
                why = region_dead(r, text)
                if why:
                    out.append(f"[{kind} {name}] region '{r.text}' maps nothing ({why}): a renamed function or job, or a stale path")
                if text is not None:
                    by_path.setdefault(r.path, (text, []))[1].append(r)
    for path, (text, regs) in sorted(by_path.items()):
        lines = lines_of(text)
        named = {(r.kind, r.name) for r in regs}
        rest = {name for name, a in sections.items() for r in a["regions"] if r.path == path and r.kind == "rest"}
        naming = path_owners(sections, path)

        def shown(s: set[str]) -> str:
            return ", ".join(labels.get(x, x) for x in sorted(s))

        for kind in sorted({r.kind for r in regs} - {"rest"}):
            what = "top-level function" if kind == "fn" else "job"
            parts = Region(path, kind, "x").parts(lines)
            if not rest:
                for part in sorted(parts):
                    if (kind, part) not in named:
                        out.append(f"{path}: {what} {part} is named by no region, and the file has no '{path} rest' line: an "
                                   f"edit to it selects only the sections naming the file ({shown(naming & labels.keys())}); "
                                   f"map '{path} {kind}:{part}' under each section it affects, or add '{path} rest' to the section that takes the rest of the file")
    return out


def check(conf: dict) -> int:
    try:
        tracked = names("ls-files", "-z")
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("test-scope check: could not run: not a git repository", file=sys.stderr)
        return 2
    dead, notes = [], []
    for kind, sec in (("area", conf["areas"]), ("self-test", conf["self-tests"])):
        for name, a in sec.items():
            for g in a["globs"] + a["e2e"] + a["tests"]:
                if not any(g.search(f) for f in tracked):
                    dead.append(f"[{kind} {name}] {g.text}")
    regions = region_findings(conf, Path("."), set(tracked))
    if conf["legacy-paths"] is not None:
        print(LEGACY_WARNING)
    dead += [f"[{sec}] {g.text}" for sec, k in (("every-page", "every-page"), ("short-list", "short-e2e"), ("short-list", "short-test"), ("short-list", "short-always"), ("list-alone", "list-alone"))
             for g in conf[k] or [] if not any(g.search(f) for f in tracked)]
    for sec in ("ignore", "e2e-in-depth"):
        notes += [f"[{sec}] {g.text}" for g in conf[sec] if not any(g.search(f) for f in tracked)]
    for n in notes:
        print(f"  · matches no tracked file (harmless here): {n}")
    for n in none_notes(conf, tracked) + ([] if conf["every-page"] else [NO_EVERY_PAGE]):
        print(f"  · {n}")
    for d in dead:
        print(f"  ✗ matches no tracked file: {d} — check for a mistyped or stale path")
    for r in regions:
        print(f"  ✗ {r}")
    print(f"test-scope check: {len(dead)} dead glob(s), {len(regions)} region finding(s), "
          f"{len(notes)} unused list entr{'y' if len(notes) == 1 else 'ies'}")
    return 1 if dead or regions else 0


def emit(res: dict, fmt: str) -> None:
    flat = {"full": str(res["full"]).lower(), "e2e": res["e2e"], "since": res["since"], "graph": res["graph"],
            **{f"area_{key(a)}": str(v).lower() for a, v in res["areas"].items()},
            "changed": str(res["changed"]).lower(),
            "tests": " ".join(res["tests"]), "e2e_specs": " ".join(res["e2e_specs"]), "stands_on": res["stands_on"], "skip": json.dumps(res["skip"]),
            "reasons": "; ".join(res["reasons"] if fmt == "text" else res["reasons"] + res["diagnostics"])}
    if fmt == "json":
        print(json.dumps(flat, indent=1))
    elif fmt == "github":
        for k, v in flat.items():
            print(k + "=" + v.replace("\r", r"\r").replace("\n", r"\n"))
        for diagnosis in res["diagnostics"]:
            print(diagnosis.replace("\r", r"\r").replace("\n", r"\n"), file=sys.stderr)
    else:
        for k, v in flat.items():
            print(f"{k:12} {v}")
        for diagnosis in res["diagnostics"]:
            print(diagnosis)


def gate() -> int:
    try:
        needs = json.loads(os.environ.get("NEEDS") or "{}")
        skip = set(json.loads(os.environ.get("SKIP") or "[]"))
    except json.JSONDecodeError as e:
        print(f"gate: NEEDS or SKIP is not JSON ({e}): red", file=sys.stderr)
        return 1
    if not needs:
        print("gate: NEEDS is empty — the gate job needs every other job: red", file=sys.stderr)
        return 1
    red = []
    for job, v in sorted(needs.items()):
        r = (v or {}).get("result")
        ok = r == "success" or (r == "skipped" and job in skip)
        why = "" if ok else ("skipped, but the change filter did not turn it off" if r == "skipped" else r)
        print(f"  {'ok ' if ok else 'RED'} {job}: {r}{' (filtered out)' if ok and r == 'skipped' else ''}{' — ' + why if why else ''}")
        if not ok:
            red.append(job)
        if on := ((v or {}).get("outputs") or {}).get("stands_on"):
            print(f"gate: stands on {on}, which tested the rest of the pull request")
    print(f"gate: {'red: ' + ', '.join(red) if red else 'green'} ({len(needs)} job(s))")
    return 1 if red else 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["gate"]:
        return gate()
    if argv[:1] == ["init"]:
        sys.stdout.write(DEFAULT_CONF)
        return 0
    sub, rel, sel, slw = (argv[:1] == [w] for w in ("check", "release", "selection", "slow"))
    if sub or rel or sel or slw:
        argv = argv[1:]
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default="ci/test-scope.conf")
    ap.add_argument("--base", default=os.environ.get("TEST_SCOPE_BASE") or None)
    ap.add_argument("--head", default="HEAD")
    ap.add_argument("--event", default=None, help="default: GITHUB_EVENT_NAME in CI, else local")
    ap.add_argument("--ref", default=None, help="default: GITHUB_REF in CI (a refs/tags/ ref is refused: see release)")
    ap.add_argument("--labels", default="")
    ap.add_argument("--cases", default="", help="test files that run whatever the diff says (space, comma or newline between them)")
    ap.add_argument("--test-all", default="", help="run everything: the maintainer's words and their date")
    ap.add_argument("--format", choices=["text", "json", "github"], default="text")
    ap.add_argument("--allow-default", action="store_true",
                    help="no config file: use the built-in default lists (a local run in a repo without one)")
    ap.add_argument("--of", type=int, default=None, help="selection only: how many there are in all (default: the tracked test files)")
    if slw:
        ap.add_argument("suite")
        ap.add_argument("reports", nargs="+", help="the JUnit files the runner wrote")
        ap.add_argument("--record", action="store_true", help=f"add these times to {TIMES}")
    a = ap.parse_args(argv)
    cfg = Path(a.config)
    try:
        if cfg.is_file():
            conf = parse_conf(cfg.read_text())
        elif a.allow_default or sel:
            conf = parse_conf(DEFAULT_CONF)
        else:
            print(f"test-scope: could not run: {cfg} does not exist (write one: test-scope.py init > {cfg})", file=sys.stderr)
            return 2
    except ConfError as e:
        print(f"test-scope: could not run: {cfg}: {e}", file=sys.stderr)
        return 2
    if sub:
        return check(conf)
    if sel:
        return selection(conf, a.of, conf["stop-at"])
    if rel:
        return release(conf, a.config)
    if slw:
        return slow(conf, a.suite, a.reports, a.record)
    labels = {l.strip().lower() for l in a.labels.split(",") if l.strip()}
    ci_event = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    if ci_event and a.event and a.event != ci_event:
        print(f"test-scope: could not run: --event {a.event} but the runner's event is {ci_event} (GITHUB_EVENT_NAME): "
              "pass --event \"$EVENT\" from ${{ github.event_name }}, never a literal", file=sys.stderr)
        return 2
    event = ci_event or a.event or "local"
    ref = a.ref if a.ref is not None else os.environ.get("GITHUB_REF", "")
    if not ref.startswith("refs/tags/") and os.environ.get("GITHUB_REF_TYPE", "") == "tag":
        ref = "refs/tags/" + (os.environ.get("GITHUB_REF_NAME") or ref)
    try:
        res = decide(conf, event, a.base, a.head, labels, ref, [c for c in re.split(r"[\s,]+", a.cases) if c], a.test_all.strip())
    except ScopeError as e:
        print(f"test-scope: could not run: {e}", file=sys.stderr)
        return 2
    except (subprocess.CalledProcessError, OSError) as e:
        err = e.stderr.decode("utf-8", "replace").strip() if getattr(e, "stderr", None) else str(e)
        print(f"test-scope: could not diff {a.base}..{a.head} ({err[:120]}): fetch base and head history", file=sys.stderr)
        return 2
    emit(res, a.format)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

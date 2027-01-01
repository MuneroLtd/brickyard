# Contributing to Brickyard

Brickyard grows from what the apps built on it need. When an app needs a component, a variant or a fix, the change is
made here and released. The app then upgrades; it never keeps its own edited copy. This page says how to propose a
change, what a finished change includes and which checks it must pass before review.

## Before you start

- **Start from the need.** Say what the app or the user has to do and why the components cannot do
  it today.
- **Check what there is.** [Which component to choose](INVENTORY.md) lists every component and why it exists. A new component is added only when an app needs it and no existing one, or a variant of
  one, can do the job.
- **Read the rules.** Every one of the [design rules](PRINCIPLES.md) is numbered (P1, P2 …) and gives its source. A
  review cites them, and so should your change where it follows one.
- **Stay brand- and app-neutral.** No app's name, data, copy or look goes into a component, a prop, a README, an
  example or the catalogue. Examples use neutral data (orders, projects, files). An app's look comes from its theme
  ([theming](THEMING.md#making-a-theme)).

## Issues and pull requests

[Issues](https://github.com/MuneroLtd/brickyard/issues) and pull requests are on GitHub. Report a security fault
[in private](https://github.com/MuneroLtd/brickyard/security/advisories/new) instead.

GitHub holds a copy of the repository, so a pull request is not merged there. A maintainer reviews it, adds your
commits to the main repository under your name, and closes the pull request with a link to them. GitHub then
shows it as closed, not merged.

For a new component or a changed prop, open an issue before you write the code.

## Set up

Brickyard needs Node `^20.19.0 || >=22.12.0`.

```sh
npm ci
npm run catalog:dev   # every component in every state, at http://localhost:5199/
npm run site:dev      # this site, at http://localhost:5197/
```

## What a finished component change includes

A change to a component is complete only when all of these are in the same change:

1. Tests with Vitest and Testing Library for the behaviour, axe checks, and a test for every key the component
   declares in its `meta.json` `keyboard` list.
2. The component's README (`src/<Name>/README.md`), updated where the generated part does not cover the change.
3. Its `meta.json`: when to use it, when not to, keyboard, accessibility notes and status.
4. Its catalogue states (`src/<Name>/<Name>.catalogue.tsx`): one state per look and behaviour a reviewer needs to see.
5. The component index, rewritten by `npm run index`. It measures the catalogue states, then rewrites `index.json` and
   the generated part of each README. Then `npm run llms` rewrites `llms.txt` and each component's file for agents
   (`agent-docs/<Name>.md`). It fails when the example in `meta.json` does not type-check, or a file is over 8 KB.
6. A CHANGELOG line under the next version. It names every changed prop, part and `data-state` value, and what an existing
   call sees differently (see the [changelog](../CHANGELOG.md)).

Styles are CSS Modules that read the theme's tokens only: `npm run css:check` fails on a literal length, duration,
colour or font weight in a component stylesheet, and on a rule that sets the mono face without
`font-variant-ligatures: no-contextual`, which keeps signs such as `!=` from being joined. Every interactive element and every region a test needs takes a test
ID from the component's `testId` prop, on the fixed scheme in the
[overview](OVERVIEW.md#ai-native-testability).

## Checks

Run these before you ask for review, in this order:

| Command | What it checks |
|---|---|
| `npx vitest run src/<Name>/<Name>.test.tsx` | One component's tests |
| `npm run lint` | ESLint, including Brickyard's own rules |
| `npm run typecheck` | TypeScript, strict, for the package, the tests and both apps |
| `npm run test:changed` | The tests of what changed since the last release |
| `npm run check:static` | Tokens, contrast, CSS, the component index, `llms.txt`, copy, lint and types |
| `npm run check:build` | The builds, and the copy of the built pages |
| `npm run test:visual:docker -- button.spec` | Browser tests of the components you name, in Chromium, Firefox and WebKit. It needs Docker |

The copy check (`npm run copy:check`) reads the docs and the built pages for wording that reads as machine-written.
Examples are filler, vague link text such as "Learn more" and a minimising "just" before an instruction. When it flags
a line, reword the line; files are never exempted. The rules and their sources are in the
[design rules](PRINCIPLES.md), section 11.2.

## Docs

The files in `docs/` and the changelog are pages on this site. They are built from
the markdown when the site is built. Link from one doc to another with a relative link to its markdown file, as you
would in the repository: `[theming](THEMING.md#making-a-theme)`. The build turns it into the page's address. A link to
a doc or a heading that does not exist fails the site build, naming the file, the line and the link.

## Stable and experimental

A new component is `experimental`: its props, parts, `data-state` values and roles may change in any release, and the
changelog names each change. It becomes `stable` when all of these are true, and the changelog line that says so names
the evidence:

- It has been in a release for at least one minor version, and nothing in its public API has changed since.
- At least one app uses it in production, and the faults that app found are fixed.
- Its browser tests pass in Chromium, Firefox and WebKit.
- A person has used it with a screen reader, on a desktop and on a phone, and the result is written down.

The components that were stable before 0.13.0 keep that status, because apps rely on them. They have not had the
screen-reader pass.

A component's status is in its page's header, `llms.txt` and `index.json`.

## Releases

Brickyard follows semantic versioning. A change that breaks a stable component's props, parts, `data-state` values or
roles comes only in a major release. An experimental component may change in any release, and the changelog says so. The
maintainers publish each release and update this site with it.

## Record accessibility results

The [accessibility page](https://brickyard.munero.co.uk/accessibility/) shows recorded runs and nothing else. Record a
run with the commit it ran on:

```sh
npx vitest run --reporter=default --reporter=json --outputFile.json=vitest.json
npm run accessibility:record -- --commit HEAD --vitest vitest.json --playwright visual.json
```

Run the tests on a clean checkout of that commit. The visual suite writes `playwright-report/visual.json` when `CI` is
set; give one `--playwright` for each part you ran. Commit `docs/accessibility/results.json`. When `src/` or `themes/`
changes later, the page says that the components have changed since the run.

Only a person writes `docs/accessibility/manual-results.csv`. The test script, `docs/accessibility/manual-test-script.md`,
says how.

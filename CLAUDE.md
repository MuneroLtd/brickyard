# Working in this repository

Brickyard (`@munero/brickyard`) is a React 19 component library: React Aria Components for behaviour, CSS Modules on
design tokens for looks. [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) says what a finished change includes, and
[docs/PRINCIPLES.md](docs/PRINCIPLES.md) holds the numbered design rules.

## Rules

- Everything here is public: files, commit messages, branch names and author lines. No secret, private address,
  person's name or app's name goes into any of them. CI reads every pull request for them (`scripts/check-public.mjs`).
- A component change is complete only with its tests, README, `meta.json`, catalogue states, index entry and a
  CHANGELOG line that names every changed prop, part and `data-state` value.
- After a change to a component, its `meta.json` or its catalogue states, run `npm run index && npm run llms`.
- Run the tests of what changed, never the whole suite: `npx vitest run src/<Name>/<Name>.test.tsx`, or
  `npm run test:changed`.
- No runtime dependency and no breaking change without a maintainer's agreement.
- Copy says what a thing does, in plain words. `npm run copy:check` reads it; reword a line it flags.

## Checks

`npm run lint`, `npm run typecheck`, `npm run copy:check`, and `npm run check:release` for all a release runs. Browser
tests are started by hand for the components that changed: `npm run test:visual:docker -- button.spec`.

Nightly: none - only the tests of what changed run, 2026-12-27

## Releases

Work reaches `main` through a pull request whose checks pass, on Forgejo, and is mirrored to GitHub: `main` and the
release tags. A merge to `main` deploys staging. A maintainer's annotated tag `vX.Y.Z` on `main` tests, publishes and
deploys the release (`./ctl.sh help`). A pushed tag is never moved.

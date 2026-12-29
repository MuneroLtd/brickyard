# Design rules

The rules Brickyard follows for reusable, AI-native, WCAG 2.2 AAA components, each with the UI research behind it.

**How to read this.** Each rule is numbered (P1, P2 …) so a component README, a review or a commit can cite it. The
source follows each rule. Where a rule rests on a secondary summary rather than the primary page, or is our own
judgement, it says so. **Brickyard's Munero theme decides the looks** (colours, type, spacing, radius, motion values
and the AAA palette); **the research decides structure and behaviour.** Where they meet, the theme wins on the look
and the research on the behaviour.

---

## 1. How shared component systems are built

Systems studied: Radix Primitives and Radix Themes, React Aria Components and React Spectrum, shadcn/ui, Material 3,
IBM Carbon, Shopify Polaris, GOV.UK Design System, Atlassian.

What they share, and what Brickyard takes from each:

| Pattern | Who does it | Brickyard rule |
|---|---|---|
| Behaviour and looks are separate layers | React Aria (hooks → components → Spectrum), Radix (Primitives → Themes), shadcn (Radix/RAC + Tailwind copy) | P1 |
| Small set of composable primitives, not a component per screen | every system; atomic design | P2, P3 |
| Variants and sizes as typed enum props | Radix Themes (`size`, `variant`, `color`), Material, Carbon, Polaris | P4 |
| Tokens for every visual decision, themed at the root | Radix Themes `<Theme>`, Polaris tokens package, Atlassian semantic tokens, Material tokens | P20–P24 |
| Compound components and slots for composition | Radix (Root/Trigger/Content), React Aria slots | P5 |
| Controlled and uncontrolled state | Radix, React Aria | P6 |
| State exposed as data attributes | React Aria (`data-hovered`, `data-pressed`, `data-selected` …) | P7 |
| Minimal polymorphism | Radix `asChild` is the one escape hatch; React Aria uses `render` sparingly | P8 |
| Every component documented with when-to-use, when-not-to | GOV.UK, Carbon, Polaris | P9 |

- **P1 — Behaviour from React Aria, looks from Brickyard.** Focus, keyboard and ARIA come from React Aria Components (RAC) wherever it has the pattern, and Brickyard styles RAC's state attributes with CSS Modules. RAC exposes
  states "through data attributes you can target in CSS selectors", parallel to `:hover`/`:active` but consistent
  across mouse, touch and keyboard, and gives named **slots** for children with their own behaviour.
  Sources: [React Aria — Styling](https://react-aria.adobe.com/styling),
  [React Aria — Customization (slots, render)](https://react-aria.adobe.com/customization). OVERVIEW.md → How components are built.
- **P2 — Few, flexible components; no one-off components per screen.** A screen is composed from the inventory; an
  arrangement used once is the screen's layout, not a component. An arrangement used on two or more screens becomes a
  candidate component. Sources: Brickyard's judgement (the two-screens rule); [Brad Frost, Atomic Design ch. 2](https://atomicdesign.bradfrost.com/chapter-2/) (hierarchical
  composition; Frost later called the chemistry labels "just a mental model", per
  [Qt, "Atomic design systems: why the labels don't matter"](https://www.qt.io/blog/atomic-design-systems-why-the-labels-dont-matter)).
- **P3 — Variant, compose, or new component: the decision rule.**
  1. Same behaviour and same props, different look or emphasis → **a variant** (enum prop). E.g. Button
     primary/secondary/danger; Notice banner/box/inline.
  2. A feature that is simply on or off → **a boolean prop** (`dot`, `multiline`).
  3. A part with its own API (its own props, its own events) → **a slot or subcomponent** (Card's `actions`,
     Dialog's `DialogBody`/`DialogActions`). Props that keep multiplying ("prop soup") are the signal to switch to slots.
  4. Different ARIA role or keyboard model → **a different component** (Meter `meter` vs Progress `progressbar`;
     Tabs vs a segmented RadioGroup).
  5. A required prop that changes what is legal to pass → **a different component** so the type system can enforce it
     (IconButton requires `label`; Button does not).
  Sources: Nathan Curtis on subcomponents ("an independently composable UI component with a well-defined API intended
  for use only within a specific parent", quoted in
  [Design Systems Collective](https://www.designsystemscollective.com/crafting-components-with-subcomponents-043f99cc8c75))
  and [Configuration Collapse](https://nathanacurtis.substack.com/p/configuration-collapse) ("as slots push
  composability, be ready to drop props"); [Open edX Paragon, variants vs subcomponents](https://openedx.atlassian.net/wiki/spaces/BPL/pages/3493429316/Creating+new+Variants+in+Paragon)
  (boolean for fully on/off features). Rules 4–5 are Brickyard's judgement from the ARIA role model (P30) and
  TypeScript, labelled as such.
- **P4 — Variants and sizes are typed string unions with a default.** `variant`, `tone`, `size` are closed unions
  (`'primary' | 'secondary' | 'danger' | 'quiet'`), never free strings or class names; the default is the most common case.
  Sizes exist only where the theme draws them (the Munero theme draws one control height, 44 px; `sm` changes padding and type,
  never the target). Source: [Radix Themes — component props](https://radix-ui.com/themes/docs/components/radio-group)
  (size 1–3, variant enum, default stated); AAA target size (P27).
- **P5 — Compound components and slots for composition.** A component with distinct parts exposes them as named
  subcomponents or slot props rather than a long list of render flags: `Dialog` + `DialogBody` + `DialogActions`;
  `RowList` + `Row`; `Card` with `title`, `sub`, `actions`. Source:
  [Radix — Composition](https://www.radix-ui.com/docs/primitives/guides/composition) (Root provides context to its
  parts); [React Aria — Customization](https://react-aria.adobe.com/customization) (slots).
- **P6 — Controlled or uncontrolled, the same names everywhere.** Every stateful component takes `value`/`onChange`
  (controlled) or `defaultValue` (uncontrolled); open state is `isOpen`/`onOpenChange`/`defaultOpen`; selection is
  `selectedKey`/`onSelectionChange`. Names follow React Aria, so they match its documentation. Source:
  [Radix Primitives overview](https://radix-ui.com/primitives/docs) ("uncontrolled by default but can also be
  controlled"); React Aria component APIs.
- **P7 — State is visible as attributes, not only as styles.** Styling reads RAC's `data-*` states; every Brickyard
  component also sets `data-state` on its root, one of `idle|pending|success|error|empty|loading|disabled`, through one
  `dataStateFrom` with one precedence (pending > disabled > loading > error > success > empty > idle), fed by the props
  it hands React Aria (`isPending`, `isDisabled`, `isInvalid`), plus the ARIA state (`aria-busy` while loading,
  `aria-invalid`, `aria-pressed`, `aria-current`). What React Aria already renders (`data-open`, `data-selected`,
  `data-indeterminate`, `data-pressed`, `aria-checked`, `aria-expanded`) is never repeated on `data-state`; a
  component-specific mode gets its own attribute (`data-editing`, `data-status`). Source: React Aria — Styling;
  OVERVIEW.md → AI-native testability.
- **P8 — Minimal polymorphism.** No `as` prop on interactive components. The one sanctioned switch: a Button or
  IconButton given `href` renders a link with the same look (because "goes somewhere" vs "does something" is a real
  semantic difference, and RAC has a `Link` with the same press states). Layout containers (Card) may take
  `as: 'section' | 'article' | 'div'` only. Source: Radix keeps `asChild` as a single escape hatch
  ([Radix — Composition](https://www.radix-ui.com/docs/primitives/guides/composition)); Brickyard's judgement that an
  open `as` lets an agent render a `<div>` button, which fails P30.
- **P9 — Every component says when to use it and when not.** Each README opens with when-to-use and names the
  component to use instead in the near-miss cases (Switch vs Checkbox; RadioGroup segmented vs Select). Source:
  GOV.UK Design System component pages ("When to use / When not to use"), e.g.
  [Text input](https://design-system.service.gov.uk/components/text-input).
- **P10 — Components never fetch, route or hold app state.** Props in, events out. Data arrives with its state
  (`loading`, `empty`, `error`); routing comes through the provider's `navigate`. Source: OVERVIEW.md → Data;
  Brickyard's judgement.

## 2. Research-backed UX, per pattern

### Buttons
- **P11 — Five core states plus pending; one primary per panel; verbs that say what happens.** Every button draws
  enabled, hover, focus, pressed, disabled, and pending (keeps focus, refuses a second press, label says what is
  happening). One style per button, state changes over time. Primary is filled; secondary outlined; danger outlined in danger and never the primary; quiet has no outline. Sources: [NN/g — Button States Communicate Interaction](https://www.nngroup.com/articles/button-states-communicate-interaction/)
  (enabled, disabled, hover, focus, pressed; plus loading; "one button will have only one style"); Brickyard's
  judgement, following Carbon for danger placement.
- **P12 — A disabled control says why.** Prefer an enabled control that refuses with a reason, or `aria-disabled` with
  a description, over a silent `disabled`. Source: NN/g error
  guidelines (P14: tell users how to fix it).

### Forms
- **P13 — Labels above the field, always visible; never placeholder-as-label; hint text short and before the input.**
  Sources: [Baymard — label position](https://baymard.com/research-articles/mobile-form-usability-label-position) and
  [avoid inline labels](https://baymard.com/blog/mobile-forms-avoid-inline-labels) (users deleted input to see the
  label again; forms of 3+ fields need separate labels); [GOV.UK — Text input](https://design-system.service.gov.uk/components/text-input)
  (labels visible, above, sentence case, no colon); [DWP — Hint text](https://design-system.dwp.gov.uk/guidance/hint-text/)
  (short; no links in hints).
- **P14 — Errors: inline, after the user leaves the field (or on submit), in words that say how to fix it, removed as
  soon as fixed; plus an error summary on submit.** Never colour alone: the error has text and an icon. Sources:
  [NN/g — 10 Design Guidelines for Reporting Errors in Forms](https://www.nngroup.com/articles/errors-forms-design-guidelines/)
  (inline when possible; don't show before the user finishes the field; summary must not be the only indicator; icon
  for colour-blind users); [NN/g — Error-Message Guidelines](https://www.nngroup.com/articles/error-message-guidelines/)
  (explicit, human, polite, precise, constructive); [Baymard — inline validation](https://baymard.com/research-articles/inline-form-validation)
  (avoid premature validation, remove the error once fixed; inline does not replace submit-time handling);
  [GOV.UK — Error summary](https://design-system.service.gov.uk/components/error-summary) and
  [Validation pattern](https://design-system.service.gov.uk/patterns/validation) (summary at the top on submit, linking
  to each field; say what went wrong and how to fix it; avoid "valid/invalid").
- **P15 — Field width suits the expected input; units sit beside the box as text.** Source: GOV.UK text input (widths
  by expected characters, per [ONS](https://service-manual.ons.gov.uk/design-system/components/input/) which follows
  it); Brickyard's judgement (unit beside, read with the label).
- **P16 — Error prevention for consequential actions: confirm, typed confirm, review.** Reversible actions act at once
  (and can be undone); destructive ones ask in an `alertdialog` whose confirm is danger; never-in-one-click actions use
  a typed word. Source: WCAG 2.2 SC 3.3.6 Error Prevention (All), AAA; NN/g modal
  guidance (P18).

### Feedback, loading and empty states
- **P17 — No toasts that time out. Feedback goes inline, next to what caused it.** Success: a polite `role="status"`
  line near the action (StatusLine), kept until replaced. A condition that changes the screen: a Banner-variant
  Notice. A failure: inline Notice (`role="alert"`) or the error state in place of the content. A Toast, which stays until
  it is closed, is right only for work that ends after the person has moved on; for all else use StatusLine or Notice. Reasons: AAA forbids
  timing (2.2.3) and interruptions (2.2.4); toasts are missed by magnifier users and most fail WCAG audits. Sources:
  [Primer — Accessible notifications](https://primer.style/accessibility/toasts/) ("toasts pose significant
  accessibility concerns and are not recommended"); [Adrian Roselli — Defining "toast" messages](https://adrianroselli.com/2020/01/defining-toast-messages.html);
  [Red Hat — Alert accessibility](https://ux.redhat.com/patterns/alert/accessibility/) (critical errors never only in a
  toast); [Carbon notifications](https://v10.carbondesignsystem.com/components/notification/usage/) (toast content
  must be reachable elsewhere).
- **P18 — Modal only when the task must block; detail beside a list is a drawer; a few controls is a popover.** Modal
  dialogs for critical warnings, information the process cannot continue without, or a short focused task. A drawer
  keeps the list in view and its detail also has its own route. Sources:
  [NN/g — Modal & Nonmodal Dialogs](https://nngroup.com/articles/modal-nonmodal-dialog/);
  [WAI-ARIA APG — Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/)
  (inert background, focus contained, Esc closes, focus returns).
- **P19 — Loading: nothing under 1 s, a skeleton for content regions, a progress bar with an estimate for long
  operations.** A pending button shows a small turning ring. The region being loaded is `aria-busy` and says "Loading …" to assistive tech; skeletons
  do not shimmer (P33). Sources: [NN/g — Skeleton Screens 101](https://nngroup.com/articles/skeleton-screens/)
  (under 1 s needs nothing; over 10 s needs an explicit estimate; skeletons for full-page/region loads).
- **P19a — Empty states explain why and what fills it, with at most one route forward; and are never shown while
  data is still loading.** Sources: [NN/g — Designing Empty States in Complex Applications](https://nngroup.com/articles/empty-state-interface-design)
  (system status, learnability, direct path to the key task; the "no items" shown while still loading is called out as
  a common, worse failure).

### Tables and lists
- **P19b — A table is for comparing columns across rows; a list is for like things one per row.** Tables use real
  `<table>` with `th scope`, a caption, units in the header, numbers right-aligned in tabular figures, and scroll
  inside their own container on narrow screens; or, the app's opt-in for a table of few records read one at a time,
  stack as one card per row while their own container is under a size class, still a table to assistive technology
  (roles restated on the real elements, the header row visually hidden, never `display: none`; the row header first in
  the DOM, so the reading order is the visual order). A table whose columns are compared across rows keeps scrolling.
  Sources: [Adrian Roselli — Tables, CSS Display Properties, and ARIA](https://adrianroselli.com/2018/02/tables-css-display-properties-and-aria.html)
  (display changes once dropped table semantics; restate every role, `rowgroup` and `columnheader` included; never
  `display: contents`); [NN/g — Data Tables: Four Major User Tasks](https://nngroup.com/articles/data-tables)
  (find, compare, view/edit a row, act; order columns by importance; on mobile lock headers and let users choose a
  subset).

## 3. Tokens and theming

- **P20 — Three tiers: primitive → semantic → component; UI code reads semantic tokens only.** Primitives are the
  palette (never used by components). Semantic tokens name a role (`surface`, `ink-muted`, `danger-soft`). Component
  tokens are added only when a component needs a scoped override. Sources: Brickyard's Munero theme (themes/munero.tokens.json);
  [Nathan Curtis — Naming Tokens in Design Systems](https://nathanacurtis.substack.com/p/naming-tokens-in-design-systems-9e86c7444676);
  secondary summaries agree that the semantic tier absorbs re-brands and that a component tier is worth adding only
  when scoped overrides are needed (e.g. [Rangle — token structure](https://rangle.io/blog/developing-your-token-structure)).
- **P21 — Brand-neutral semantic names.** Brickyard's semantic set: `bg`, `surface`, `surface-raised`, `surface-overlay`, `shadow-key`/`shadow-ambient` (P72, P73), `ink`,
  `ink-muted`, `border`, `border-control`, `accent`, `on-accent`, `action`, `on-action`, `action-edge`, `selected`, `on-selected`, `selected-soft`, `focus`, `info`/`info-soft`,
  `success`/`success-soft`, `warning`/`warning-soft`, `danger`/`danger-soft`, `special`/`special-soft`, `scrim`.
  In the Munero theme `warning` aliases the same primitive as `accent`, but a theme may separate them. Source:
  Brickyard's Munero theme (themes/munero.tokens.json) (values); Atlassian's
  role-based semantic naming (`color.text.brand`; seen in a secondary summary,
  [camoa reference design systems](https://camoa.github.io/dev-guides/design-systems/recognition/reference-design-systems),
  not on atlassian.design itself).
- **P22 — Themes are token files; light and dark switch on `data-theme`, defaulting to `prefers-color-scheme`.**
  Source: OVERVIEW.md → How components are built; Radix Themes `<Theme>` appearance prop
  ([Radix Themes — Theme](https://www.radix-ui.com/themes/docs/components/theme)).
- **P23 — A theme is accepted only if every text pair passes AAA (7:1 at every size) and every control
  boundary and focus ring passes 3:1, on every plane, in both modes, checked by a script.** Dark mode is a palette of
  its own, not an inversion; contrast is measured per mode. Source: WCAG 2.2 SC 1.4.6 (AAA), 1.4.11;
  Brickyard's Munero theme (themes/munero.tokens.json), checked by `npm run contrast`.
- **P24 — The theme source follows the W3C Design Tokens format (2025.10).** `$value`, `$type`, aliases as
  `{group.token}`, one file per mode set. Source: [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/)
  (first stable version, 2025-10-28, [announcement](https://w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/));
  the [Resolver module](https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/) covers
  light/dark contexts. It is a Community Group report, not a W3C standard; it is the interchange format tools now read.

## 4. Layout, type and targets

- **P25 — Blocks of text: line height ≥ 1.5, paragraph gap ≥ 1.5× line spacing, ≤ 80 characters, never justified.**
  Sources: [Understanding SC 1.4.8 Visual Presentation](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation)
  (AAA); [Technique C20](https://www.w3.org/WAI/WCAG21/Techniques/css/C20) (relative widths);
  Brickyard's Munero theme (themes/munero.tokens.json): `body` 1.5, `paragraph` 0.75em.
- **P26 — Type scale and spacing come from the theme, not invented per component.** Display (Archivo condensed),
  body (Source Sans 3), mono (JetBrains Mono, tabular figures) for data. Source: Brickyard's Munero theme (themes/munero.tokens.json).
- **P27 — Every pointer target is ≥ 44 × 44 CSS px, including the remove button on a tag and the thumb area of a
  switch.** Bigger and closer targets are faster and less error-prone; a label plus icon is a bigger target than an
  icon. Sources: [Understanding SC 2.5.5 Target Size (Enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced)
  (AAA, 44 × 44); [NN/g — Fitts's Law](https://nngroup.com/articles/fitts-law); [Technique C44](https://www.w3.org/WAI/WCAG22/Techniques/css/C44).
- **P28 — Focus: a 2 px ring in `focus`, offset 2 px, ≥ 3:1 against its surroundings, never covered.** Source: WCAG
  2.2 SC 2.4.13 Focus Appearance (AAA) and 2.4.11/2.4.12 Focus Not Obscured
  ([What's new in WCAG 2.2](https://w3.org/WAI/standards-guidelines/wcag/new-in-22/)); Brickyard's Munero theme (themes/munero.tokens.json): a 2 px ring.
- **P29 — Components adapt to their container, not the screen** (extended by P58–P59: theme breakpoints, measured on the container). One width is
  fixed, 1000 px: a CSS query cannot read a custom property, so a theme cannot move it. Container queries for components,
  media queries only for viewport-fixed overlays. Source: OVERVIEW.md → How components are built; THEMING.md → Token reference.

## 5. Accessibility of widgets

- **P30 — Every widget follows its WAI-ARIA APG pattern, through React Aria.** [Which component to
  choose](INVENTORY.md) names the pattern of each. Semantic HTML first (`dl`, `table`, `kbd`, `ul`). Sources: [APG patterns](https://www.w3.org/WAI/ARIA/apg/patterns);
  [React Aria — Quality](https://react-aria.adobe.com/quality).
- **P31 — WCAG 2.2 AAA by default.** An exception is written as a warning in the component's README, naming the criterion it misses.
  Source: OVERVIEW.md → Accessibility.
- **P32 — Colour is never the only signal.** Tags, notices and pills carry words; an error has text and an icon.
  Source: WCAG 1.4.1; NN/g error guidance (P14).

## 6. Motion

- **P33 — Motion explains a change of state or place; nothing moves for decoration.** Sources: Brickyard's judgement (what loops is the live dot, a waiting ring and a refreshing list's bar); [Carbon — Motion](https://carbondesignsystem.com/elements/motion/overview/) and
  [Atlassian — Applying motion](https://atlassian.design/foundations/motion/applying-motion) (purposeful, productive
  motion).
- **P34 — Durations 100–320 ms: ~100 ms for state feedback, 200 ms for menus and banners, 300 ms for overlays;
  exits faster than entrances.** Sources: [NN/g — Executing UX Animations: Duration and Motion Characteristics](https://nngroup.com/articles/animation-duration)
  (100–400 ms for most; ~100 ms for toggles; 200–300 ms for a modal; animations are more often too long than too
  short); Brickyard's Munero theme (themes/munero.tokens.json): motion 100/150/200/300 ms.
- **P35 — Easing: decelerate in, accelerate out, standard for in-place changes, emphasized-decelerate for overlays.**
  Source: Brickyard's Munero theme (themes/munero.tokens.json), Material-derived curves; Material 3 easing and duration tokens
  ([Flutter's M3 token generator](https://flutter.googlesource.com/mirrors/flutter/+/HEAD/dev/tools/gen_defaults/lib/motion_template.dart)
  shows the token families).
- **P36 — Movement uses only `transform` and `opacity`.** A colour may fade. They run on the compositor; layout and paint properties drop
  frames. Source: [web.dev — How to create high-performance CSS animations](https://web.dev/articles/animations-guide)
  and [Animations and performance](https://web.dev/articles/animations-and-performance).
- **P37 — `prefers-reduced-motion` (and the provider's test mode) reduce every duration to 1 ms and travel to 0; loops
  do not run.** 1 ms, not 0, so `animationend` still fires. Sources: [Technique C39](https://www.w3.org/WAI/WCAG22/Techniques/css/C39)
  and [Understanding 2.3.3 Animation from Interactions](https://w3.org/WAI/WCAG21/Understanding/animation-from-interactions)
  (AAA); the Munero theme's `reducedMotion` (themes/munero.tokens.json).

## 7. AI-native: what lets an agent choose a library and test with it

How agents consume component libraries today:
- **shadcn registry + MCP:** registries publish a JSON item per component that conforms to the registry schema; the
  shadcn MCP server lets an assistant browse, search and install items from any registry declared in
  `components.json`. Sources: [shadcn — MCP Server](https://ui.shadcn.com/docs/mcp),
  [Registry MCP](https://ui.shadcn.com/docs/registry/mcp).
- **Storybook MCP + component manifest:** a JSON manifest of components (names, descriptions, props, usage examples)
  generated by static analysis plus prop types; JSDoc in source adds agent-facing metadata; the MCP server exposes it
  as tools (component info, story generation, tests). Sources: [Storybook — Manifests](https://storybook.js.org/docs/ai/manifests),
  [Storybook MCP overview](https://storybook.js.org/docs/ai/mcp/overview).

Rules:
- **P38 — One machine-readable index, generated from source, in the package.** `index.json` lists for each component:
  its description and when-to-use, props with types and defaults (from TypeScript), variants and sizes, `data-state`
  values, test-ID parts, roles rendered, and example Playwright steps. Generated in the build so it cannot drift: the
  prose comes from `meta.json`, and what a test can rely on (the root's role, every role, test-ID part, `data-state`
  value and React Aria state attribute) is measured by rendering every catalogue state.
  Sources: Storybook manifest (generated, not hand-written); OVERVIEW.md → Machine-readable map.
- **P39 — Names an agent can guess.** Component names are the common industry name for the pattern (Button, Dialog,
  Drawer, Tabs, Select, Switch); prop names follow React Aria (P6). A near-duplicate is merged into one component with
  a variant so the agent has one obvious choice, and the README names the alternative for the near miss (P9). Source:
  Brickyard judgement, informed by the shadcn/Storybook practice of search-by-name and description.
- **P40 — Closed unions and required accessible names in the types.** An agent's wrong choice fails `tsc`, not
  review: `variant` unions, `label` required on IconButton, Dialog `title` required. Source: Brickyard judgement.
- **P41 — Roles first, test IDs second, state as attributes.** Tests use `getByRole(name)`; every interactive part
  also has `data-testid = ${testId}.<part>`; state on `data-state`. The scheme is enforced: `tid` throws outside
  production on an off-scheme root or part, and no `data-testid` renders without a `testId` except React Aria's own
  (`underlay`, `hidden-select-container`, `hidden-dateinput-container`, `loadMoreSentinel`, `cursor-overlay`), which
  are named, not stripped. Source: OVERVIEW.md → AI-native testability;
  Playwright's own locator guidance (role locators first).
- **P42 — Deterministic test mode.** `data-test-mode` on the provider root: no animation, transition or smooth scrolling,
  no pulse, fixed time and seeds. A page may set it before the app loads (a Playwright init script); the provider keeps
  it. Source: OVERVIEW.md.
- **P43 — Each component has its tests:** Vitest + Testing Library for behaviour and states, axe-core for
  automated a11y rules, and its catalogue page shows every state.

## 8. Theming

Systems studied: Radix Themes, Material 3 (with Material Web and Material Components Web), IBM Carbon, Shopify
Polaris, Utopia. How Brickyard does it: [THEMING.md](THEMING.md).

- **P44 — A theme sets every token tier, not just colour.** Colour per scheme; font families, weights, sizes and line
  heights; the type roles; the space scale; density; radius; border widths; strokes (focus ring, underline); sizes;
  shadows (elevation); breakpoints; motion. A theme that misses a token gets no stylesheet
  (the theme contract: every theme defines exactly the reference theme's tokens, an app's own theme included). Sources:
  [Polaris tokens source](https://github.com/Shopify/polaris/tree/main/polaris-tokens/src/themes/base) (one theme file
  per group: border, breakpoints, color, font, height, motion, shadow, space, text, width, zIndex);
  [Compose Material 3](https://developer.android.com/develop/ui/compose/designsystems/material3) ("An M3 theme contains
  the following subsystems: color scheme, typography and shapes"); [Carbon spacing](https://carbondesignsystem.com/elements/spacing/overview/)
  and [Carbon motion](https://carbondesignsystem.com/elements/motion/overview/) (themeable token sets).
- **P45 — Type is a set of named roles; a theme maps each role to a family, size, weight and line height.** Brickyard's
  roles are its own (display-hero, display-xl, display-l, wordmark, body, label, caption, data-xl, data, chip, from the Munero
  theme) plus a size scale (2xs … xl) and line heights (tight, snug, body) that components use for smaller text.
  Source: [Compose Material 3 → Typography](https://developer.android.com/develop/ui/compose/designsystems/material3)
  (display, headline, title, body and label roles × large/medium/small; "Your product will likely not need all 15").
- **P46 — Three tiers; components never read the primitive tier.** Primitives (`primitive.*` in a theme file) hold raw
  values and are never emitted as CSS; system tokens are unprefixed custom properties named by role (`--ink`,
  `--space-3`, `--radius-control`, `--shadow-overlay`); component tokens (`--button-radius`, `--card-radius`) are optional
  and read with a fallback to a system token, so a theme sets only the ones it changes. Extends P20. Source:
  [Material Web theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md)
  (reference tokens "hold concrete values"; system tokens "define decisions and roles"; component tokens "can be system
  tokens or concrete values").
- **P47 — Shape and elevation are scales with roles.** Radius steps 1–3 and pill, aliased by roles (control, card,
  sheet). Shadows are named by job, not numbered: `--shadow-0` (flat: everything in the page flow, cards and buttons
  included), `--shadow-overlay` (popover, select list, menu), `--shadow-modal` (dialog, drawer) and `--shadow-drag`
  (an item being moved), each built from the mode's `shadow-key` and `shadow-ambient` colours (P72, P73). There is no
  card or button shadow role (P71, P74); only floating and moving things leave flat.
  Sources: [Compose Material 3 → Shapes](https://developer.android.com/develop/ui/compose/designsystems/material3)
  (extraSmall 4dp … extraLarge 24dp); [Material Web elevation](https://github.com/material-components/material-web/blob/main/docs/components/elevation.md)
  (levels 0–5; resting elements 0 to +3, +4/+5 for interaction states such as dragged);
  [Radix Themes radius](https://www.radix-ui.com/themes/docs/components/theme) (none/small/medium/large/full).
- **P48 — Density is comfortable (default) or compact; compact shrinks paddings and gaps and never brings
  a pointer target under 44 × 44 px.** Compact overrides the space scale and row heights only; `size.target` is outside
  density, and the build fails if a theme's target is under 44 px or density touches it. Sources:
  [MDC density](https://github.com/material-components/material-components-web/blob/master/packages/mdc-density/README.md)
  ("The density interval is set to 4px"; MDC turns touch targets *off* under density, which Brickyard deliberately
  rejects); [Understanding 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced) (AAA, 44 × 44; P27).
- **P49 — A theme can apply to part of a page, and nested themes inherit from their parent.** `<Theme>` scopes a
  theme, scheme or density to its subtree; every prop it does not set comes from the theme above. Overlays opened
  inside the subtree are portalled with the same theme. Sources: [Radix Themes — Theme](https://www.radix-ui.com/themes/docs/components/theme)
  ("Nest another theme to modify configuration for a specific subtree … Configuration is inherited from the parent");
  [Carbon migration guide](https://carbondesignsystem.com/migrating/guide/design) ("Inline theming is used when a
  section of a UI needs to have a different theme from the rest of the page").
- **P50 — Theme settings are explicit props that change at runtime with no rebuild.** `theme`, `colorScheme`
  (light/dark/system) and `density` on BrickyardProvider (on `<html>`) and on `<Theme>`; each sets a data attribute,
  and the generated CSS scopes every token to those attributes. Source: [Radix Themes — Theme](https://www.radix-ui.com/themes/docs/components/theme)
  (props `accentColor`, `grayColor`, `radius`, `scaling`, `panelBackground`, `appearance`).
- **P51 — Surfaces are layered roles.** `bg` → `surface` → `surface-raised`, and `surface-overlay` for what floats (P72), so nested panels stay distinct in every
  theme. Source: [Carbon colour tokens](https://carbondesignsystem.com/elements/color/tokens/) (`$layer-01` "Container
  color on $background", `$layer-02` "Container color on $layer-01").
- **P52 — Motion is a theme's own set, under the same names.** Munero's is productive (short, standard easing). Reduced motion and test mode override every theme
  (P37). Source: [Carbon motion](https://carbondesignsystem.com/elements/motion/overview/) (productive is "subtle and
  out of the way", expressive is "highly visible"; durations 70–700 ms).
- **P53 — Fluid type only for display roles, as `clamp(<rem>, <rem> + <vi>, <rem>)`.** The bounds are rem and the
  preferred value has a rem term, so browser zoom still enlarges the text; the build fails otherwise. Body text and UI
  sizes are fixed. Sources: [Utopia calculator](https://utopia.fyi/type/calculator/) (`clamp(1.125rem, 1.0739rem +
  0.2273vw, 1.25rem)` between 360 and 1240 px); [Carbon type sets](https://carbondesignsystem.com/elements/typography/type-sets/)
  ("The productive type set uses fixed headings"; fluid styles belong to the expressive set);
  [F94](https://www.w3.org/WAI/WCAG22/Techniques/failures/F94) (text in viewport units alone "cannot be resized by
  zooming"); [Adrian Roselli — Responsive Type and Zoom](https://adrianroselli.com/2019/12/responsive-type-and-zoom.html).
  Roselli's further advice (a maximum at least twice the minimum) is not enforced: Utopia's own steps are under 2×, and
  rem bounds already scale with zoom.

## 9. Layout

- **P54 — Layout comes from a few intrinsic primitives; apps write no layout CSS for these jobs.** Stack, Cluster,
  Grid (+ GridItem), Container, Split and AppShell. Gaps and widths are token steps. Sources:
  [Every Layout](https://every-layout.dev/layouts/) (primitives that combine "without the need for `@media`
  breakpoints"); [Polaris](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/block-stack)
  (`<s-stack>` replaces `BlockStack`: layout as primitives, not page CSS).
- **P55 — Primitives use logical properties and names (block/inline, start/end).** RTL and vertical writing follow.
  Source: as P54 (Polaris renamed VerticalStack/HorizontalStack to BlockStack/InlineStack, per a summary of its v12
  migration guide; the page now redirects, so this is secondary).
- **P56 — Split switches from side by side to stacked on its own space, not on a breakpoint.** The main part grows
  (`flex-grow: 999`, `flex-basis: 0`) with `min-inline-size: 50%`; below that it wraps. `sideSticky` needs to know
  when the side is side by side, so it measures that (the side and main part do not overlap across the row) rather
  than adding a breakpoint. Source:
  [Every Layout — Sidebar](https://every-layout.dev/layouts/sidebar/).
- **P57 — Grid's auto-fit mode is `repeat(auto-fit, minmax(min(<min>, 100%), 1fr))`.** The `min()` stops overflow in a
  container narrower than the minimum (Brickyard's judgement; Every Layout's Grid page is paywalled). Source:
  [web.dev — one-line layouts](https://web.dev/articles/one-line-layouts) (RAM: `repeat(auto-fit, minmax(150px, 1fr))`).
- **P58 — Components respond to their container, not the viewport.** CSS container size queries are Baseline Widely
  available (since 2025-08-14; last engine Firefox 110, 2023-02-14), but CSS cannot read custom properties in a query,
  so a theme could not move them. Grid, AppShell, Table and WidgetGrid therefore measure their own width with a
  ResizeObserver against the theme's breakpoints and expose the size class as `data-bp`; CSS styles the attribute.
  Style queries (Newly available 2026-05-19) are not used. Sources:
  [web-features — container queries](https://web-platform-dx.github.io/web-features-explorer/features/container-queries/);
  [web-features — style queries](https://web-platform-dx.github.io/web-features-explorer/features/container-style-queries/);
  [MDN — container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_size_and_style_queries).
- **P59 — Size classes are the window size classes: compact < 600, medium 600–839, expanded 840–1199, large 1200–1599,
  xlarge ≥ 1600 px, measured on the container; the span grid has 4 / 8 / 12 columns.** Source:
  [Android window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)
  (classes are "not determined by the size of the device screen"); [Carbon 2x Grid](https://carbondesignsystem.com/elements/2x-grid/overview/)
  (4 / 8 / 16 columns at sm / md / lg). Twelve rather than Carbon's sixteen is Brickyard's choice (divisible by 2, 3, 4, 6).
- **P60 — AppShell: skip link, header (banner), nav, main and an optional aside (complementary).** Navigation is a tab
  bar at compact and a rail from medium; the aside sits beside main from large and below it otherwise. Sources:
  [Compose Material 3 → Navigation](https://developer.android.com/develop/ui/compose/designsystems/material3)
  (NavigationBar for compact, NavigationRail for medium); [Carbon UI shell](https://carbondesignsystem.com/components/UI-shell-header/usage/)
  (header, side panels, a "Skip to main" link). The landmark mapping is Brickyard's judgement.
  An optional action bar (a named section after the aside) keeps the page's action stuck to the bottom of the window
  in every layout, except while a sticky Split side holds it; on a window under 30rem tall it is static at the end of
  the page (one media query on a band bound to the window, P29's exception). Sources: WCAG 2.2 SC 2.4.11/2.4.12 and
  [Technique C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43) (scroll-padding clear of sticky bands);
  [Android window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)
  (compact height < 480dp).

## 10. Widgets and user-designable pages

- **P61 — A Widget is a Card frame around existing components, not a new family.** Title, actions, loading, empty and
  error states; its size is in grid cells with a minimum and maximum per type. Sources:
  [Home Assistant custom card](https://contributors.home-assistant.io/frontend/custom-ui/card/) (`getGridOptions`:
  `columns`, `rows`, `min_columns`, `max_columns`, `min_rows`, `max_rows`);
  [react-grid-layout](https://github.com/react-grid-layout/react-grid-layout) (per-item `minW/maxW/minH/maxH`).
- **P62 — Widget types live in the app's registry:** id, title, description, default/min/max size, a JSON Schema for
  its config, a render function, and a per-instance label when a page can hold several. A bad registration throws at
  start-up. Sources: [JSON Schema](https://json-schema.org/understanding-json-schema/about); Home Assistant cards
  declare their own grid options (as P61).
- **P63 — A page layout is versioned JSON** (`version`, `page`, `columns` per size class, items `{id, type, config, x,
  y, w, h}` on the expanded grid), validated against a published JSON Schema and the registry, and migrated step by
  step when loaded. Narrower size classes flow the same items in reading order. Sources:
  [Grafana JSON model](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/view-dashboard-json-model/)
  (`gridPos` x/y/w/h on 24 columns; `schemaVersion` incremented on change);
  [Grafana DashboardMigrator.ts](https://github.com/grafana/grafana/blob/main/public/app/features/dashboard/state/DashboardMigrator.ts)
  (one step per version); [react-grid-layout](https://github.com/react-grid-layout/react-grid-layout) (`cols` per breakpoint).
- **P64 — The app supplies the default layout and the storage; the user's layout overrides the default.** Brickyard
  calls `onLayoutChange(layout, change)`; Reset to default is always there; an invalid stored layout falls back to the
  default with the reason (`resolveLayout`). Brickyard's judgement: Grafana and Home Assistant keep dashboards in their
  own backends, so a component library should not.
- **P65 — Editing is a mode the user opens.** Outside it the page is a static grid with no handles. Source:
  [Home Assistant sections](https://www.home-assistant.io/dashboards/sections/) (edit with "the edit button", then
  "rearrange sections and cards by dragging").
- **P66 — Every drag has a non-drag way.** Each widget's Arrange menu has Move up/down/left/right, Wider, Narrower,
  Taller and Shorter, and Remove is a button; arrow keys on the focused handle are a shortcut (Shift resizes), never
  the only way, because Atlassian advises against arrow keys as the default (screen readers use them). Sources:
  [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) (AA: dragging "achievable
  by a single pointer without dragging"); [Understanding 2.1.3](https://www.w3.org/WAI/WCAG22/Understanding/keyboard-no-exception.html)
  (AAA); [Pragmatic drag and drop design guidelines](https://atlassian.design/components/pragmatic-drag-and-drop/design-guidelines)
  ("All draggable items should also have the ability to achieve the same outcomes using assistive technology friendly
  controls"); [Pragmatic dnd accessibility](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines);
  [dnd-kit accessibility](https://dndkit.com/guides/accessibility) (Space/Enter, arrows, Escape).
- **P67 — Every change is announced politely with the widget's name and its new place.** The status line stays visible
  until the next change; the handles carry the instructions as their description. Sources:
  [Understanding 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html); Pragmatic dnd a11y ("the
  name of the item being moved, as well as its old and new position"); dnd-kit (screen-reader instructions and
  announcements).
- **P68 — Focus returns to the control that acted; after Remove, to the next widget; DOM order is reading order.**
  Sources: Pragmatic dnd a11y ("focus should move to the original trigger element whenever possible");
  [Understanding 2.4.3](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html).
- **P69 — Edits are undoable, so Remove needs no confirmation.** Undo, Reset to default (itself undoable) and Done are
  always in the toolbar. Source: [Understanding 3.3.6](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-all.html)
  (AAA; "Submissions are reversible").
- **P70 — The grid compacts vertically; a moved widget pushes the ones it lands on down.** Up/down steps swap with the
  nearest widget sharing columns, because compaction would undo a one-row nudge. Source:
  [react-grid-layout](https://github.com/react-grid-layout/react-grid-layout) (vertical compaction).

---

## 11. Visual design

Brickyard serves marketing and content pages (landing pages, articles, docs, forms) as well as app dashboards, so
each rule says where the two kinds of page differ. Every rule cites the page it rests on. Where a source is a secondary summary, or a rule is
Brickyard's own judgement, it says so.

### 11.1 Elevation: a border, a tone or a shadow

| What it is | Its edge | Token |
|---|---|---|
| Anything in the page flow: cards, panels, widgets, table and list rows, the app bar and nav | a 1 px `border`, or a tone step (`bg` → `surface` → `surface-raised`) | `--shadow-0` (none) |
| Small controls: buttons, fields, tags, segmented controls, switches | a `border-control` boundary (≥ 3:1, WCAG 1.4.11) | none, ever |
| Something over other UI it does not block: popover, menu, select list | border + `surface-overlay` + one shadow | `--shadow-overlay` |
| Something that blocks the page: dialog, drawer, bottom sheet | border + `surface-overlay` + scrim + a larger shadow | `--shadow-modal` |
| Something being moved by the pointer | the largest shadow | `--shadow-drag` |

- **P71 — Few levels, each with a job; flat is the default.** Elevation says "this is over that", so it belongs only
  to what is over something: overlays, modal surfaces and a dragged item. Cards and panels are part of the page and sit
  on a border or a tone. Hover does not raise a card: a clickable card shows hover with its border colour and an
  underlined title, not a shadow, which keeps the levels few (Brickyard's judgement; WCAG treats a hover shadow as
  supplemental anyway, [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  Every floating layer keeps its border as well as its shadow, because in forced-colours mode "box-shadow is forced to
  'none'" and the border is what is left ([MDN — forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)).
  Sources: Atlassian keeps raised and overlay elevations for UI that sits over other UI
  ([Atlassian elevation](https://atlassian.design/foundations/elevation)); Carbon layers by colour, not shadow
  ([Carbon colour](https://carbondesignsystem.com/elements/color/overview/), [layers](https://v9.carbondesignsystem.com/guidelines/layer));
  Material lets surface fills express elevation instead of shadows ([Material dark theme](https://m2.material.io/design/color/dark-theme)).
- **P72 — In dark mode a nearer surface is lighter; the shadow stays dark.** A shadow on a near-black ground is close
  to invisible, and a light "shadow" reads as a glow. So each theme has a
  `surface-overlay` one step lighter than `surface-raised` in dark mode; in light mode it is the theme's own
  `surface` colour (Munero: white) and the shadow does the lifting. Shadow colours
  (`shadow-key`, `shadow-ambient`) are darker than the ground in both modes. Every text colour must still pass 7:1 on
  `surface-overlay` (P23), which caps how light it can go. Sources: Material, "in a dark theme, shadows remain dark"
  and higher surfaces are lighter ([dark theme](https://m2.material.io/design/color/dark-theme)); Material 3 maps
  elevation to tone-based surface roles ([tone-based surfaces](https://material.io/blog/tone-based-surface-color-m3));
  Apple's base and elevated background sets, where the elevated set is brighter so foreground interfaces advance
  ([HIG dark mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)).
- **P73 — A shadow is real light: from above, two layers, tinted, bigger when higher.** No x offset; a tight key
  shadow for the edge plus a wide soft ambient one; the colour is the ground's hue darkened, not grey or black at a
  fixed alpha; each level up grows the offset and blur. Themes set `shadow-key` and `shadow-ambient` per mode and the
  shadow tokens use them. Sources: Material's key and ambient lights
  ([Material elevation](https://m1.material.io/material-design/elevation-shadows.html)); Refactoring UI ("use two
  shadows"; light comes from above); Microsoft, higher objects cast larger, softer shadows
  ([depth and shadow](https://learn.microsoft.com/en-us/windows/apps/design/layout/depth-shadow)); tinting with the
  ground's hue ([Josh Comeau, designing shadows](https://www.joshwcomeau.com/css/designing-shadows)). A stylised theme
  may draw its shadow hard (`0 4px 0`), but still from above, straight down, and darker than the ground.
- **P74 — No decorative shadows.** A shadow on a button or a resting card says it floats when it does not, and a
  shadow on everything means nothing reads as lifted. Buttons get their affordance from fill, border and label
  instead: NN/g found weak signifiers cost attention, and the fix is a clear signifier, not a fake depth on every
  element ([NN/g, flat UI elements](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/)).
  Polaris keeps button depth to a 1 px bevel ([Polaris shadow tokens](https://polaris.shopify.com/design/depth/shadow-tokens)).
  
  Two things that look like shadows are not elevation: inset strokes used as markers (the Meter track, the current-row
  and current-nav bars) are drawn lines and stay; and a shadow is never the focus indicator, because forced colours
  removes it (MDN, P71) — focus is the ring (P28, P88).

What the systems do (the evidence behind P71–P74):

- **Material 3** defines levels 0–5; "levels +4 and +5 are reserved for user-interacted states such as hover and
  dragged" ([Material Web elevation](https://github.com/material-components/material-web/blob/main/docs/components/elevation.md)).
  Its component tokens: outlined card level 0 with a 1 px outline, elevated card level 1, menu level 2, dialog level 3,
  filled button level 0, modal navigation drawer level 1, dragged elevated card level 4
  ([tokens v0_192: outlined card](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-outlined-card.scss),
  [menu](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-menu.scss),
  [dialog](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-dialog.scss),
  [elevated card](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-elevated-card.scss),
  [filled button](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-filled-button.scss),
  [navigation drawer](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-navigation-drawer.scss)).
  Every shadow is two layers: a key shadow (`0 1px 2px` at level 1, opacity 0.3) and a wider ambient one
  (`0 1px 3px 1px`, opacity 0.15), both growing with level
  ([_elevation.scss](https://raw.githubusercontent.com/material-components/material-web/main/elevation/internal/_elevation.scss)).
  In dark themes Material makes surfaces "lighter and more colorful at higher elevations" because shadows have less
  contrast on dark backgrounds ([MDC Android — Dark theme](https://github.com/material-components/material-components-android/blob/master/docs/theming/Dark.md)),
  since replaced by tonal surface colours ([MDC Android — Color](https://github.com/material-components/material-components-android/blob/master/docs/theming/Color.md)).
  
- **Carbon** separates layers by colour (base, layer 01, 02, 03) ([Carbon colour usage](https://carbondesignsystem.com/elements/color/usage/));
  its drop shadow appears behind open menus "to give the menu a perceived higher elevation"
  (`0 2px 6px rgba(0,0,0,.2)`, [Carbon dropdown](https://carbondesignsystem.com/components/dropdown/usage/), read via
  a search excerpt, so the wording is not confirmed end to end).
- **Polaris**: a short scale (`shadow-100` `0 1px 0 rgba(26,26,26,.07)` … `shadow-600`), shadows tinted
  `rgb(26 26 26)` rather than pure black, negative spread on the larger ones; Card uses `100`, Popover `300`
  ([shadow tokens](https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/shadow.ts),
  [Card.tsx](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Card/Card.tsx),
  [Popover.module.css](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Popover/Popover.module.css)).
- **Radix Themes**: a 6-step scale; 2–3 for classic cards, 4–5 for popovers, 6 for dialogs; every outer shadow starts
  with a 1 px ring, and the dark values use far stronger black alphas than light
  ([Radix shadows](https://www.radix-ui.com/themes/docs/theme/shadows), [shadow.css](https://raw.githubusercontent.com/radix-ui/themes/main/packages/radix-ui-themes/src/styles/tokens/shadow.css)).
- **Apple**: in Dark Mode, "base" colours are dimmer and "elevated" colours brighter, so foreground interfaces such as
  popovers and sheets "appear to advance" ([HIG — Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)).
- **Refactoring UI**: "Emulate a light source", "Use shadows to convey elevation", "Shadows can have two parts" (book
  contents, [refactoringui.com](https://www.refactoringui.com/)); the two parts are a tight, darker shadow and a
  larger, softer, more offset one ([Schoger notes](https://gist.github.com/ynotdraw/9351627d7509cc35813eeac4245cab3b), secondary).
- **Josh W. Comeau**: one light source for the whole page; keep the x:y offset ratio; as an element rises increase
  offset and blur and lower opacity; layer shadows; tint them with the background's hue instead of grey-black
  ([Designing beautiful shadows](https://www.joshwcomeau.com/css/designing-shadows/)).
- **WCAG and forced colours**: a drop shadow is "subsumed into the color closest in brightness" when measuring 1.4.11,
  and hover shadows are "supplemental" ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html));
  in forced-colours mode "box-shadow is forced to 'none'", so "use a border instead"
  ([MDN — forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)).

### 11.2 What makes an interface read as generic or machine-made

The tells, and the respected system or study that says why each one fails:

| Tell | Why it reads as generic or fails | Source |
|---|---|---|
| Content chopped into identical rounded cards, one radius on everything, the same soft grey shadow (`rgba(0,0,0,.1)`) under each, gradient washes as decoration | Listed verbatim as the "SaaS-card kit", one of five traits that AI-generated design "clusters around" | Anthropic, [frontend-design skill](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/frontend-design/skills/frontend-design/SKILL.md) |
| Default palettes: cream ground with a terracotta accent; near-black with one acid-green accent; purple-to-blue gradients | The same skill names the first two as tells; the purple gradient is the most-cited tell in practitioner write-ups (secondary, e.g. [925 Studios](https://www.925studios.co/blog/ai-slop-design-tells)) | frontend-design skill (above) |
| Template chrome: tracked-out ALL-CAPS eyebrow above every heading, `A · B · C` meta strings, a `→` on every link, numbered 01/02/03 markers on content that is not a sequence | "Defaults rather than choices"; "visual structure is information" | frontend-design skill (above) |
| Uniform spacing with no grouping | Proximity is how people see groups: "using varying amounts of whitespace to either unite or separate elements is key" | [NN/g — Proximity](https://www.nngroup.com/articles/gestalt-proximity/) |
| Everything the same size and weight, or everything shouting | Hierarchy guides the eye "in the order of intended importance"; no more than 3 type sizes, at most 2 large elements | [NN/g — Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) |
| Too many typefaces and weights; light weights | "Use as few typefaces as possible"; avoid Ultralight, Thin and Light | [Apple HIG — Typography](https://developer.apple.com/design/human-interface-guidelines/typography) |
| Washed-out grey text that fails contrast | Brickyard's floor is 7:1 (P23); Apple asks for 7:1 "especially in small text" | [Apple HIG — Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) |
| Glassmorphism (frosted translucent panels) | Readability fails where the background varies; use sparingly and check contrast against the real background | [NN/g — Glassmorphism](https://www.nngroup.com/articles/glassmorphism/) |
| Ultraflat controls with no signifier | Weak signifiers cost 22 % more time and 25 % more fixations; links styled as text were found by 50 % vs 86 % | [NN/g — Flat UI elements attract less attention](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/) |
| Emoji or mixed icon sets as icons | Interface icons need "a consistent size, level of detail, stroke thickness … and perspective"; emoji are full-colour pictures from another set (the emoji point is Brickyard's inference from that rule) | [Apple HIG — Icons](https://developer.apple.com/design/human-interface-guidelines/icons) |
| Decorative motion: fade-and-slide on every section, hover transitions on every card | "Read as AI-generated"; motion should answer a person's action (P33) | frontend-design skill (above) |
| Filler copy | "Copy can make a design feel as templated as the design itself" | frontend-design skill (above) |

**Copy.** `scripts/check-copy.mjs` fails `npm run check` on each tell below, naming the file, the line and the id, in
the docs (`copy:check`: README.md, CHANGELOG.md, docs/ and every component README) and in the built site
(`copy:check:built`). It also warns, without failing, on C2, C3, C5, C9, C11, C14–C16, C18, C21, C22 and C25. Each
tell's source is in the table. Quoted text, the titles of cited sources, code and the component names in `index.json`
are never judged, except by C26: it reads what the site publishes as the reader sees it, quotes and code included.

| Tell | Why it fails the reader | Source |
|---|---|---|
| C1 Inflated significance: "stands as a testament to", "plays a pivotal role" | Ties a detail to a grand theme instead of saying what it does | [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) |
| C4 Negative parallelism: "not just a library, but a platform" | Contrasts the subject with a claim nobody made | Wikipedia (above) |
| C27 Saying what the product is not, lacks or leaves out: "there is no CSS framework to add", "X is not the base", "may come later" | The reader came to learn what it does; an absence nobody asked about is a line to read for nothing | [GOV.UK: writing for user needs](https://www.gov.uk/guidance/content-design/user-needs) |
| C6 A trailing clause of significance: ", highlighting its commitment to quality" | Adds an unsourced judgement to a plain fact | Wikipedia (above) |
| C7 Vague attribution: "experts agree", "studies show" | A claim with no source the reader can check | Wikipedia (above) |
| C8 Marketese: "powerful", "seamless", "robust", "blazing fast" | Removing promotional words alone made a page 27 % more usable; with concise and scannable text, 124 % | [NN/g: Concise, scannable and objective](https://www.nngroup.com/articles/concise-scannable-and-objective-how-to-write-for-the-web/); [GOV.UK words to avoid](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/) |
| C10 A minimiser before an instruction ("simply wrap", "just add"), and "easy", "easily", "obviously", "of course" | A reader who finds the step hard is told the fault is theirs; the step itself is what helps. A temporal "just" ("just after Esc") is not one | [Google developer documentation style guide: word list](https://developers.google.com/style/word-list) |
| C12 A summary that repeats: "In summary", "Overall," | The page already said it | [GOV.UK: clear structure](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-structure/) |
| C13 Chat residue: "Certainly!", "I hope this helps" | Written as a reply to someone, not as content | Wikipedia (above) |
| C17 Emoji in a heading, a list item or a button | They stand where the reader needed a word; as icons they break the icon set (above) | [Mailchimp: grammar and mechanics](https://styleguide.mailchimp.com/grammar-and-mechanics/) |
| C20 A generic or question heading: "Overview", "Key features", "Why Brickyard?" | A heading says what its section holds; GOV.UK also rules out FAQs | GOV.UK: clear structure (above) |
| C23 Vague link text: "Learn more", "Click here", judged on the link's accessible name | Fails WCAG 2.4.9 Link Purpose (Link Only), Level AAA: Brickyard's own bar | [W3C: failure F84](https://www.w3.org/WAI/WCAG22/Techniques/failures/F84) |
| C24 A placeholder or markup residue: `[Your name]`, "Lorem ipsum", `**` showing as text | Text nobody finished | Wikipedia (above) |
| C26 A record of who asked instead of the rule, in what the site publishes: a person's name or quote, a sign-off or approval as the reason, a tracker, plan or gate id, a path into the plan, a decision date as attribution, a private host or an app that uses Brickyard | The reader needs the rule and its evidence; who asked for it, and when, is internal history that helps no task | [GOV.UK: meet user needs](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/meet-user-needs/) ("Publish only what's needed to meet that user need and nothing more"); [GOV.UK: change notes](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/change-notes/) (say what changed) |
| V1 A sparkle, stars, magic or wand icon for a "smart" feature | No participant in the study linked sparkles with AI; the icon needs a label anyway | [NN/g: the AI sparkles icon problem](https://www.nngroup.com/articles/ai-sparkles-icon-problem/) |
| V2 Decorative art in the hero: an image over 64 px with an empty `alt` or `aria-hidden` before the first section heading | People ignore purely decorative images | [NN/g: photos as web content](https://www.nngroup.com/articles/photos-as-web-content/) |
| V5 Gradient text (`background-clip: text`) or a glow (`text-shadow`) | Contrast changes across the glyph, so one 7:1 measurement (P23) cannot hold (Brickyard's inference from the WCAG 1.4.6 measurement) | [W3C: Understanding 1.4.6](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html) |
| V9 One destination behind primary links with different labels | Several calls to action for one action compete with each other (P84) | P84 (11.5) |

**Not tells** (Wikipedia, "Ineffective indicators"): perfect grammar, formal prose, a mixed register, a transition word
on its own ("Additionally") and an em dash on its own. The check never flags these: a check that does punishes good
writing. Spaced em dashes only warn (C18), above 1 per 150 words on a page of 150 words or more.

How respected systems avoid it, and what Brickyard takes:

- **P75 — A look is a set of decisions, each traceable to the subject and to a rule; nothing is there by default.**
  Each theme states its direction in its description and every token's `$description` says what it is for. A choice
  that matches a known tell is allowed when the brand pins it down (the skill itself says "the brief's own words always
  win"), but then the theme must not stack other defaults on top. Source: frontend-design skill (above).
- **P76 — Containers are earned.** Group with space first, a background step second, a border third, a card last
  (Carbon: space "can group associated information into sections without lines or other dividers",
  [Carbon spacing](https://carbondesignsystem.com/elements/spacing/overview/); Refactoring UI, "Use fewer
  borders", [book contents](https://www.refactoringui.com/), the text summarised in
  [Schoger notes](https://gist.github.com/ynotdraw/9351627d7509cc35813eeac4245cab3b), secondary; Apple: "negative
  space, container shapes, or separator lines", [HIG — Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
  On a content page most sections are not cards at all.

### 11.3 Type: scale, hierarchy, line length, line height

- **P77 — One modular scale per theme, few steps, each step a visible difference.** A scale is "a prearranged set of
  harmonious proportions" from a base size and a ratio ([Tim Brown, More Meaningful Typography](https://alistapart.com/article/more-meaningful-typography/)).
  GOV.UK uses seven points (16, 19, 24, 27, 36, 48, 80 px) and sets every line height to a multiple of 5 px for a
  vertical rhythm ([GOV.UK type scale](https://design-system.service.gov.uk/styles/type-scale/)). Adjacent steps
  must differ visibly: Butterick, "use the smallest increment necessary to make a visible difference"
  ([Headings](https://practicaltypography.com/headings.html)). A view uses at most three sizes (NN/g, 11.2).
- **P78 — Hierarchy comes from size, weight, colour and space together, not size alone.** Apple: "adjust weight, size,
  and color to emphasize important information" (HIG Typography, 11.2); Carbon: a "significantly larger light font
  can outrank a smaller bold one" ([Carbon typography](https://carbondesignsystem.com/elements/typography/overview/));
  Refactoring UI: "Size isn't everything", "De-emphasize to emphasize" (book contents, 11.2). Headings: at most three
  levels ("two is better"), set apart chiefly by space above and below, never all caps (Butterick, Headings).
- **P79 — Weights: regular, semibold, bold; a display weight only for display roles; never light.** Carbon uses Light,
  Regular and SemiBold, SemiBold "shouldn't be used for long text"; Apple avoids light weights (both above). Bold and
  italic "as little as possible" and never together ([Butterick — Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)).
- **P80 — Line length: 45–75 characters for prose; tool UIs may run to 80.** Butterick: 45–90 including spaces
  ([Line length](https://practicaltypography.com/line-length.html)); GOV.UK: "no more than 75 characters per
  line" and main content in a two-thirds column ([GOV.UK layout](https://design-system.service.gov.uk/styles/layout/));
  WCAG 1.4.8 (AAA): no more than 80 (P25). Brickyard: `--size-prose` for articles and docs aims at about 70ch;
  `--size-measure` (80ch) is the hard ceiling for any text block.
- **P81 — Line height: body at least 1.5; headings tighter (1.05–1.3); line height falls as size rises.** WCAG 1.4.8
  (AAA) requires at least 1.5 within paragraphs (P25), above Butterick's 120–145 %
  ([Line spacing](https://practicaltypography.com/line-spacing.html)), so AAA wins for body. GOV.UK's own scale
  shows the fall: 19/25 (1.32) body, 48/50 (1.04) for the largest heading (type scale, above).
- **P82 — Content pages use the expressive set; tool UIs the productive set.** Carbon: productive styles are
  condensed, "fixed in size", for product interfaces; expressive styles are larger and responsive, for "editorial and
  marketing work and long-form reading" (Carbon typography, above). Body size on the web: 15–25 px (Butterick,
  Summary); GOV.UK body is 19 px; Apple's iOS default is 17 pt (HIG Typography). Brickyard: 15–16 px body is the floor
  for dense tool screens; Prose reads at the theme's body size, and headlines use the fluid display roles (P53).

### 11.4 Spacing and proximity

- **P83 — One spacing scale on a 4 px base; space inside a group is smaller than space between groups.** Carbon:
  2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 … ([Carbon spacing](https://carbondesignsystem.com/elements/spacing/overview/));
  Material density moves in 4 px intervals (P48). Proximity: "items close together are likely to be perceived as part
  of the same group" (NN/g Proximity, 11.2); Carbon: "a high-importance element may need extra surrounding space" (above).
  A heading sits closer to the text it introduces than to the section before it (Butterick, Headings).

### 11.5 Visual weight and one primary action

- **P84 — One primary action per view or panel; everything else steps down.** GOV.UK: one default button for "the
  main call to action on a page", not "multiple default buttons on a single page"
  ([GOV.UK button](https://design-system.service.gov.uk/components/button/)); Carbon: "Primary buttons should
  only appear once per screen" (excluding header, modal, side panel), and more than three actions use tertiary or
  ghost ([Carbon button](https://carbondesignsystem.com/components/button/usage/)). Extends P11. On a landing page
  the hero holds the one primary; repeated calls to action further down are the same action, not new ones.

### 11.6 Density: tool UIs and content pages

- **P85 — Density follows the task.** Dashboards and tools: compact rows, productive type, borders and tables doing
  the grouping, more on screen (P48, Carbon productive). Content and marketing: comfortable density, larger body,
  generous section space, a two-thirds or prose column (GOV.UK layout; Carbon expressive). NN/g: flat, sparse styling
  works best "when the site has low information density"; dense content needs stronger signifiers (NN/g flat UI,
  11.2). Targets never shrink with density (P27, P48).

### 11.7 Icons: size and optical alignment

- **P86 — Icons come in a few sizes tied to the text beside them, one colour, one stroke weight, and a label.**
  Carbon: 16 px default, 20/24/32 allowed; 16 and 20 px suit 14 and 16 px text; keep the icon-to-text ratio; icon
  colour matches the adjacent text; centre icons vertically on the text, not on the baseline; interactive icons get a
  44 px target ([Carbon icons](https://carbondesignsystem.com/elements/icons/usage/)). Apple: "match the weights
  of interface icons and adjacent text"; asymmetric icons are centred optically, the nudge baked into the asset's
  padding (HIG Icons, 11.2); SF Symbols scales are "defined relative to the cap height" of the text
  ([HIG — SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols)). NN/g: "a text
  label must be present alongside an icon" except the few universal ones (home, print, search)
  ([NN/g — Icon usability](https://www.nngroup.com/articles/icon-usability/)).

### 11.8 Colour

- **P87 — Neutrals do most of the work, the accent is scarce, and status colours mean only status.** The 60-30-10
  split (dominant, secondary, accent) comes from interior design (attributed to Grimley & Harris Smith, *Universal
  Principles of Interior Design*, 2022, per a secondary summary; no UI-design primary source was found), so Brickyard
  uses it only as a heuristic. The UI sources say the same thing more precisely: "almost everything in an interface is
  grey" and accent colours mark meaning, red for destructive, yellow for warning, green for positive
  ([Refactoring UI — Building your color palette](https://www.refactoringui.com/previews/building-your-color-palette));
  "limit your color use to 2 primary and 2 secondary colors" and "reserve warm bright colors, like red, for warnings
  or errors" (NN/g hierarchy, 11.2); "avoid using the same color to mean different things" and never colour alone
  ([Apple HIG — Color](https://developer.apple.com/design/human-interface-guidelines/color); P32). So
  `danger`, `warning`, `success`, `info` never decorate, the action colours mark the primary action, and the
  accent marks links, the current place and focus, not section backgrounds.

### 11.9 Focus states that look designed

- **P88 — Focus is a designed part of every control: one ring style everywhere, following the control's radius,
  visible on every surface, never removed.** WCAG 2.4.13 (AAA): an indicator at least as large as a 2 CSS px perimeter
  with 3:1 change of contrast ([Understanding 2.4.13](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html));
  GOV.UK pairs yellow with a thick black edge so the indicator contrasts on light and dark backgrounds alike
  ([GOV.UK focus states](https://design-system.service.gov.uk/get-started/focus-states/)); NN/g: removing it "is
  catastrophic … replace it with a design that is consistent with your site's look-and-feel"
  ([NN/g — Keyboard accessibility](https://www.nngroup.com/articles/keyboard-accessibility/)). Extends P28. A
  shadow is never the focus indicator (shadows vanish in forced colours, P71, P74).

### 11.10 Empty and error states

- **P89 — Empty and error states are designed screens, not leftovers.** Empty: system status, a learning cue and a
  direct path to the key task ([NN/g — Empty states](https://www.nngroup.com/articles/empty-state-interface-design/);
  P19a), at the size of the region it replaces, without a stock illustration as filler. Errors: next to their source,
  bold and high-contrast, with redundant cues (border, icon and text), "never use exclusively color or animation"
  ([NN/g — Error-message guidelines](https://www.nngroup.com/articles/error-message-guidelines/); P14).

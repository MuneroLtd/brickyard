# Theming Brickyard

A theme restyles everything: colour, type, spacing, density, shape, borders, shadows, sizes, breakpoints and motion.
The components' CSS reads tokens only. The rules behind this are
[PRINCIPLES.md](PRINCIPLES.md) §8–9 (P44–P60).

Brickyard ships one theme, Munero (`themes/munero.tokens.json`): slate and amber, condensed Archivo headings, Source Sans 3
text, 4 and 8 px corners, no shadows at rest and short motion. It passes WCAG 2.2 AAA contrast on every pair Brickyard draws, in light and dark. A theme of your own passes the same
checks: see [Making a theme](#making-a-theme).

## Using themes

```tsx
import '@munero/brickyard/styles.css'           // the Munero theme, its fonts, the reset
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Theme } from '@munero/brickyard/Theme'

<BrickyardProvider theme="munero" colorScheme="system" density="comfortable">
  <App />
  {/* a subtree in another theme, scheme or density; every prop not set is inherited */}
  <Theme colorScheme="dark">
    <ChannelPanel />
    <Theme density="compact">…</Theme>
  </Theme>
</BrickyardProvider>
```

- **Runtime switching:** change a prop. Themes are custom properties scoped by data attributes (`data-by-theme`,
  `data-theme`, `data-density`), so the page restyles at once with no reload or rebuild.
- **Nesting:** a `<Theme>` element re-declares every token for its subtree, so a nested theme, scheme or density
  resolves correctly at any depth. It paints the theme's ground (`surface={false}` to skip).
- **Overlays:** dialogs, drawers, popovers, menus, tooltips, option lists and toasts are drawn in `<body>` with the theme they
  were opened in (`useThemeAttributes()`), so a dialog opened in a dark panel is a dark dialog.
- **In JavaScript:** `useTheme()` gives `{ theme, colorScheme, density, info }`; `info` is the theme's id, label and
  `breakpoints` (its size-class widths). `THEMES` lists every shipped theme (id, label, description, breakpoints) for
  switchers.
- **Strict CSP:** themes need no inline styles. A few components, such as Progress, Slider and WidgetGrid, set `style` for a
  measured size or position. In the browser React sets it in a way a strict `style-src` allows; HTML rendered on a server
  holds it as an attribute, which such a policy blocks.

## Making a theme

A theme is one JSON file. The package's `theme` command checks it and writes the CSS file your app imports.
The steps below make Harbour: sea blue on pale green-grey, round buttons, one typeface.

### 1. Copy the Munero theme

```sh
mkdir -p src/theme
cp node_modules/@munero/brickyard/themes/munero.tokens.json \
   src/theme/harbour.tokens.json
```

At the top of the copy, replace what `$extensions.brickyard` holds with your theme's id and label. The id is small
letters, digits and hyphens. The label is the name people see in a theme switcher.

```json
{
  "$extensions": {
    "brickyard": { "id": "harbour", "label": "Harbour" }
  }
}
```

### 2. Set the values

The file uses the W3C Design Tokens format: each token has a `$type` and a `$value`. Keep every token and change its
value; the [token reference](#token-reference) says what each one is for. A value can point at another token by its
path in braces.

```json
{
  "primitive": {
    "color": {
      "blue-800": { "$type": "color", "$value": "#123f86" }
    }
  },
  "color": {
    "light": {
      "action": { "$type": "color", "$value": "{primitive.color.blue-800}" }
    }
  }
}
```

- **Colours.** Set both `color.light` and `color.dark`. Dark is a palette of its own, not the light one inverted.
  `primitive` holds the raw colours, under any names you like; components never read it.
- **Lengths** are in `px` or `rem`. What the format cannot say, such as `80ch` or a shadow made of two tokens, goes in
  `$extensions.brickyard.css` on the token, with `$value` left at `0 px` (`[]` for a shadow). To use a plain length
  there instead, set `$value` and remove `css`.
- **Display type** may grow with the window: set `$extensions.brickyard.fontSize` to
  `clamp(<rem>, <rem> + <vi>, <rem>)`. The rem in the middle keeps zoom working. The token's own `fontSize`
  is the clamp's largest size. Leave body and control sizes fixed.
- **Pointer targets.** `size.target`, `size.row` and `size.nav-item` are at least 44 px. `density.compact` can shrink
  spacing and rows, but no row under 44 px, and never the target.
- **Smallest sizes.** The focus ring is at least 2 px, border widths 1 px, body and field text 15 px, any other text and
  icons 12 px.
- **Breakpoints** are in `px`, each wider than the one before, and the first is over 320 px.
- **One component** can differ from the rest through a [component token](#component-tokens). Harbour's buttons are round:

```json
{
  "component": {
    "button": {
      "radius": { "$type": "dimension", "$value": "{radius.pill}" }
    }
  }
}
```

### 3. Fonts

The fonts Munero uses come with `styles.css`. To use another, put its woff2 file beside the theme, with its licence, and
name it in `faces` on the family. `src` is the path from the theme file, and `weight` is one weight or a range. A font
with several widths takes `"stretch": "62% 125%"`, and an italic file takes `"style": "italic"`.

```json
{
  "font": {
    "family": {
      "body": {
        "$type": "fontFamily",
        "$value": ["Atkinson Hyperlegible Next", "Verdana", "system-ui", "sans-serif"],
        "$extensions": {
          "brickyard": {
            "faces": [{ "src": "./fonts/AtkinsonHyperlegibleNext-latin.woff2", "weight": "200 800" }]
          }
        }
      }
    }
  }
}
```

Give your files a family name that `styles.css` does not already load. A family needs its `faces` once, even when two
families use the same font. The browser downloads the file only when the
theme is on the page.

### 4. Check it and write the CSS

```sh
npx @munero/brickyard theme src/theme/harbour.tokens.json
```

This writes `src/theme/harbour.css`; give a second path to write it elsewhere. The command checks that every token is
there and readable, that no size is under its smallest, that zoom enlarges fluid type, that breakpoints rise, and that
every pair of colours Brickyard draws passes WCAG 2.2 AAA in light and dark: text at 7:1, and control edges, marks and
focus rings at 3:1. When something is wrong it writes nothing and names each token, the fault and the fix:

```text
color.light.on-action
  This is too close to action (6.57:1); text needs 7:1 (WCAG 2.2 AAA, 1.4.6).
  Make on-action lighter, or action darker.

src/theme/harbour.tokens.json: 1 problem. No stylesheet written.
```

Run it again after each change to the theme file. It replaces only a stylesheet it wrote itself. Commit both files, or add the command to your build.

### 5. Use it

Import the CSS after `styles.css`, and list the theme on `BrickyardProvider`. The command prints the entry to copy.

```tsx
import '@munero/brickyard/styles.css'
import './theme/harbour.css'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'

const themes = [
  { id: 'harbour', label: 'Harbour', breakpoints: { medium: 560, expanded: 900, large: 1280, xlarge: 1720 } },
]

export function Root() {
  return (
    <BrickyardProvider theme="harbour" themes={themes}>
      <App />
    </BrickyardProvider>
  )
}
```

- `<Theme theme="harbour">` and AppShell's `mainTheme="harbour"` read the same list, so one entry serves the whole app.
- The entry's `breakpoints` are what layout measures against. Update them when the theme file's change.
- An id that is neither shipped nor in `themes` logs a warning in development. `useTheme().info` is then `undefined`,
  and layout stays in its compact form.
- A page rendered on the server should carry `data-by-theme="harbour"` on `<html>`, so the first paint is already in
  your theme.

### 6. Look at it

The command cannot see. Open your app's main screens in light and dark, comfortable and compact, on a phone and a wide
window. Tab through a form to see the focus ring, and open a dialog. The command
does not check that a component token's name is one a component reads: compare it with the table below.

## Component tokens

A component reads its component tokens with a fallback, so a theme sets only the ones it changes, under
`component.<component>.<name>` in the file. Set them there, not in CSS on an element around the component: every themed
element clears the component tokens of the other themes, so a theme nested in yours keeps its own look.

| Token | Falls back to | Component |
|---|---|---|
| `--button-radius`, `--button-border-width` | `--radius-control`, `--border-width-1` | Button |
| `--card-radius`, `--card-border-width` | `--radius-card`, `--border-width-1` | Card, Widget |
| `--checkbox-radius` · `--radio-dot-inset` · `--switch-track-width/-height`, `--switch-thumb-size/-inset/-travel` | 3 px · 3 px · 40/24 px, 16/3/16 px | Checkbox, RadioGroup, Switch geometry |
| `--kbd-padding-inline`, `--kbd-gap` · `--link-focus-radius` · `--meter-radius` · `--skeleton-line-height` | 5/3 px · 2 px · 3 px · 12 px | Kbd, Link, Meter, Skeleton |
| `--disclosure-name-basis` | 12rem | Disclosure |
| `--logview-height` | the smaller of 24rem and 60% of the window | LogView |
| `--numberfield-width` · `--pageheader-title-basis` · `--row-main-basis` · `--tag-pill-padding-block` | 7.5rem · 16rem · 12rem · 3 px | NumberField, PageHeader, RowList, Tag |
| `--slider-label-width`, `--slider-track-min-width`, `--slider-value-width`, `--slider-value-max-width` · `--slider-rail-height` · `--slider-knob-size` | 84 px, 4rem, 64 px, 40% · 6 px · 24 px | Slider geometry |
| `--chapterlist-width`, `--chapterlist-text-width`, `--chapterlist-max-width` | 13rem, 11rem, 20rem (320 px; never over 80% of the strip either) | ChapterList's equal chapter widths, with and without a thumbnail |

## Token reference

Every theme sets every token here and no others. The values are Munero's.

One width is not a theme's to set. Dialog, Drawer, CommandPalette, KeyValue, PageHeader and an AppNav outside an AppShell change layout at a fixed
1000 px, because a CSS media or container query cannot read a custom property.

<!-- Token tables: written by npm run tokens from themes/munero.tokens.json. Do not edit. -->

### Colour

In the file: `color.light.<name>` and `color.dark.<name>`. Components read these names only, so each one is a job, not a hue.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | `#f3f5f7` | `#0a0f14` | App background behind cards and panels. |
| `--surface` | `#ffffff` | `#111922` | Cards, panels, top bar, navigation. |
| `--surface-raised` | `#e8edf1` | `#18222d` | Inset areas, skeletons, hover on secondary controls. |
| `--surface-overlay` | `#ffffff` | `#1c2733` | Popovers, menus, dialogs and drawers: what floats over the page. White in light mode, where the shadow lifts it. |
| `--shadow-key` | `#0f1d2a2e` | `#01030566` | The tight key shadow under a floating surface: the ground's slate hue, not black, at 18%. |
| `--shadow-ambient` | `#0f1d2a1f` | `#0103054d` | The wide, soft ambient shadow around a floating surface: slate at 12%. |
| `--ink` | `#121c26` | `#e3eaf0` | Primary text and icons. |
| `--ink-muted` | `#3d4d5c` | `#aabbca` | Secondary text: timestamps, units, captions, inactive navigation. |
| `--border` | `#cdd6de` | `#243140` | Decorative dividers and card outlines; never a control boundary. |
| `--border-control` | `#3d4d5c` | `#aabbca` | Boundaries of inputs, selects and secondary buttons (>= 3:1, WCAG 1.4.11). |
| `--accent` | `#733e00` | `#f4aa3d` | Interactive: links and the current place in navigation. |
| `--on-accent` | `#ffffff` | `#1a1205` | Text and icons on an accent fill. |
| `--action` | `#f4aa3d` | `#f4aa3d` | The main action's fill: the primary button. |
| `--on-action` | `#1a1205` | `#1a1205` | Text and icons on the main action. |
| `--action-edge` | `#733e00` | `#f4aa3d` | The main action's edge (>= 3:1 on every plane, WCAG 1.4.11): it carries the shape where the fill is pale. |
| `--selected` | `#3d4d5c` | `#aabbca` | What is chosen or filled: a checked box, a switch that is on, the bar of a selected row, progress. |
| `--on-selected` | `#ffffff` | `#0a0f14` | Marks and text on a selected fill. |
| `--selected-soft` | `#e8edf1` | `#1f2b37` | Tint behind what is selected or current. |
| `--focus` | `#733e00` | `#f4aa3d` | Keyboard focus ring. |
| `--info` | `#3d4d5c` | `#aabbca` | Information: info notices and tags, level bars. |
| `--info-soft` | `#e8edf1` | `#18222d` | Tint behind info notices and tags. |
| `--success` | `#01545c` | `#52cad4` | Healthy, online, done. |
| `--success-soft` | `#d4ecee` | `#10313a` | Tint behind success tags. |
| `--warning` | `#733e00` | `#f4aa3d` | A temporary or declared condition the user should know about. |
| `--warning-soft` | `#f7e6cf` | `#3a2a12` | Tint behind warning notices and tags. |
| `--danger` | `#9c0300` | `#ffa092` | Faults, errors, destructive actions. |
| `--danger-soft` | `#fbe3e0` | `#3a1714` | Tint behind fault notices, tags and danger buttons. |
| `--special` | `#5832a6` | `#c2adff` | A category set apart (restricted, private, beta). |
| `--special-soft` | `#ebe4fa` | `#261d40` | Tint behind special tags. |
| `--scrim` | `#05080c` | `#05080c` | The veil behind modal overlays: dark in both modes, used translucent. |

### Font families

In the file: `font.family.<name>`. A family can carry its font files ([step 3](#3-fonts)).

| Token | Munero | Used for |
| --- | --- | --- |
| `--font-display` | `Archivo, "Arial Narrow", "Helvetica Neue", Arial, sans-serif` | Headlines, page titles and the wordmark. |
| `--font-body` | `"Source Sans 3", "Segoe UI", system-ui, -apple-system, sans-serif` | Running text, labels and controls. |
| `--font-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | Numbers, ids and code. |

### Font weights

In the file: `font.weight.<name>`.

| Token | Munero | Used for |
| --- | --- | --- |
| `--font-weight-regular` | `400` | Running text. |
| `--font-weight-semibold` | `600` | Small labels and table heads. |
| `--font-weight-bold` | `700` | Labels, buttons and headings. |
| `--font-weight-display` | `750` | Headings in the display family. |

### Text sizes

In the file: `font.size.<name>`. The steps for small text inside components.

| Token | Munero | Used for |
| --- | --- | --- |
| `--font-size-2xs` | `0.8125rem` | Tab-bar labels. |
| `--font-size-xs` | `0.8125rem` | Table heads, mono meta. |
| `--font-size-sm` | `0.875rem` | Field labels, hints, captions inside controls. |
| `--font-size-md` | `0.875rem` | Button and tab labels. |
| `--font-size-base` | `1rem` | Field values, row titles. |
| `--font-size-lg` | `1.125rem` | Panel headings. |
| `--font-size-xl` | `1.375rem` | Dialog and empty-state headings. |

### Line heights

In the file: `font.leading.<name>`.

| Token | Munero | Used for |
| --- | --- | --- |
| `--leading-tight` | `1.3` | Labels and one-line controls. |
| `--leading-snug` | `1.4` | Dense rows. |
| `--leading-body` | `1.5` | Running text (WCAG 1.4.8). |

### Type roles

In the file: `typography.<name>`. Each is a CSS `font` value; a second property with `-stretch` on the end holds its width (`font-stretch`).

| Token | Munero | Used for |
| --- | --- | --- |
| `--type-display-hero` | `750 clamp(2.25rem, 1.75rem + 2.2vi, 3.5rem)/1.05 var(--font-display)` | Landing and marketing headlines: the expressive set (P82), fluid from phone to desktop (P53). |
| `--type-display-xl` | `750 2rem/1.05 var(--font-display)` | Page titles. |
| `--type-display-l` | `750 1.6rem/1.05 var(--font-display)` | Page titles on a phone; section titles. |
| `--type-wordmark` | `800 1.45rem/1 var(--font-display)` | The app's name in the header. |
| `--type-body` | `400 1rem/1.5 var(--font-body)` | Running text and controls; blocks of text at line height 1.5 (WCAG 1.4.8). |
| `--type-label` | `700 1rem/1.3 var(--font-body)` | Card and panel headings. |
| `--type-caption` | `400 0.875rem/1.5 var(--font-body)` | Helper text under controls; line height 1.5 (WCAG 1.4.8). |
| `--type-data-xl` | `600 1.7rem/1 var(--font-mono)` | One large number, in tabular figures. |
| `--type-data` | `400 0.8125rem/1.4 var(--font-mono)` | Times, ids and counts in rows, in tabular figures. |
| `--type-chip` | `600 0.8125rem/1.3 var(--font-mono)` | Tags. |

### Space

In the file: `space.<name>`, and `density.compact` for the compact value. Padding and gaps.

| Token | Munero | Compact | Used for |
| --- | --- | --- | --- |
| `--space-px` | `1px` | the same | Hairline nudges. |
| `--space-0-5` | `2px` | the same | Between a label and its hint. |
| `--space-1` | `4px` | the same | Gap inside chips and dense rows. |
| `--space-1-5` | `6px` | the same | Inside compact clusters. |
| `--space-2` | `8px` | the same | Gap between chips and small controls. |
| `--space-2-5` | `10px` | `9px` | Row padding, inline control padding. |
| `--space-3` | `12px` | `10px` | Card inner padding (vertical). |
| `--space-4` | `14px` | `12px` | Card inner padding on phone; content gutter on phone. |
| `--space-4-5` | `16px` | `13px` | Between form fields. |
| `--space-5` | `18px` | `14px` | Gap between cards on desktop. |
| `--space-6` | `24px` | `18px` | Content gutter on desktop. |
| `--space-7` | `32px` | `24px` | Between page sections on desktop. |
| `--space-8` | `48px` | `32px` | Empty-state padding. |
| `--space-gutter` | `16px` | `12px` | Page side padding (Container) and the gap between grid columns. |
| `--space-section` | `24px` | `16px` | Between the sections of a page (Stack gap "section"). |
| `--space-paragraph` | `0.75em` | the same | Gap between paragraphs in a block of text: 1.5 times the line spacing at line height 1.5 (WCAG 1.4.8). |

### Corners

In the file: `radius.<name>`.

| Token | Munero | Used for |
| --- | --- | --- |
| `--radius-1` | `4px` | Chips, buttons and inputs. |
| `--radius-2` | `8px` | Cards, panels, banners, segmented controls. |
| `--radius-3` | `14px` | Bottom sheets. |
| `--radius-pill` | `999px` | Status pills. |
| `--radius-control` | `4px` | Buttons, fields, chips. |
| `--radius-card` | `8px` | Cards, notices, popovers, dialogs. |
| `--radius-sheet` | `14px` | The top corners of a bottom sheet. |

### Border widths

In the file: `borderWidth.<name>`.

| Token | Munero | Used for |
| --- | --- | --- |
| `--border-width-1` | `1px` | Hairlines: card and control borders, dividers. |
| `--border-width-2` | `2px` | Emphasis: checkbox and radio boxes, invalid fields, the error summary. |
| `--border-width-3` | `3px` | Markers: the current tab, a selected row. |

### Focus ring and underline

In the file: `stroke.<name>`.

| Token | Munero | Used for |
| --- | --- | --- |
| `--focus-width` | `2px` | The focus ring (WCAG 2.4.13: at least 2 px). |
| `--focus-offset` | `2px` | Gap between a control and its focus ring. |
| `--underline-offset` | `2px` | Link underlines. |

### Sizes

In the file: `size.<name>`, and `density.compact` for the compact value. `size.target` is at least 44 px and density never changes it.

| Token | Munero | Compact | Used for |
| --- | --- | --- | --- |
| `--size-target` | `44px` | the same | Minimum pointer target (WCAG 2.5.5 AAA). Density never changes it. |
| `--size-row` | `48px` | `44px` | List row height. |
| `--size-nav-item` | `56px` | `48px` | Tab-bar item height. |
| `--size-chip` | `32px` | the same | Removable tag height (its remove button keeps the 44 px target). |
| `--size-icon` | `20px` | the same | Navigation icons. |
| `--size-icon-sm` | `18px` | the same | Icons in buttons; checkbox and radio boxes. |
| `--size-icon-xs` | `16px` | the same | Select chevron. |
| `--size-dot` | `8px` | the same | Status dot in a pill tag. |
| `--size-meter` | `10px` | the same | Meter and progress bar height. |
| `--size-stripe` | `4px` | the same | Hatched pattern stripe. |
| `--size-stripe-repeat` | `7px` | the same | Hatched pattern period. |
| `--size-dialog-md` | `560px` | the same | Dialog and drawer width. |
| `--size-dialog-lg` | `760px` | the same | Large dialog width. |
| `--size-search` | `400px` | the same | Search field width. |
| `--size-popover` | `320px` | the same | Popover max width. |
| `--size-measure` | `80ch` | the same | Longest line of running text (WCAG 1.4.8: 80 characters). |
| `--size-prose` | `44rem` | the same | Empty-state text block width. |
| `--size-container` | `1200px` | the same | Container "page" max width. |
| `--size-container-wide` | `1600px` | the same | Container "wide" max width. |
| `--size-widget-row` | `80px` | `64px` | One grid row of a widget page (a widget h of 2 is two rows plus the gap). |
| `--size-grid-sm` | `12rem` | the same | Grid minItemWidth sm; Split side width sm. |
| `--size-grid-md` | `16rem` | the same | Grid minItemWidth md; Split side md. |
| `--size-grid-lg` | `20rem` | the same | Grid minItemWidth lg; Split side lg. |
| `--size-grid-xl` | `26rem` | the same | Grid minItemWidth xl; Split side xl. |
| `--size-aside` | `20rem` | the same | AppShell aside width on large screens. |
| `--size-rail-compact` | `6rem` | the same | AppNav compact rail width (railSize compact): each item an icon over a short label that wraps. |

### Shadows

In the file: `shadow.<name>`. Only what floats casts one. Each is built from the scheme's `shadow-key` and `shadow-ambient` colours.

| Token | Munero | Used for |
| --- | --- | --- |
| `--shadow-0` | `none` | Flat: everything in the page flow (cards, panels, widgets, buttons, fields). Their edge is a border or a tone. |
| `--shadow-overlay` | `0 1px 2px var(--shadow-key), 0 4px 12px var(--shadow-ambient)` | Popovers, menus and select lists: one step above the page. A lighter surface in dark mode does the lifting. Two layers, light from above: a tight key shadow and a soft ambient one. |
| `--shadow-modal` | `0 2px 4px var(--shadow-key), 0 12px 32px var(--shadow-ambient)` | Dialogs and drawers: higher, so larger and softer. |
| `--shadow-drag` | `0 4px 8px var(--shadow-key), 0 20px 48px var(--shadow-ambient)` | Something being dragged: the highest level, the largest and softest shadow. |

### Breakpoints

In the file: `breakpoint.<name>`. The widths where the size classes start, measured on a component's own container. Layout reads them from the theme's entry in `themes`, so the entry holds the same numbers.

| Token | Munero | Used for |
| --- | --- | --- |
| `--bp-medium` | `600px` | Window size class medium (Android/M3: 600 dp). |
| `--bp-expanded` | `840px` | Window size class expanded (840 dp). |
| `--bp-large` | `1200px` | Window size class large (1200 dp). |
| `--bp-xlarge` | `1600px` | Window size class extra-large (1600 dp). |

### Motion

In the file: `motion.<name>`. Reduced motion and test mode override every theme.

| Token | Munero | Used for |
| --- | --- | --- |
| `--motion-state` | `100ms cubic-bezier(0.2, 0, 0, 1)` | Button press, focus ring, switch thumb. |
| `--motion-enter` | `200ms cubic-bezier(0, 0, 0, 1)` | Menus, banners and status lines arriving. |
| `--motion-exit` | `150ms cubic-bezier(0.3, 0, 1, 1)` | Menus, banners and status lines leaving. |
| `--motion-overlay` | `300ms cubic-bezier(0.05, 0.7, 0.1, 1)` | Drawers, sheets and dialogs arriving. |
| `--motion-overlay-exit` | `200ms cubic-bezier(0.3, 0, 1, 1)` | Drawers, sheets and dialogs leaving. |
| `--motion-pulse` | `2000ms cubic-bezier(0.42, 0, 0.58, 1) infinite` | Loops: the live dot, a waiting ring, and the bar of a list being refreshed; `animation` only. Stops while the tab is hidden. |
| `--motion-travel` | `4px` | How far menus and banners move as they enter and leave. |
| `--motion-travel-full` | `100%` | Drawers and sheets travel their own width or height. |

<!-- End of the token tables. -->

## How the CSS is generated

`npx @munero/brickyard theme` writes one `@layer tokens.themes` block per theme:

- `[data-by-theme="<id>"]` (and for Munero also `:root:not([data-by-theme])`): every shared token, the component
  tokens and the light colours;
- the dark colours under `prefers-color-scheme: dark` unless the element says `data-theme="light"`, and always with
  `data-theme="dark"`;
- the compact overrides with `data-density="compact"`.

`motion-overrides.css` (`@layer tokens.overrides`, after the themes) turns every motion token to 1 ms (loops off,
travel 0) under `prefers-reduced-motion`, the app's reduce-motion setting and test mode, in every theme (P37, P42).

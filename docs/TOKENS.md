# Tokens (1.0 foundation)

The names every component and app uses from 1.0. Values live in `tokens/tokens.json` (edit there, then
`npm run build:tokens`); this page is the contract the 1.0 tickets build on. Components and apps use the semantic
utilities only, never a hex.

One look for every brand: the Flat / Sharp / Soft styles and `data-style` are gone. A brand changes only its two fills,
its fonts, its logo and its voice (`docs/BRANDS.md`).

## Surfaces: pure neutral, the same for every brand

| Utility | Role | Dark | Light |
|---|---|---|---|
| `bg-canvas` | page background, frame around the panels | #101010 | #f4f4f4 |
| `bg-app` | content column, holds the route header; the panel colour inside the AppShell content card (`SHELL_CARD` sets `--semi-app: var(--semi-panel)`), so sticky strips on `bg-app` match the card | #161616 | #fafafa |
| `bg-panel` | nav panel, content card, sub-nav card, modal, popover | #1a1a1a | #ffffff |
| `bg-field` | input fill at rest | #222222 | #ffffff |
| `bg-field-focus` | input fill on focus (one step darker) | #161616 | #f7f7f7 |
| `bg-raised` | segmented track, toolbar buttons, nav group dividers | #2b2b2b | #efefef |
| `bg-raised-2` | active pill of a segmented control (on `raised`) | #424242 | #ffffff |

Kept from 0.x (neutral, derived from the above): `bg-panel-0…4`, `bg-card`, `bg-card-field`, `bg-tint` /
`bg-tint-hover` (until the 1.0 buttons replace them with `subtle-button`), `bg-inverted` / `bg-inverted-hover` /
`text-on-inverted` (the opposite of the page: checked controls, the inverse button).

`bg-track` (1.12.0) is the neutral fill that must show on any surface (progress and slider track, skeleton, off
switch, gray tiles): translucent (the contrast colour at 15% dark, 14% light), so it never equals what it sits on. The table row fills (`stripe`, `stripe-alt`, `stripe-hover`,
`stripe-selected`, `stripe-active`: 2 / 6 / 11 / 14 / 18% of the contrast colour) are private to Semi's tables: no utility.

## Text tiers

| Utility | Use | Dark | Light |
|---|---|---|---|
| `text-strong` | titles, active items, values | #f5f5f5 | #111111 |
| `text-body` | card text, body | #e3e3e3 | #2b2b2b |
| `text-muted` | descriptions, inactive tabs / nav, breadcrumb, placeholders | #b1b1b1 | #4f4f4f |
| `text-faint` | group labels, kbd hints, "Untitled" | #8a8a8a | #656565 |

Every tier reaches 4.5:1 on `panel`, `app`, `canvas` and `bg-card` in its theme; `text-strong`, `text-body` and
`text-muted` also on `bg-card-field`, `bg-raised` and on `bg-item-hover` / `bg-item-selected` / `bg-item-checked` over
the panel and over the card (a checked or selected row in a card table). The token build checks every pair
(`scripts/token-css.mjs` `aaErrors` resolves the `color-mix()` surfaces and composites the translucent fills) and a
failing value fails `npm run build:tokens` and `npm run check`. `text-faint` is for the page surfaces and the card
only: on `bg-card-field`, `bg-raised` or an item fill use `text-muted` or stronger. The muted and faint values are the
lightest (light) / darkest (dark) greys that pass all of these (worst pair about 4.55:1: muted on a selected row in a
card, faint on the card). Known limit (not checked): an item fill is only checked over panel and card; `text-muted` on `bg-item-selected`
over `bg-raised` or `bg-card-field` is about 4.0:1 in dark, so a selected row never sits on those two surfaces.

`text-strong` replaces `text-contrast`. The contrast colour itself (pure white in dark, pure black in light) is the
private `--semi-contrast`, which every line and fill below mixes; it has no utility.

## Lines and fills (from the contrast colour)

| Utility | Use | Dark | Light |
|---|---|---|---|
| `border-field-line` | input border at rest | white 10% | black 10% |
| `border-field-line-focus` | input border on focus | white 25% | black 25% |
| `border-outline-line` | outline buttons, a selected card's border | white 20% | black 20% |
| `bg-item-hover` | hover on rows, nav and sub-nav items | white 4% | black 3% |
| `bg-item-selected` | selected nav / sub-nav item, selected row (the open record), selected option | white 9% | black 5% |
| `bg-item-checked` | checked rows / cards in selection mode | white 7% | black 4% |
| `bg-subtle-button` | ordinary content button fill | white 5% | black 4% |

The item fills step hover < checked < selected in both themes and stay quiet (1.12.0): a mark or a weight says which
row is chosen, the fill only backs it up.

Kept: `border-line`, `border-line-hover`, `border-divider`, `border-control-line` (checkboxes, radios; the 1.0 fields
move to `field-line`). Focus is neutral: `outline-focus` / `border-focus` are the strong text colour (≥ 3:1 on every
surface), never the brand.

### Increase contrast (`prefers-contrast: more`, #245, 1.5.0+)

When the system asks for more contrast, these tokens take other values in both themes, however the theme is chosen
(`data-theme`, `.dark` / `.light`, the system theme) and on any themed wrapper. Nothing to set and no class to add: the
values are tokens.json "contrast", and `tokens.css` carries them in one media block (the scoped entry includes it).

| Token | Dark: before, then under the setting | Light: before, then under the setting |
|---|---|---|
| `text-muted` (one tier up: body's value) | #b1b1b1, #e3e3e3 | #4f4f4f, #2b2b2b |
| `text-faint` (one tier up, a step past muted's value) | #8a8a8a, #c4c4c4 | #656565, #454545 |
| `border-line` | white 12%, #9a9a9a | black 8%, #626262 |
| `border-line-hover` | white 20%, #c4c4c4 | black 16%, #454545 |
| `border-divider` | white 5%, white 30% | black 5%, black 35% |
| `border-field-line` | white 10%, #9a9a9a | black 10%, #626262 |
| `border-field-line-focus` | white 25%, #ffffff | black 25%, #000000 |
| `border-outline-line` (outline buttons, the chosen state) | white 20%, #ffffff | black 20%, #000000 |
| `border-control-line` | muted 65%, #a8a8a8 | muted 80%, #585858 |
| `border-control-line-hover` | muted, the strong text colour | muted, the strong text colour |
| `border-danger-border`, `-success-`, `-warning-`, `-info-` | tint 25%, the status text | tint 30%, the status text |
| `text-*-fg`, `text-tone-*`, `text-*-icon` | 300 / 400, the 200 shade | 700 / 800, halfway between 900 and 950 |

- **Ratios**, checked by the token build on every surface (canvas to panel, card, card-field, field, field-focus,
  raised; raised-2 without a fill over it) and on the item, tint and subtle-button fills over them: every text tier,
  status and tone text 4.5:1 (status and tone text also on its own tint), every line but the divider 3:1, the divider
  2:1. Lowest: text 4.92 dark / 4.88 light, control border 3.05 dark / 3.10 light (`border-line` on a selected row over
  card-field). The "never" rules for `text-faint` and the selected-row limit above stay: they hold without the setting.
- **Unchanged:** every surface and fill, `text-strong`, `text-body`, the focus ring (the strong text colour), brand fills
  and the text on them, shapes, sizes. The build refuses a brand token in the group.
- A line used as a **fill on a button or link** (`bg-line` on a pressed key) keeps its value without the setting
  (`--semi-<line>-fill`), so the text on it stays readable; elsewhere `bg-line` is a line and gets stronger: **never put text on a line fill** on any other element (`summary`,
  `input`, `label`, `[role=tab]`, `span`: 2.2 to 3.1:1 under the setting), use `bg-tint`, `bg-tint-hover` or an item fill
  instead. `bg-line/50` (an opacity modifier) is a share of the stronger line on every element, buttons included: no text
  on it. A drawn track (`var(--color-line)` under an arc) is a fill too: `var(--semi-line-fill, var(--color-line))`, as `ContextMeter` does. A 1px
  `bg-raised` box (a nav group's rule) takes the divider.
- **Cascade:** each selector is doubled, so the block wins over a `brand.css` or an app's own `:root` / `[data-theme]`
  rule that sets one of these tokens, whichever loads last. The line fill of a button adds no specificity: an app's variants (`max-sm:bg-tint`,
  `dark:bg-tint`, `disabled:…`) win over it. To keep an app's own value under the setting, put it in
  the same media query with a doubled selector (and check its ratios).
- **States stay apart:** a selected option card's border against a resting one is 2.81:1 dark / 3.44:1 light (without
  the setting 2.06 to 2.22 / 1.74 to 1.78), the same for a focused field's; an invalid drop zone's against a resting one 1.99 / 2.05 (1.09 / 1.26). Known limit: an invalid
  field's border against a resting one is 1.99 / 2.05 (6.20 / 6.42 without the setting, where the resting border is
  nearly invisible). Both must be 3:1 on the surface, so even white reaches only 2.81 in dark; the hue and the error
  text carry it. Never mark an error with the border alone.
- **Forced colours** (Windows high contrast): the block does not apply there; the system's colours do, as before.
- An app's own hard-coded lines and greys do not follow the setting: use the tokens.

There is no brand-derived colour anywhere: `accent`, `accent-hover`, `on-accent`, `action*`, `accent-fg`,
`accent-subtle(-hover)`, `accent-line` and the `primary-50…900` brand scale are removed.

## Brand fills: main buttons and attention only

| Utility | Use |
|---|---|
| `bg-main-button` / `hover:bg-main-button-hover` / `text-on-main-button` | the one main button of a page, a modal or the nav (`Button variant="primary"`): the neutral inverse fill. `<html data-buttons="brand">` (or a wrapper), or `"buttons": "brand"` in `brand.json`, makes it the brand primary |
| `bg-primary` / `hover:bg-primary-hover` / `text-on-primary` | opted-in buttons (`variant="brand"`, one signature action); attention count badges, the active big-tab underline (`decoration-primary`) |
| `bg-secondary` / `hover:bg-secondary-hover` / `text-on-secondary` | the secondary main button, only when the brand has a secondary (otherwise it equals primary) |
| `bg-new-tag` / `text-on-new-tag` | the "Mới" / "New" tag (`NewTag`, `NEW_TAG`): neutral grey in every brand, the track fill with the strong text (the token build checks 4.5:1 over canvas, app, panel and card in both themes). `new-tag-text-dark` / `-light` are deprecated and unused; a kit sets nothing for the tag |
| `COUNT_BADGE` (`CountBadge`, Button `badge`) | an attention count: `bg-primary` + `text-on-primary`, `text-badge`, "99+" cap; a plain count is `tone="neutral"` (`bg-raised` + strong text) |

Buttons (1.0, #146): `primary` = `bg-main-button`, `brand` = `bg-primary`, `subtle` = `bg-subtle-button` (hover `tint-hover`), `surface` = `bg-raised` (hover `raised-2`), `inverse` = `bg-inverted` + `text-on-inverted`, `outline` = transparent + `border-outline-line`, `ghost` = `item-hover` on hover, `primary` / `secondary` = the brand fills, `danger` = solid red `danger-fill` (hover `danger-fill-hover`, one red step darker) with `text-on-solid` (#189: red-600 #dc2626 / red-700 #b91c1c in both themes, the lightest red step with white text at 4.5:1, 4.83:1 and 6.47:1), `danger-subtle` = the danger status fill (hover `danger-bg-hover`); disabled = `bg-subtle-button` + `text-muted` for every variant. The token build checks each variant's text on its fill and hover fill (and the count badge and New tag) at 4.5:1 over canvas, app, panel and card in both themes (`buttonAaErrors`).

Nothing else in Semi uses the brand colour. The brand kit sets the fills; the generator checks 4.5:1 for the text on
each and picks the on-colour. Status colours (`*-fg`, `*-bg`, `*-border`, `*-solid` for danger, success, warning, info)
and `text-tone-*` are one fixed palette for every brand. A status icon takes `text-{danger,success,warning,info}-icon`
(brighter than the text colour in light, 3:1 on every surface; the same as `-fg` in dark; an `<Icon>` inside
`text-*-fg` takes it by itself). The `color-chip-*` tokens are private to Semi's status and avatar fills: no utility to
use. Their text (light: the 700 or 800 shade; dark: 300 / 400) reaches
4.5:1 on its own tint (`*-bg`, `bg-<hue>-500/10`) over every surface, a card and the field in a card included.

## Type scale

`text-*` sizes carry their line height (and, where noted, weight and tracking); `leading-*` / `font-*` override.
The table gives the sizes under `data-text-size="legacy"`: the v1.4.0 sizes, which every app got with nothing set before
1.6.0. From 1.6.0 an app that sets nothing gets the dense text size (Text size, below), which changes most of them.

| Utility | Size | Use |
|---|---|---|
| `text-hero` | 36, 32 below sm · lh 1.1 · −0.01em | hero (`font-display`, 400) |
| `text-title-xl` | 44 · lh 1.2 · −0.01em | title of a one-column reading page (`font-display`, 500) |
| `text-tab-xl` | 28, 24 below sm · lh 1.2 · −0.01em | big text tabs (`font-display`) |
| `text-page-title` | 22 · 500 · lh 1.3 · −0.01em | title of a work page, above the section heading (1.12.0) |
| `text-section` | 20 · 500 · lh 1.3 · −0.01em | section heading |
| `text-figure` | 18 · lh 1.25 | numeric figures; the page title in a content card (400) |
| `text-lead` | 15 · lh 24 | lead text; card, dialog and empty-state titles (600) |
| `text-field-floor` | 16 | smallest field text on any touch screen: iOS zooms into a field under it |
| `text-input` | 16 · lh 24 | text you type in, below `sm` only (`max-sm:text-input`): iOS zooms into a field under 16px |
| `text-ui` | **14 · lh 22, the content size** (13 compact) | list and table rows, form labels and help text, field values and placeholders, buttons, menu items, dialog text, body and reading copy |
| `text-control` | 12 · lh 18 (1.5.0+; the same as `text-chrome` under `legacy`, 13 / 15 under a text size, below) | chrome you press: a nav item, a toolbar or compact button, a tab, a segment, a small chip, a breadcrumb link; never a form label. Semi's own pressed chrome uses it (list below); its filter chips and `Chip` are content (`text-ui`) |
| `text-chrome` | **12 · lh 18, the meta size** | group-label rows, meta (timestamps, counts, hints, captions), kbd and the "/" hint, tooltips, status pills and badges |
| `text-tag` | 10 · 500 · +0.02em | tags, chips |
| `text-badge` | 10 · 700 · lh 1 | count badges only |
| `text-overline` | 11 · 600 · +0.1em · uppercase | section labels |
| `text-nav-label` | 10 · 500 · normal tracking · uppercase · `text-faint` | AppShell nav and `SubNav` group labels |

Two sizes for UI text under `legacy` (C-011, #155): **content is 14px, only the chrome around it is 12px**
(`text-control` where it is pressed, `text-chrome` for the rest). 12px suits the frame around the
work (nav, breadcrumb, toolbars, meta), but dense content at 12px reads poorly, Vietnamese diacritics most of all.
`text-ui` keeps its pre-1.0 name and size (14px), so apps' content text does not change; `text-chrome` is new. When
unsure, it is content: `text-ui`. (The 14px size is not called `text-body`: that is the body text colour, and one
Tailwind `text-*` name cannot be both a size and a colour.)

Which Semi piece uses which: **`text-control`** (12/18 under `legacy`): the AppShell nav items, sub-items,
rail labels, product name, CTA under the main action, and the phone drawer's section rows and bottom row; SubNav items, both breadcrumbs, the
MinimalHeader link, `BTN_SM` / `BTN_XS` / `BTN_PILL`, `headerPrimary`, PillTabs, SegmentedControl, ThemeSwitcher, the
Menubar, the model picker chips. **`text-chrome`**: the drawer's plain section labels, Kbd and SearchPill's "/" hint,
the command palette's group labels, hints and footer, Badge, `STATUS_PILL` / `BADGE_BASE` / `COUNT_PILL` / `TAG`,
`Citation`, the context meter, `RouteHeaderBanner`, the title of CodeBlock and Terminal, avatar initials, Tooltip, table header cells, chart axes and tooltip labels, calendar weekday row, counts and timers (Tabs, Item meta,
FileDrop sizes, DetailOverlay position, TaskHost timer, FilterChipRow / FilterPanel counts), menu-item descriptions and
shortcuts, Separator labels, field-row hints of HintTextarea, MobileTabBar labels (11 under a text size). **`text-ui`**: everything else that
is UI text: buttons (`BTN_*`, `MODAL_BTN_*`), Field labels, help and errors, inputs and placeholders, select / combobox /
menu items, list and table rows (DataTable's folded column values too), dialogs and their subtitles (Modal,
DetailOverlay, the WorkspaceLayout header), a field's help line (HintTextarea's hint under the field), toasts, empty
states, disclosure, chat, NavigationMenu (the marketing nav, phone sheet included: it is not the shell), the phone
drawer of the shell (touch rows stay 14).

**Kept at 12 as chrome or compact controls** (owner's call, #155 review; say so to move one to 14): table header cells
(`TABLE_HEAD_CELL`, DataTable's head), `BTN_SM` (the compact toolbar button), `headerPrimary` (the main action in an app
header).

Weights: headings are not bold. 400 and 500 do almost everything (`font-title` is 500); 600 for overlines, `text-lead` titles and
a few emphasised labels; 700 in count badges and big `TextTabs`. Fields you type in stay at least 16px on touch screens
(`text-field-floor`, iOS zoom) and touch targets are 44px on a phone.

Density and type scale (`data-density`, `data-type-scale` on `<html>`): compact sets `text-ui` 13 and `text-lead`
14; the contrast type scale raises figure 22, section 24, tab-xl 32, title-xl 52, hero 44 (hero and tab-xl still step
down below sm).

### Text size (`data-text-size`, #249; dense by default from 1.6.0, #287)

A product picks its text size the way it picks its density: `data-text-size="dense"` or `"standard"` on `<html>`,
mirrored as `"textSize"` in `semi-lint.json`. **Nothing set = `dense`** (from v1.6.0; on 1.5.x nothing set was the v1.4.0
sizes). An unknown, empty or computed `undefined` value on `<html>` is dense too (the `text-size` lint warns). **To keep
the v1.4.0 sizes, set `data-text-size="legacy"` on `<html>`** and `"textSize": "legacy"` in `semi-lint.json` (one
command: `look.mjs --text-size legacy`; `/semi-sync` prints it). The opt-out works on `<html>` only, and only in the
server-rendered `<html>`: set after mount (`setAttribute`, `dataset`, an effect) the app shows dense first, then jumps.
`/semi-new-app` writes `dense` for a tool or an app and `standard` for a store or a landing page; an existing app asks for
a change ("chữ to hơn": `look.mjs --text-size dense|standard|legacy`), `dense` unless its content should be larger.
Values are size / line height in px, shipped in `rem`; a missing line height keeps the token's own ratio. Touch is
`(width < 40rem)` (1.12.0): a phone or a window as narrow. From 640px a touch screen uses the desktop sizes and no 44px
floor; only field text keeps `text-field-floor` there.

| Utility | `legacy` (v1.4.0) | Desktop (both) | Touch, `dense` | Touch, `standard` |
|---|---|---|---|---|
| `text-ui` | 14/22 | 15/22 | 15/20 | 17/22 |
| `text-section` | 20 | 20 | 20/25 | 22/28 |
| `text-hero` | 36 (32 below sm) | 36 | 34/41 | 34/41 |
| `text-title-xl` | 44 | 44 | 34/41 | 34/41 |
| `text-tab-xl` | 28 (24 below sm) | 28 | 28/34 | 28/34 |
| `text-figure` | 18 | 18 | 20/25 | 20/25 |
| `text-lead` | 15/24 | 16/22 | 17/22 | 17/22 |
| `text-input` | 16/24 | 15/22 (as `text-ui`) | 17/22 | 17/22 |
| `text-control` | 12/18 | 13/18 | 15/20 | 15/20 |
| `text-chrome` | 12/18 | 12/16 | 13/18 | 13/18 |
| `text-overline` | 11 | 11 | 12/16 | 12/16 |
| `text-nav-label`, `text-tag` | 10 | 11 | 12/16 | 12/16 |
| `text-badge` | 10 | 11 | 11 | 11 |

- **Compact density** under a text size: on desktop `text-ui` 14/22, `text-lead` 15/20 and `text-input` 14/22; on touch
  it changes no size (`text-ui` 15 dense, 17 standard). Its spacing stays compact. Under `legacy` compact is 13 / 14.
- **The contrast type scale** keeps its headings and their line heights (figure 22, section 24, tab-xl 32, title-xl 52,
  hero 44), never under the table: below sm hero is 34/41 and tab-xl 28/34 (not 32 / 24).
- **On a wrapper** `dense` / `standard` work in any nesting with `data-density` and `data-type-scale`, under a `legacy`
  `<html>` too; the nearest text size wins. `legacy` on a wrapper does nothing (a lint warning). Like
  density, it changes what the `text-*` utilities resolve to inside: text that inherits its size from outside (no
  `text-*` class of its own) stays.
- **Portaled overlays follow `<html>`, not the wrapper.** Dialogs, drawers, menus, popovers, selects, tooltips and toasts
  mount in `<body>`, so a wrapper around their trigger does not reach them (the same as density and type scale). Set a
  product's size on `<html>`; a wrapper is for a preview or an embedded region.
- **Lint:** `text-size` (an unknown value, a computed value with an `undefined` / `null` branch, `legacy` on a wrapper, or
  `<html>` and `semi-lint.json` that differ), `text-control-place` (`text-control` on an element nobody presses) and,
  unless the app set `legacy`, `text-chrome-pressed` (`text-chrome` on an element people press) and `icon-size` (a
  hand-written size on an `<Icon>`), all warnings. With `legacy` the lint says what it said on 1.5.1. Density's `type-mix`
  counts `text-control` and `text-chrome` as one size under a text size.

- **Components** under a text size, on touch: chrome you press (nav items, SubNav, compact buttons, tabs, segments,
  breadcrumb) is `text-control`; `MobileTabBar` labels are 11; a field you type in is `text-input` (17) on every touch
  width, a bare `input` / `textarea` / `select` too; `h-control`, `h-field`, buttons, rows and options are at least
  44px (`--semi-touch-target`, 2.75rem; a kit's larger size stays), below 640px only; a table row in
  compact density as well (`h-11-touch`, internal: the cell's `h-11` with that floor, an app's taller `h-*` wins; an app with
  two Tailwind builds whose later sheet compiles its own `h-11` keeps the old row). The `semi-touch:`
  variant (base.css) is this condition: below 640px, inside a text size (nothing set included). `legacy`: every size, height and area as in v1.4.0.
- **Fit** under a text size, on touch: a label that truncates on one line takes a second one (nav labels, section heads and
  the nav's main action, `Item`, `KpiCard` label and delta, `WorkspaceHeader`, `MediaCard`, `FileDrop`, `FileTree`,
  `PhoneFilterBar`, `ToolCall`, `TaskList`, `Sources`; `PageTitle` takes it at every size); `FilterChipRow` and `VIEWPORT_TOOLBAR` wrap; `DetailOverlay`'s header stays one row on a tablet.
  Still one line: the route header's trail and its banner from `md`, the product name, filter chips. On every width
  Semi's own truncating labels get 0.12em at their top (class `semi-marks`, internal), so a stacked Vietnamese capital is not cut. An app's own
  `truncate` / `line-clamp-*` box is left alone (a padding and a negative margin as a pair would fight its own `mt-*`, `py-*` or `space-y-*`):
  its first line can cut the top mark (1px at 17/22, 2 at 20/25, 4 at 34/41); `pt-[0.12em] -mt-[0.12em]` on it, with no other top margin or padding, gives the same room.
  The lint accepts exactly this pair, written in one class string (not in `@apply`); it does not check the box's other classes.
- **An app that upgrades to 1.6.0 with nothing set** gets dense: look at its pages at 390, 820 (touch), 1180 (touch) and
  1440, move its own pressed chrome to `text-control` (the warnings name the places), rename its own `text-control` /
  `--color-control` / `--text-chrome` if it has one, size its icons by role, give its own `truncate` boxes the
  `pt-[0.12em] -mt-[0.12em]` pair, and check every computed `data-text-size` (an `undefined` branch is now dense). Not
  ready: `legacy` on `<html>` and in `semi-lint.json` keeps the v1.4.0 look and lint until it is.

Values: `tokens/tokens.json` "product.textSize"; every size side by side: the docs site's Foundations › Text size page.

Removed sizes and their 1.0 names (the `1.0.0-foundation` migration rewrites them): `text-caption`, `text-label` →
`text-chrome` (a `text-label` is flagged: a form label, help text or row is content, `text-ui`); `text-ui` is unchanged; `text-ui-lg`, `text-title`, `text-title-lg` → `text-lead` (`max-sm:text-title-lg`, the phone size of a field, → `max-sm:text-input`); `text-heading-sm`, `text-heading` →
`text-section`; `text-heading-lg`, `text-display` → `text-tab-xl`; `text-kpi` → `text-figure`.

### Icon sizes (`icon-xs` … `icon-xl`, #248, 1.5.0+)

An icon is sized by the text beside it (Apple's rule). `<Icon size="…">` takes a role; the same class on an `<svg>` of your
own does the same. Under `legacy` every role draws what it drew before (its own size, or the call site's) with stroke
2 (1.12.0: stroke matches the weight of the text beside it; outline by default; every name has a `filled` twin). Under a text size (nothing set included), in px, stroke in the 24 box:

| Role | For | `legacy` | Desktop | Touch, dense | Touch, standard | Stroke |
|---|---|---|---|---|---|---|
| `icon-xs` | in a tag, a badge, a check | 12 | 12 | 12 | 12 | 2.4 |
| `icon-sm` | chevron, close, in-field, meta, a 24px button | 14 | 15 | 16 | 16 | 2.1 |
| `icon-md` | nav, button and menu icon beside `text-ui` | 16 | 16 | 20 | 22 | 2 |
| `icon-md-control` | the same beside `text-control` | 16 | 16 | 20 | 20 | 2 |
| `icon-lg` | icon-only bar button, tab bar | 20 | 20 | 24 | 28 | 1.8 |
| `icon-xl` | empty state, number pad | 24 | 24 | 28 | 28 | 1.75 |

- Density never changes these sizes under a text size (under `legacy` a role follows the density unit, as `w-4` does).
- A `w-*` / `h-*` / `size-*` / `stroke-*` class or a `strokeWidth` on the icon wins over the role. `<Icon>` without `size` and
  class stays 16px. `IconTile`, avatars, logos and app icons passed as nodes keep their size.
- An icon-only button: in a toolbar, a header or another bar `lg`; in the content (a card's `⋯`, a message's copy) `md`, or
  `md-control` in a 28px button; a chevron or a close stays `sm`. `CardActions` is `md`; `Button iconOnly` is a bar's button
  (`lg`; `md-control` at `sm`, `sm` at `xs` / `pill`).
- `icon-unset-<n>` is the size (in spacing units) under `legacy`, for an icon whose size was not its role's.
- Unless the app set `legacy`, semi-lint's `icon-size` warns on an `<Icon>` with a hand-written size (DESIGN_SYSTEM.md, the lint list).
- Every role side by side: the docs site's Foundations › Text size page.
- Values: `tokens/tokens.json` "icon"; a text size publishes them as `--semi-icon-<role>` and `--semi-icon-<role>-stroke`.

## Fonts

| Utility | Face |
|---|---|
| `font-sans` | the UI face (brand `fonts.sans`, default Geist) |
| `font-display` | the brand display face (`fonts.display`); without one it is the UI sans |
| `font-mono` | code |

## Shape

The one look's radii, card shadow and border, control sizes and spacing unit are the `shape` group of
`tokens/tokens.json`: `rounded-chip` 4 · `rounded-control` 8 · `rounded-card` 12 · `rounded-panel` 16, `shadow-card`
(none), `border-card` (transparent 1px), `h-control` 34, `h-field` 34 (fields and controls share the pointer height; `data-density` does not scale them; touch is 44 through `--semi-touch-target`), `--semi-corner-shape` (`squircle`: continuous corners on every `rounded-*` box but `rounded-full`; `round` turns them off), `rounded-in-card-<n>` / `rounded-in-control-<n>` / `rounded-in-panel-<n>` (the inner radius of a shape inset <n> spacing units: outer radius minus the inset), `font-title` 500, `font-figure` (big numbers, the sans), the density unit `--spacing`.

### Apple consistency (1.13)

| Token / utility | Value | Rule |
|---|---|---|
| `h-control`, `h-field`, `w-control` | 34px; 44px with `--semi-touch-target` | one regular height by role; `sm` 28, `pill` 24, `lg` 40 are the other size classes |
| `--semi-corner-shape` | `squircle` | continuous corners on every `rounded-*` but `rounded-full`; `round` turns them off |
| `rounded-in-control-<n>`, `-card-<n>`, `-panel-<n>` | outer radius − *n* × `--spacing`, at least 0 | concentric inner radius for a shape inset *n* spacing units |
| `FOCUS_RING` | outline 2px, offset 2px, `--color-focus`; inset (`-outline-offset-2`) when clipped | the one focus look |


### Control size tiers (`data-control-size`, #383)

A region picks one control size, like Apple's `controlSize` (discrete steps, never a percentage). Heights are plain px and
never a density fraction (no 28.8 / 25.2px):

| tier | control and field (`h-control`, `h-field`) | row (`h-row`, table cell) | use |
|---|---|---|---|
| `small` | 28 | 36 | dense toolbars, filter bars over tables, inspectors, row actions |
| `regular` (default) | 34 | 44 | forms, content, dialogs, page headers |
| `large` | 40 | 52 | one prominent call to action, onboarding, a store |

- **Select it** with `data-control-size="small|regular|large"` on `<html>` (the product default) or any wrapper (inner wins), or
  the `controlSize` prop of `DataTable`, `FilterChipRow`, `Drawer`, `SegmentedControl`, `PillTabs` (it sets the attribute on the
  component's root). Mirror the `<html>` default as `"controlSize"` in `semi-lint.json`.
- **Text:** where the attribute says `small` (a region or `<html>`), `text-ui` reads `text-control`; a regular or large region inside
  reads the product's `text-ui` again. `text-input` never shrinks (iOS zooms into a field under 16px). Compact density's default
  `small` changes heights only, not text.
- **Table cells** pad 8px top and bottom, 4px in a small region (plain px at every density), so a row with a `size="sm"` action stays 36.
- **Density** keeps its job (type sizes, the spacing unit) and sets a default tier on an element with no tier of its own:
  `compact` is `small`, `regular` and `airy` are `regular`. An explicit `data-control-size` on that element or around it wins.
- **Touch** (< 40rem, inside a text size): every tier is `max(tier, 44px)` through `--semi-touch-target` (the larger wins), rows
  too; under `legacy` there is no floor.
- **Per element**: `h-control-sm` (28, `Button size="sm"`, `BTN_SM`) and `h-control-lg` (40, `size="lg"`, `BTN_LG`) are fixed whatever the
  region's tier, drawn sizes with no touch floor of their own (a `Button` gets 44px from `BTN_HIT`; `hit: false` keeps it small); `size="xs"` / pill stay 24. `h-11-touch` stays for an app's own cells. An app's taller `h-*` on a table cell still wins over the row height.
- **Popups and dialogs** set `data-control-size="regular"` themselves: menus, listboxes, pickers (`OptionSheet` too), `Popover`
  and `HoverCard`, `Modal`, `CommandDialog`, `CommandPalette`, `FeatureIntro`, `FilterPanel`, `DetailOverlay`, `ConfirmHost`,
  `TaskHost`, `Chat` / `ChatPanel` with `placement="screen"` and `AppShell`'s phone nav. Only `Drawer` follows the product default, or
  its `controlSize`. `FilterPanel` and `DetailOverlay` get small only through a `data-control-size="small"` wrapper inside them.
  An app's own popup adds the attribute.
- **Spacing**: control geometry (height, row, control padding) is fixed per tier; layout spacing (`p-card`, `gap-stack`, bar gaps) stays
  density-scaled.
- Tokens: `--spacing-control`, `--spacing-field`, `--spacing-row` (h-row), `--spacing-control-sm`, `--spacing-control-lg`; lint
  `control-size-mixed` (warning until 1.0, C-021): a `size="sm"` Button beside regular controls of one bar.

## Motion

Each token is a duration and an easing, usable in a `transition` or `animation` shorthand
(`transition: background-color var(--motion-hover)`). Components wire these tokens across hover, the page change animation (off until the person turns it on; `Page` and `WorkspaceLayout`, `PageEnter`, `enter={false}` is never), skeletons (`Skeleton` / `PageSkeleton`), `Tooltip`, `Accordion` / `Collapsible`, `RouteHeader`, and sliding tabs (#151).

| Token | Value | Use |
|---|---|---|
| `--motion-hover` | 150ms ease-in-out | colours on hover / active and the press scale of buttons and controls (`transition-hover`, `PRESS`) |
| `--motion-press-icon` / `--motion-press` / `--motion-press-row` | 0.95 / 0.98 / 0.99 (1 under reduced motion) | the press scale of what is pressed, about a 2px shrink whatever the width (CSS cannot divide by it): an icon-only control under about 48px (`PRESS_ICON`) / a button, chip, toggle, tab (`PRESS`) / a wide row of 160px and up (`PRESS_ROW`; a nav item through `[data-nav-item]`); on the element itself, never its text |
| `--motion-nav` | 150ms cubic-bezier(0.4,0,0.2,1) | nav active background (`transition-nav`) |
| `--motion-crumb-in` | 220ms cubic-bezier(0.22,1,0.36,1) | breadcrumb entering: opacity + translateX(−6px → 0) (`animate-crumb-in`) |
| `--motion-crumb-out` | 160ms cubic-bezier(0.4,0,1,1) | breadcrumb leaving |
| `--motion-enter` | 400ms cubic-bezier(0.25,0.46,0.45,0.94) | content entering: opacity + translateY(4px → 0) (`animate-enter`) |
| `--motion-page` | 450ms cubic-bezier(0.16,1,0.3,1) | page change: the page content as one group, opacity + translateY(`--motion-page-distance`, 6px → 0), and the rows that arrive after a skeleton |
| `--motion-page-delay` | 80ms | the page content starts this long after the title words |
| `--motion-page-distance` | 6px (0 under reduced motion) | the rise of the page content and of rows |
| `--motion-title` | 500ms cubic-bezier(0.16,1,0.3,1) | page title words rising out of their masks, only when the title's text changed; a title clamped at two lines stays still |
| `--motion-title-stagger` | 35ms | delay between the words of a title |
| `--motion-title-travel` | 60% | how far below its line a title word starts (no rotation) |
| `--motion-stagger` | 30ms | per row that arrives after a skeleton (at most 8; the delay stops growing at 150ms) |
| `--motion-pulse` | 2.5s ease-in-out | skeleton opacity 1 → 0.6 → 1 (`animate-pulse`) |
| `--motion-tooltip` | 200ms cubic-bezier(0.16,1,0.3,1) | opacity + scale(0.96 → 1) (`animate-tooltip-in`) |
| `--motion-disclosure` / `--motion-disclosure-close` | 300ms ease-out / ease-in | disclosure open / close; a bottom sheet with `detents` opening / closing (1.5.0+) |
| `--motion-select` | 160ms cubic-bezier(0.2,0.8,0.2,1) | a nav tab, `SubNav` item or tab bar item (`[data-nav-item]`) coming back from its press scale, and settling once when something other than a press chose it; always on, never layout |
| `--motion-slide` | 300ms ease-out | sliding active pill (`transition-slide`); a bottom sheet settling on a detent (1.5.0+) |
| `--motion-push` | 320ms cubic-bezier(0.02,0.7,0.28,1) | a phone's pushed screen coming in (iOS push, measured on iOS Settings): it slides in from the right edge; the screen under it follows in step (`[data-push]`, `[data-push-under]`) |
| `--motion-pop` | 380ms cubic-bezier(0.27,0.91,0.35,1) | the pushed screen leaving to the right, the screen under it coming back |
| `--push-parallax` | 30% | how far the screen under a push moves left (of its own width) at the end; linear with the pushed screen's progress |
| `--push-dim` | 0.11 | the black that screen is dimmed by at the end (`brightness(1 - dim)`), linear with the progress |
| `--push-shadow` | -4px 0 24px rgb(0 0 0 / 0.035) | the soft shadow the pushed screen's leading edge throws on the one under it |

Under `prefers-reduced-motion: reduce` every entrance is opacity only (no translate, no scale, no slide) and skeleton pulse stops; a push or pop does not play at all.

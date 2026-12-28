# Semi Design System

**This file is the single source of truth for every UI rule of every Semi app** (3D Noobs Studio, sales-hub and the
other Semi products). Rules change **only in the semi repo** (`hoanghuynh296/semi-ui-kit`): update this file,
`QUICK_REF.md` and `DECISIONS.md` in the same commit as the code, extend `lint/semi-lint.mjs` when the rule can be
grepped, then release a new version (see the repo README). Apps never keep their own copy of a rule; agent memory,
skills, AGENTS.md and plan docs only point here. A rule that lives in two places drifts.

Apps read this file from `node_modules/@semi/ui/docs/DESIGN_SYSTEM.md` (the version they installed). Companion docs:
`TOKENS.md` (every token name and value), `QUICK_REF.md` (the cheatsheet), `MIGRATION-1.0.md` (moving an app from 0.x),
`BRANDS.md` (brand kits), `ICONS.md`. Tokens: `@semi/ui/tokens.css` (generated from `tokens/tokens.json`). Base layer:
`@semi/ui/base.css`. Components: `@semi/ui`; class constants: `@semi/ui/styles` (§16). Lint: `npx semi-lint`.

**1.0.** Semi 1.0 is one breaking release (tickets T1–T9 all merged on `main`; upgrading from 0.x: `MIGRATION-1.0.md`).
Every rule, token and component below is shipped in 1.0.0; never build a local stand-in.

## 0. The 1.0 look in one page

**Every rule in this document is a default.** When the app's user asks for something else: first say the Semi way, why,
and what their way would cost; they decide; then do it, without arguing again. Only their explicit request counts, never
the agent's taste. Record it where the next agent looks: a line in the app's `AGENTS.md`, plus
`// semi-lint-allow <rule>: <reason>` where lint fails (it works for every rule), so nobody "fixes" it back.

**Who decides, when two sources disagree:** the user's words and what they approved (a draft, a picture in
`docs/ui-approved/<screen>/`), then the brand, then Semi. A Semi default, also a new one an upgrade brings, never changes a
screen the user approved: the app sets that part back with the component's own prop and names the conflict.

**A screen is done when it was compared.** The agent lists what was approved before coding, builds the whole screen from that
list (an old layout is replaced, not patched), and puts pictures of the build beside the approved ones at 1440, 820 and 375
(`semi shots`, `docs/AGENT_TOOLS.md`). The approved pictures are kept when the draft is deleted, so there is always something
to compare with.

A **restrained product UI, dark and light**: a neutral grey frame, panels and cards that separate by tone (no borders,
no shadows), meta (`text-chrome`) and chrome you press (`text-control`, 1.5.0+) around the content, quiet headings, ordinary actions in neutral
buttons and the brand colour on very few things. Few words; icons where they help scanning.

### Main buttons and the brand colour rule

**Main buttons are neutral** (C-128): `variant="primary"` is `bg-main-button` + `text-on-main-button`, the neutral inverse fill
(near-white in dark, near-black in light), on every screen size. It is the one commit action of a page or modal (Gửi,
Lưu, Đặt hàng) and the nav's one main action (`mainAction` of `AppShell`). **At most one filled main button per page
and per modal**; a second one is a warning (`one-brand-button`, `primary-actions`), unless the app's owner asked for
that case (say so in a comment).

**Brand colour on buttons is opt-in**, only when the product's owner asks:

| Level | How |
|---|---|
| The whole product: every main button | brand kit: `"buttons": "brand"` in `brand.json`; app without a kit: `<html data-buttons="brand">` (also works on a wrapper) |
| One signature action of the app (the thing the product is for) | `variant="brand"` on that `Button` / `SplitButton`; `brand` on `FormActions` and on the `mainAction` object |

The brand primary (`bg-primary` + `text-on-primary`) is otherwise used **only** for:

1. **The active underline of big text tabs** (`decoration-primary`).
2. **Attention marks:** count badges and dots (on nav items: "Nav marks", §4). A "Mới" / "New" tag (`NewTag`) is
   neutral grey, not the brand fill (C-008 narrowed).
3. **A case the app's owner asks for** (say so in a comment where it is used).

The brand secondary (`variant="secondary"`, `bg-secondary`) is a second brand main button, also only when the owner
asks. Nothing else of the agent's own accord. Links, check marks, active tabs, selection, focus rings, toggles, icons
and headings are neutral; charts use the fixed data hues `chart-1`…`8` (a single series is `chart-1`, blue), never the
brand fill. Every ordinary action is a neutral button (subtle, surface, inverse, outline, ghost: §9). Status colours
(success, warning, danger, info) are one fixed palette for every brand and carry meaning only (§3). Owner decisions
C-006, C-008, C-128.

### When to use which

**Buttons** (§9, `Button variant`; T4, #146):

| Need | Variant |
|---|---|
| An ordinary action (Lưu bản nháp, Xuất, Lọc) | `subtle` (the default) |
| A toolbar action (Mời, Tuỳ chỉnh) | `surface` |
| The main action of a card, or of a list page's title row (Thêm, Xem) | `inverse` (the pill: small, fully round) |
| A secondary action beside an inverse one (Chia sẻ) | `outline` |
| An icon button (`h-control`), the nav's strip, a quiet row action | `ghost` |
| The one commit action of a page or modal; the nav's main action | `primary` (neutral unless the product opts in) |
| The app's one signature action, when its owner asks for the brand colour there | `brand` |
| A destructive confirm in a dialog | `danger` |

**Tabs and filters** (§4h, T5 #147):

| Need | Use |
|---|---|
| 5+ sections of one page, or sections with icons (settings-like pages, Cấu hình) | `PillTabs` |
| 2–5 filter values shown in full, often with counts (Đang mở · Đã đóng · Tất cả) | `SegmentedControl` |
| 2–4 top-level views of a discovery or reading page, as its heading (display face, brand underline) | big `TextTabs` |
| Filters of a list (status, owner, date) | `FilterChipRow`; phones: the `SearchPill` `config` button + `FilterSheet` (§4d) |
| Sections of one record inside a card or dialog | `Tabs` (underline) |
| List ↔ grid (and optional density) icon toggles | `ViewSwitch` |

**Page layouts** (§4a; `Page`, `SubNav`, `ListReaderLayout`, #149):

| Page | Layout |
|---|---|
| A list, a table, a workspace, settings, a catalogue: people work in it | **work**: the shell container (centred, max 1440px), content left aligned |
| An article page (an article, a guide): people read it | **reading**: the same container; the display title |
| An area with its own sub-pages (Cấu hình › Tài khoản, Thông báo …) | **two-column**: the title, then a 240px sub-nav card beside the content |
| A mailbox, a queue, chats: a list and the open item side by side | **list + reader**: a list card and a reader card |

### Core principles

The rules the rest of this file applies. They are principles: a case named here or below is an example, not the
list of cases; judge a new case from the principle and the project. Each rule is written once, here or in its section;
other documents point here.

1. **As little text as possible.** Where an icon, an image or a chart says it, use that. A good screen is understood at a
   glance with no explanation: no subtitle under a page title, no caption that repeats what an icon says, no help text
   for what the control already shows. A value shown as an icon keeps an accessible name.
2. **Say each thing once.** What the screen already shows (a title, a crumb, a column, a selected tab) is not repeated
   beside it.
3. **Show what the task needs.** A list or a table shows only what is needed to find, compare and act on a row; the rest
   is in the record. Sensitive or unneeded data stays in the detail view; where knowing it exists helps, show that it
   exists, never the value (a people list that marks who has a phone number, not the number). More appears when asked for.
4. **Protect by risk.** An action that is dangerous (what it can cost the person or others if it was a mistake: their
   data, something sensitive, money; judge it from the project) asks first **and** still offers undo. Every other
   action runs at once and offers undo, with no question. Where a dangerous action cannot be undone, the confirm says so
   (§14c).
5. **Space shows relationship.** Related things sit close and different roles further apart; two blocks of different roles
   never touch. A label sits nearer what it names than anything else. Group inside a box by space, not more boxes. A
   control without an edge needs more room around it. A pinned thing clears the system areas and covers no content.
6. **Hierarchy is seen.** Each level differs from the next in size, weight or colour; alignment and indent show what
   belongs to what.
7. **Nothing hides by accident.** Reflow and wrap before cutting; truncation is the last resort, and the full text is
   reachable without hover. Text meant to be read keeps a readable line width and loose leading; text a person may copy
   is selectable. **Text people write never breaks the layout:** in a body a long unbroken string wraps (built in), in
   a one-line place (a title or row of one line) it is cut with an ellipsis (`Item truncate`, on in a reader's list).
8. **A fill never equals the surface under it.** A track, a chip, a stripe or a selected row must be visible on whatever
   it lands on.
9. **Colour means something.** Neutral by default; the brand marks the one main thing (rule above); status colour marks a
   status.
10. **Scrolling is one continuous gesture, and one layer sticks.** A pinned bar never stops, jumps or flickers the page, and a hard upward scroll never unpins it;
    where something already holds the top, nothing else sticks. A cut-off scroll area or row fades at the cut edge to
    say there is more.
11. **One look, phone first.** Every brand and app shares the neutrals, radii, control sizes and type scale (`TOKENS.md`);
    there are no styles and no `data-style`. No horizontal page scroll at 375px; below 640px touch targets are 44px and
    typed text is 16px; from 640px a touch screen looks like the desktop.

Two more that follow from them:

- **Flat, no glow, no gradients.** Depth comes from the neutral surface steps (§2); "on", active and selected are a
  neutral fill or a `border-outline-line` border. Skeletons pulse by opacity. **One exception: an edge fade that says
  there is more content** (a scroll area's bottom edge, a row's cut side, the edges of a `Modal`'s body), and Semi draws
  it (§14); never a decoration, never a gradient or blur of your own (`semi-lint` `gradient`, `glow`, `own-blur`).
  **A second exception, round 113z (C-154): the phone toast banner is a blurred, translucent material** (§14c), as iOS's
  banner is (Apple's Human Interface Guidelines call for system materials; not seen on a device here). `ToastHost` draws it
  (`.semi-toast` in `styles/base-global.css`) and it is the only blurred floating card; an app never writes `backdrop-blur-*` or
  `backdrop-filter` (`semi-lint` `own-blur`, a warning; Semi's own modal scrim and sticky header blur stay).
- **App-styled controls only.** No native `<select>`, `<input type="date">` or `type="number"` (their OS popups ignore
  the theme): `CustomSelect`, `DatePicker`, `NumberInput`; no `<input type="color">`: `ColorInput`. No scrollbars
  (`base.css` hides them; areas still scroll).

## 1. Typography

Names and values: **`TOKENS.md`** "Type scale" (the contract; values in `tokens/tokens.json`).

| Role | Classes |
|---|---|
| Hero | `font-display text-hero font-normal text-strong` (36, 32 below sm) |
| Reading-page title (one column) | `font-display text-title-xl font-medium text-strong` (44) |
| Page title of a work page, in its content card | `text-page-title font-medium text-strong` (22 / 500, above the section heading), on the row of the page's main action (`PageTitle`, default `variant="work"`) |
| Big text tabs | `font-display text-tab-xl font-bold` (28, 24 below sm; weight 700, fixed; active `decoration-primary`, inactive `opacity-20`); drawn by `TextTabs` only |
| Section heading | `text-section text-strong` (20 / 500 from the token) |
| Title of a card, dialog, drawer, reader or panel | `text-lead font-semibold text-strong` (16 / 22) |
| **Content**: list and table rows, form labels and help, field values, buttons, menu items, dialog text, body | `text-ui` (**14**) `text-body` / `text-muted` |
| **Meta**, not pressed: times, counts, hints, kbd, badges, tooltips | `text-chrome` (**12**) `text-body` / `text-muted` |
| **Chrome you press**: a nav item, a breadcrumb link, a toolbar compact button, a section tab, a segment, a small chip; never a form label | `text-control` (**12** under `legacy`, 13 / 15 under the default dense, 1.5.0+; older: `text-chrome`; §19) |
| Group label, kbd hint, "Untitled" | `text-chrome text-faint`; the nav group label is `text-nav-label` (10 / 500 uppercase, normal tracking, faint; AppShell draws it) |
| Section label in a form or detail panel (typed in sentence case; the class uppercases it) | `text-overline text-muted` (11 / 600 / +0.1em uppercase) |
| Tag, chip | `text-tag` (10 / 500 / +0.02em) |
| Count badge | `text-badge` (10 / 700) |
| Numbers | add `tabular-nums` |
| Code | `font-mono`, only there |

- **Two UI sizes (C-011):** content is 14px (`text-ui`); only the shell chrome around the work is 12px
  (`text-control` where it is pressed, `text-chrome` for the rest). When unsure, it is content. `TOKENS.md` lists which Semi piece uses which.
- **Weights.** 400 and 500 do almost everything (`font-title` is 500); 600 for `text-lead` titles, overlines, "n đã
  chọn" and a few emphasised labels; 700 only in count badges and the big `TextTabs`, both drawn by Semi. App code never
  writes `font-bold`. A brand display face has a 700 (the kit loads it).
- **Two families.** `font-sans` (the UI face: brand `fonts.sans`, default Geist) for everything; `font-display` (brand
  `fonts.display`, falling back to the UI sans) only for the hero, reading-page titles, big tabs and editorial section
  heads. Tracking −0.01em on display sizes from 20px (in the tokens).
- **Overline** (`text-overline`) is the only uppercase text, and only as a **group or section label**: a nav or drawer
  group, a palette group, a mega menu column, a section of a form or detail panel, and the meta line of a `MediaCard`
  (a category or count under the caption, #191). Never the label of one field, a
  button, a link, a table cell or a heading (`overline-place`). One exception, drawn by Semi and not by a product: the
  parent crumb in the route header of a page with a parent (from `md`) is an overline **link** (E9, `data-route-parent`, the header's page-header bullet in §4).
- Sizes come from the type tokens only, never `text-[13px]` or `text-xs` / `text-sm` / `text-base`. Every size carries
  its line height (about 1.5 for UI and body: 12/18, 14/22, 15/24; 1.1–1.3 for display), so text rarely needs
  `leading-*`. Minimum `text-tag` / `text-badge` (10px, marks only). Sentence case for buttons and labels ("Lưu", "Xem
  lại"). Sizes are emitted in rem, so text follows the browser's font size (WCAG 1.4.4).
- **Fields on a phone:** text you type in is 16px below `sm` (`max-sm:text-input`): iOS zooms into a field under
  16px and never zooms back. Never `maximum-scale` / `user-scalable=no`. `FIELD_INPUT`, `FIELD_TEXTAREA` and every
  Semi text-entry control (Input, SearchInput, NumberInput, InputGroup, InputOTP, Textarea, CustomCombobox, Command, the
  Chat composer) already do it; a field of your own adds `max-sm:text-input`. Touch rows stay 14.

## 2. Colour tokens

Components and apps use the semantic utilities only, never a hex, a palette shade (`bg-white`, `text-slate-900`,
`text-amber-600 dark:text-amber-400`) or a `dark:` pair. Every token has a value per theme, so one class works in dark
and light. Full list with values: **`TOKENS.md`**.

| Group | Utilities | Use |
|---|---|---|
| Surfaces (pure neutral, same for every brand) | `bg-canvas`, `bg-app`, `bg-panel`, `bg-field`, `bg-field-focus`, `bg-raised`, `bg-raised-2`; `bg-card`, `bg-card-field`, `bg-panel-0…4` | frame, content column, nav / card / modal, input fill, segmented track and toolbar buttons, segmented active pill |
| Text tiers | `text-strong`, `text-body`, `text-muted`, `text-faint` | titles and values; card text; descriptions, inactive items, breadcrumb, placeholders; group labels, kbd hints, "Untitled" |
| Lines | `border-field-line`, `border-field-line-focus`, `border-outline-line`, `border-line`, `border-divider`, `border-control-line` | input at rest / on focus (quiet fields), outline buttons and a selected card, frames, dividers, checkboxes and radios |
| Neutral states | `bg-item-hover`, `bg-item-selected`, `bg-item-checked`, `bg-subtle-button`, `bg-inverted` + `text-on-inverted`, `outline-focus` / `border-focus` | hover; the open record or active item; checked rows in selection mode; ordinary buttons; checked controls and the inverse button; focus |
| Main button | `bg-main-button` / `hover:bg-main-button-hover` + `text-on-main-button` | `variant="primary"`: neutral, the brand by opt-in (§0) |
| Brand fills | `bg-primary` / `hover:bg-primary-hover` + `text-on-primary`; `bg-secondary` / `hover:bg-secondary-hover` + `text-on-secondary` | only what the brand colour rule (§0) allows |
| Status (same for every brand) | `text-*-fg`, `bg-*-bg`, `border-*-border`, `bg-*-solid` + `text-on-solid`; `text-tone-*` | danger, success, warning, info; tile and tag tones |

- **Text on surfaces:** every tier reaches 4.5:1 on `panel`, `app`, `canvas` and `card` in its theme; `text-strong`,
  `text-body` and `text-muted` also on `card-field`, `raised` and the item fills. `text-faint` is for page surfaces and
  the card only. The token build checks every pair and fails on a miss.
- **Selection is neutral:** `bg-item-hover` (hover), `bg-item-selected` (the open record, the active nav item, the
  selected option), `bg-item-checked` (checked rows or cards in selection mode); a checked control is `bg-inverted`.
  Light row states step hover < checked < selected, each visible on a card (C-010).
- **Focus is neutral, and one look:** every focusable control shows `outline 2px solid`, offset 2px, in `--color-focus` (the strong text colour, ≥ 3:1 everywhere, never the brand): `FOCUS_RING`, or `focus-visible:outline-2 outline-focus outline-offset-2 outline-solid`. On an element clipped by `overflow` or inset in a scroll container (a sheet body, a scroller, a row) the offset is negative (`focus-visible:-outline-offset-2`, inset). A field frame (`has-[input:focus-visible]`) draws the same outline around the whole field. No `ring-*` focus, no ring + outline mix (`focus-style`, warning). A splitter (Resizable, the chat width handle) lights its line (`bg-focus`) instead. Motion likewise: durations come from `transition-hover` / `--motion-hover` / `--motion-slide`, never `transition-all` or a raw `duration-*` (`motion-raw`, warning).
- **Neutral fills that must show anywhere** (a progress or slider track, a skeleton, an off switch, a grey tile) are
  `bg-track`, translucent, so they never equal what they sit on (principle 8).
- **Status icons** take a brighter tone than status text in light (`text-*-fg` on the text; an icon inside it gets
  `--semi-*-icon` from `base.css`, 3:1). Status and avatar hues are Apple's system colours (`color-chip-*`, private:
  `Badge` and `Avatar` draw them).
- There is **no brand-derived colour**: no tinted greys, no `accent-*`, no `primary-50…900` scale (removed in 1.0;
  `MIGRATION-1.0.md`).

### Surfaces (C-030)

Pages separate by **tone, not borders**. One numbered scale from the outer frame to the brightest step:

| Step | Utility | Use |
|---|---|---|
| `panel-0` | `bg-panel-0` = `bg-canvas` | the frame around the panels |
| `panel-1` | `bg-panel-1` | a band between the frame and the content (rare) |
| `panel-2` | `bg-panel-2` = `bg-app` | the content column; holds the route header |
| `panel-3` | `bg-panel-3` | a calm block inside the content (an inset area, a workspace control panel) |
| `panel-4` | `bg-panel-4` = `bg-panel` | nav panel, content card of the frame, sub-nav card, modal, popover, menu, toast |
| card | `bg-card` | a card inside content: `CARD`, `<Card>`, `HERO` |
| card-field | `bg-card-field` | tiles, readings, table heads inside a card (`TILE`) |
| tint / tint-hover | `bg-tint`, `hover:bg-tint-hover` | `ICON_BTN`, `MODAL_CLOSE`; `tint-hover` is the hover of a subtle button (`BTN_SUBTLE`, fill `bg-subtle-button`) |
| inverted | `bg-inverted` + `text-on-inverted` | checked controls, the selected day, the inverse button |

- Dark: canvas #101010, app #161616, panel #1a1a1a; light: canvas #ebebeb, app #f3f3f3, panel #ffffff. The steps
  between, the card, the fills and inverted are mixed from them in CSS (`color-mix(in oklab, …)`).
- **Cards have no border** (`card-border` is a transparent 1px, so hover borders do not move the layout). A dense data
  view that needs an edge uses `<Card bordered>` / `CARD_BORDERED`.
- **A block that means "card" is `bg-card`**, never `bg-panel` (that is the frame's panel, modal and popover step).
- `bg-card` and `bg-card-field` are `@utility` rules, so opacity modifiers (`bg-card/80`) do not work; `var(--color-card)`
  is there for app CSS.

How the CSS is built: each themed value is a source variable `--semi-*` set in `:root, [data-theme=dark]` and
`[data-theme=light]`; utilities read them through `@theme inline` (`bg-panel` → `var(--semi-panel)`), and `--color-*`
is re-declared per theme scope for app CSS (`var(--color-panel)`).

### Status, overlay, elevation and layers

| Need | Tokens |
|---|---|
| Status callout / badge / quiet danger button | `bg-{danger,success,warning,info}-bg` + `border-*-border` + `text-*-fg` (`Alert`, `BTN_DANGER_SUBTLE`) |
| Danger button (solid red, #189) | `bg-danger-fill` (hover `danger-fill-hover`) + `text-on-solid` (`BTN_DANGER`, `MODAL_BTN_DANGER`) |
| Status dot, progress fill, destructive solid | `bg-*-solid` (+ `text-on-solid`) |
| Backdrop of modal / drawer / dialog | `bg-overlay` (or `OVERLAY`) |
| Floating layer (modal, popover, menu, toast, tooltip) | `shadow-overlay` |
| Controls floating over a canvas | `shadow-float` |
| Global stacking | `z-sticky` 30 < `z-drawer` 40 < `z-modal` 50 < `z-dialog` 60 < `z-sheet` 70 < `z-popover` 80 < `z-toast` 90 < `z-tooltip` 95 |

Surfaces stay flat: no `shadow-sm/md` on cards (`shadow-card` is none). Local stacking inside one component keeps
`z-10` / `z-20`; anything that covers the page uses a layer token, never `z-[9999]`.

### Theme switching

Themes are set by `data-theme` on `<html>` (with `.dark` / `.light` classes); `data-theme="system"` follows the OS in
pure CSS. Any element can pin a theme for its subtree with `data-theme="light|dark"`. In an app users pick one in one
place, "Giao diện", an item of Settings (§4, Light / Dark / System as radios, from the internal `useThemeChoices`; an app with
no Settings page keeps one "Giao diện" item in the avatar menu that opens the same screen in a dialog); only an app with no avatar menu puts `<ThemeSwitcher />` (Sáng · Tối · Hệ thống) in its settings page.
`useThemeUtility()` (Light / Dark / System as an AppShell `tools` item) only when the app has neither an avatar menu nor a
settings page. `<ThemeSwitcher variant="menu" />` (one icon button with a Menu) and `<ThemeToggle />` (one tap) are for
screens outside an app, such as a docs or marketing header. Apps render `<ThemeScript />` in `<head>` (no flash of the wrong theme) and
wrap the body in `<ThemeProvider>` with the **same options**:

```tsx
import { ThemeProvider, ThemeScript } from "@semi/ui";

export default function RootLayout({ children }) {
  return (
    <html lang="vi" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <ThemeScript defaultTheme="dark" />
      </head>
      <body className="bg-app text-body">
        <ThemeProvider defaultTheme="dark">{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

## 2b. Brand per product

A product's brand comes from its **brand kit** (`BRANDS.md`), never from its own CSS: the kit's `dist/brand.css`
(imported after `@semi/ui/tokens.css`) sets only the primary fill (and an optional secondary), the text colour on each,
the main buttons' fill when the kit says `"buttons": "brand"` (§0),
and the fonts (`fonts.sans`, optional `fonts.display`). Surfaces, text, lines, focus and status are the same for every
brand. With `"brand"` in `semi-lint.json` the app may not set any of them (`brand-override`). An app without a kit uses
Semi's own green. A brand change is made in the brand repo (`/semi-brand`) and reaches products with `/semi-sync`.

## 2c. Install as an app (standalone)

A product built on `AppShell` is a product people add to a home screen, so every product ships the set-up; Semi gives the pieces and
`semi-lint` warns (`no-manifest`) when an `AppShell` app has no manifest. Installed, the product opens in its own window: **no browser bar,
on every route**, and the status bar takes the theme's colour. What a product must add (four files; `/semi-new-app` writes them):

1. **`app/manifest.ts`**: `appManifest({ name, brand, root })` (`@semi/ui`). `name` (and `shortName`, about 12 characters, what fits under the
   icon) default to the brand kit's; `brand` is the kit's `dist/brand.json`; `theme` is the product's default theme (its splash colour);
   `icons` are PNG files in `public/` (default `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: the brand's mark on its own background,
   the maskable one with the mark inside the middle 80%). Name, colours and icons all come from the brand kit, never typed again.
2. **The root layout's `metadata` and `viewport`**: `metadata = { title, ...appMetadata({ name }) }` writes `apple-mobile-web-app-capable`,
   `mobile-web-app-capable`, the app title and the status bar style (`default`: the page starts below the bar and the bar takes the
   `theme-color`); `viewport = appViewport()` writes `width=device-width, initial-scale=1, viewport-fit=cover` (no zoom lock).
3. **`app/apple-icon.png`** (180 x 180): iOS draws its home-screen icon from it first.
4. **The scope is the app root.** `appManifest`'s `root` (default `/`; with a base path, `${basePath}/`) is both `scope` and `start_url`
   (`id` too): every route of the product sits under it. **A link that leaves the scope opens iOS's browser bar** (a Safari sheet over the app; measured
   on iOS 26) and so does a product with no manifest, where iOS takes the scope from the page that was added: a shortcut added on one screen leaves
   the scope at every other route. External links are `ExternalLink` and are expected to open the browser; an own route is never outside the scope.

`AppShell` handles the safe areas: from `md` its frame pads the top (the status bar), the sides (a landscape notch) and the bottom (the home
indicator) by at least its own 8px (`max(0.5rem, env(safe-area-inset-*))`); below `md` the pieces pad themselves (the route header and the column at the top, the
tab bar at the bottom), so nothing is padded twice. In a browser tab the insets are 0 and nothing changes. A product's own full-screen layer pads itself with
`env(safe-area-inset-*)` as the sheets do. **The status bar follows the theme:** in an installed app `ThemeProvider` keeps
`<meta name="theme-color">` on the theme's panel colour (the person's Light / Dark, not the OS's), unless the product set its own (`appViewport({ themeColor })`), so the bar
never clashes with the screen; the manifest's `theme_color` only colours the bar before the page has loaded and on Android / desktop. iOS ignores
`background_color` (its splash is white): do not rely on it. Test as installed: Safari, Share, Add to Home Screen, open it, go through the nav.

**Full screen in a browser tab.** Where the browser has the Fullscreen API (desktop browsers, Safari on iPad; not iPhone Safari) and the product is not installed (`display-mode`
standalone / fullscreen, `navigator.standalone`), "Giao diện" shows a "Toàn màn hình" switch (`FullscreenRow`, the `useFullscreen()` hook) that takes the page
fullscreen and back (Escape also leaves). It is hidden in an installed app and where unsupported, so a product adds nothing. A product that wants its own control uses
`useFullscreen()` (`null` = nothing to offer; `set(true)` only from a press or key handler).

## 3. Colour meaning

- **Brand:** the brand colour rule (§0). `BTN_PRIMARY` is `bg-main-button hover:bg-main-button-hover text-on-main-button` (neutral unless
  opted in); `BTN_BRAND` is `bg-primary hover:bg-primary-hover text-on-primary`.
- **Selection** is neutral (§2).
- **Status** carries meaning only, never decoration or a brand mark: success (online, ready, done), warning (busy,
  paused, connecting), danger (error, destructive), info (neutral news, cost). `<Alert tone>`, `<Badge tone>`,
  `StatusDot`; callouts use `bg-*-bg border-*-border text-*-fg`.
- **Tones** (`SemanticTone`: purple, violet, indigo, blue, sky, cyan, teal, emerald, green, amber, yellow, orange,
  rose, red, pink, gray) mark a **category** on a tag, a tile or a dot, never a whole surface: `<Badge tone>`,
  `<Chip tone>`, `TILE_TONES` + `TONE_TEXT` (`Icon.tsx`), `TONAL_SURFACE[tone]` (= `TONAL_CONTAINER`, a 10% tint, a 20%
  line, `text-tone-<color>`) and `TONAL_HOVER[tone]`. Each app maps its areas to tones once (in its extension doc) and
  keeps the mapping. Never a solid pastel (`bg-purple-50`, `border-amber-200`: glaring slabs in dark) and never a fixed
  shade (`text-purple-700`): `no-solid-pastel-surfaces`, `no-fixed-tone-text`.
- **Rows:** a selected row is `bg-item-selected`, a checked one `bg-item-checked`; a row that needs attention keeps a
  neutral fill and shows its state on a badge. Its secondary text stays `text-muted`.
- **Chips and tags** (`Chip.tsx`) share one pill (`rounded-full h-control px-3.5 text-ui font-medium`), with **no border**
  (#190, C-014 / C-015): `chipClass(active)`; off = `bg-subtle-button` (the subtle button / icon button fill, hover
  `tint-hover`), on = `bg-raised` or the tone's tint (`<Chip tone>`) **and a leading check** (`CHIP_CHECK`; `Chip` adds it,
  a hand-built chip adds `<Icon name="check" className={CHIP_CHECK} />`), so the state never rests on colour alone. 34px
  with a mouse; on a touch phone `CHIP_BASE` grows to at least 44 × 44px (`pointer-coarse:max-sm:`, the `BTN_HIT` pair,
  real size: a wrapping or scrolling row of chips never shares a tap point). Static tags `TAG` and `<Badge>` have no
  border either: the tint alone. `<Badge tone="overlay">` (`BADGE_OVERLAY`: the canvas grey at 55%, 12px backdrop blur,
  strong text) is for text on an image or video **only**. Per-item colour only on a leading dot (`TONE_DOT`) or icon (`chipIconClass(tone)`). The chosen
  segment of `Toggle` and theme / style switchers is `SEGMENT_ON`.
- Data series in charts use the fixed `chart-1…8` hues; syntax colours in code views are the other exception.

### 3b. Callouts and category cards

```tsx
// A category card: neutral card, the tone on its icon tile.
<Card>
  <div className="flex items-center gap-2">
    <IconTile name="plug" tone="violet" size="sm" />
    <span className="text-lead font-medium text-strong">{title}</span>
  </div>
  <p className="text-ui text-muted mt-1">{description}</p>
</Card>

// 3b. A callout (Alert, tinted status surface): <Alert tone="warning">Giấy phép sắp hết hạn.</Alert>
// A status on a row: <TD><Badge tone="sky">Chờ duyệt</Badge></TD>, the row itself stays neutral.
```

## 4. Frame and shell

- **Radius scale (shape tokens):** tiny marks (checkbox, swatch, key cap, inline code) `rounded-chip` 4 · controls,
  inputs, buttons, inner tiles, list rows and nav items `rounded-control` 8 · cards, popovers, menus, toasts
  `rounded-card` 12 · frame panels, modals, drawers `rounded-panel` 16 · chips, pills, avatars, badges, dots
  `rounded-full`. Never `rounded-lg/xl/2xl` or `rounded-[Npx]` (`radius-token`).
- **Height scale by role (Apple consistency, 1.13):** one regular height, **34px on a pointer, 44px on touch**: toolbar
  buttons, chips, pills, tabs, search, selects, date pickers and form inputs are `h-control` / `h-field` (both 34 in the regular tier;
  touch takes `--semi-touch-target`, 44; density does not scale these two tokens, only padding, gaps and text; `data-density="compact"` picks the small tier instead). The other size classes are `sm` 28, `pill` 24 and `lg` 40 (one call to
  action per header). Never a raw `h-8`…`h-12` / `w-8` on a control you press (`height-token`, warning); icon tiles,
  avatars and skeleton shapes keep their own size. Content rows (a card row, a menu item with two lines) are sized by
  their text and padding, not a control size. Never `h-[34px]`. **Size tiers:** a region picks one control size, small 28 / regular 34 / large 40 (rows 36 / 44 / 52), with `data-control-size`; compact density defaults to small, popups and dialogs stay regular, one bar has one size, and on a phone every target is still 44px (`docs/TOKENS.md` "Control size tiers"). **The `legacy` text-size opt-out follows the 34px control token too** (policy of the v1.13.0 release unit): it is still exact for text, but control heights (`h-control`, `h-field`, the modal close) are 34px under it as well, not the v1.4.0 28.8 / 32 / 36px (`tests/apple-shape.spec.ts`).
- **Capsule or rounded rectangle, one rule:** buttons, chips, tabs, toggles, segmented controls, sliders and switches
  are capsules (`rounded-full`) at touch size; a search field is always a capsule (Apple's search
  fields are capsules on iOS 26 and macOS); the ordinary inputs, selects and text areas, and containers (cards,
  menus, panels) are rounded rectangles (`rounded-control` / `-card` / `-panel`). Button and Toggle are
  `rounded-control` on a pointer and capsule from `pointer-coarse:max-sm:` / `semi-touch:`; chips, SegmentedControl,
  PillTabs, Slider and Switch are always capsules. SearchPill and the banner search field are capsules (34px for the banner). **SearchPill is the one capsule with `outline-offset-0` on purpose:** like every field frame (`data-field-frame`), its focus outline sits on the border instead of floating 2px outside it; every other control uses offset 2 (or the inset form where an overflow clips it: FilterChipRow chips, SegmentedControl items).
- **Concentric radius:** a shape inset *n* spacing units inside an outer shape has the outer radius minus *n*:
  `rounded-in-control-<n>` / `rounded-in-card-<n>` / `rounded-in-panel-<n>` (the inset follows the density like the
  padding). Containers that hold controls pad by `p-1` (4px): a floating toolbar (panel 16, tool 12), a menu or
  command panel (card 12, row 8), the chat composer (card 12, control 8); SegmentedControl / PillTabs pad `p-0.5`
  (a 34px capsule holds 28px items). A capsule inside a capsule is concentric by itself.
- **Continuous corners:** every `rounded-*` box except `rounded-full` draws a superellipse (`corner-shape: squircle`,
  Chromium 139+, Safari / Firefox keep the plain radius) through the one token `--semi-corner-shape`; set
  `--semi-corner-shape: round` on `:root` (or a scope) to turn them off. Nothing else to write: do not set
  `corner-shape` yourself. **Limit:** the rule reads class names. `rounded-full`, any `<variant>:rounded-full`
  (`md:rounded-full`, `group-hover:rounded-full`), a corner or side capsule (`rounded-tl-full`, `rounded-l-full`,
  `rounded-ss-full`, `rounded-e-full`…), `rounded-[50%]` / `[100%]` and a huge arbitrary radius (`rounded-[999px]`,
  `[100vmax]`, `[1e5px]`, also per side, also with `!` / variants) keep their round ends at every width (a class name
  cannot tell which breakpoint is active; an arbitrary radius outside those prefixes is a squircle); Semi's own capsule-on-touch boxes (Button, Toggle, ToggleGroup: `rounded-control`
  with `pointer-coarse:max-sm:` / `semi-touch:rounded-full`) are squircles at a pointer and round under touch.
- **Spacing by role** (from `tokens.json` "space", scaled by density: compact 90%, airy 115%):

  | Utility | Regular | Use |
  |---|---:|---|
  | `p-card` | 16px | inside a card, popover, list panel, side panel section (`<Card>` sets it) |
  | `sm:p-panel` | 24px | a roomy card or page panel from `sm` (`p-card sm:p-panel`) |
  | `gap-stack` | 12px | between items inside a card or a form |
  | `gap-group` | 16px | between cards in a grid or a list of cards |
  | `gap-section` | 24px | between sections of a page |

  `gap-1`–`gap-2`, `px-2`, `py-1` are for the inside of one control, never a row's or a box's padding. A card is never
  tighter than `p-card` (`card-padding`), a list row never shorter than a control (`Item` is `px-4 py-3`). Budgets: §4c.

### The frame (T2, #144)

- **Frame (1.0, #144):** a `bg-canvas` frame (`sm:p-2 sm:gap-2`, none on phones) holding the **nav panel** (`bg-panel`,
  `rounded-panel`, padding 16 / 20, 224px or the 72px rail, `railWidth`) and the **content column** (`bg-app`,
  `rounded-panel`). The column holds the **RouteHeader** (h60 from `lg`, padding 0 16px, the content's inset, phones included, #188; the column's
  full width; below `sm` the trail shows only the current page: crumbs and the page's title left, an optional `middle` hidden below `md`, the page's own actions right (below `md` with the drawer also `header.actions` and the account avatar);
  `middle` and `actions` sit in their own `Suspense`; three slots, see below) and under it the **content card** (`bg-panel`,
  `rounded-panel`, flush with the column, 4px above its bottom, no border; inside it `bg-app` is the panel colour, since the card sets
  `--semi-app` to `--semi-panel`, so sticky strips that paint `bg-app` match the card). `page="fixed"`: the card does not scroll, its panels do. **A fixed screen is a pair**: the shell's `page="fixed"` (the card) and `<Page fixed>` (the page fills it; §4a). **A layout shared by routes that scroll differently** (one `AppShell` in the root layout, a mail screen next to Settings) **passes `page` per route**, read from the path (`page={path.startsWith("/mail") ? "fixed" : "scroll"}`), and only the fixed route's page sets `Page fixed`; never one `page="fixed"` for the whole shell with scrolling pages in it, never `Page fixed` under `page="scroll"`. `flush`: no centred
  `max-w-[1440px]` container or padding around the page (a `Page` brings the same container itself, §4a). `header={false}` drops the row.
- **Crumbs (E8, 1.14.0+):** default group (a link: `section.href`, else its first item) › item › sub-item › the record a detail page
  names with `useRecordCrumb(label)`; or `header.crumbs`. The trail shows only **levels of the navigation** (a group, an item, a
  real child route such as "create") and each only once: a name that repeats its neighbour ("Email › Email") is one level; a
  sub-level the page already shows elsewhere (its `SubNav`'s active item, the active tab, a `?sub=`) is left out, `Page` tells the
  header what it shows, a page does nothing; a record opened in a reader or an overlay (`?open=`, `ListReaderLayout recordTitle`,
  `DetailOverlay`) is never a crumb (`ListReaderLayout` calls the internal hook `useRecordOpen`, which tells the shell a record is open and nothing else), a record that is a route of its own (`/orders/DH-1042`, `useRecordCrumb`) is. Mail open shows
  only "Thư khách". Every crumb is `text-control` muted 400 with a chevron, the
  current one is not highlighted, the trail never wraps (long crumbs truncate). New crumbs enter with
  `animate-crumb-in`, the old ones fade out (`motion-crumb-out`); the shell itself never moves on a route change.
- **System items (A3, E5; round 114c):** on tablet and desktop (from `md`, the rail included) the product's system items are not in the nav's list: they are **icon buttons
  in the strip at the bottom of the nav, right after the account avatar** (below), so Settings and the like never scroll away with a long main list and never crowd the main
  items; there is no pinned system group any more. They are normal `ShellNavItem`s: a route link, the active fill (`bg-item-selected`), the badge (`count` / `dot`), a
  Tooltip with the label and the shortcut number (last), keyboard and a `menu` for an item that has one. Which: `systemIds` (item ids of `sections`); default the item
  `settingsId` names (default `settings`); `systemIds={[]}` keeps every item in its section. The item stays in its section's data: a
  section left with no other item is not drawn (no label, no divider), phones are unchanged (the tab bar, its Menu sheet and the drawer
  list it where `sections` puts it), and the default crumbs still use its section's label. Put help or account-level items there the same
  way (any item of `sections`; an item with `children` or `mega` stays in its section, the strip draws an icon and a link only); do not hand-draw a bottom item in `navFooter`, which stays for a quick-search or an upsell (a bare
  slot, no active state).
- **The page header on a wide layout (A7, E9, 1.13.0+, 1.14.0+ for a page with a parent):** from `md` the page's `actions` are in the route header, at its
  right end (`Page actions`, plus a two-column item's only over a split content, §4, then the page's own search, E3, at the very end: §4e; nothing app-wide there, B1: the account, the assistant, the app's search and tools are in the nav's strip,
  below; the one exception is who is signed in, on the account area's pages). With the parent line (E9), the SubNav's dropdown trigger (E7) and the search together the header folds in one order: the page's actions into ⋯ first, then the search becomes an icon button; the trigger, the title and the parent line never overlap another part. Where the title is depends on the width and on whether the page has a parent (a page level of the trail above it, E8; a nav group's label is a heading, not a page: it is in the desktop trail but is no parent):
  - **A page with no parent:** the title is in the route header, on its one row,
    at the title's size (22 / 500), not in the content card (under a nav group's label alone the muted label stands before it, with a
    chevron). One line, an ellipsis when long, its full text as the tooltip; then the actions. The title is the
    current page, so the header's own last crumb is not repeated; a page with no title keeps the trail. The card has no title row: its
    height goes to the content, and a page may still have tabs, an intro, a toolbar.
  - **A page WITH a parent (every width from `md`: tablet and desktop):** the header holds the parents as a small
    uppercase **overline link** (`text-overline`, muted, one line, centred in the row; several parents are one line joined by chevrons) and the page's
    title is **large in the content** (`text-hero`, 400, the first thing in the card, the page's one `h1`; whole, however long, C-182). When the title has
    scrolled under the header, the header takes a copy of it (18px, `text-figure` 500, one line) with the parents moving up above it: two lines in the 56 / 60px row,
    at least 6px above and below the pair,
    the phone's large-title crossfade (`useLargeTitle`, `LargeTitleStore`) lifted to these widths. The copy is `aria-hidden` and drawn only while
    the title is away, so exactly one `h1` is visible at any scroll position; opacity and transform with `--motion-hover`, none under reduced
    motion. Scrolled back, the title returns and the copy fades. A title that never scrolls away (a `fixed` page, a short page) leaves the parent
    alone in the header. Page actions stay in the header. `Page title` / `actions` is the API for both:
    a page does nothing. Phones (below `md`) are unchanged.
- **The header never cuts its text** (any width, any state): truncation is on the text elements (`truncate` with `semi-marks`, which keeps the
  room for stacked marks), and no box shorter than the lines clips them: the left slot is as tall as the header. A product's own `left`
  content follows the same: an ellipsis on the text, no `overflow-hidden` box of its own that is only as tall as one line
  (WebKit cuts both axes even for `overflow-x-clip`).
  When the actions do not fit beside the title (the title keeps at least 12rem) they fold into one ⋯ button that opens them as a column in a popover;
  a page with no actions has no ⋯. A `PageTitle` outside `Page`, below
  `md` (phones: the title row, back button, large title and sticky bar are as before) and the server HTML keep the row in the card
  (hidden from `md` by CSS until the header has the title, so the content does not move; on a page with a parent the shell column's `data-shell-parent`, from the
  nav's own trail, keeps the large row visible, and a parent that only the client knows, a `useRecordCrumb` record, moves the title in once it
  is known). The route header's own `left` slot, big
  `TextTabs` as the heading and `header={false}` keep the old layout (with a `left` of your own the title stays in the card at the work size).
- **Who is signed in, on the account area (C-185):** from `md`, on the pages of the nav item `settingsId` names and all under it
  (its sub-items and child routes; a `SubNav` page, a page with tabs or a plain one), the route header shows the signed-in
  user at its right end, after the page's actions and search: the avatar, `name` and `detail` of `header.account`. It opens
  the same account menu as the avatar of the nav's strip, which stays. A product writes nothing: pass `header.account` as
  data and set `settingsId` when the Settings item has another id. It never cuts text: when the row is short the detail line
  goes first, then the name (the avatar alone keeps the name for screen readers and as its tooltip), before the page's
  actions fold into ⋯. Nothing is shown on other pages, with no `account`, with an `account` slot of your own, or with
  `header.right`; phones are unchanged. Do not add your own copy of the user to such a page's header or content.
- **Three header slots (#192):** the RouteHeader always renders three slot containers (`data-route-slot` left / center /
  right), even when one is empty, so emptying one never moves another. Left: the trail (`left` replaces it); centre:
  empty by default (`middle`, or `header.banner`), hidden below `md`, at most 40% of the row and the first to give way;
  right: `actions` + account (`right` replaces both), from `md` the page's actions, search and, on the account area, who is signed in; always justified to the row's end. Beside a centre with content,
  left and right share the rest equally (the centre stays centred); with an empty centre the right group takes only its
  own width. The right group's right edge is the same with and without a centre. Never lay the row out as a grid whose
  cells come and go (a 3-column grid that loses its centre cell slides the right group into the middle).
- **Route header banner (`RouteHeaderBanner`, `header.banner`, #192):** one announcement at a time in the centre slot:
  a `Badge` tag ("Mới", `tag` / `tagTone`), one line of text that truncates with … before the trail or the right
  group shrink, an optional muted `sub` (a date), a `Button size="pill"` inverse CTA (`cta: { label, href | onClick }`),
  a close button (sm ghost, round, locale `bannerClose`), on a `bg-field` pill. The CTA and the close button keep their
  drawn size on a touch phone (`buttonClass(…, { hit: false })`, no `BTN_HIT`) and get an invisible 44px area
  (`HIT_AREA`) instead, 8px apart so the two areas never overlap; the row stays about 40px tall. Closed per
  `id` in a store (`localBannerStore`: `localStorage["semi_banner_<id>"]`, or your own async `get` / `set`, as
  `FeatureIntro`), read after mount only and again when `store` changes (keep it stable). It covers `header.middle`
  only while it shows: before the store answers and after it is closed, the app's `middle` is in the centre
  (`fallback`). Below `md` the same banner is one row in the page content, under the title row (the first row of a page
  without one): full width, `rounded-card`, `bg-card-field` (the field fill inside the content card, where `bg-field` would equal the card), text up to 2 lines, CTA + close on the row (`placement="inline"`,
  `md:hidden`); AppShell renders both copies from `header.banner` and closing either hides both. The row appears after
  mount, so on phones the content under the title moves down once when it appears and stays there until it is closed. Each copy is
  `role="status"`, but it is already in place when it appears, so do not count on screen readers announcing it; closing
  moves focus to the next control after it.
- **The strip at the bottom of the nav (B1, E5; round 114c):** what is app-wide is not in the route header: it is one strip pinned at the bottom of the nav panel,
  outside the list that scrolls. Left to right in the expanded nav (top to bottom in the rail): the **account avatar** (`header.account`: a one-letter avatar
  whose menu opens beside the strip, to the right of the rail and above the row, never off the nav's edge), the **system items** (Settings: icon buttons, above), the **assistant** (`header.floatAction`: an icon button,
  its label in a Tooltip), the app's **header actions** (`header.actions`: search…), the product's **`tools`** (a badge `count` in both layouts) and the **•••** (`toolsMenu`).
  Semi draws them from the props a product already passes (`header.floatAction`, `header.actions`, `header.account`), so nothing is written twice; `header.right` is the
  app's own content of the header and stays there. Expanded: one row of `w-control h-control` buttons 4px apart; rail: one vertical column, tooltips on the right.
  **At most 5 slots, the avatar included** (no avatar: 5 buttons): with more, the 5th slot is a **more** menu (•••) that lists the rest with labels (a count shows on it), from the end of the
  order (the tools first, then the assistant, then the system items); the product's `toolsMenu` is in it too, and takes the 5th slot even when the rest would fit. A product
  that must keep a tool in view puts it before the others in `tools` and has fewer of them. What still does not fit, by measuring (the row's width; in the rail 40% of the nav's height),
  goes into the same menu: a safety for a narrow or short nav. The strip is not the place for a theme switch ("Giao diện" in Settings); `useThemeUtility` stays only for an app with neither an avatar menu nor Settings.
  The notification bell is a `tool` with `count`; the header has no notification slot. **A notification panel:** a `tools` entry with `count` whose `onClick` opens a `Drawer` (`side="right"`, full width on a
  phone) of `Item`s, newest first, one `ItemGroup` per day, with "Đánh dấu đã đọc" in its footer; opening an item reads it and lowers the `count` (the example `examples/app-shell/notifications.tsx`). Never a custom popover. Phones: below `md` nothing changes (the float button, the tab bar's home title row and
  Settings row, the drawer's header bar and its bottom tools).
- **Any empty area of the nav toggles it (B4, 1.13.0+):** a pointer tap on the nav panel's empty area (the list below its last item, a gap, the padding) expands it or collapses it,
  as the logo tile and the sidebar icon do (those two buttons stay for the keyboard and screen readers: `aria-expanded`, `aria-controls`; the nav stays a plain landmark, no
  role, no tab stop). A tap on an item, a tool, a group label, `navFooter`, a menu or anything a portal draws does nothing extra; a double tap toggles once. At `md` the toggle
  exists too: the expanded nav is a **temporary layer** over the page with a scrim (the rail keeps its place, so the content does not move or reflow; Escape, a tap outside or a
  navigation closes it, unless an `aria-modal` dialog is on top, which takes the Escape; nothing is stored). Focus moves to the collapse button on open and back to the expand button on close, and the page column is `inert` while the layer is open; from `lg` it pushes the content and the choice is stored (`semi-nav`) as before.
- **Account avatar menu (`AccountMenu`, `header.account`):** a one-letter avatar (32px; in `AppShell` the first button of the nav's strip) whose `Menu` has a header
  (name, `detail` role or email: not an item), then the app's `items` and
  "Đăng xuất" (`onSignOut`): **account things only (C-149, round 113z)**. Inside `AppShell` it has no theme, no `preferences` and no
  page change switch: they are "Giao diện", an item of Settings on every device (§4 "Giao diện"). An app with no Settings nav item
  (`settingsId`) keeps one item "Giao diện" first in the menu, which opens the same screen in a dialog. A standalone `AccountMenu`
  outside `AppShell` still lists Light / Dark / System and the `preferences` itself. The theme choices come from `ThemeProvider`; an
  app that owns its theme (a cookie the server reads, next-themes) passes `theme: false`, so the menu needs no provider (it
  reads the context with the internal `useOptionalTheme`, null without one, and builds no choices), and puts its own Light / Dark / System radio items (`radio`, `checked`) in `items`.
  `theme: true` without a provider shows no choices and warns in development. `ThemeToggle`, `ThemeSwitcher` and
  `useThemeUtility` still need `ThemeProvider`.
- **Nav order:** logo + collapse button (the logo expands the rail at `lg+`) · the **main action** (`mainAction`, E6: not a filled button but a
  `w-control h-control rounded-control` tile with the app's icon on the main button's fill (`bg-main-button`; `brand: true` = the signature action on `bg-primary`, §0) and the label after it as plain `text-strong` text, a `Menu` when it has `items`;
  in the rail the tile alone with a Tooltip; the row is the nav item's hit area with the focus ring and the press state; or your own slot) · the groups (`sections`, `pinned`) separated by a 24px spacer with a 1px `bg-raised` line,
  labels `text-nav-label` (10 / 500, uppercase, normal tracking, `text-faint`) in an `h-control` row with optional 16px icon actions (`section.right`) · the
  **bottom row** pinned to the bottom (the strip above, 5 slots at most: the avatar, the system items, the assistant, the header's actions, `tools`: `w-control h-control` ghost icon buttons 4px apart with a Tooltip and an optional
  `count` badge, brand-filled, "99+"; `toolsMenu` and what does not fit in a ••• Menu), one vertical column in the rail. Items are `h-control`, 4px apart,
  `rounded-control`, `text-control` 500, icon 16; inactive `text-muted`, hover `bg-item-hover`, active
  `bg-item-selected text-strong`: the fill is **one mark** that moves from the old item to the new one (§4g "Selected
  mark": it slides only while the person has "Hiệu ứng chuyển trang" on), not a fill that cross-fades on each. Brand colour in the shell: only the signature main action's tile (`brand: true`) and count badges.
- **Responsive priority:** (1) the rail first: between `md` and `lg` (where its toggle opens a layer); between `lg` and `railBelow` (1280 by
  default) it is the default, expanded from it; the user's toggle is one stored value (`storageKey`, "rail" / "full")
  for every width; a 0.x value ("1" / "0", or the old `semi_sidebar_collapsed` key) is upgraded once on load. The width is CSS (media queries plus the stored choice, set on `<html>` before paint), and what the
  rail hides is a container query on the panel, so the server HTML is exact and nothing remounts when the width
  crosses a breakpoint or the nav collapses. (2) Below `md` a page's `SubNav` is the page's main screen: its list, then one item's screen with a way back (§4a). (3) Phones
  get the drawer and no frame padding. In the rail every item keeps its name (the label is `sr-only`) and shows it in
  a `Tooltip` on the right with its shortcut. An item without `icon` shows its initials (`shortLabel`).
- **Slots are components:** `mainAction`, `header.left`, `header.middle`, `header.actions`, `header.account` and `header.right` take an element or a
  function of `{ collapsed, rail }` that is rendered as the body of one stable component, so it may call hooks; each
  keeps one instance (and its state) across a collapse, a resize over any breakpoint and a route change. `rail` and
  `collapsed` are exact after mount only: style what the rail hides with CSS.
- **Nav shortcuts:** the first nine items (visual order) are numbered; ⌥ / Alt + digit (matched on `event.code`) clicks
  the item, so the router and an unsaved-changes guard run as for a mouse; ⌘ / Ctrl + digit only in an installed app
  (`display-mode: standalone`). Holding the modifier shows the numbers (row end, or a corner badge in the rail);
  release, blur and any other key hide them. Ignored while composing (IME), in fields, `[role=combobox]` and
  contenteditable, and when the app already took the key; `shortcuts={false}` turns them off. The keys are in the
  expanded nav's titles, the rail tooltips, `useAppShell().shortcuts` and `navShortcutKeys(n)` (for a CommandPalette
  item's `shortcut`).
- **Nav marks** (`count` / `dot` on a nav item, a sub-item, a `MobileTabItem`): an item with something new or waiting
  shows a **dot**, without a number; otherwise nothing. A **count** only when the app's owner asks for a number, never
  because a number looks useful (C-123). The mark goes away once it is seen or done. Semi draws it (brand fill, "99+", nothing at 0; a count wins over a dot) in the nav, on
  the icon's corner in the rail and the tab bar, and in the phone drawer, and puts it in the item's accessible name
  ("Đơn hàng 3", "Hộp thư Có mới"); never a number or a dot of your own in `right`. What is not on screen is a dot,
  never a sum: on a parent whose sub-items are closed or cannot show, on a collapsed group's heading, on the tab bar's
  "Menu" tab.
- **Mega menu:** a nav item with `mega` opens a `MegaMenu` flyout beside the sidebar: 2–4 category columns headed by
  `text-overline`, links with a grey icon, a hint and a "Mới" badge, and a "Xem tất cả" link.
- **Phones (`< md`):** the route header's menu button opens a full-screen drawer with the same groups:
  one brand-filled main action row (its items open as a level), rows `min-h-12` with › for sub-items and mega menus (a
  drill-down level with a back row; a parent with its own page is the level's first row, "Tất cả …"), the pinned
  group, and the tools (with their counts and the ••• menu as a level) at the bottom. The drawer is the default when the app sets neither `mobileNav` nor
  `mobileTabIds`; `mobileNav="tabs"` keeps the bottom tab bar (`MobileTabBar`) with the items named in `mobileTabIds`
  (the first ones without it). `mobileTabIds` alone still keeps the tab bar (C-034) but warns in development. With a tab
  bar the shell draws no `mainAction`, `tools` or `pinned` group on phones: the page where that job starts carries it as
  its title-row action. The routes that do not fit open in the tab bar's "Menu" sheet: a non-modal `role="dialog"` named by `productName` above the bar (focus goes to its first item, Escape or Back closes it; the bar stays usable).
- **A tap on the active tab** (C-123, nothing to write): on a screen over the tab's first one it goes back there
  (another route of the tab: its `href`; a record in a `DetailOverlay`: closed; a two-column
  page's item screen, "Giao diện" among them: the list), and on the first screen it scrolls the page to the top (smooth; at once under reduced
  motion). The query of the first screen (filters) stays, and `onSelect` runs as on any tap.
- **Which phone navigation (the app chooses; the default stays the drawer):** the tab bar (`mobileNav="tabs"`) when the
  product owner says phones are a main way of use (e.g. "half the time on our phones"); when they say nothing, by the
  number of nav items: 5 or fewer, tabs; more than 5, the drawer. An explicit request from the owner wins.
- **The phone's status bar is the screen's ground** (C-123), in both themes, nothing to write: Safari takes it from the
  body or from what is fixed at the top (iOS 26 ignores `theme-color`), so below `md` Semi paints the body with the ground
  of the screen on show (the panel under the tab bar, else `app`) and a `DetailOverlay` with its own. Do not set a
  `theme-color` meta of another colour.
- **On a phone the title is the top of a main screen** (no back button; a screen with one: "A phone's headers" below).
  Below `md` nothing renders above a page's or a screen's title: no
  action row, banner, breadcrumb, eyebrow, tabs or tool bar. What would be there joins the title row or goes under it,
  and `AppShell` and `Page` do it for their own parts: the home screen's header actions, `header.banner`, a `PageActions`
  with no slot of the page's, a `MinimalHeader` written before the title and `WorkspaceHeader`'s `tabs` all end up under
  or beside it (from `md` they are where they were). Your own blocks go after the title (`Page` `intro`, `tabs`,
  `toolbar`, the body), and every screen has a Semi title (`Page title`, `PageTitle`, a `TextTabs` heading,
  `SubpageToolbar title`, `WorkspaceHeader`). Not this rule: a site's header and hero, the header bar of an app without a
  tab bar (menu button), and a bar that appears once the title has scrolled away.
- **A phone's headers (below `md`).** One shape wherever there is a way back, drawn by Semi from the same props as
  desktop; nothing from `md` changes. **A stuck header is one row:** the way back at the left, at most one line of title
  and one line under it, and the actions at the right: the **main action at the top right**, every other one in **one ⋯
  left of it**. A third button there is the app's choice, not the default; more than fit wrap, never clipped.
  Main pages (no back button) keep the title on top (the rule above).
  - **A record or thread** (`DetailOverlay`, `ReaderHeader`): the header holds `‹` / Back, ⋯ and the main action; the
    title (large, the sender or customer under it with the time; in a chat the customer's name is the title) starts the
    body. Once it has scrolled away the header shows both, one line each, cut with … (`barTitle` for a `DetailOverlay`
    title with a `Badge`). `DetailOverlay`'s ‹ › through the results are a floating pill at the bottom, above the safe
    area, and the content scrolls clear of it. `actions` is one main button then one ⋯ `Menu` (either order on a
    `DetailOverlay`, main last in `ReaderHeader`'s `action` + `moreActions`); what is in `side` or `children` stays
    there: a status change the person makes often goes in `actions`.
  - **A page with a back button** under the tab bar (a detail route): `‹` and `PageTitle`'s `actions` on top (⋯ first,
    main last), the title large right under them; once it has scrolled away the thin bar holds `‹`, the title on one line
    and the same actions (moved, not copied). `SubNav` item screens (`‹` + the item's name on one row) and
    `SubpageToolbar title` rows are unchanged.
  - **A create / edit screen or a form `Modal`** (`FormActions`): the header stays stuck as it is (no title that fades in
    while scrolling): `‹` / `×` at the left, the title, then ⋯ and Submit at the top right. No Cancel (`‹` / `×` does
    that: give `Modal onClose` what `onCancel` does; a `cancelLabel` of your own moves to ⋯), no footer and no bottom
    bar. Rare actions are `moreActions` and `destructive`, in the ⋯. A route counts when it is `create` with `onCancel`
    or has a back button, and its title is `PageTitle` / `Page title` (not two-column). A form in a `Drawer`, a footer of
    your own `Button`s, a form on a settings screen and one inside a box that scrolls or clips keep their row.
- **The main action floats on phones (`header.floatAction`).** An action that is the app's main one and is
  always at hand on desktop, in the nav's strip (the AI assistant; "Soạn thư" in a mail app) is written once, as
  `header={{ floatAction: { label: "Trợ lý", icon: "sparkles", onClick: openAssistant, opensChat: true } }}`, not inside
  `actions`. At most one: Semi cannot guess which. From `md` it is an icon button in the nav's strip (a Tooltip names it), after the avatar;
  below `md` it is a round **float button** (56px, neutral `bg-inverted`, never the brand fill: the page keeps its one
  main button) at the bottom right, above the tab bar, page `FormActions` and `data-semi-bottom-bar` bars, inside the
  safe areas, on every screen of the shell, with the tab bar or the drawer; it is not in the home title row. Every page
  scroll ends clear of it (`page="fixed"` panels are that much shorter) and toasts stand beside it.
  - **Hidden on every full screen:** a record (`DetailOverlay`, a list's open record, a route with `useRecordCrumb`), a
    create / edit screen, a modal, drawer, bottom sheet, menu, the More sheet or phone nav, an open chat, and while the
    on-screen keyboard is up. It stays wherever the tab bar stays (a settings sub-screen, "Giao diện"). Give an edit
    route its `FormActions` so the shell knows it is one.
  - **A chat still minimised on a phone** (a phone's chat has no minimise, §14b **Panel**: a tablet turned, or
    `minimized` set by the app) is the same kind of button (the chat's `icon`, named by its `title`; no bar, no ×:
    closing is done from the open chat). With `opensChat: true` the main action's button stands for the app's chat (the
    `ChatPanel` without `scope`): one button, and pressing it brings the chat back. Any other minimised chat has a button
    of its own above it, or in its place when the app has no `floatAction`. Never draw a float button yourself.
- **With the tab bar a phone has no header bar (C-105).** Below `md` `AppShell` hides the `RouteHeader` (the top safe area
  stays) and the page carries what it did; from `md`, and with the drawer, nothing changes.
  - **Way back:** a round `‹` at the start of the title row, to the parent crumb, only on a screen deeper than a nav item
    (a record named by `useRecordCrumb`, a sub-item, your own `header.crumbs`). A nav item's own screen has none. On a
    two-column page's item screen the row's `‹` goes to the list instead (§4a), never a second one to the parent.
  - **Header actions** (`header.actions`, or `header.right`): in the title row of the home screen only, so search
    opens from there; the one that must be at hand everywhere is `header.floatAction` (below), never here. They end the title's line, before the page's own action: title, then search,
    assistant, "Tạo đơn". What does not fit (320px, a long title or label, a large text size) goes under the title, at the
    right; the title is not cut to make room. Keep
    them to three icon buttons. `homeId` names it (default: the first nav item); an app without a dashboard
    sets `homeId={false}` and they go on Settings. They are the header's own nodes, moved: state and hotkeys keep working
    on every screen (a dialog they open must be a Semi overlay or a portal).
  - **Account:** a row on top of Settings (`settingsId`, default `settings`; on a two-column page it is on the list, not
    on an item's screen). The row is the account **menu** (who is signed in, the app's items, sign out; its `⌄`
    says so), not a link to a screen, and it keeps account things only. A screen of Settings, the profile included, is an item of the Settings `SubNav`; do
    not add a second way to it beside the row. A data account's `items` whose `href` is in Settings are left out of the row
    (they stay in the avatar menu of the nav's strip from `md`); an app's own `account` slot must do the same. No such nav item: the avatar stays with the actions on home. With `header.right` there is no
    account of its own: pass `header.account` to have the row.
  - **Giao diện** (theme and the app's own preferences, `account.preferences`: language…; Y7, round 113y; on every device since round 113z, C-149) is **a normal
    item of Settings**: the last row of the Settings `SubNav` (its list on a phone, its card beside the content from `md`; else a card under the account on a phone, a card on top of the page from `md`), and its screen is
    **the screen of a sibling item**, not an overlay with a title of its own: one title row (`‹` + "Giao diện",
    `data-page-subnav-back`, the same as any item's), the tab bar kept, the content in the page's item pane, `?sub=appearance`
    for its URL (a deep link opens it; `‹` and Back return to the list; a tap on the active tab does too). A two-column
    `Page` does it (the row, the pane, the title); a Settings page without a `SubNav` gets the same screen from `AppShell`
    in place of the page. The content is the theme, `account.preferences`, the shell's own "Toàn màn hình" switch (a browser tab only, §2c) and "Hiệu ứng chuyển trang" switch (page change animation, below), nothing else: **a choice of the app's goes
    in `preferences`**, never in markup beside it. `AppShell` draws it: nothing to build, and no theme or language row of
    your own in Settings. **The avatar menu keeps account things only**, on every device: no theme, preferences or switch in it (an app with no
    Settings nav item keeps one item "Giao diện" in it, opening the same screen in a dialog; a standalone `AccountMenu` outside `AppShell` lists them itself). On a wide screen
    the item is chosen like a sibling (`?sub=appearance`, replacing the entry; no other item is current while it is open, the content of the
    item that was active stays mounted, hidden) and its screen, under the panel title row "Giao diện" and in the same 672px column (§4 Two-column), takes the content's place beside the `SubNav`; a Settings page without a
    `SubNav` shows the card, and its screen in place of the page with `‹` back to it, both 672px wide.
  - **Title bar:** only where there is a way back (a deeper screen, a two-column page's item screen): once its title has
    scrolled away a bar over the card shows `‹`, the title on one line and, on a deeper page, its actions (44px, 56px
    with actions; not on a form screen, whose title row stays). On a screen with no way back the title
    scrolls away with the content and nothing takes its place (a `largeTitle`, opted into, still collapses into the bar).
    **Never on a page with a sticky row** (§4d, "A phone's stuck row"). On a two-column page's item screen the bar's `‹`
    goes to the list and its title is the item's name.
  - **A record is a full screen, over the tab bar** (order, email, conversation; nothing to write): `DetailOverlay`,
    `ListReaderLayout`'s open record where it is a screen, and a route that names its record with `useRecordCrumb` (which
    its way back needs anyway). `‹` / Back is the way out; the home-indicator room is kept by the record, its reply box
    or its `FormActions`. A `SubNav` item screen (a settings section, a folder's list) is no record and keeps the bar.
  - **So is a create / edit screen**, a `Modal` or a route alike: a route covers the bar when it holds page `FormActions`
    that are `create` with `onCancel`, or are on a deeper screen (parent crumb). Keep `onCancel` / `‹` as the way out and
    `useUnsavedGuard`. A form on a `SubNav` item screen keeps the bar; confirm dialogs and filter sheets are unchanged.
  - `header.left` and `header.middle` are not shown; `header.banner` is under the title row. A page with no
    title row (`PageTitle`, `Page title`, `TextTabs` heading, `SubpageToolbar title`) gets the way back and the actions
    in a row at its top.
- **One button per job: `mainAction` wins from `md`.** The page where that job starts does not repeat it in its title
  row while the nav button is on screen. Below `md` (drawer or tab bar: the nav button is out of sight) the page carries
  it in the title row, hidden from `md` (`<Button className="md:hidden" …>`, with `href` when it goes to a page). Another
  job of that page stays in the title row as `inverse`, never a second main or brand button. A first-use `EmptyState` keeps its
  own button.

Also:

- **Shell lifecycle:** `AppShell` renders once in the root or a route-group `layout.tsx`, so it stays mounted while
  people navigate; a page renders only its content (`app-shell-in-page`). Items carry `href` and stay `next/link` links
  (`onSelect` only reports the click; never `onSelect` + `router.push`: `shell-nav-href`). The session check runs once,
  in the layout (best on the server); loading is §13b.
- **Sub-menus:** a nav item may carry one level of sub-items (`children`: mailbox folders, saved views), closed by
  default and open only while the parent or a sub-item is active; no colour dot (`count` / `dot` are attention marks,
  "Nav marks"). The rail, widths below `lg`
  and phones never show them: pages read `useAppShell().submenuVisible` and offer the same choice in their own toolbar
  when it is false.
- **Depth, two levels at most (#250):** the nav holds an area and its sub-items, nothing under them (`ShellNavChild` has
  no children). A third level belongs to the page: a list page (`Page layout="work"` with a `DataTable`, or
  `ListReaderLayout`) when people look for one of many records, a `SubNav` (`Page layout="two-column"`) when the area has
  a fixed set of places. Beyond that a row opens its record (`?open=`, `DetailOverlay`) and the crumbs show the way back.
  Never nest menus or put a folder tree in the nav, and give one area either sub-items or a `SubNav`, not both.
- Every flex / grid child that holds text gets `min-w-0`, so long names never push the page wider: it wraps, and truncates only where a second line cannot fit (principle 7); a work page's title wraps
  instead (§4a). Under a text size Semi's own rows take a second line on touch instead (TOKENS.md "Text size").

## 4a. Page layouts and rhythm (#149)

Inside the content card, pick one of four layouts with `<Page layout="work" | "reading" | "two-column">` (and `<ListReaderLayout>` inside `Page fixed` under a fixed shell, §4; the "when to use which" table is in §0):

- **One container for every page**, with or without `Page` (`SHELL_CONTAINER`): centred, at most 1440px, sides 16px on phones, 24px from `sm`, 64px from 1920px (its sticky bars bleed by the same), top 16 / 24px, bottom 32 / 40px. The content in it is **left aligned**, so a page title sits at the same place on every page. The margins belong to the content; headers are unaffected. `Page` owns them: set none.
- **First content (round 114b, B3; any page, fixed or flowing, with or without a bar).** The first thing drawn in the content card (a search, a heading, a table, a card) starts the container's 24px top padding below the route header, at every width from `md`: pages differ in what they hold, never in where it starts. A sticky bar bleeds into that padding with its strip (`STICKY_TOOLBAR`, negative margin), so its *content* is at 24px; on a `Page fixed` the bar is a plain block from 664px, so the padded box that scrolls does not move it (§4e). Do not add margin above a page's first block, and never let a block's offset depend on the box it sticks in. Test: `tests/first-content.spec.ts` (every docs page at 820x1180, 1180x820 and 1280x800, within 2px). A page with a `SubNav` starts there too: its dropdown trigger (a narrow page) is in the route header, never above the content.
- **A page never narrows itself:** no `max-w-*` on `Page`, on its `className` or on its body. Only a form column or a section inside it may be narrow (`max-w-2xl`, `FORM_PAGE`), at the left edge of the container (never `mx-auto`: it would centre the column); beside a `SubNav`, `Page` sets that column itself (Two-column below). No box of your own around a page or inside it that repeats a container (`max-w-*` with `mx-auto`, side padding), and no margin above the title. Lint warns (`page-narrowed`).
- **Work** (`layout="work"`, default: lists, tables, workspaces, settings, catalogues): the container and nothing else (keep a settings or form column narrow with `max-w-2xl` on its sections); 16px bottom, the gap between the panels, when the body holds two or more panels in a row as a direct child (`data-panels`: `ListReaderLayout`, horizontal `ResizablePanels`; one CSS rule, nothing to pass; `WorkspaceLayout` keeps the page's bottom).
- **Reading** (`layout="reading"`: article pages only): the same container, without a column of its own (running text keeps its measure through `Prose`); pass `titleVariant="reading"` (or `<PageTitle variant="reading">`) to opt into the 44 / 500 display title (`font-display text-title-xl font-medium`).
- **Two-column** (`layout="two-column"` + `subNav={<SubNav … />}`: an area with sub-pages or mailbox folders): the same container as every page. The title row (with tabs, intro and toolbar) spans it on top, so **the title sits where every other page has it**; under it a 240px sub-nav card (`md:w-60`, `bg-card`, padding `py-card px-2`), a 16px gap and the content. On a page that scrolls as a whole the card sticks under the bars. Below `md` (phones) the `SubNav` is the page's main screen (owner decision, C-102): the list of its items (sections, labels, icons or logos, counts, a `›` at the end of each row) under the title row, and nothing of the content; a tap opens that item's screen: **one title row, as a pushed screen on iOS**: `‹` + the item's name (`data-page-subnav-back`, the page's `h1` there; a long name takes two lines) in place of the page title, the page's `actions` at its end, and the content below. `‹` returns to the list (with "Hiệu ứng chuyển trang" on, the tap pushes the item's screen and `‹` pops it, as iOS does, §4g "Pushed screens"; the browser's own Back swipe plays nothing of ours); no second back control (the shell's way back to a parent is not drawn there), and the thin bar of a title scrolled away keeps it. A labelled `Button` with an icon in that row **keeps its label while the item's name still fits its one line** beside it; else it shows the icon alone (the label stays its accessible name), so give the main action an `icon`. **Actions of one item** ("Mời người" of the team) go on the item, `SubNavItem.actions`: here in this row while that item is shown, never on the phone's list screen, from `md` on the panel's title row (below), where the sub view's own list search joins them (§4e); no `section === …` test in `Page actions`, no `useSubScreen()` for it. An open record has the screen: no title row, one back control, its reader's. No sheet, no dropdown, no tab row. Which screen shows is in the URL: `?sub=<id>` for an item without `href` (a tap pushes it, so the browser's Back returns to the list), the item's own route for an `href` item, `?sub=` (empty) for the list where that route is the page's own URL, and a URL that opens something in the content (`?open=`, `?tab=`) is the item's screen. An inline script marks the page column (`data-sub-screen`) before the first paint, so a deep link never shows the wrong screen; a deep link `?sub=<id>` selects the item (its `onClick` or `onSelect`). A window that narrows to a phone stays on the active item's screen. **`?sub=` is the Page's, never the app's:** the app keeps `activeId` in plain state (`useState`) and sets it in `onSelect` (or the item's `onClick`); the URL follows it (see **History** below) and the Page calls them with the `?sub=` it is opened with (reload, shared link, Back / Forward). So no `useTabParam` and no param of your own for the same choice; to link to an item, link to `?sub=<id>`. **An app writes nothing to close a record on a switch:** no `close()` or `setParams` in `onSelect`. `?open=` (`useDetailParam`) and `?tab=` stay the content's. **The list screen has no selection:** no row is highlighted or `aria-current`, and the content is mounted but hidden; a component inside the `Page` that must know (a hotkey, "mark as read") asks `useSubScreen()` (`"list"` / `"item"`; `null` on a wide screen and before mount). In Settings the shell adds "Giao diện" as the SubNav's last item, an item screen like the others (`?sub=appearance`, §4 "Giao diện"), on a phone and on a wide screen. On a wide screen the active item's fill is the one mark (§4g; it slides only with "Hiệu ứng chuyển trang" on). Focus moves to `‹` when an item opens and back to the item's row when the list returns. Title the page after the area ("Cài đặt", "Hộp thư"), not the active item: the list screen shows that title, an item's screen is titled by the item. A custom `subNav` element stacks above the content, so use `SubNav`. From `md`, when the content holds a `ListReaderLayout`, the list and the reader get the room first (owner priority: the rail first, then the SubNav): while the page is narrower than SubNav + gap + the layout's side-by-side width (920 / 984 / 1032px for `listWidth` sm / md / lg), the SubNav card hides and the same trigger (`data-page-subnav-trigger`: active item icon + label, `aria-haspopup="menu"`) opens a dropdown list under it, not a Drawer (round 114c, E7; #196): a `Menu` with the sections as groups (their labels), each item's icon or `leading` mark, `meta` at the end and a check on the active one; arrows, type-ahead, Escape (the focus returns to the trigger); choosing an item closes it. The card's `header` slot, the sections' `actions` and the appearance row are not in it, so a `header` that is the page's main action also goes in `Page actions`. Below `md` there is no trigger (the list screen). **The trigger is in the route header** (round 114b, B6), in a holder after the page's title (`data-route-subnav`, in the header's left slot, never the centre slot, which would inflate the right one): the `Page` claims the holder, its own observer on the card and its container decides "no room" (it reads the card's container query, so the first paint and the choice never differ), the title's ellipsis gives room first and the header's ⋯ fold counts the trigger; nothing sits above the content for it, so the page's first content is where every page's is. A page outside an `AppShell` route header (and a phone) keeps the trigger above the content. The wide-window case keeps the trigger: there list and reader are the work surface of a mouse and keyboard, and a full-screen folder list would put one more click before the mail on every visit. The card is hidden by CSS (a container query on the page, `:has([data-list-width])`), so the server HTML is exact; only a `subNav` that is a `<SubNav>` element collapses or hides. `SubNav` sections have a group label (`text-nav-label`, 10 / 500 uppercase faint, row `h-control`, optional 16px icon actions on the right), then items (`h-control`, `rounded-control`, padding 4 / 16, `text-control` 500, 16px icon, 2px apart; inactive muted, hover `bg-item-hover`, active `bg-item-selected text-strong`); sections split by a 1px `bg-raised` line. A source item (a Facebook page, a Zalo OA) shows its brand with `leading` (`<Logo name="facebook" size="sm" />` from `@semi/ui/logos`, 24px) in place of `icon`; in a `SubNav` with a mark, every icon and mark sits in one 24px column, so the labels align. From `md` it collapses to an icon rail (tap any empty area of the card, Alt / ⌥ + `[`, remembered per page; no visible icon), see "SubNav rail".
  **One content panel: its title row and its column (round 114e, C-183, C-184, C-186; from `md`).** The page header holds only
  what works for the whole area (the page's `title` and `actions`); what belongs to the chosen item is on its panel. The content
  beside the `SubNav` opens with one title row that `Page` draws from the item: its `label` (`h2`, `text-section` 500) and its
  `actions` at the right end. **Write no heading of the item's name yourself** (a `PageSection title` only names a part of the
  content). The row is as tall as a control with or without actions, so the content does not move between items; a long name
  wraps and actions that do not fit beside it go under it, never cut. The panel, row included, is **one column 672px wide**
  (`FORM_PAGE`'s width), at the left, the same for every item, "Giao diện" included: no `max-w-*` of your own is needed (one
  you have at `max-w-2xl` looks the same). An item whose content is wide (a data table, a grid of cards) sets
  `SubNavItem.wide`: the whole width beside the `SubNav`, the same title row. **A split content is not one panel** and gets no
  row and no column, its item's `actions` staying after the page's in the header: a `ListReaderLayout` or a
  `WorkspaceLayout` anywhere in the content, and horizontal `ResizablePanels` as a direct child of the `Page` (nothing to pass). A split layout of
  your own says so with `Page split` (for one item: `split={active === "board"}`). **A split content that mounts only after
  loading** (a spinner or skeleton first, `ListReaderLayout` and `WorkspaceLayout` included) is not seen until then: pass
  `split` for that item from the start, or the title row and the column show while it loads and then go. Under "Giao diện"
  the header keeps nothing of the item left behind (its actions over a split content, its list's search). Several sections, cards, a `PageGrid`, a
  `DataTable` or tabs inside the content are still one panel. Phones: no second title and no column; the "‹ + name" row is
  the panel's title row. A settings page built with tabs has no extra panel title: keep its sections `max-w-2xl`.
  **A phone's list screen looks like the list on the iOS Settings main screen** (every `SubNav` page, nothing to write
  beyond the data), on the ground every screen has (the panel): the page title at its normal size; on Settings (`settingsId`) the account card from `header.account`
  (data form: `{ name, detail, avatarSrc, items }`), with or without the tab bar; **one rounded group per
  `SubNavSection`** (split sections to group rows; `label` is the group's heading, optional), each a card (`bg-card`) as on any other screen; each row
  the item's `icon`, plain and one colour like the other nav icons, no tile (a `leading` logo takes its place), its
  `label`, `meta` as the value and a chevron; separators start at the label; **no row is selected**; a tap pushes the
  item's screen. Give every item an `icon`. Leave `SubNavItem.tone` unset unless the product's owner asks for coloured
  icons; it draws the icon on a coloured tile there, with one of `green`, `emerald`, `orange`, `rose`, `pink`, `sky`,
  `blue`, `indigo`, `violet`, `purple`, `cyan`, `teal`, `amber`, `gray`. Wide screens show the plain card: unchanged.
  - **History (one model for `Page`, `useDetailParam` / `DetailOverlay` and `useUnsavedGuard`).** *Push* is something on top: an open record (`?open=`), an item's screen over a phone's list (`?sub=` or the item's route), the guard entry of a dirty form, anything that blocks the page (**Back and overlays** below). *Replace* is a sibling: another item of the `SubNav`, ‹ ›, a filter, a tab. *Back* takes the top one off, then leaves the page. So:

| Move | Wide | Phone |
|---|---|---|
| Choose a `SubNav` item | replaces `?sub=` | from the list: pushes, Back returns to the list |
| Choose an item with a record open | the record closes and its entry is gone: Back does not bring it back | (no record on the list) |
| Open a record | pushes `?open=` | pushes `?open=`, also from the list (an action like compose); Back returns where it was opened |
| `close()` of a record | goes back, and stays on the item shown even if the app changed `activeId` after opening | the same; a record opened from the list closes to the list |
| A link to the page without `?sub=` (the app nav) | the default item (the first `activeId`) | the list |
| `useUnsavedGuard`, dirty | another item (a choice, the keyboard, a link) asks, and so does a link to the page with no `?sub=` that lands on another item; another route does | ‹ or Back to the list asks, so does Back out of the page or of a record (§9b X1: the same on both) |

  - **Back and overlays (C-131, C-132, C-136; no app code).** Whatever blocks the page closes on Back / the back swipe, and the page under it does not change: `Modal`, `Drawer` and bottom sheets (phone nav menu, option and filter sheets, a menu's sheet, the tab bar's "Menu" sheet), `FilterPanel`, the chat while it covers the screen (below `sm`, not minimised; the floating desktop window does not block), a confirm dialog (Back = cancel), the command palette, `DetailOverlay`, `FeatureIntro`, `TaskHost`, and an app's own dialog on `useDialog`.
    - **Opting out (round 4).** Every `Modal`, `confirmDialog`, modal `Drawer` and phone `Menu` sheet owns a history entry with no setting needed, so an app that never had one sees Back close the dialog now (C-131). `Modal history={false}` and `Drawer history={false}` leave the entry out (the app handles Back, or a test counts history entries); `confirmDialog` (Back = cancel) and a menu's sheet have no opt-out. Loading any overlay also wraps `history.back()`, `forward()` and `go()` once per page (`src/browserBack.ts`, to tell a script's Back from the person's); they behave as before, and an app that wraps them itself should do it after `@semi/ui` is imported.
    - Closing by hand leaves no step. Stacked layers close one at a time. A layer whose open state is in the URL (`?open=`, `useDetailParam`, `openDetail`) gets no second entry: Back takes the URL's.
    - A form being typed: Back is the same as its ×: its `onClose` keeps the draft or asks. A layer that stays open (it asks, it is `busy`, a task with no cancel) keeps its entry. `useUnsavedGuard` inside a layer adds none of its own.
    - A link or `router.push` from inside a layer that closes it lands, with no step back into the closed layer.
    - **Every Back shows a change.** An entry the kit added for itself is popped or stepped over: save, Huỷ or typing back to the saved value pops the guard's entry, and a reload or a restored tab pops the one an open layer or the guard had pushed.
    - Levels inside a layer (a `FilterSheet` group page, a drill-down in the phone menu, a chat's list and conversation) are not history: the header's `‹` goes up a level, never Back; Back closes the whole layer.
    - **A Back the browser already animated plays no exit animation of ours (round 113x, X4).** The iPhone's back swipe slides the page itself; an overlay that then slid or faded out again showed the page leave, the overlay come back and leave a second time. An overlay that closes because of a Back, whichever code closes it (the layer, a URL-driven `?open=`, an app's own `popstate`), goes at once when `PopStateEvent.hasUAVisualTransition` is `true`; where the browser cannot tell (the property is absent) on a touch screen (`(pointer: coarse)`), unless a script started the step (`history.back()`, `router.back()`: the ×); with a mouse the Back button keeps the exit animation, and so do ×, Escape and a backdrop tap. `Drawer` sheets and `ChatPanel` do it themselves, and the layer's owner is closed in the same frame (`flushSync`). **An app's own overlay that animates its exit** gives it up while `closedByBrowser()` is true (it stays true for 400 ms after such a step): render it closed at once, or its exit animation `none`. Nothing to do for `Modal`, menus and the other parts of the kit. Not tested on a real iPhone: the browser's own swipe cannot be driven, only a Back with `hasUAVisualTransition` set by hand.
    - An app removes its own Back handling for these (`popstate`, a `?modal=1` pushed only so Back closes it): it would take a second step. `history={false}` (`Drawer`, `useDialog`) is for the rare layer whose open state the app keeps in the history itself.

    A new or revisited entry leads (the selection follows its `?sub=`); a rewrite of the same entry does not (the Page writes `?sub=` back). While `close()` is on its way back, URL writes of the kit wait and land on the list's entry. Keep a form's values in the page component: a section that unmounts them on a switch loses them without a question.
- **List + reader** (`ListReaderLayout` + `ReaderHeader`, mail, tickets, chat): a list card and a reader card, each its own scroller (`overflow-y-auto overscroll-contain`), filling the remaining column height on `Page fixed` under `AppShell page="fixed"` (per route in a shared layout, §4) with zero hand-tuned `calc()`. Open item lives in `?open=` (`useDetailParam`, Back closes); **only what the person picked is open**, never a preselected first item (on a phone it would open straight on the reader), and side by side the reader shows `empty` until then. It and feeds `RouteHeader` breadcrumbs via `useRecordCrumb` (`recordTitle`). Side by side only while the reader keeps 360px: a container query on the layout's own width (list width + 16px + 360px: 664 / 728 / 776px for `listWidth` sm / md / lg), not the viewport, so a rail, a `SubNav` or a side panel count; below it the reader replaces the list with a Back button, and takes the screen: with the layout a direct child of a `Page`'s body, the page's title and actions, intro and toolbar (search, filters) leave with the list and come back with it (#188: at 1024px with the rail and a `SubNav` the reader would have been ~270px); **on a phone the open record is a screen** (below 41.5rem, the layout a direct child of the `Page` body): the whole screen, over the tab bar, no card around it, `ReaderHeader`'s `‹` and actions on top; the Back button follows the same split (also an app's own `onBack`), and focus moves to the reader's title on open and back to the open row on Back, never to `<body>`. `className` sizes the outer container (`data-list-reader`), `gridClassName` styles the panes' grid. The container query classes live in `@semi/ui/src`, so they need the README's `@source` line for `src` (every set-up has it). A **chat** in the reader is `MessageThread` with `ChatComposer sticky` as the reader's last child, and its header has no "Trả lời" action. **Email and other long reading** take the mail recipe instead: "Trả lời" in the header, no box under the text (§14b, "Chat or mail"). `ReaderHeader` is the general pattern for every list + reader, and its header is a detail panel's (next bullet). `hideList` (1.5.0+) lets people hide the list, see "Hidden panes". **Its search and filters** are written where every list page has them: `Page toolbar` with a
  **On a phone (below 664px, under `AppShell`) such a fixed page scrolls as one, like any list page** (mail lists too):
  the title scrolls away, a `StickyContextBar` in `toolbar` sticks at the top (§4d) and the rows run down to the tab bar;
  an open record is still a screen of its own, and Back returns to the list's place. Wide screens keep independent panes.
  Write `Page fixed` + `ListReaderLayout` once for both: no phone branch.
  `StickyContextBar` (`SearchPill`, filters in its `config` / a `FilterChipRow`); from 768px Semi draws that bar at the top of the list's panel (round 114d, F1, §4e), so do not put a second one inside a pane;
  never a `SearchInput` there (it is the folded search of a `SubpageToolbar` and shows as a bare icon).
- **A detail panel's header** (`ReaderHeader` in any scrolling panel: mail, chat, ticket, any record; `DetailOverlay` draws the same; iPad and desktop, C-180). **At rest the whole title**, no line limit and no expand button, on the row of the panel's actions, which stay at the top right beside its first line; `meta` / `subtitle` and the `state` mark stay with the title, and further lines go down into the body. **Once the content scrolls, one line with …** beside the actions, the sub line under it: a crossfade into a sticky row of fixed height (56px), so nothing changes size under the finger and no scroll position is written; no animation under reduced motion; assistive technology has one heading. A thread that opens at its newest message starts that way. **A narrow panel** (the title would get less than 240px beside a labelled action): the `action` object draws its `icon` alone, the label still its name and tooltip; without an `icon` it moves into `•••` (a custom element keeps its own size, so pass the object). Below `md` it is "A phone's headers" (§4). In your own panel: put `ReaderHeader` straight into the element that scrolls, with no `gap` or `space-y-*` in that element (it renders the row and the title as two siblings, which sit on each other). A `Modal` or `Drawer` holds a task, not a record: its short title keeps the rule of §9 (3 lines, then a toggle).
- **`Page collapseHeader` is deprecated and does nothing** (round 114b, B2; was: a workspace header that collapses on a panel's downward scroll). The title and the page's actions are in the route header, which never scrolls, so there is no header left to collapse; a search or tab bar above the panes sticks natively (§4e) and never goes away. Delete the prop (no replacement: `Page fixed` + `ListReaderLayout` is the whole recipe; put the page's main action in `SubNav header`, pinned at the top of the card). The "Hiện đầu trang" button, `data-page-reveal`, `data-collapsed` and `/demo/collapse-reader/` are gone.
- **Hidden panes** (1.5.0+, #250; `ListReaderLayout hideList`, type `PaneHideOptions`): opt-in, off by default, for pages where people read or write long records. One ghost toggle (`sidebar` icon, named "Ẩn / Hiện danh sách") sits at the start of the pane that stays and never moves pane: in `ReaderHeader` (a row of its own without one). Key: Alt / ⌥ + `\`, matched by key position; ignored in fields and contenteditable, while composing, in popovers, menus and open selects (also while the focus is on their trigger; an expanded disclosure does not count), while a dialog the layout is not in is open, and when the app already took the key. With several layouts on a page the one that holds the focus takes the key, the first one that shows both panes only when none holds it; one change per key press. It works only while the panes sit side by side: narrower, Back is as without the prop, also when the list was hidden before. A hidden list is `display: none` (out of the tab order); hidden from inside (the shortcut, an option that arrives late), focus moves to the toggle; when a resize or a layout that mounts hides the focused toggle, Back or a focused element of the list, focus moves to what took its place; a focused toggle that changes its place (a `ReaderHeader` comes or goes) keeps the focus. The props may change while a page is open (a flag, a role): nothing the app draws mounts again, and `defaultHidden` applies until the person or a remembered choice decides. With nothing open the list always shows and the next opening hides it again; closing a record focuses its row. Not remembered, unless the app gives a `storageKey` (per device, read before paint). Do not bind this key to something else on such a page, and do not add a hide button of your own.
- **SubNav rail** (round 114b, B5; `Page layout="two-column"` with a `<SubNav>`, from `md`): the card collapses like the main nav instead of hiding; there is no hide-completely. Collapsed it is a 64px rail: each item's icon (an item with no icon and no `leading` mark shows the initials of its label, the abbreviation the main nav's rail uses), the label as a tooltip on the right, `meta` as a quiet count (a number, in a neutral `CountBadge` on the icon's corner) or a quiet dot, group labels and `header` not drawn (a main action that must stay reachable also goes in the page's `actions`), "Giao diện" as its icon. **No collapse icon (round 114c, E1)**: the card shows none; people learn that a tap or click on any empty area of it toggles it (the card's cursor is a pointer there; pointer only, the first tap of a double tap, never over an item, group label, the pinned `header`, a control or a layer drawn in a portal; it calls the toggle function, not a click on a button). Alt / ⌥ + `[` always works while the card sits beside the content (same rules as the list's key, on by default). One visually hidden (`sr-only`) button ("Thu gọn / Mở rộng menu phụ", `aria-expanded`, `aria-controls`) is the keyboard's and the screen reader's way; it shows at the card's top right while it holds the focus, as a skip link does. The main nav keeps its visible collapse icon. Every item stays a named, tabbable control, so the focus stays where it is when the card collapses. The choice is remembered per device and per page under `semi:pane:subnav:<folder its route items share, else the route>` (`hideSubNav={{ storageKey }}` names it) and is applied before paint (an inline script from the server HTML, a layout effect on a client render), so a hard load never shifts; `hideSubNav` (the prop and its options) is an alias that tunes it: `defaultHidden`, `storageKey`, `shortcut`, `onHiddenChange`, and `false` for no toggle, no tap and no key. Below `md` (the list screen) and in the header's dropdown it is never a rail. The ListReader thresholds (920 / 984 / 1032px) are the same whether it is expanded or collapsed, so the page does not change layout when it is toggled.

**Every route view inside `AppShell` is a `Page`** (#343): never `PageTitle` / `SubpageToolbar` beside plain `div`s. A direct-child `Page` removes the shell container's padding and max-width in CSS (`:has()`); `/semi-check` warns (`page-wrapper`, warn-only) on a route under an `AppShell` layout that renders `PageTitle` or `SubpageToolbar` with no `Page` in its rendered files. With Next 16 `cacheComponents` the previous route stays mounted but hidden (React `Activity`, inline `display: none`); the shell ignores such a hidden `Page` (1.10.1), so the visible view keeps its padding. Still one `Page` per visible route view.

**No `Breadcrumb` in a `MinimalHeader` under `AppShell`** (ds#344): the route header already shows the trail (`useRecordCrumb(name)` names the record), so a second one repeats it. Leave `left` out (the `PageTitle` that follows names the record), or pass a short title when no `PageTitle` follows; without `left`, pass `primary`. A frame without `AppShell` may put the `Breadcrumb` in `left`. `/semi-check` flags it (`duplicate-breadcrumb`, warn-only; not flagged when the `AppShell` has `header={false}` or its own `header.left`; `left={crumbs}` through a variable is not seen; `keep` silences it).

**One section-heading style per page.** Blocks stacked in one column (settings, a record) are headed by `PageSection
title`, and what is inside carries no title of that kind. Cards that title themselves (charts, a dashboard grid: `h2`,
`text-lead` 500) make every block on that page a titled card, a list included (`ItemGroup showLabel="inside"`), never a
label above one card and a title inside the next.

**Vertical rhythm** (owned by `Page`, `PageSection` and `PageGrid`, so pages set no margins on these joins): 16 / 24px from the card top to the header block (the container's top) · 28px from the title or tabs to the intro (or toolbar) · 16px from the filter row to the list · 32px between blocks · 16px from a section heading (`PageSection`) to its content · 8px inside grids (`PageGrid`) and cards.

**Page title.** From `md`, under `AppShell`, `Page` draws the title and `actions` in the route header (§4), not in the card. A work page's title (`PageTitle`, default `variant="work"`) is 22 / 500 UI sans (`text-page-title font-medium text-strong`) on the same row as the page's main action (`actions`: an `inverse` or `primary` button); a one-column reading page can opt into `variant="reading"` (`text-title-xl`, 44 / 500 display face); a page with 2–4 sub-pages uses big `TextTabs` as its heading. One `h1` per page. A work title (`PageTitle`, `Page title`, a plain-text `SubpageToolbar title`) that is plain text never loses its meaning to an ellipsis on the first line (#242): it wraps to two lines, and a longer one is clamped (a large title never is: it wraps whole, C-182) with the toggle of `Modal` / `Drawer` titles (after the heading, by keyboard, 44px on touch; only after mount and only while the title is cut). There is no prop for it. Plain text is a string, a number, fragments of them, and inline text elements (`b`, `strong`, `em`, `i`, `mark`, `span`, `time`) without a class or style. Any other title (a component such as a `Badge`, an element with a class or style, a block, a picture, `br`) is cut on one line (two on touch under a text size, #262), without a toggle: pass a long title as a string or plain text. An expanded `SubpageToolbar` title scrolls past 40% of the screen, because its row is sticky. `Page` provides the shared anatomy slots (`title`, `actions`, `tabs`, `intro`, `toolbar`, `children`, `footer`) so pages fill slots instead of hand-building headers.

**The page's title and the route header** (1.12.0+; from `md` the title lives in the header, "The page header on a wide layout" in §4). While the title is on screen the header drops the current page's
crumb (principle 2); it shows the crumb when the page has no title and once scrolling has taken the title away. Big
`TextTabs` (`heading`, the default) are a page title too: a `Page` headed by them draws no `PageTitle`, and the page's
`actions` sit at the end of the tab row. A title the app draws itself does not report to the header.

On a phone under `AppShell`'s tab bar the header is hidden and a thin bar over the card does its part where there is a way back (C-105, "With the tab bar" above). Without the tab bar, on a phone, the header of a screen with no parent keeps its menu and actions but does not take in a title that scrolled away (unless `largeTitle`).

**Large title** (1.5.0+, #246; `Page` / `PageTitle` `largeTitle`, `barTitle`): opt-in, off by default, for pages people read long. **Not in a phone app with the tab bar unless the product's owner asks**: phone titles keep their normal size, on every tab and on the `SubNav` list screen. Below 640px (`semi-large:`, with or without a text size) the work title is `text-hero` / 400 at rest: 36 (32 below `sm`) with the line height of a text size (41/34, so stacked capitals stay clear of the line above), 34/41 under one. It is never cut there: plain text and any other title wrap whole, with no toggle (C-182). The page's actions go under a title that does not fit beside them. Once no more than 8px of the `h1` is left under the route header, the header shows the same text: one line, left-aligned, `text-lead` / 600, cut with …. It only changes opacity (150ms, none under reduced motion); nothing moves, and the copy is `aria-hidden`: the `h1` stays the one heading. `barTitle` is the copy's text when the title's own is not it (a title with a `Badge`, a short form); without it the copy is the heading's text with nothing left out. `variant="reading"` keeps its size and only collapses.
- **What wins** in the header when it is short: the actions and the account, then the app's own `left`, then the banner / `middle`, then the title. The title only takes what its left slot has over and truncates there; no other box changes (a `left` that itself grows, `flex-1`, shares its slot with the title). The current crumb is left out while the title is on screen; the chevron before it goes with it. Phones show no parent crumbs, so the copy has the left slot. With no crumbs the title has the whole slot.
- **Where:** `AppShell`, or a frame of your own with a sticky `RouteHeader` over the document scroller, both inside `LargeTitleScope`. `Page fixed` ignores it (its title never scrolls). With several large titles on screen the newest has the header, and one hidden with its pane or tab gives it back; with two `RouteHeader`s in one scope both show the title and the last mounted one, also when it is hidden, decides when (give each frame its own scope); one in a dialog never drives the header behind it. Not for `AppHeader`, `MinimalHeader`, `SubpageToolbar title` (sticky, it never leaves) and big `TextTabs`.
- **`DetailOverlay largeTitle`** has no effect since a phone's record has its large title by itself ("A phone's headers" above); from `md` the header is as it was. The overlay's header is its own bar: it never drives the page's behind, nor the reverse, and a large title inside `children` drives neither.
- **Server HTML:** the header learns of the title after it hydrates, so on a hard load the current crumb fades out then (no layout shift), and a restored scroll position gets its copy then.

Grids expand across wide screens (`sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-group`); touch screens stop at 4
columns (`not-any-pointer-coarse:` for 5+). Card grids beside a sidebar size columns by `@container`
(`@xl:grid-cols-…`), never by viewport breakpoints (`viewport-grid-cols`). No narrow `max-w-4xl/5xl/6xl` page
containers (`narrow-container`). A filter sidebar beside long results scrolls on its own (two `overflow-y-auto
overscroll-contain` columns). Long lists: numbered pages with a fine pointer from `md`, chunks at the end on a touch device (any width) and below `md` (§4d).

## 4b. Stand-alone app header

Every stand-alone app page uses the same top bar, `<AppHeader>`: logo + app title on the left, the app's actions on
the right. Props: `title`, `productName` (home bar), `logo` / `logoIcon`, `homeHref`, `onHome`, `hideTitleOnPhone`.

- Title = the app's name only (the product's name is never put in front of a module's name).
- On the right: icon buttons (`HEADER_ICON_BTN` + `HEADER_ICON_OFF|ON`), "Huỷ" when opened from another app, and ONE
  main action (`headerPrimary(enabled)`, the main button's fill), disabled until it can run; never a second filled main button elsewhere on the
  screen (a panel's own action is `BTN_SUBTLE`).
- **There is no Home button.** Clicking the logo + title returns home in the same tab; pass `onHome` when leaving needs
  a confirmation. The bar is full width, `h-13`, `bg-app/95 backdrop-blur-xl border-b border-divider`, sticky.
- Tool apps (an editor around a canvas / 3D view, with `SidePanel` and the floating canvas controls) are an extension:
  [`TOOL_APPS.md`](./TOOL_APPS.md).

## 4c. Density & hierarchy budgets

A screen gets cluttered one reasonable step at a time: a tile in a card in a panel, a fifth text size, a third
colour, a second filled button, rows 2px apart. Each budget below has a number, so it can be measured, and every
length is in density units (`--spacing`, 4px at regular), so a compact dashboard and an airy store are each held
to their own scale. Measured on the rendered page by the density audit (`lint/density.mjs`: `test:ui` on every docs
and brand book page, `/semi-check` and `/semi-ui` on an app); semi-lint reads code a line at a time and cannot add up
padding that comes from three files.

| Budget | Rule id | Do instead |
|---|---|---|
| Text in a box (card, panel, callout, tile ≥ 48px tall) sits ≥ 3 units (12px) from its sides and ≥ 2 units (8px) from top and bottom | `tight-box` | `p-card` (`<Card>` pads itself); a callout `px-3 py-2`, or `Alert` |
| A row of a list or menu (three or more stacked alike, clickable or split by lines) is at least a control tall (`h-control`) when clickable, and keeps ≥ 1.5 units (6px) above and below its text | `tight-row` | `Item` / `ItemGroup`, `Menu`, `DataTable` |
| At most three frames inside each other (page panel › card › tile) | `box-nesting` | white space, a divider or plain text instead of the fourth frame |
| At most four text sizes in one box (title, body, label, caption; under `data-text-size`, `text-control` and `text-chrome` count as one) | `type-mix` | weight and colour (`font-medium`, `text-muted`) for the rest |
| At most three colours in one box (brand and status; greys do not count) | `colour-noise` | neutral icons, a tone only where it means a state (§3) |
| One filled main button per view (page, dialog, form) | `primary-actions` | `Button` (`subtle`, `inverse` for a card's main action) or `ghost` for the rest |
| Boxes side by side keep ≥ 2 units (8px) apart, or share an edge on purpose | `cramped-boxes` | `gap-group` between cards, `gap-stack` between tiles |
| One line between two things | `double-line` | no `border-b` on the last row of a card (`TBody`, `ItemGroup` do it), no border next to a `divide-y` |
| A button, switch or button-styled link inside a horizontal scroller sits in the visible part at rest (warning only, exit code unchanged; chip rows, tablists and carousels/rails whose first action is visible are left out; `semi density` checks 1280px plus 820px and 375px on touch, in dark and light) | `action-off-screen` | `DataTable` `priority` on secondary columns so actions fit, row actions in `DetailOverlay` or `•••`, or wrap the toolbar |

`type-mix` and `colour-noise` judge boxes inside the page, not the page itself: the layout's page column (`<main>`,
`AppShell`'s content) whatever its height, or a box 90% of the viewport tall or more.

Not counted: controls and chips (their size is the style's), trees (`FileTree` rows are dense on purpose), field
frames (a composer: a field and its buttons), charts, code and drawings, text a scroller or a clamp hides. Two
attributes cover the rest, and review lists both:
- `data-density-view` on a frame that stands for a whole screen (a docs example, a sample app in a brand book): it is
  not a box, its boxes count from zero, and it is its own view for the one filled button.
- `data-density-skip="<reason>"` on a specimen that breaks a budget on purpose (the type scale, all badge tones).
  Never on app screens to silence a hit.

What no number catches stays a review by eye (§19): one main block per screen, rhythm, alignment.

## 4d. List pages

A list page that people search and filter has, from the top: the **title row** (the title and the page's one main
action: `inverse`, or `primary` when it is the page's commit action; a ⋯ `Menu` for the rest), then the
**`StickyContextBar`**, then the list.

- **The search and the bar.** A `SearchPill` in the bar (one per page; it feeds the list or `DataTable`; 250ms debounce,
  Escape clears, `/` focuses it) **sits with what it searches (`md` up, round 114d, F1; §4e)**: a list alone has it as
  an icon at the route header's right end (AppShell), and the bar then holds only the filters; a list beside a reader or
  another content panel has the whole bar at the top of its own panel. The page does nothing. On `md+` the filters are a `FilterChipRow`: one line of chips, each a multi-select `Popover`, a
  single-choice radio `Menu` (`kind: "single"`, "Hộp thư: Tất cả"; `clearValue` is the default, never in the URL and
  never an active filter) or a switch chip; the row scrolls sideways, fading into a bare chevron on the side that has more, and never wraps (`filter-chip-wrap`);
  "Xoá lọc" shows while one is on; the page's views lead it in `leading`, a `ViewSwitch` ends it in `trailing`. Below
  640px filters, sort and views sit behind the one `config` button in the search field (`FilterSheet`, §4e), with or
  without views and selection (on a phone the pill stays in the bar, with that button). `PhoneFilterBar` is only for a phone filter row on a page without a `SearchPill`.
  **Long option lists (#332):** `searchable: true` on a
  `FilterSpec` (default off; turn it on where a list is long, `searchable: options.length > 10`) puts a search field
  over its options: at the top of a multi popover (↑/↓ walk the field and the checkboxes), in a single chip's popover,
  which is then a combobox over a listbox instead of the radio `Menu` (opens on the chosen option, Enter picks), and
  pinned at the top of the facet's accordion in `FilterPanel` (checkboxes or radios). The field takes focus on open only with a physical keyboard (`(hover: hover) and (pointer: fine)`); on touch devices (phones, iPads) the popover holds focus until the field is tapped, and in `FilterPanel` it never takes focus. Matching
  is `normalizeSearch` on the label and the value; checked options stay listed while they match; "Không có kết quả"
  when nothing does; Escape clears the query, then closes; the query is never in the URL. Searchable popovers are
  320px (at most the screen less 16px); long labels wrap there and in a single chip's menu (at most 360px). State lives in the URL: `useFilterParams(specs)` (or
  `readFilters` / `writeFilters` / `clearFilters` / `activeFilterCount`); a filter change is a history entry, so Back
  undoes it.
- **One filter, few options: show them all (#385).** On a screen with a search field and exactly **one** filter with at
  most **10** options (the "All" state not counted), every option is on the row, one tap, no menu or panel:
  `<FilterChipRow inline>`. One of up to 5 (`kind: "single"` + `clearValue`) is a `SegmentedControl`, one of 6 to 10 a
  single-select chip row, a multi-select filter toggle chips ("Xoá lọc" is its "All"). The value is in the URL and resets
  like any filter; wide screens keep it on the search's row (§4e). **Fit has the last word over the count:** on a wide
  screen the set must fit one row (it never wraps); on a narrow one it stays one row that scrolls sideways with an edge
  fade, a chosen chip off the edge scrolled into view on load or a change from outside (never after a tap).
  **On a phone (below 640px)** the page renders this one `FilterChipRow` (no `max-sm:hidden`, no `PhoneFilterBar`):
  the choices alone, without `sort` and `trailing`, and without "Xoá lọc" beside a segmented control ("Tất cả"
  does it). The sort is `SearchPill config` opening a sort-only `OptionSheet` (not `FilterSheet`, whose "Đặt lại" would
  clear the row's filter). With a `selection`, ticking a row (on a touch device a long press first) shows the
  bar ("n đã chọn", `•••`, the bulk button, "Xong") in the choices' place on the same line, at the same height.
  The "Tất cả" that is not counted is the `clearValue` option, also when it is a default view. `inline` does nothing
  beside `leading` views; while the options are still loading the row holds its height and shows none. There is no loading or error state: after a failed or empty load pass `inline={false}` or leave the row out. A long bulk label is cut on a phone; a change in the number of options does not scroll the row. Labels too long for this, more than 10 options, two or more
  filter groups (page views count as one): leave `inline` off, so a chip with its popover (`searchable` when long), on
  phones the config button's sheet.
- **1.0 list calm & selection (#149, #173):** no result-count row: the list sits
  16px under the filter row. Sort (`sort`) and the bulk actions (`selection`, managed with `useListSelection`) sit on the
  filter row (`FilterChipRow` trailing; phones: the sort is behind the `config` button). **One sort state** (in the URL,
  `useFilterParams({ sort })`): the row's menu, the phone sheet and `DataTable`'s sortable headers read and write it, so
  they cannot disagree; a header sort that is not a menu choice leaves the menu named "Sắp xếp", and on the default
  sort's own column (`defaultSort`) the header only reverses. **Every row is reachable** in every view of a list, on a
  phone too (`DataTable pageSize`, or `usePagedList` with `Pagination` under `Item` rows or cards), never a `slice` of
  the first few; **a touch device has no numbered pager** (below). **A phone row** (`Item`) is a title, one `description` line and one short thing in `meta`: the amount
  or the time stays there and the status goes into the description as a `<Badge size="sm">` (it keeps its filled icon;
  never bare text), never a Badge beside an amount. A mark beside the name ("Mới", a count) is the `badge` prop, never
  part of `title`: it sits inline after the title's last word and wraps with it, the title keeping the full width. **A bulk action's
  label** is a short verb with an `icon` ("Duyệt", "Xuất CSV"): the bar already says how many, and a longer one is cut
  on a phone. **The way into a table row** is the record's name as a plain `<button type="button">` or `Link`
  (`FOCUS_RING`), never `Button`, whose padding and border push it off the column's edge. **Selection:** a list whose rows
  can be acted on in bulk shows checkboxes by default, with no "Select" button: the actions follow the ticks. While
  something is ticked, `"n đã chọn"` (600), the bulk actions (at most one filled button, the rest in `•••`) and `"Xong"`
  lie on the filter row at the same height (on phones over the search): nothing pushes the list down, and in a
  `StickyContextBar` it takes no extra width (§4e) (replacing the `DataTable` bulk bar on list pages). **On a touch device (the primary pointer is coarse: every phone and iPad, any width; a mouse or trackpad shows them, E2/C-171) the
  checkboxes are hidden until a long press** (500ms, 10px slop; invisible, so a product adds a hint) on a row (`Item`, `DataTable`; an `Item`'s `actions` move under its text
  when the text would get too narrow beside them, so never wrap or resize them yourself): that ticks it, then a tap ticks, and
  unticking the last one leaves; a focused box still shows (the keyboard and screen-reader way in). This holds in an
  `ItemGroup` and for bare `Item` rows alike: the list is the group, or the rows' shared parent, so keep selectable rows
  siblings (a wrapper per row, such as an `li`, needs `data-item-list` on the list). A list that must
  hide them until asked takes `useListSelection([], { checkboxes: false })`: a "Chọn" button. Checked rows/cards use
  `bg-item-checked`, the open record's row (`DataTable activeRowId`, `Card selected`, `Item selected`) uses
  `bg-item-selected`. `Card selectable` and `Item` share the same non-nested, keyboard-accessible selection model.
- **A record on a phone is a screen, the same way everywhere** (`DetailOverlay` and the `ListReaderLayout` reader):
  full width, no card in a card, one way out at the top left (`‹`), its own actions at the top right of that row; no
  page title row or page buttons over it. A form or dialog that creates something is not a
  record: `Modal` / `Drawer` as ever.
- **Opening a record:** a record opens in a `DetailOverlay` over the list, not on its own page. Its id lives in the URL
  (`useDetailParam()` → `?open=<id>`; Back closes it, ‹ › replace it, §4a **History**); the list stays mounted, so close / Esc / Back land
  at the same scroll. Below `md` it is a full screen with the header of "A phone's headers" (§4): close is `‹`, ‹ › through the results point up and down in a floating pill at the bottom, and it covers `AppShell`'s tab bar too. From `md` the header is one 56px row with close, the title, "n / N" and ‹ › through the **current** results, and the title follows "A detail panel's header" (above, C-180): whole at rest, however long, one line once the record scrolls (over a
  `DataTable`: `sortRows(searchRows(rows, columns, search), columns, sort)`, never a copied comparator). The record's
  actions go in `actions` (one `SplitButton` or main button, icon buttons, a ⋯ `Menu`): from 1024px they top the side
  column, below it they are a bar pinned at the bottom (below `md`: in the header, at the top right), so the main one never ends up below the record. Facts go in
  `side`. A palette item or a
  notification opens a record of the current route with `openDetail(id)`. Cards and media tiles in a grid get
  `CardActions`.
- **Search on Enter** (a server-searched list): `SearchInput` (in a `SubpageToolbar`: `onSearchSubmit`, `onSearchClear`, `searchActive`, `searchDisabled`) gets the draft as `value`, plus `onSubmit` (Enter),
  `onClear` (the clear button, Escape) and `active` while a query is applied, so an empty box never folds away over a
  filter that is still on (#228).
- **Long lists: chunks on a touch device, a pager with a fine pointer (C-130, C-159).** **A touch device is one thing,
  `useTouchDevice()`:** the primary pointer is coarse (`(pointer: coarse)`; a phone, an iPad; the CSS variants are
  `touch:` and `not-touch:`). Width is another question (`md`, `sm`): a layout that does not fit; never write your own
  `matchMedia`, `maxTouchPoints` or `ontouchstart` test for it (`tests`: `lint/test/touch.test.mjs`). A list that is
  paged follows it: **on a touch device at any width (an iPad too) and below `md` with any pointer there is no numbered
  pager**: the list loads the next chunk when its end is reached, never every row at once and then hidden. `LoadMore`
  draws it: a loading row, a failed chunk with a retry (nothing loads by itself meanwhile), the count (`20 / 70`, stuck to
  the bottom of the view while rows are left) and an end mark. Back from a record (a route, a `DetailOverlay`, a reload)
  shows the same chunks at the same scroll position; a new visit starts at the first. **With a fine pointer from `md` the
  numbered pager stays** (a laptop, a desktop, an iPad whose primary input is a trackpad). `DataTable pageSize` does it by
  itself; any other list draws `usePagedList`'s `rows` (in memory, or a page at a time with `load`) and spreads its
  `pager` into `Pagination`. A list with no page numbers (a cursor) uses `LoadMore` directly.
  `usePagedList`, `DataTable` and `Pagination` share one answer (`useChunked`, internal), so they never disagree.
  **Choose per list** with `paging` (`usePagedList` and `DataTable`; `PagingMode`):
  - `"auto"` (default): the rule above. Right for most lists.
  - `"chunks"`: chunks on every device. For a **feed, a stream, search results, a timeline, a list people skim and rarely
    jump in**: a long page of a pager is a click for nothing, and chunks are what people expect there.
  - `"pages"`: numbered pages on a touch device too, from `md` up (below `md` there is no room for numbers). For an
    **admin data table that needs a total, a jump to page N, a selection per page or an export of "this page"**: a person
    must be able to say "page 7" and come back to it.
  **A footer or anything after the list must stay reachable:** an endless scroll keeps moving the end away, so a list whose
  page ends in something people need (a footer, a form, "contact us") sets `loadMore="button"` (`LoadMoreMode`): the
  next chunk then loads when "Tải thêm" is pressed, never by scrolling. Desktop with chunks has the same trade-off: a
  scroll position is not a page number, a footer is hard to reach, a table cannot be sorted across what is not loaded;
  that is why a fine pointer defaults to the pager.
- **A record's state is beside its title (C-129):** a record with a state passes `state` (`RecordState`: `tone`, `label`,
  `icon?`) to `DetailOverlay`, `ReaderHeader`, `PageTitle` / `Page`: its filled icon sits beside the title, also in the
  header once the title has scrolled away, named by the word, which is not shown. The state row in the body stays, with
  the same tone, icon and word: it is where people learn the icon.
- **Pager:** `Pagination` hides itself with one page or none, but stays when `page` is past the last page (deleted rows,
  a stale `?page=` link): no current page, and Previous goes to the last one (#227). Render it under an empty page too.
  While a page or the list reloads, `disabled` locks `Pagination` (#240) and `SearchInput`; on unlock
  the box, or the pager button that had it (the current page when that button is gone or disabled), gets its focus back
  unless the user moved on.
- **A `SubpageToolbar` page** (a page with filters but no search bar) gets the same on phones with `filters` (typed: up
  to two as chips, more collapse into "Bộ lọc"), or `collapseFilters` for its `left`, and `secondaryActions`.
- The app-wide "Tìm hoặc tạo" box is one `CommandPalette` in the root layout (⌘K / Ctrl+K, `openCommandPalette()`):
  places from the layout, each page's actions and records from `useRegisterCommands`; groups under `text-overline`
  headings; ⌘↵ opens an item with `href` in a new tab, under the app's `basePath` (write `href` as for `next/link`; an
  address another app serves on the same origin must be an absolute URL).

## 4e. StickyContextBar behaviour

- **Search sits with what it searches (round 114d, F1; supersedes "the search is the route header's on every wide layout" of 114c E3).** From `md` (768px, every tablet orientation and desktop) the place of a page's search follows what the page holds. The page writes the same thing either way (`StickyContextBar` with a `SearchPill`, then the filters):
  - **One list, table or grid and no other content panel that could be the target:** under `AppShell`'s route header the `SearchPill` is an **icon button at the header's right end**, the page's own actions to its left. A click, a tap or `/` opens the field: **320px, growing leftwards** with the `--motion-tooltip` transition, as an overlay on the holder, so the header, the title, the actions and the bar do not move (reduced motion: no animation). Leaving it empty closes it. **While it holds a query it stays open**: 160px at rest (the header then folds the page's actions into ⋯ first; with still no room for the title's 12rem it stays the icon, marked as on). Escape clears the text, a second Escape closes it and gives the icon focus. The sticky bar keeps only the filter and sort rows (`BarActions` is not drawn: the header has the page's actions); a bar that then holds nothing is not drawn, and the page's first content still starts 24px under the header.
  - **A sub view's own list, on a sub nav page with one content panel** (a `SearchPill` in a bar written by the content of `Page layout="two-column"` + `SubNav`; C-188): the same icon sits **on the panel's title row** (§4 Two-column), beside the sub view's actions and inside the panel's column, not in the route header. It opens the same way, and `/` opens it. At rest with a query it is 160px where that keeps the row's height, else the icon marked as on, so nothing under the row moves and neither the name nor an action is cut. It goes with its sub view: another one shows no field and no query of it, so keep the query in the sub view (its state, or a URL key of its own). A search the page gives for itself (`Page toolbar`, outside the sub view's content) stays in the header.
  - **A list that shares the page with another content panel** (list + reader, any list + detail split): in the header a search could mean the list or the open text, so **the whole bar is drawn at the top of that list's panel**: the search first, the panel's full width, the filter and sort rows under it, pinned while the list scrolls. **Only the search leaves**: a scroll down (24px) takes it away and the filter rows move up to the panel's top, a scroll up (16px) brings it back. It is a transform, so nothing relayouts and Semi writes no scroll position; a `DataTable stickyHeader` in the panel moves up with it (`--semi-search-shift`). It never leaves while the list is at its top or too short to scroll that far, while the field has focus or holds a query; `/` focuses it and brings it back. A hidden list (an open record on a narrow tablet) takes its bar with it: nothing lies over the record.
  - **Decided by structure, not by the width:** rotation never moves the search; an empty reader counts. **A navigation panel** (`SubNav`, folders) is not "another panel", nor is a detail that opens **over** the list (`DetailOverlay`, a drawer).
  - **Several lists on one page** (a dashboard): each list searches inside its own card (its own `SearchPill` or `SearchInput` there); no page bar, nothing in the header.
  - **Your own split** (a grid of yours, `ResizablePanels`, a list beside an inspector): put `data-list-panel` on the pane that holds the list; the page's `StickyContextBar` then goes to the top of it, exactly as in `ListReaderLayout`, which marks its own list. Give the pane its own vertical scroll or let it flow in the page. A panel of a tool that is not a list and detail split:
    - `WorkspaceLayout`: not a list page, so no page bar. A list in the controls panel or in the result has its `SearchPill` / `SearchInput` at the top of that region.
    - `ResizablePanels` and `SidePanel`: mark the list's pane `data-list-panel` when the other side shows content (a detail, a preview, an inspector). A `SidePanel` used as navigation is not another panel.
    - `SubpageToolbar`'s `SearchInput` stays in its toolbar row (it is a sub-page's title and tool row, not the list's bar). On a page whose list sits beside another panel, use `StickyContextBar` with `SearchPill` instead.
  - **Names:** the `label` says what is searched ("Tìm đơn hàng"); it is the field's and the icon's accessible name and tooltip. An app-wide search in the nav stays beside it (two magnifiers is accepted), named for its own scope ("Tìm trong toàn bộ cửa hàng").
  - **Where the pill stays in the bar** (the one-row rule below then applies, the search being the child with `data-bar-search`): below 768px (with the `config` button, unchanged), a frame without `AppShell`'s header (a list panel and a sub view's title row still take the search), `SearchPill place="bar"`. `place="header"` forces the header. A custom search in a bar that must take the 16rem, or leave on a scroll in a list panel, adds `data-bar-search`.
- **Same row where the search stays in the bar (#380, #429; product-agnostic).** From 1024px (`lg`) the filter slot sits beside the search, which is then 16rem, exactly while everything on both is fully visible; as soon as something would be cut the slot takes its own row and the search fills the first. A `FilterChipRow` needs the same width filtered, idle and selecting, so none of these changes the number of rows. **Every control hugs its content** (a `multi` chip up to 160px, a `single` one up to 224px since it reads "label: option": keep that within 24 characters; a longer value ends in "…", in full in its `title`); reserved room is free space of the row, never a widened control. "Xoá lọc" is an icon button there; the bulk action shows its `icon` alone (name and `title` kept; give it one, without it the action keeps its text); the selection bar lies over the end of the row, adding no width. While selecting, sort and `trailing` stay mounted (hidden, inert); an open sort or ••• menu closes when selection starts or ends. An icon-less bulk label is cut at 160px; chips, sort, "Xoá lọc" and the bulk action have their `title` below `lg` too. From `lg` a width class on the row (`w-full`) does not apply. Options that load late change no width. What the app puts on the row counts as it is: `leading` views, `switch` and `action` chip labels, and every choice of an `inline` filter (its row count settles when those options arrive). On its own row and still too narrow, the chips scroll. From 640 to 1023px, where page views leave the chips less than 240px, the chips take a line of their own. Any other slot (a select, a `SegmentedControl`) sits beside the search when it has 16rem. CSS only: nothing is measured, nothing jumps on load. `StickyContextBar` does it for its children (the search first, then one filters slot: `FilterChipRow`, a select, or the inline choices of a one-filter page, #385); the stuck bar keeps the same layout, and the pinned actions share the search's 16rem, so the filters do not move. Below 1024px they stack; below 640px the pill has `config` (one round filters-and-sort button), the filter slot is `max-sm:hidden` (except a `FilterChipRow` with `inline` in effect, which stays, §4d). A search alone stays full width. Test: `tests/same-row.spec.ts`.
- **One scroller, native sticky only** (round 114b, B2; round 114a, A2). `StickyContextBar` (`pin={true}` by default) is
  `position: sticky` in the content card's own scroller, so the content keeps moving under it (wheel, trackpad, touch):
  sticking never stalls. **Semi never writes the scroll position and keeps no wheel listener that can cancel**: no snap, no
  pin when the search gets focus, no hold after new results, no minimum page height. The browser scrolls every input
  natively and an upward scroll unsticks the bar as soon as it is back in its place. Semi only reads, to draw: `data-stuck`
  (the shadow, the compact `BarActions`), `data-searching` (the search field has focus), `--semi-sticky-head` (the bar's
  height: where a `DataTable` header sticks) and the reader panel's room vars. The title is in the route header and never scrolls,
  so there is no title row to bring back into view. A reader beside a list scrolls on its own (`overscroll-behavior:
  contain`, never handing its scroll to the page) and is never touched by the bar, so only the page changes the sticky state.
  Focus in the search does not move the page. Why: the owner's feedback (round 114b, point 3), recorded in `DECISIONS.md`.
- **A fixed page (a pane scrolls under the bar; round 114a, A1; nothing to write).** On a `Page fixed` (a mail or ticket
  screen: `AppShell page="fixed"` for that route + `Page fixed`, `ListReaderLayout`) the card stays and a pane scrolls, so the bar is not in a scroller. It
  is then **stuck while that pane is scrolled** (the list of a `ListReaderLayout`; else its reader while the list is hidden,
  else the first pane of the page's content that scrolls), at every width from 664px: `data-stuck` (shadow, compact look)
  and `data-stuck-pane` on the bar, set once the pane has scrolled 1px and cleared back at the top. The page's own actions stay on its
  title row (it never scrolls away), so the bar adds no `BarActions` there. On a phone below 664px the card is the scroller
  and the bar is stuck as on any flow page. Mark nothing yourself and write no scroll listener of your own for it.
  From 664px that bar is an ordinary block (`position: relative`, styles/base-global.css): nothing scrolls under it, and its place
  does not depend on its scroller, so its search starts 24px below the route header like every page's first content (§4,
  "First content"). Sticky inside the padded box of a `Page fixed` it started 34px below the header.
- **Results change, the browser keeps the position.** A filter, sort, search or data change leaves the scroll position to the
  browser: it stays where it was and is clamped when the list gets shorter (the bar is then back in its place and unstuck).
  Semi adds no floor under a short list and undoes no router scroll reset. A product that wants the new results at the top of the
  list scrolls there itself, on purpose. Opening or closing a record (`useDetailParam`) or switching a `useTabParam` tab leaves
  the scroll where it is.
- **List + reader under the bar** on a page that scrolls as a whole uses that same scroller: the list flows in the page; side by side the reader sticks
  under the bar and scrolls on its own (its overscroll stays in it: at its end the page does not take over, so a hard
  upward scroll in the reader never unpins the bar), and with one pane the reader flows too, its header sticking under the bar. On a
  `Page fixed` each panel keeps its own scroller (§4a) and the bar follows the list (above). Not tried on a real iPad or trackpad.
- **A phone's stuck row (below `md`; nothing to write).** Once a sticky row (`StickyContextBar`, a tab bar's `sticky`)
  is stuck, it is all there is at the top of the screen:
  - **No title:** neither the thin title bar (tab bar apps) nor the route header's title; under `AppShell` without the
    tab bar the whole route header scrolls away with the page (scrolling back to the top brings it back). A frame of your
    own with a sticky `RouteHeader` keeps it, without the page's name in it.
  - **No action buttons:** `BarActions` show from `md` only, the header's buttons leave with the header, and a
    `SubpageToolbar` or `PageActions` slot (title and action buttons) scrolls away instead of sticking. A page whose
    search must stay on a phone uses `StickyContextBar`. The selection bar over the search stays while rows are ticked.
  - **Way back:** where the screen has one (the parent screen with the tab bar, the list on a two-column page's item
    screen), a `‹` appears at the start of the stuck row, left of the search or the tabs. Never draw your own.
- **One sticky layer** (principle 10). Do not add another pinned row under the bar: a `DataTable` header sticks only when
  `stickyHeader` is set (off by default; for a page with little above the table, or when the user asks), and sits under
  the bar; it does not while the table scrolls sideways. Tab bars have `sticky` for pages where nothing else holds the
  top (§4h).
- **Under a sticky `RouteHeader` in the document scroller (1.5.0+, #246).** The bar sticks at the top of the scroller, so there it goes under the header: the frame sets the header's height in its style attribute. The header is 56px, 60 from `lg`, so the value is a variable of the frame's own: `style={{ "--semi-bar-top": "var(--bar)" }} className="[--bar:3.5rem] lg:[--bar:3.75rem]"` (`--semi-bar-top` itself in an inline style, not a class; on the frame, not on `<html>`, or the bars of other scrollers move too). Then every `StickyContextBar` inside sticks under it, except in a `Page fixed`. Unset: at the top, as before. `AppShell` needs none: its header is outside the scroller.
- **Actions when pinned (`BarActions`; the search is in the bar: a phone has none, a frame without the header, `place="bar"`).** Pass `<BarActions actions={…} menu={…} />` in `SearchPill`'s `actions` prop (outside the pill, at its right; the pill and the actions are one row). While pinned and not searching (`[data-stuck]:not([data-searching])`) the title row's actions appear there: **one action is its own round button, more than one are all in one round `•••` menu button** (filled dots; the `primary` first, then the others in order, then `menu`; the menu is a bottom sheet on phones). The buttons are 44px, as high as the pill (#355: they no longer fill the pill and overflow its border); the lone button is `inverse` for the `primary` (or `primary` only if the title row itself uses the brand button), `surface` otherwise, and icon-only: the label is its accessible name and tooltip, kept visible only with `showLabel`, where the icon alone is unclear, could be mistaken for another or several buttons look alike. Hidden while unpinned or while the search field has focus (150ms fade, opacity-only under reduced motion and the width itself never animated, out of flow and out of the accessibility tree: the pill takes the whole row, `"/"` never shifts). BarActions left in `trailing` (inside the pill, before 1.13.0) still renders there, but its 44px buttons overflow the pill's border (#355) and it logs a development warning: move it to `actions`. A `showLabel` button is at most 24rem wide: a longer label is cut with an ellipsis, the tooltip and the accessible name have it all.
- **Phone config button (`SearchPill config`).** Below 640px the filter row is replaced by ONE round button at the right end of the pill (`config={{ onClick, badge, open }}`; a 36px round button inside the pill, sliders icon, `aria-haspopup="dialog"`, its touch area an invisible 44px): filters and sort in one panel (`FilterSheet`, a bottom sheet, which `config={{ filters, onChange, onClear, sort, views, resultCount }}` owns, or a panel of the page's own; no search field in the panel: the pill is the search). The badge is the number of filter groups with a selection, plus 1 when the sort is not the default (0 hides it); its accessible name says the count. The page keeps `FilterChipRow` (`max-sm:hidden`) for 640px and up. Views and selection change nothing: views are the sheet's first row, and the selection bar lies over the search while rows are ticked. Exception: with `FilterChipRow inline` (§4d) the row stays on phones, with its selection, and `config` holds only the sort.
- **Phone bottom sheets (`FilterSheet`, `OptionSheet`, 1.13.0+, #379; Apple's sheets, owner feedback).** On a phone the config button opens `FilterSheet`: one bottom sheet (`Drawer side="bottom" grouped`, detents medium and large) in iOS's inset grouped look: the surface is `bg-canvas`, rows sit in rounded `bg-panel` groups (`rounded-card`) with space between groups, and a row's separator is inset to where its text starts (never edge to edge). The head has "Đặt lại" at the leading side (clears the filters, disabled while none is set; views stay), the title centred and "Xong" (primary) at the trailing side; there is no X and no footer. The first group holds the page's views and the sort, the next the filters (a filter row shows the current value + a chevron, a switch is a toggle in its row); the number of results is a footnote under the last group ("12 kết quả", `role="status"`). **Icons:** every row of a group carries one or none does (a switch row too): one row without an icon drops them all. A row **pushes** that group's options inside the same sheet (no second sheet on top): the head becomes a round back button, the group's name and "Xong" (which closes the whole sheet); focus moves onto the options and back to the row on return. Options are check rows (`CheckRow`: a radio for a `single` group, a checkbox for a `multi` one; the group's `kind` decides, there is no product default) in the same rounded groups (one group per `group` heading); a `multi` page ends with a "Bỏ chọn" row. A `single` pick returns to the list; a `multi` pick stays. The back button and Escape return to the list; the browser's Back / back swipe closes the whole sheet (§4a: levels are not history). `OptionSheet` on its own (a form's `CustomSelect` sheet, a sort-only sheet) has the same look and head: "Bỏ chọn" at the leading side (disabled while nothing is chosen; none with `clearable={false}`), "Xong" at the trailing side; a `single` pick closes it. Only above 5 options the options get a search field (marks ignored, the match in bold) and "Gợi ý" (the options flagged `suggested`); options with a search open (or raise the sheet) at large, except a list of more than 12 options (it always has a search): that one stays at medium and grows to large when its body scrolls (`Drawer onBodyScroll`); a short list stays at the height the sheet has. The rows are one tab stop (roving tabindex): ↓ ↑ Home End move between them, ↓ in the search field enters the list, and the number of matches is spoken after a search. The sheet owns one history entry: the back swipe closes it, and the filters changed meanwhile stay in the URL (`FilterSheet` writes them with `replace`; a filter an app writes with `push` while a sheet is open is undone by one Back before the sheet closes and Forward puts it back, and closing by hand pops it all). A `CustomSelect` sheet closes on Back the same way, alone when it is open over a dialog. A toolbar or filter `CustomSelect` follows: below 640px it is the same `OptionSheet` (`sheet={false}` keeps the popover); from 640px up the popover. A form field's `CustomSelect` (`variant="field"` or inside a `Field`) is the anchored list at every width (§9b; `sheet` forces the sheet). All options are rendered: a windowed list is a follow-up for lists above about 200 options. iPhone behaviour (keyboard, back swipe, touch) is unverified until tested on a device.
- **URL state (`useFilterParams`, `filterParams`, `urlState`).** `useFilterParams(specs, { prefix, legacy, sort })` supports `legacy` (rewritten once after hydration via `replaceState`, zero extra history entries), `patch(values, mode)` (change several filters in one history entry), and URL-backed `?sort=key.dir` (`sort`, `setSort`, `sortDef` shared by `FilterChipRow`, `PhoneFilterBar`, `FilterPanel` and `DataTable`, plus pure helpers `readSort`, `writeSort`, `parseSort`, `formatSort`, `SORT_PARAM`). Outside the hook, use `replaceFilters` and `writeSearch`. `DataTable` reports its searched + sorted rows via `onResultsChange` (alongside pure `sortRows` / `searchRows`) so a `DetailOverlay`'s ‹ › walks the table's exact order. In `FilterPanel`, `single` radio groups have an accessible name directly on `role="radiogroup"` and write with `"replace"` so arrowing adds no history entries; a `single` `FilterChip` with no options is disabled.

## 4f. Workspace pages

A tool where people set inputs and see what they produce (a quote request and its comparison, a generator, an import
with a preview) is a `WorkspaceLayout`: a `bg-panel-3 rounded-panel` control panel on the left (380px, sticky,
scrolls inside) and the result on the right, side by side from **832px of the layout's own width** (panel + 16px gap + a
result of at least 436px; a container query, not the window: the shell's menu, a `SubNav` or a narrow pane count;
1.5.0+, before: from a 1024px window). Top of the panel: the tool's parts as a full-width `ToggleGroup`, then
`WorkspaceHeader` (round back link named by where it goes, the tool name as the page `h1`, an optional muted line only for data the screen shows nowhere else, such as a due date
or owner). Below `md` the parts sit under the title (§4a, "the title is the top of the screen"); under `AppShell`'s tab
bar the header's way back (where the workspace has none of its own) and the home actions are on that row. Then
`WorkspaceSection`s (a `text-overline` label, a counter "3/8", a small text action); inside, cards of lines with a
`Stepper`, a `DropZone`, a `HintTextarea`. The **main action** is pinned to the panel's bottom (one primary
`fullWidth`, a secondary beside it at most). Narrower than that, the panel stacks above the result and its action stays at the
bottom of the screen while the panel is in view (above MobileTabBar: AppShell sets `--semi-bottom-bar` in tabs mode;
never put the layout in an `overflow-*` box). (The threshold is 52rem: with a root font size under 16px the result
gets less.) The width inside the outer box's padding counts (850px with `p-4` is 818px: stacked).
`className` is the outer box's: size, placement, gap. In a parent that shrinks to fit (`items-center`,
`mx-auto` in a flex column, `w-fit`) the layout takes the room there is, also with short content (a neighbour in a row
moves to the far end, in a `flex-wrap` row to the next line); limit it with `max-w-*`. In a flex row give the neighbour
`shrink-0` and a width: one that may shrink keeps its text's width and the layout gives way; stack the row (`flex-col`)
where that leaves too little. No display class (`flex`, `grid-cols-*`) in `className`: the two regions sit two boxes further in. Lay out the result by its own width
(`@container`), not by window classes. Headings in the result start at `h2`.

## 4g. Motion (#151)

Semi wires T1's motion tokens (`TOKENS.md` "Motion": `--motion-hover`, `--motion-nav`, `--motion-crumb-in` / `-out`,
`--motion-enter`, `--motion-page` / `-page-delay` / `-page-distance`, `--motion-title` / `-title-stagger` / `-title-travel`, `--motion-stagger`, `--motion-pulse`, `--motion-tooltip`, `--motion-disclosure` /
`--motion-disclosure-close`, `--motion-slide`, and the utilities `transition-hover`, `transition-nav`,
`transition-slide`, `animate-enter`, `animate-crumb-in`, `animate-tooltip-in`, `animate-pulse`) across components:

- **Hover & nav:** colours on hover and active change in 150ms (`transition-hover`) on links, buttons, tabs, menus and
  rows; the nav's active background in 150ms (`transition-nav`).
- **Hover follows `any-hover` (#218):** `base.css` redefines Tailwind's `hover:` variant as
  `@media (any-hover: hover) { &:hover }` (Tailwind's default is `(hover: hover)`), so every `hover:`, `group-hover:` and
  `peer-hover:` class shows on any device with a pointer that can hover, an iPad with a trackpad or mouse included
  (iPadOS reports its primary input as touch, so `(hover: hover)` gave it no hover at all). A phone or a tablet with no
  such pointer gets none. Tradeoffs: on an iPad with a trackpad attached a finger tap can leave a hover until the next tap
  elsewhere; some Android phones with stylus or mouse support report `any-hover: hover` while their primary input is
  touch, so a hover can stick after a tap there too (not tested on a real phone). Layout choices that hide a control behind hover (`CardActions`) keep `(hover: hover)`: touch must always
  reach the control, so an iPad shows the always-visible `⋯` even with a trackpad.
- **Every pressable reacts while pressed (#218, round 113z Z3).** One vocabulary, three shapes, chosen by what is pressed; touch screens have no hover, so the pressed state is what a finger sees. A new component takes the one of its shape:
  - **Control (scale; round 114c E4, C-173):** a fixed shrink of about 2px whatever the width, in three steps because CSS cannot divide by the width, chosen by what is pressed, and applied to the pressed element itself, never to its text span (a label cannot shift): `PRESS_ICON` (`--motion-press-icon`, 0.95) an icon-only control under about 48px (icon buttons, `Checkbox`, `Switch`, dots, `SearchInput` clear); `PRESS` (`--motion-press`, 0.98) a button, chip, toggle, segment, tab or inline item; `PRESS_ROW` (`--motion-press-row`, 0.99) a wide row of 160px and up that is pressed as a control (a nav item has it already through `data-nav-item`). All from `@semi/ui/styles` as `motion-safe:active:scale-(--motion-press*)`, in the hover timing (`transition-hover` carries `scale`), none under reduced motion. Never a literal `scale-[0.98]` or `scale-95` (lint `hand-press`, warning). The controls: `Button` / `BTN_*` / `MODAL_BTN_*` of every variant, icon buttons (`semi-icon-btn`), chips, `Toggle`, `Checkbox`, `Switch`, `SegmentedControl` options, `Pagination`, `Stepper`, `Calendar` header, `SearchInput` clear, `Carousel` arrows and dots, close / dismiss buttons, `ThemeSwitcher`, the float button and the toast action.
  - **Surface (fill):** a row, card, list item or tile never shrinks (a large surface that shrinks looks broken): it keeps its hover fill while pressed (`active:bg-item-hover`; a clickable card `active:border-line-hover`): `TR` / `DataTable` rows, `Item`, menu items, select / combobox / `Command` options, sheet rows (`SHEET_ROW_PRESS`, `CheckRow`), `Disclosure` rows (`Accordion`, `Collapsible`, `Reasoning`, `Sources`, `ToolCall`), `OptionCards`, `FileDrop`, field triggers (`CustomSelect`, `MultiCombobox`, `DatePicker`), `Calendar` days, `Card onClick` / `CARD_HOVER`, an app's own tile on a link (`PRESSABLE`).
  - **Text link (dim):** an inline or bare text link dims while pressed: `active:opacity-70 transition-hover` (`Breadcrumb`, `ExternalLink`, `Prose` and `Markdown` links, `RouteHeader` crumbs, `SECTION_LINK`, a `MinimalHeader` link).
  - **Nav item (settle):** a nav tab, `SubNav` item, sidebar / drawer item, tab bar item or tab (`data-nav-item`; `Tabs`, `TextTabs`, `PillTabs` use `data-nav-item="tab"`) is the control press above on the item itself: pressed, the item goes to `--motion-press-row` (0.99; in a rail, the main nav's or a SubNav's, whose items are icons only, `--motion-press-icon`, 0.95; `data-nav-item="tab"` and `"bar"`, the tab bar's items, `--motion-press`, 0.98) and comes back in `--motion-select` (160ms). **One reaction per tap (round 114c, E4):** the item the person pressed never replays when the route commits (the commit comes 70ms after the release, 600ms under load: a replay was a second dip); an item that **becomes** the selected one (`data-nav-on`, `aria-selected`, `aria-current`) without a press on it (an Alt+number shortcut, Enter on the keyboard, Back, a link elsewhere) settles from its press scale to 1 once (`src/navSelect.ts`, `data-nav-pop`, base-global.css), once per navigation however many attributes flip. The selected mark only moves (it slides with the page animation on, jumps with it off), it never pops. Always on: the page-animation setting does not turn it off; reduced motion does (the tokens are 1); a disabled item never plays; nothing changes size or colour, so no layout shift; an item mounted already selected (first paint, a new page) plays nothing. It never touches the mark's slide, `PageEnter` or the pushed-screen transition.
  - **Guard:** `tests/press-sweep.spec.ts` sweeps the docs site and the AppShell demo for an enabled `button`, `a[href]`, `[role=button|tab|menuitem|option|switch|checkbox|radio|link]` or checkbox / radio label that no `:active` rule changes (`lint/press-audit.mjs`, also usable on an app: `page.evaluate(pressAudit, {})`). An element that must stay still opts out with `data-press="none"` (a splitter, a drag handle). Never hand-write `active:scale-*` or `duration-*` on a control (lint `hand-press`, warning); inside a nav write `data-nav-item`, not your own scale.
- **Page change animation (rule X5, `PageEnter`): off by default, a setting of the person, gentle, tab / nav / SubNav only.** A product
  writes nothing. It is **off** until the person turns on **"Hiệu ứng chuyển trang"** (a switch kept in the browser like the
  theme, `semi-page-motion`), which the shell adds by itself while a `Page` or `WorkspaceLayout` is on screen: on the "Giao diện" item screen of Settings on every device
  (`AppearancePane`, `?sub=appearance`; the dialog of an app with no Settings). It also governs the sliding selected mark of the sidebar nav and the `SubNav` card (§4g). Only a
  product owner who wants it on for everybody sets `<PageEnter defaultOn>` once around `{children}` in the layout (the person's
  own choice still wins); reduced motion (`prefers-reduced-motion: reduce`) forces it off whatever the setting says. No
  pre-paint script is needed: it never plays on a first load. When on, it plays **only for a switch the person made with a
  tab (a `WorkspaceHeader` tab), the nav (the sidebar, the phone drawer) or a `SubNav` item** (a route, `?sub=`
  or a phone's list → item screen; the answer "Rời đi" to the unsaved-values question still counts). **Not** a tap on the phone's bottom tab bar (C-150: a tab change there has no motion at all, as on iOS), **not** the first open of
  the app, Back / Forward (also the iOS swipe), another link, a filter, search, sort or `?tab=` change, the same item chosen
  again, or "Ở lại" (the page does not change). One gentle choreography, no stepped selectors: the page content (`[data-page-body]`,
  a Workspace's panes, the footer) is **one group**, a single fade with a 6px rise (`motion-page`, 450ms expo-out, starting
  `motion-page-delay` 80ms after the title); the **title words lead it** (`motion-title` 500ms, `motion-title-stagger` 35ms per
  word, rising `motion-title-travel` 60% of the line, no rotation) and **only when the title's text changed**, so switching
  `SubNav` items on a wide screen leaves "Cài đặt" still while the content pane animates, and on a phone the sub-screen title
  (‹ + the item's name) changes, so it rises. A title clamped at two lines does not lift: it has no word masks, because iOS
  WebKit counts the line inside each mask and showed only the first of the two (C-187). Blocks and rows inside the group do not fade again; only rows that **arrive after a
  skeleton** rise (`motion-stagger` 30ms apart, at most 8, the delay stops at 150ms). Bars (the page header, tab rows, sticky
  bars, the tab bar) do not blink: they are not animated. Nothing is at opacity 0 for more than ~150ms. `Page` and
  `WorkspaceLayout` wrap themselves in it (`display: contents`: no layout box, fixed-height chains and inner scrollers keep
  working). The window starts when the loading skeletons (`Skeleton`, `PageSkeleton`, `Loading`) are gone and lasts ~1s:
  rows that arrive later (a chunk loaded by scrolling, a refetch) never animate, so show a skeleton while a list loads. Opt
  out: `<Page enter={false}>` (or `<WorkspaceLayout enter={false}>`) is "never" for one page, also inside a layout-level
  `PageEnter`; `<PageEnter disabled>` once around `{children}` removes it and the setting from the whole app. A `PageEnter`
  inside another does nothing.
- **Pushed screens: iOS's push and pop on a phone (Z5, round 113z; nothing to write).** A screen a phone pushes (a `SubNav` item's
  screen, "Giao diện", an open record in a `DetailOverlay`) slides in from the right edge over the one it leaves, which moves
  `--push-parallax` (30% of its width) left and dims by `--push-dim` (black, 11%) in step; the pushed screen's edge throws a soft
  `--push-shadow`. `‹` or Escape reverses it (the screen leaves to the right, the other comes back). Numbers measured frame by
  frame on iOS Settings in the iOS 26 Simulator (60fps, `TOKENS.md` "Motion"): push `--motion-push` 320ms, pop `--motion-pop`
  380ms, both a hard ease-out (most of the way in the first 100ms); the title is part of the screen and moves with it; the back
  control is a fixed round glass button whose chevron fades in over about 250ms after the slide. It is **a page animation: it follows
  "Hiệu ứng chuyển trang"** (off by default, so a screen appears and leaves at once; reduced motion off), replaces the page change
  fade of a phone's `SubNav` switch (never both), and **plays nothing for a Back the browser already animated** (the edge swipe,
  `closedByBrowser()`, §4a): only `‹`, Escape and a tap play. **Not the bottom tab bar** (a tab switch is not a push). An app's own
  full-screen overlay that Back closes cannot use it yet (`useOverlayPush` is internal). The screen under a record is the
  page column; a record opened in a page scrolled down still slides, over the page.
- **Skeleton pulse:** `Skeleton` and `PageSkeleton` pulse quietly with `motion-pulse` (2.5s ease-in-out, opacity
  1 → 0.6 → 1), replacing Tailwind's default pulse; content replaces skeletons in place with no jump.
- **Media card hover:** `MediaCard` scales its media to 1.05 in 300ms ease-out (`--motion-slide`) on devices that hover.
- **Tooltip & disclosure:** `Tooltip` enters with `animate-tooltip-in` (200ms, opacity + scale 0.96 → 1); `Accordion`
  and `Collapsible` open in 300ms ease-out (`--motion-disclosure`) and close in 300ms ease-in
  (`--motion-disclosure-close`); `PillTabs` slides in 300ms (`transition-slide`). A bottom sheet with
  `detents` opens, closes and settles on the same tokens (§14).
- **Selected mark (Y1, round 113y; C-150 and C-152, round 113z; nothing to write).** A nav's selected item is marked by **ONE element**
  that moves from the old item to the new one (`slideMark.tsx`): the sidebar nav (also its sub-items) and the `SubNav` card of a two-column `Page`
  on a wide screen. It moves with `transform` and its size (`width`, `height`) only. **It slides (300ms ease-out, `--motion-slide`) only while
  the person has "Hiệu ứng chuyển trang" on** (off by default; reduced motion is off): off, the mark is at the new item at once, with no transition.
  The setting is the page animation's own (`pageMotion.ts`, shown on the "Giao diện" screen while pages use `PageEnter`): an app that never uses it has marks that move at once. The mark does **not** slide on the first
  paint, on a resize (it follows its item at once) or when a nav comes back from `display: none`. Before the mark is measured (server HTML,
  hydration) the selected item paints its own `bg-item-selected`; the mark then takes over in the same frame (no flash,
  no shift). `aria-current`, roles and keys do not change. **The phone's bottom tab bar has no mark and no tab-change motion at all, like iOS**
  (C-150): the active tab paints its own pill at once, and a tap on a tab plays no page animation whatever the setting says. **`SegmentedControl` (and `PillTabs`)
  keep sliding always**: their pill is a control, not a nav, so the setting does not govern it (reduced motion still turns it off). Not
  for a phone's `SubNav` list rows (nothing is selected there) or the drawer's rows.
- **Reduced motion (`prefers-reduced-motion: reduce`):** opacity only (no translate, no scale, no slide, no press
  scale: `PRESS` is `motion-safe:`); skeleton pulse stops.
- **Shell stillness:** the shell (nav, frame, route header bar, content card) never animates, remounts or moves on a
  route change.

Apps should use these tokens in their own CSS (`transition: background-color var(--motion-hover)`); never hard-code a
duration or easing that a token covers.

## 4h. Tabs, segmented controls & URL `?tab=` (#147, #121)

Choose the tab or filter control mechanically from §0 "When to use which":

- **`PillTabs`** (5+ sections of one page, or sections with icons, e.g. Cấu hình): a quiet round track (1px divider
  border, `bg-item-hover`) with h28 round pills, 16px icon + 4px + label in `text-control` 400, inactive `text-muted`,
  active `text-strong`; one soft round pill (no shadow) slides behind the active tab in 300ms (`transition-slide`).
  WAI-ARIA `tablist` / `tab` / `tabpanel` with `id`, `aria-controls` and `aria-labelledby`, roving `tabIndex`, ←/→, Home /
  End.
- **`SegmentedControl`** (2–5 filter values shown in full, with optional tabular-nums counts): the same quiet round track
  (h34, h28 segments, 400) with one soft round pill. WAI-ARIA `radiogroup` / `radio` with ←/→, ↑/↓, Home / End.
- **Big `TextTabs`** (strictly 2–4 top-level views of a discovery or reading page, as its heading): `font-display
  text-tab-xl` at weight 700, fixed (24px below `sm`, 28px from `sm`, lh 1.2, tracking −0.01em), every tab in
  `text-strong`, inactive `opacity-20` (hover raises opacity in 150ms, keyboard `:focus-visible` restores full contrast),
  active 2px `decoration-primary` underline at 6px offset under the word only; gaps 16 / 20 / 24; 28px (`pt-7` / `mb-7`)
  to the intro below. They are the page's title (§4a): `actions` sits at the end of the row.
- **Sideways only.** A tab bar never moves vertically. Underline `Tabs` and chip rows that are too long fade into the
  surface with a bare chevron button on the side that has more (it stops at the real ends); `PillTabs`,
  `SegmentedControl` and `TextTabs` keep their edge line.
- **Sticky** (`sticky` on all four): the bar stays at the top of the page's scroller on an opaque strip. Use it on a long
  page where the tabs are the only thing at the top; not with a `StickyContextBar` or `stickyHeader`, not inside a box
  with its own scroller. In `Page tabs` it sticks above the whole body, and `Page` ignores it with a `toolbar`, an `intro`
  or `fixed`.
- **Shared behaviour across all three (#121):**
  - **Overflow (pill, segmented, big):** one horizontal row (`no-scrollbar`), active item scrolls horizontally into view without moving the
    page vertically, no horizontal page scroll at 430px, and a 2px `bg-outline-line` edge cue (`data-edges`) marks each
    side with more tabs.
  - **Manual activation:** `activation="manual"` moves focus with arrows and commits on Enter / Space (default
    `"automatic"` switches button tabs on arrow keys; `href` tabs always move focus on arrows and navigate on Enter / Space).
  - **Guard (`onBeforeChange`):** `(key) => boolean | Promise<boolean>`, honoured by both button tabs and `href` link
    tabs (an `href` tab does not navigate when the guard refuses). In automatic mode arrow keys move focus and selection
    only after `value` really changed.
  - **URL `?tab=` (`useTabParam`):** `const [tab, setTab] = useTabParam("mail", { values })` (built on `urlState.ts`,
    Next 16 App Router safe: `null` history state, `queueMicrotask` listeners, no `useSearchParams`). Arrow-key stepping
    always replaces (`history.replaceState`), so pressing ←/→ never pushes a history entry per key. Pages already using
    `useFilterParams` can call `setParams({ tab: next === defaultTab ? null : next }, "replace")`.
  - **Underline `Tabs` too (#330):** `onChange(key, { via })` fires only for another tab, so
    `useTabParam(first, { values, history: "push" })` plugs in directly: Back walks the tabs chosen by click or Enter /
    Space, never one per arrow key. A re-click on the current tab is not an action.
  - **Reduced motion:** sliding pills (and the nav's selected mark) and edge-cue fades turn off under `prefers-reduced-motion` (opacity only, no slide).

## 5. Card

Cards separate from the page by tone (`bg-card`, Surfaces in §2), with no visible border.
`<Card>` (`@semi/ui`) wraps the same classes and pads itself (`padding`: `"card"` = `p-card` by default, `"panel"` =
`p-card sm:p-panel`, `"none"` for media that runs to the edge; a `p-*` in `className` replaces it): `<Card>`, `<Card interactive>` (CARD_HOVER, the border shows on hover), `<Card active>`
(CARD_ACTIVE), `<Card bordered>` (CARD_BORDERED: panel fill + 1px line, for a dense table or list that needs an edge). It owns its surface: pass padding / layout only, never `bg-*` or `shadow-*`. With `onClick` it is a
button for keyboards and screen readers too (`role="button"`, in the tab order, Enter / Space, `FOCUS_RING`; `active`
becomes `aria-pressed`): a selectable tile is `<Card onClick active>`, never a `<div onClick>` (`click-target`).

```tsx
import { CARD, CARD_BORDERED, CARD_HOVER, CARD_ACTIVE } from "@semi/ui/styles";

<div className={`${CARD} p-card flex flex-col gap-stack`}>…</div>          // static
<button className={`${CARD_HOVER} p-card text-left`}>…</button>         // opens something
<div className={`${CARD} ${CARD_ACTIVE} p-card`}>…</div>                // active / "on" / running: border-outline-line, no glow
<div className={`${CARD_BORDERED} overflow-hidden`}>…table…</div>        // dense data view that needs an edge
```

A `Card` inside another card (a reader pane, a list pane, an `ItemGroup`, a `Card`) takes the next fill
(`bg-card-field`) by CSS, so it shows: set no fill of your own.

Card header row: `IconTile` (or the item's image) · name (`text-lead font-semibold`) + caption · icon actions
(`ICON_BTN`, `ICON_BTN_DANGER`) on the right.

**A card that holds rows (A8, 1.13.0+).** A card with a switch, a radio group, a checkbox list or other rows takes the shared row padding, `CARD_ROW` (`px-4 py-2`: 16px at the sides, 8px above and below the rows), on the card that holds them: `className={cn(CARD, CARD_ROW)}`, never `px-4` alone. A row's touch height (44px) does not count as padding: its text is never closer than 8px (above, below) or 16px (sides) to the card's edge. Semi's own rows use it (the "Giao diện" switch and radio cards); `tests/card-rows.spec.ts` sweeps the docs build and fails a row that is closer. A list whose rows are their own panels (`Item`, a table) keeps its row rhythm (`px-4 py-3` per row).

## 6. Hero card

`HERO` (`rounded-panel bg-card p-card sm:p-panel`): a plain card-surface block for the top of a page. No glow blob.

## 7. Icon tile

`<IconTile name="box" tone="green" size="sm|md|lg" />`: rounded square with a soft tint of the area's tone.
`sm` 28px (list rows) · `md` 36px (card headers) · `lg` 44px (dialogs, empty states). Decorative by default (`aria-hidden`): the text beside it names the thing. When the tile alone carries meaning (the channel of a customer message, a file type, a status with no word beside it), pass `title`: it becomes `role="img"` with that name and a native tooltip. Nav items use a grey 16px icon in
an `h-control` row; the active item is `bg-item-selected text-strong` (§4). Dashboard quick feature tiles use `w-11 h-11
rounded-card` with their area's `TILE_TONES`.

## 8. Section heading

```tsx
<div className={SECTION_HEAD}>
  <h2 className={SECTION_TITLE}>Thiết bị</h2>
  <span className={COUNT_PILL}>3</span>
  <button className={SECTION_LINK}>Quản lý <Icon name="chevron" size="sm" /></button>
</div>
```

### Discovery and gallery sections (#191, C-014)

`SectionHeader` is the header row of a discovery or gallery section: the title (`text-section`, 20 / 500), an optional
muted line, `actions` on the right (one `<Button variant="ghost">Xem tất cả <Icon name="chevron" /></Button>`) and an
optional `pager`: two subtle round icon-only `Button`s ‹ › (`size="sm"`, 44px on touch phones) that scroll a rail by one
view (`pager={{ target: railRef }}`) or call your handlers (`onPrev` / `onNext` + `prevDisabled` / `nextDisabled`), disabled
at the ends. It draws nothing of its own: no colours, no hand-made buttons. Under it, `MediaCard`s: 16:9 media at
`rounded-card` (12), caption `text-ui font-medium text-strong` (14 / 500), an optional meta line in `text-overline`, and two
optional slots over the media that take any node (`topLeft`: `Badge tone="overlay"`; `bottomRight`: an Avatar + name in an
overlay Badge, or `Button size="pill"`). The whole card is one link (`href`) or button (`onClick`) with the focus ring around
it; the slots sit beside that control. Hover scales the media to 1.05 in 300ms ease-out (`--motion-slide`), never under
reduced motion.

- **Grid:** `grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-4 gap-y-6`.
- **Rail:** `flex gap-4 overflow-x-auto snap-x snap-mandatory overscroll-x-contain`; cards `snap-start shrink-0
  basis-[75%] sm:basis-[calc((100%-2rem)/3)] lg:basis-[calc((100%-3rem)/4)]` (phones: 75% wide, the next card peeks).
  The header's `pager={{ target: railRef }}` pages it.
- A work page's section with its content stays `PageSection`.

## 9. Buttons

1.0 variants (#146), `Button variant` or the `BTN_*` constants from `@semi/ui/styles` (`rounded-control`, `h-control`,
`text-ui` 14px `font-medium`, flat, hover in 150ms `transition-hover`, one press for every variant (`PRESS`: 98% while pressed, `PRESS_ICON` 95% for an icon-only one, §4g), a 2px `outline-focus` focus outline, disabled
neutral for every variant, at least 44 × 44px on a phone with a touch screen (`BTN_HIT`: `pointer-coarse` + `max-sm`, real size, no pseudo-element that could cover a neighbour)):

| Variant | Constant | Look | When |
|---|---|---|---|
| `subtle` (default) | `BTN_SUBTLE` | `bg-subtle-button`, strong text | ordinary actions |
| `surface` | `BTN_SURFACE` | `bg-raised` | toolbar actions (Mời, Tuỳ chỉnh) |
| `inverse` | `BTN_INVERSE` | `bg-inverted` + `text-on-inverted` | the main action of a card or a list title row (Thêm, Xem); `size="xs" shape="round"` is the pill |
| `outline` | `BTN_OUTLINE` | transparent, 1px `outline-line` | beside an inverse one (Chia sẻ) |
| `ghost` | `BTN_GHOST` | no fill, `item-hover` on hover | icon buttons, the nav's strip, quiet row actions |
| `primary` | `BTN_PRIMARY` | the neutral inverse fill (`bg-main-button`); the brand primary when the product opts in (§0) | only the one main button of a page, a dialog (its commit: Gửi, Lưu) or the nav |
| `brand` / `secondary` | `BTN_BRAND` / `BTN_SECONDARY` | the brand fills with their on-colours | opt-in per button: `brand` the app's signature action; `secondary` the brand secondary (the primary when the brand has none), a case the app's owner asks for |
| `danger` | `BTN_DANGER` | solid red (`bg-danger-fill`, hover `danger-fill-hover`) with white text (`text-on-solid`) | deleting a stored record for real (it asks first); the destructive confirm of a dialog (`confirmDelete`, `confirmDialog({ tone: "danger" })`). Not for discarding a draft or anything with an undo: that is `subtle` (§9b) |
| `danger-subtle` | `BTN_DANGER_SUBTLE` | the danger status fill (tint, line, danger text): the pre-#189 `danger` | a destructive action that is not the main one (remove from a group beside other actions) |

Sizes: `md` (h-control 34px, 14px; the default), `lg` (`BTN_LG`, 40px, 14px / 500, the control radius: the one call to
action of a page header; lint `one-large-button` warns on a second one in the same header), `sm` (`BTN_SM`, 28px, 12px
`text-control`: dense rows, toolbars), `pill` (`BTN_PILL`, 24px, 12px / 500, fully rounded: a small pill CTA), `xs`
(`BTN_XS`, 24px, 12px), `modal` (`MODAL_BTN_*`: 44px / 15px on phones, h-control from sm: dialog footers, a full-width commit; commit
`primary`, cancel `subtle`, destructive `danger`). `badge` pins an attention `CountBadge` to an icon button's corner; in a button with text it sits after the text (neutral on `primary`, `brand`, `secondary` and `danger`). Children that are not plainly text (an `<Icon>`, a label drawn by a component or hidden at some width) keep the corner.
Every variant's text reaches 4.5:1 on its fill and on its hover fill in both themes (the token build checks it). Icon-only: add `BTN_ICON` (it carries `BTN_HIT`, so a hand-built `${BTN_SUBTLE} ${BTN_ICON}` is 44px on a touch phone too), or `ICON_BTN` (`w-7 h-7 rounded-control`) inside cards. Big
state toggles (power) are round: `w-20 h-20 sm:w-24 sm:h-24 rounded-full`, flat `bg-inverted text-on-inverted` when on (an "on" state is neutral, §0),
`bg-field` when off. A running action shows a spinner inside its own button only.

**A link that looks like a button** is `<Button href="…">` (`next/link`, with `target`, `rel`, `download`), in any
variant and size (an `http(s)://` address is drawn with `ExternalLink`, so it opens a new tab): never an `<a>` styled by hand, never `onClick={() => router.push(…)}`. `disabled` or `loading` draws a
button. For a link component of the app's own, `buttonClass()` gives the classes.

### Grouping actions (G1–G12, C-025 / C-026)

Related actions are one control, not a row of separate buttons (`Menu`, `SplitButton`, `ButtonGroup`, `CardActions`):

| Rule | What |
|---|---|
| G1 | One way to start one job. The other ways to create the same thing (type it in, import a file, copy from another system) go under the primary in a `SplitButton` (or a `Menu`), never as separate toolbar buttons. |
| G2 | Secondary page actions (export, settings, refresh, print, archive) go in the ⋯ `Menu`; at most one secondary button stays visible. |
| G3 | `ButtonGroup` is for toggles or steps of one control (view mode, ‹ Hôm nay ›, zoom), not for unrelated actions. |
| G4 | A table row has at most one inline action, the rest in a row ⋯ `Menu`; a card in a grid one or two `CardActions`, the rest in its ⋯. Bulk actions go in the bulk bar. |
| G4a | **A row with a menu (Y2).** A row's ⋯ `Menu` belongs to the row: one panel, so the row's hover, selected and focus fill covers the ⋯ too, never a button with a fill of its own beside a row. Use `<Menu inRow …>` (no fill; on a pointer device it shows while the row is hovered, holds focus or its menu is open; on touch it is always there, a 44px hit) in an `Item`'s `actions` (an `Item` is such a row) or in a row of your own built on `ROW_PANEL` (`@semi/ui/styles`: `<li className={cn(ROW_PANEL, selected && "bg-item-selected")}>` with the main control inside, `flex-1 min-w-0`, no fill of its own, then the `Menu`). Example: `menu` → `in-row`; the AI chat's history list is one. |
| G4b | **A menu in a vertical rail (B1).** A `Menu` whose trigger is in a vertical icon rail (the avatar and the tools of AppShell's nav strip) opens beside it: `placement="right"` (with `align="left"`), the list's bottom edge on the trigger's in the lower half of the window, its top edge in the upper half; the default `below` flips above when there is no room, which is how a row of the expanded nav opens. A Tooltip inside the strip defaults to the right (`TooltipSideContext`, set by the strip). |
| G5 | Destructive items sit last in a menu, after a divider, with `danger` (`Menu` puts them there for you). |
| G6 | An empty state repeats at most the toolbar's primary action, never a second way to create. |
| G7 | One filled primary per view (toolbar or card); a `SplitButton` counts as one. |
| G8 | Icon-only buttons have a `title` and an `aria-label`; at most two icon-only buttons in a row beside ⋯ (⋯ does not count): a third goes into ⋯. |
| G9 | A bulk bar has one primary + ⋯, danger last. |
| G10 | Refresh comes only from `SubpageToolbar` `onRefresh`, never an extra button. |
| G11 | On a `SubpageToolbar`, more than two `filters` collapse into "Bộ lọc" with the active ones as chips (D6); a `FilterChipRow` scrolls instead (§4d). |
| G12 | A detail header (a page's, or a `DetailOverlay`'s `actions`) has one primary (a `SplitButton` when it has variants) + ⋯. |

`Menu` items carry an icon (or a `leading` node: a logo, an avatar; a menu with one draws every check at the end of its row), a `description` line, a `meta` count or short text at the end, a `shortcut` (or a short hint such as a port), `checked`
(menuitemcheckbox; with `radio`, menuitemradio: one choice of a set, and the menu opens on the checked one; set it only
on items that hold a state: **a list that acts at once shows no checkbox or mark column**; a `FilterSpec` of
`kind: "action"` with `onPick` is such a menu, for "add a filter": never in the URL or the active count, left out of `FilterPanel`), `loading`, `href` (a `next/link`), `disabled` (a string says why and keeps it reachable), `hidden`
(left out: a permission or device the user lacks; an empty group disappears) and `group` (a `text-overline` heading,
a divider between groups). A file picker item calls the hidden input's `click()` in `onSelect`. Below `sm` a `Menu`
opens as a bottom sheet (`sheet={false}` keeps the dropdown). Lint rules for G7–G11 come with #94 PR 6.

## 9b. Forms: actions, unsaved changes, validation

Forms behave the same everywhere and nobody loses typed work (owner decision C-021, F2 / D13 / P11). Additive: apps adopt
it form by form; the four lint rules below are warnings until 1.0.

- **On a phone** a form screen or form `Modal` has these in its header (§4 "A phone's headers"): `moreActions` for the
  rare ones. The rest of this list describes the row from `md`, and on a phone where there is no such header.
- **`FormActions`** is the action row: `Huỷ` (ghost) then `Lưu` (edit) or `Tạo` (`create`, a new record) as the primary,
  right-aligned, with any destructive action (`destructive`) alone on the left. Its weight follows what it destroys:
  discarding what is being typed or anything with an undo (a mail draft's "Bỏ thư", removing an attachment) is a quiet
  `variant="subtle"` button with `trash` and asks nothing; deleting a stored record for real (Xoá máy in) is solid
  `variant="danger"` and asks first (`confirmDelete`). A draft never gets a red button. On a page it
  is **sticky** at the bottom of the page (`FORM_ACTIONS_STICKY`: `sticky bottom-0 z-sticky bg-app`, a line above), lifted
  above the on-screen keyboard (it follows `visualViewport`) and padded by the safe-area inset; buttons are `h-11` below
  `sm`. In a `Modal` pass `placement="modal"` and put it in `footer`; the primary is then `type="button"` with `onSubmit`
  (the footer sits outside the form). Inside a `<form>` leave `onSubmit` off: the primary submits, so Enter works.
- **Unsaved values: where and when they ask (X1, X2; owner feedback, round 113x).**
  - **X1, asked where they are.** Leaving the section or screen that holds unsaved values asks, the same on a phone and on a desktop: another sub-menu item (`SubNav`: a click, the keyboard, a link to it), a phone's ‹ / Back from the item to its list, a tab, a link, browser Back, reload. Each section guards its own values: a section's values never make another section ask, and nothing asks on the list or on an item with nothing typed.
  - **X2, only for real work.** Ask only when losing the values costs real work: editing or creating a stored record, or text the person wrote (a message, a note, a description). Search, filters, view options and a one-field quick input (an invite-by-email box) are discarded silently: they never ask. The product says which is which by calling `useUnsavedGuard` for the first kind only; Semi's own search (`SearchPill`, `SearchInput`), `FilterPanel` / `FilterSheet`, `FilterChipRow` and `Pagination` never call it, so they never ask (lint `form-no-guard` skips a one-field form with no `FormActions`).
- **`useUnsavedGuard(dirty)`** applies X1 and X2 to a form: it belongs to the `SubNav` item that was on screen when `dirty` turned true (no prop; a page with no two-column `SubNav` guards the whole page), asks while its values are on screen and sleeps while another item or the list shows. A choice in `Page`'s `SubNav` asks through it (one question for any number of guarded forms on the item), "Ở lại" keeps the item, "Rời đi" moves on. **Y4: "Rời đi" always drops the draft, on every device and every way out** (another `SubNav` item, a phone's way back to its list, a tab, a link, Back, `confirmLeave`). Semi cannot reset the app's state, so the app does: pass **`useUnsavedGuard(dirty, { onDiscard })`**; Semi calls `onDiscard` once when the person confirms leaving, before it leaves, and the app puts the draft back to the saved values there (`setDraft(saved)`). Say where each value lives: the **saved** values (what is stored) above the `Page`, the **typed draft** inside the section (the section component's own state, started from the saved values; `dirty` is the draft compared with them, and a save writes the draft into the saved values). `onDiscard` is needed because a form does not always unmount: on a phone the `Page` keeps the section mounted (hidden) under its list, so without it the person who left finds the typed values on return and the guard asks again; on a wide screen the section unmounts and the draft goes anyway, but write `onDiscard` for both, the behaviour must not depend on the device. Without `onDiscard` nothing changes: the app's state is kept (a draft kept above the `Page` survives "Rời đi" and the guard asks again on return: do that only when the product means to keep drafts). A person who chooses "Ở lại" loses nothing. **One `useUnsavedGuard` per section form, several in one page, is supported**: each guards only while its own section is on screen (a section's values never make another ask), one history entry serves them all, and one `SubNav` choice asks one question however many guarded forms the section holds. Example: `settings-page` → `sections` (a `SubNav` of sections, a guard in each form). The browser's own prompt covers reload, tab close and the
  address bar (`beforeunload`; its text cannot be changed). Inside the Next.js app router, which has no navigation event,
  a link click is caught in the capture phase, asked with `confirmDialog` (mount `<ConfirmHost />`: "Bạn có thay đổi chưa
  lưu…", `Rời đi` / `Ở lại`) and repeated on agreement, so `next/link`, `basePath` and prefetch are untouched; back /
  forward is asked through one history entry added while `dirty`, popped as soon as the form is clean (save, Huỷ, typed
  back), so no Back shows nothing; a `router.push` right after a save still lands. A form inside a dialog or sheet adds no
  entry: Back there is the dialog's × (§4a **Back and overlays**). A navigation the app starts in code is wrapped:
  `confirmLeave(() => router.back())` (returned by the hook), and a tab switch that would lose the values
  (`onBeforeChange`) asks through `confirmLeave()`. Set `dirty` to false right after a successful save, before
  navigating on.
- **`Field kind`** (`email`, `tel`, `number`, `money`, `url`, `search`, `password`) sets `type`, `inputMode`,
  `autoComplete` and `enterKeyHint` on its `Input` (table in `FIELD_KINDS`; `NumberInput` takes only `autoComplete` and
  `enterKeyHint`, it keeps its own type and keypad); a prop on the control wins (`autoComplete="new-password"`, `type="text"`
  next to an `https://` addon). `number` and `money` stay text inputs with the decimal keypad, never `type="number"`; the text
  holds Vietnamese separators, so parse it in the app (strip grouping separators / locale-aware parser), not `Number()`.
- **Small counts and hinted text (#106, #148).** A small whole number people nudge (quantity per line, copies, seats) is a `Stepper`
  (− value +, a spinbutton: arrows, Page Up / Down, Home / End; the − + buttons are out of the Tab order); typed numbers stay
  `NumberInput`. A message or note that can mention a record or insert a template or plain-text snippet is a `HintTextarea`:
  a hint row under the text ("Gõ @ để nhắc người liên quan · Gõ / để chèn mẫu") and a suggestion list positioned with the Popover
  engine (portaled at `z-popover`, flips above near the bottom, never clipped by a pane or modal; `HintToken.insert` overrides
  what is inserted, `showValue` controls the right-hand key column, long values truncate; keyCode 229 / composing keys are left
  to the input method). A chat reply with its own send button is `ChatComposer` (§14b; an email reply is the composer form), not a `Textarea` or
  `HintTextarea` beside a button. A long writing field inside a form takes `autoGrow` / `resizable` on `Textarea` or
  `HintTextarea` (grows from 3 rows up to 50% of its container, then scrolls; from `md` a top `role="separator"` resizes by
  drag or ArrowUp / ArrowDown ±24px up to 80%, double-click resets to auto; phones auto-grow only).
- **Pickers in a form (phones, below `md`).** A field's picker (`CustomSelect` as `variant="field"` or inside a `Field`,
  `CustomCombobox`, `MultiCombobox`) is the **anchored list under its field, never a bottom sheet and never over the
  field**: it keeps to what the on-screen keyboard leaves visible (`visualViewport`), scrolls the field up when there is
  too little room under it, and only when nothing can scroll stands above it. Sheets are for filters and toolbar selects
  (§4e). The chosen value shows its mark: give each option an `icon` (a channel's or bank's `<Logo>`; `CustomSelect
  iconsInList` shows the marks in the list too). A chosen option carries a check, not only a fill: the lists have it, and
  `OptionCards` adds one below `md`. Write none of this: it is built in (`npx semi example select`).
- **Layout and validation.** Labels sit above fields, required fields get `*` (`Field required`), the error shows under the
  field (`Field error`). Group related fields with a `text-overline text-muted` section label (never on a single field's
  `<label>`). Use `MultiCombobox` for searchable multi-select with removable chips (supports `group`), `<MultiCombobox single>` for a strict searchable single pick from a long list (values only from the list, never free text; `clearable`, `emptyOption`), `<MultiCombobox freeEntry>` for typed values that need not be in a list (a mail's To / Cc, tags: Enter, comma or leaving the field adds, a paste of several adds each, `validate` marks invalid chips, `options` only suggest), `OptionCards` for
  selectable radio-group cards (neutral `item-selected`, 8px grid gap). Validation runs on blur, then on every change (`useFormValidation`: `form.errors`, `onBlur={form.blur("x")}`,
  `form.validate()` on submit). With more than one error `FormErrorSummary` puts an `Alert` above `FormActions`; one error is
  shown only under its field. A problem inside a field is never a toast. Page forms are at most `max-w-2xl` (`FORM_PAGE`).
- **Lint (warnings, they never fail):** `form-no-guard` (a page form that edits a record or holds written text, without `useUnsavedGuard`; a one-field quick input and a search box are exempt, X2), `action-order` (the primary
  before Huỷ), `toast-for-validation` (a toast about a missing or invalid field), `field-input-mode` (an email / phone / URL /
  password / money field without `kind`). `npx semi example form-actions`.

## 10. Pills, chips, badges

- Single choice (2–5 filter values shown in full, with counts): `SegmentedControl` (§4h).
- Sub-page filter tabs / chips: `Chip` (see §3 Chips). Static labels: `TAG`.
- Filter chips may carry an icon and a count: `<Icon size="sm">` + label + `COUNT_PILL`.
- **Status** is `<Badge tone>`: a coloured, filled icon (a different shape per tone) and short text, no background. The
  tone is never the only signal. `dot` draws nothing any more.
- **A category or a field type is not a status:** a grey `Badge` (muted text, a grey icon if it helps) or plain text. A
  solid fill is for counts and the primary action only.
- Tag / meta chip: `TAG` (`h-6 px-2 rounded-full bg-track text-chrome text-body`, no border) with an icon.
- Text on an image or video (duration, "Video", a count on a thumbnail): `<Badge tone="overlay">`, only on media.

## 11. Status dot

Flat dot next to state text, no glow: online `bg-success-solid`, running `bg-inverted animate-pulse`,
busy/paused/connecting `bg-warning-solid`, error `bg-danger-solid`, offline `bg-muted`. Use `STATUS_DOT`.
Size `w-2 h-2` (`w-1.5 h-1.5` inline in a caption).

## 12. Tiles & readings

Nested facts (readings, KPIs, sensor values) sit in `TILE` (`rounded-control bg-card-field`, no border)
with an icon above or before a `tabular-nums` value. Progress is a ring or a `h-1.5 rounded-full` bar on `bg-track`
(`Progress`): `bg-inverted` by default, a status `tone` when it means one; never the brand fill.

## 13. Empty state

`EMPTY`: dashed `rounded-card` card with an icon in a `w-12 h-12 rounded-card bg-field` square above one short
line. Make it the button that adds the first item when there is one.

`EmptyState` has two variants (D14): **`first-use`** (nothing exists yet): one icon, one sentence (the title, no
description), and the one primary action that fills the list. **`no-results`** (a search or filter matched nothing):
its own title ("Không có kết quả"), a hint, and `onClearFilters` for a secondary "Xoá lọc" button; keep the title and
toolbar on screen around it. When an empty list shows its own primary action, hide the primary button in the page's
title row while the list is empty, so the view has one filled button (`primary-actions` in `semi density` catches two).
Below `sm` the state is compact and takes at most 40% of the viewport (`EMPTY_PHONE_CAP`, P13).

**Guided** (`GuidedEmptyState`, the variant `guided`, L13, #106): the first use of a page whose value needs a few steps
(set up what the first result needs, then make it). One card: the title (one sentence, `h2`), a link to the full guide from `sm`, the steps as a
carousel ("Bước 1 / 4" in `text-overline`, a visual, ‹ ›; `layout="carousel"`, the default) or as a numbered list
(`layout="steps"`), and the one primary action. Below it, rows of ready starting points by category (`templates`: grey
`IconTile`s, colour only where they need telling apart), each with "Xem tất cả". Below `sm` the card follows the phone
cap (the visual hidden); the starting points become one row that scrolls sideways. Hide the page's own primary while it shows.

## 13c. Error, not found, no access

`States.tsx`: **`ErrorState`** (title, message, optional `detail` code, primary "Thử lại" via `onRetry`; `role="alert"`),
**`NotFound`** and **`Forbidden`** (one sentence and a link home, `homeHref`; Forbidden has no retry). Defaults are
Vietnamese and come from the locale table (`errorTitle`, `notFoundMessage`, `forbiddenTitle`, `retry`, `clearFilters`,
…). A failed refetch shows `ErrorState` in place of the failed part and keeps the loaded data on screen.
**Route-file recipe (F1, D17, D23):** each Next.js route group ships three files beside `layout.tsx`, and the root
`app/` gets a `not-found.tsx` for URLs that match no group:

```tsx
// loading.tsx  → <PageSkeleton shape="list" inShell />   (shape = the page's: cards, list, detail or workspace; inShell = no full-page height / padding)
// error.tsx    → "use client"; <ErrorState headingLevel={1} onRetry={reset} detail={error.digest} />
// not-found.tsx → <NotFound />
```

The shell stays mounted; only the content area changes. A route state is the page's `h1` (`headingLevel={1}`;
`NotFound` and `Forbidden` default to it). A group's `error.tsx` does **not** catch errors in its own `layout.tsx`: add
`app/error.tsx` for the root layout's children and `app/global-error.tsx` (it renders its own `<html>` and `<body>`)
for the root layout itself. A phone-capped state whose content still overflows becomes focusable and scrolls. Examples: `npx semi example states route-error` (and
`route-not-found`, `route-loading`). 401 (not signed in) redirects to login; 403 (signed in, not allowed) is `Forbidden`.

## 13b. Loading (pulsing skeleton)

While a page, tab, list or number loads, show its shape with pulsing placeholders, never a "Đang tải…" line or a
centred spinner. **Loading pulses, it never shimmers:** a quiet opacity pulse (`motion-pulse`), no moving sheen or
gradient sweep, neither while a page loads nor on a register / sign-up page. `Skeleton.tsx`: `Skeleton` (one block, size via className), `SkeletonCard`, `SkeletonGrid` (use the
real grid's classes), `SkeletonRows` (lists, dialogs, tables), `PageSkeleton` (Suspense fallbacks), `Loading` (adds
`role="status"` / `aria-busy`; its `label` is for screen readers only). Shaped skeletons (L16, #106): `SkeletonList`
(divided rows: avatar, title, meta, short values on the right), `SkeletonTable` (a header and rows, the first column
long, number columns short and right-aligned), `SkeletonDetail` (a record: title and status, actions, label / value
pairs, a text block, `side` facts column). `DataTable` draws the same table shape while `loading` (rows `aria-hidden`,
the table `aria-busy`). **No spinners in lists**: a list, grid or table that loads shows its rows' shape. The pulse is the `.shimmer` class in
`base.css` (an old name, kept because apps use it; the pulse stops under `prefers-reduced-motion`). Keep "not loaded yet" apart from "empty" (e.g. `undefined` =
loading, `null` = failed, or a `loaded` flag) so an empty state never flashes before data. Long operations the user
started (upload, export) show a progress bar with a short label and percentage; files the user picks or drops use `FileDrop` (one `Progress` row per file). When the user cannot do anything
useful until the job ends (upload before printing, import, firmware update, payment step), use the blocking overlay:
`const task = startTask({ label, step, value, timer, onCancel })`, `task.update({ value })`, `task.done()` /
`task.fail(title)` (closes and shows a danger toast), with `<TaskHost />` mounted once in the root layout beside
`<ToastHost />` / `<ConfirmHost />`. One task at a time; Cancel and Escape only when `onCancel` is set.
**Before the shell exists (boot):** while the app does not yet know its layout (session, auth, brand / theme boot)
there is no shape to show, so a page skeleton would draw a page that may never appear (a redirect to login flashes
it). Prefer a server-side check (a Next.js proxy redirect or an async server layout), which needs no gate. A client-only
app renders `<BootLoader />` once in the root or route-group layout: the one centred spinner (`bg-app`, `Spinner` in
`text-muted`, no visible text, after a 300 ms `delay`, still under reduced motion). Inside the shell, loading is
skeletons: a route `loading.tsx` beside the layout shows `PageSkeleton` in the content area only. Never gate
`AppShell` behind a skeleton (`shell-gate`), never `BootLoader` in a page, a `loading.tsx` or shell content
(`boot-loader-place`).
A list, grid or table never swaps its rows for a `Spinner` or loading text (`no-spinner-in-list`, warning): `DataTable` and
`List` take `loading`, other lists render a skeleton of their shape: `SkeletonList` (divided rows), `SkeletonTable` (a
hand-made table), `SkeletonDetail` (a record), `SkeletonRows` / `SkeletonGrid` (cards).
Another exception: a list a form field fetches by itself in the background shows one small `role="status"` line under that
field while it loads: a `w-3 h-3` spinner + "Đang tải …" in `text-ui text-muted` (the text sits in the
`role="status"` element, which the lint allows), gone when done; a failed fetch stays silent.

## 14. Modal & dialog

`MODAL_BACKDROP` (`bg-overlay backdrop-blur-lg`) + `MODAL_PANEL` (`bg-panel border-line`): full screen on phones
(`max-sm:h-dvh max-sm:rounded-none max-sm:border-0`, edge-to-edge), a centred `rounded-panel` dialog from `sm` up.
The panel caps itself at `92dvh` and scrolls; pass only a width (`max-w-md`…) and, for a fixed header / footer,
`flex flex-col` with a `flex-1 overflow-y-auto` body. `MODAL_HEAD` / `MODAL_TITLE` / `MODAL_FOOT`: header = `IconTile`
+ title + close `MODAL_CLOSE` (below `md` the close is at the left, where Back is, first in the tab order, and a
`FormActions` footer becomes the header's ⋯ and Submit); footer buttons right-aligned, stretched on a phone. Buttons are `MODAL_BTN_*`.
**Titles wrap, never cut** (#222): `MODAL_TITLE` breaks long words and wraps; `Modal` and `Drawer` clamp it to 3 lines
with an expand chevron (it works on touch, where `title=` never shows), and the close button stays
at the top of a wrapped title. Back / the back swipe closes it as its × does (§4a **Back and overlays**). **Scroll edge effect** (C-022): the body of `Modal` and `Drawer` and the message of
`confirmDialog` show a soft fade on the edge where more content continues, only on that side and only while it does
(a short body shows none, the end of the scroll hides it). It fades with opacity in 150ms (`transition-hover`, none under
reduced motion), from the panel colour to transparent (right in dark and light, no token of its own), never takes a
click (`pointer-events-none`, `aria-hidden`). Your own scroller on
`bg-panel` gets it with `useScrollEdges(ref)` (`top`, `bottom`, `scrolls`, `focusable`: while it scrolls or has focus) and one
`SCROLL_EDGE.top` / `.bottom` span per edge in a `relative` wrapper (doc `scroll-edge`). It is one form of the only gradient Semi allows (§0): never copy its value (`semi-lint` `gradient` stays an error for the forms 1.3 blocked; Tailwind 4's `bg-linear-*` / `bg-radial` / `bg-conic` and `conic-gradient` are the warning `gradient-form`; only Semi's own lines pass both). **Other vertical scroll areas** (page card, nav, drawers, popovers, menus, option
lists, `ScrollArea`, panels) fade at the bottom edge while there is more (an overlay, the scroller's own `::after`: a sticky box of no net height
painted in the surface the scroller sits on, so it works on any surface, in a fixed popover or sheet as in a page, adds no node to
the parent and never masks the content; gone at the end). It ends at what is over the content at the bottom (a pinned
footer, the phone's tab bar), found again on every scroll, and below `md` it reaches the scroller's edges past its side
padding. An expanded long title is capped at 40dvh and scrolls, so it never pushes the footer off the screen. The fade is painted in the panel colour: a `Drawer` given another background (`bg-*` through `className`) must keep `bg-panel`; `Drawer grouped` (the inset grouped phone sheets) paints its surface and fades `bg-canvas`. `headStart` / `headEnd` put actions at both sides of a `Drawer` head (iOS: "Đặt lại" or a back button, "Xong") with the title centred between them, and no X. `confirmDialog` stays inside the
screen (`max-h-[92dvh]`): the icon, title and message scroll together above the buttons, which always show (#223).
Every overlay (modals, full-screen viewers, popups, numpad) uses this backdrop. Big detail views split into two columns
from `md` (iPad). Confirmations go through `confirmDialog()` / `confirmDelete()` (mount `<ConfirmHost />` once in the root layout), never
`window.confirm`; what to use when is §14c. A confirmation that runs an action and must stay open while it runs, or when it
fails, is a `Modal` with `role="alertdialog"` and `busy` (#224): its description and body are read with the title, and it has
no X when it has a `footer` (`closeButton` overrides; without an X or a footer button a phone user could not close it). Put the
safe button first or mark it `data-autofocus`. `busy` holds the dialog (Escape, the backdrop and the X do nothing) and keeps
focus in it while its buttons are disabled; focus goes back to the pressed button when `busy` ends. **How the hold ends:** with
`busy`, or after 10 seconds at most: then Escape, the backdrop and an X call `onClose` again and the locale's `stillWorking` is
announced, so an action that never settles cannot trap the user. Closing does not cancel the action; report its result with a toast. Phones can use a bottom sheet for pickers and filter panels.

**Bottom sheet detents** (#247, 1.5.0+, opt-in): `Drawer side="bottom" detents={["medium", "large"]}` rests at half the
screen or nearly all of it below `sm`; from `sm` up (tablets too) and without the prop nothing changes. The grabber is a
button (96×44, locale `expandSheet`, `aria-expanded`): click, Enter or Space toggles, ArrowUp / ArrowDown raise and lower.
The grabber and the head drag (not the X or the title's toggle): the sheet follows the finger, settles on the nearest
height, a flick goes one step, below the lowest it closes; the content only scrolls. `detent` / `defaultDetent` /
`onDetentChange` control it; one detent alone is a fixed height. Escape closes from any detent, and so does Back while the
sheet is modal (§4a **Back and overlays**; changing the detent adds no history entry, except that a `nonModalAtMedium`
sheet has one only while it is modal, unless `history` is set). A modal sheet makes the page behind `inert` (excepted: `ToastHost`, visually hidden (1px) live
regions, floating layers, the dialogs on top with their backdrops, and nodes put on `body` after the sheet rendered, such
as a widget of its content; any other live region, a chat's log say, is content). A node of the app that was on the page
before and must stay usable over a modal sheet takes the attribute `data-semi-floating`: it is not inert, and focus in it
counts as inside every Semi dialog, so Escape still closes and Tab there is its own. What the app sets on `inert` meanwhile
is kept when the sheet closes; what it clears stays inert until then.
Limits: page or Suspense content mounted as a new child of `body` while a sheet is open counts as added later and stays
usable (give the app one root element); a new sibling inside a container the walk went into (because something in it
stays usable) is not inert until the next walk (a dialog or sheet opens or closes, or `inert` changes); a library that saves and restores
`inert` itself while the sheet is open can leave a node inert.
Focus comes in when a sheet turns modal, unless another dialog on top has it. On a screen too short for 20rem, medium
leaves 5rem of the large height, so the two always differ. A link or control in the title comes before the grabber. `nonModalAtMedium` is the only way to leave the page usable, and only at medium: no backdrop, trap, lock or
`inert`; over another modal dialog it stays modal. `--semi-sheet-inset` on the root is then the covered height. **`AppShell`
takes it by itself** (#247): end padding and `scroll-padding` of its scrolling card, a shorter card with `page="fixed"` (its
panels end above the sheet; on a very short screen little is left of them) and with `flush` without `Page` as the content's
own element (its wrappers may scroll, or the rows run past them), so the last rows and every focused control can
be scrolled clear of it; what is above the sheet does not move. A `Page` the app makes scroll itself (`className="min-h-0 overflow-y-auto"`) is the
exception: the card scrolls instead of it meanwhile, and its scroll position starts over. A shorter card shows no rows behind
the sheet's corners or while it is dragged, and in forced colors a band there. Only while such a sheet is open: an app's own end, scroll padding and bottom border of the card come
back with its closing. Short content that is centred or pinned to the bottom
takes the room that is left; a page at its very end scrolls back when the sheet closes. The bottom bars inside (`FormActions`, the `WorkspaceLayout` action, `ChatComposer`) sit on the sheet
without the safe area, which the sheet covers; `MobileTabBar` lies under the sheet and is `inert` meanwhile (a sheet opened from a tab gives focus back to it); toasts (top on phones)
stay. The phone nav opens above the sheet, which is there again afterwards; a task (`TaskHost`) started over the sheet, or from
that nav, is above both. Limits: a task running when the sheet opens, or started over a modal one, keeps its place in the app's
tree; on `body` the nav and the task do not get a theme or text size set on an element inside the app; `ConfirmHost` and `ToastHost` stay there too, above the sheet by the z scale, so no element around them may be a
stacking context of its own (`isolate`, `transform`). A page without `AppShell` (it scrolls the
document, `AppHeader`) sets both paddings by hand. With the on-screen keyboard a sheet whose field has focus takes the
space left and goes back afterwards (no `onDetentChange`). It opens and closes with `motion-disclosure` /
`motion-disclosure-close` and settles with `motion-slide`; reduced motion fades and settles at once. Never a hand-made
draggable sheet.

**Feature intro** (`FeatureIntro`, L14, #106): the first visit of a new or reworked feature gets one small dialog: a
16:9 visual, a title, one line, dots, "Bỏ qua" and "Tiếp" / "Bắt đầu" (a bottom sheet on phones). It shows once per user
per `id`: "seen" lives in a store (`localIntroStore`, localStorage, by default; pass `store` to keep it on the account),
read after mount only. It never opens over another dialog (it waits until none is open), and one intro opens at a time; Escape and the backdrop skip.
At most three slides and one per page; a page that is empty on first use gets `GuidedEmptyState` instead.

**Links to other sites** always use `ExternalLink` (new tab, `rel="noopener noreferrer"`). Apps inside a native
WebView pass an `onClick` that opens the URL outside. Never a bare `<a target="_blank">` to another site.

**AI text** is rendered with `Markdown` (light markdown: paragraphs, headings as bold lines, lists, bold, code,
links), never raw. AI conversations use the chat parts below (§14b), never an app's own composer or bubbles.

## 14c. Feedback: one toast API, undo or confirm

One way to answer an action (owner decision C-021, D20 / F10, owner question 17). Additive: apps move over one call at a time;
the lint rule `local-toast` is a warning until 1.0.

**A toast shows only when the result is not visible in front of the user, or the action is dangerous or serious.** A row
that appears, changes or goes, a switch that moves, a message that lands in its thread already answered the action: no
toast. Serious includes what leaves the screen and cannot be recalled (an email sent from a compose window): its toast
is an undo that holds the send. A message
in a chat never toasts: the message itself says sending, failed (with retry) or its time (§14b).

| The action is… | Feedback | Never |
|---|---|---|
| Done, the result is on screen (a row added or changed, a switch moved, a saved form whose Save button goes disabled, a message sent in its chat) | nothing: the change is the answer | a toast that says what the screen shows |
| Done, the result is not in front of the user (saved where it cannot be seen, copied, exported) | `toast.success("Đã xuất 128 đơn")`, once | a modal, a second toast for the same thing |
| **An email sent** (it leaves the screen and cannot be recalled) | close the composer, `toast.undo("Đã gửi thư", reopen, { onCommit: send })`: sent when the window closes (C-069) | a confirm before every send; sending at once with no way back |
| **Normal**, and it can be taken back (archive a note, remove from a list) | do it at once, then `toast.undo("Đã lưu trữ "A"", restore)`: "Hoàn tác" for 8 s | asking first |
| **Dangerous** (principle 4: judged from the project) | `confirmDelete({ name })` or `confirmDialog` first, naming the object, with a button that says the verb; then run it with `toast.undo` | a bare "Bạn chắc chắn?", a red button that says "Đồng ý", no way back after the confirm |
| Takes a moment and the result will not be on screen (import, export) | `toast.promise(promise, { loading, success, error })`; on screen: the button's `loading`, then the change | a page spinner, a modal "Đang lưu" |
| Failed, and what failed is not on screen | `toast.error("Không lưu được", { description })` (assertive) | an `alert()`; use `Alert` when it must stay on the page |
| A problem inside a field | `Field error` (§9b) | a toast |

**Make undo real.** Either the server can reverse it (a soft delete: commit first, `undo` restores) or the app holds the
action until the undo window closes and runs it from `onCommit` (a permanent delete, a message that cannot be recalled,
a payment). `onCommit` is best effort when the page closes (below): where losing it would be wrong, run it on the server
with a delay it can cancel. Where neither is possible the confirm stands alone, and its message says it cannot be undone.

- **The API** (`Toast.tsx`): `toast({ title, description, tone, duration, action, undo, onCommit, pending })` and the shorthands
  `toast.success|error|warning|info(title, options | ms)`, `toast.undo(title, onUndo, options)`, `toast.promise(promise, { loading,
  success, error })` (messages may be functions of the value or the error; it returns the promise), `updateToast(id, patch)`,
  `dismissToast(id)`. `<ToastHost />` is mounted once in the root layout.
- **Defaults:** 4 s, danger 6 s, a toast with an action or undo 8 s; hover, keyboard focus and a finger on the toast pause the timer; `pending` has no timer
  until it settles. A plain toast with the same text, tone and description already on screen is **replaced, not stacked**, so success
  appears once; a toast with `undo`, `action` or `onCommit` is never merged (each carries its own callback). At most four show.
- **On a touch device (the primary pointer is coarse, at any width: a phone, an iPad) and below `sm` (40rem) with any pointer, a
  toast is an iOS-style banner (round 113z, C-154; round 114a, C-161); with a fine pointer from `sm` up it is unchanged** (the plain
  opaque card at the bottom right, beside the chat or float dock). Nothing for an app to do: the same `toast()` calls and
  `<ToastHost />`. Touch is `useTouchDevice()` (§ "Long lists"), the CSS variants are `touch:` / `not-touch:`. From `sm` up the banner
  is centred at the top, at most `max-w-md` (28rem) wide; below it spans the screen as before. An iPad with a mouse or trackpad as
  its primary pointer gets the desktop card.
  - *Motion:* it slides down from the top edge (340 ms, under the safe area: it rests `max(0.75rem, safe-area-inset-top)` from the
    top) and **leaves upward** (220 ms, `TOAST_EXIT_MS`) whichever way it closes (timer, ×, Hoàn tác, swipe, route change). While it
    leaves it is `inert`, `aria-hidden` and ignores touches; its `onCommit` / undo run at the moment of closing, not after the exit.
    A toast changed by `updateToast` (a promise that settles) is re-keyed and appears in place, with no second slide. Reduced motion:
    no slide and no exit, it appears and goes at once.
  - *Swipe up to dismiss:* a finger or pen (not a mouse) drags the card up with the finger, a pull down resists. Releasing after 40 px
    up, or a flick (at least 0.45 px/ms over 10 px) dismisses it like ×; anything less springs back. A swipe that starts on Hoàn tác or
    × does not press it. **The timer is paused while a finger is on the toast** and restarts, in full, when it lifts. A swipe is extra:
    the × button (named "Bỏ qua"), the action button and Alt+T stay, and are what keyboard and screen reader users use.
  - *Material:* the panel colour at 88% over a 20px backdrop blur (`saturate(1.8)`), the one blur Semi allows on a floating card (the
    exception in §0; `docs/DECISIONS.md`). 88% keeps title, action and `text-muted` at 4.5:1 in both themes on the worst background
    behind it (black behind the light card, white behind the dark one: a blur of a uniform backdrop does not change it;
    `tests/toast-phone.spec.ts`). **Opaque panel colour, no blur,** where `backdrop-filter` is unsupported (`@supports`), under
    `prefers-reduced-transparency: reduce` and under `prefers-contrast: more`.
- **Time (WCAG 2.2.1):** `<ToastHost durationScale={2} />` multiplies every auto-dismiss time (`0` keeps toasts until dismissed).
  **Alt+T** moves keyboard focus to the newest toast's action (to Hoàn tác, or its close button); focus inside a toast pauses its timer.
  The shortcut is the `hotkey` prop (`"Ctrl+Alt+T"`, `false` turns it off); it is ignored in inputs, textareas, contenteditable and during
  IME composition. Firefox on Windows / Linux may open its Alt menu bar on Alt+letter: set another `hotkey` or `false` there.
- **Undo means undone:** `onUndo` reverses what happened or cancels what has not run yet.
  `onUndo` must restore on the **server**, not only in local state: it can run after the component that showed the toast is gone.
  `onCommit` runs once when the undo window closes without an undo (timeout, closed, pushed out by newer toasts, the route changed, or
  `pagehide`: tab close and reload). It is **best effort and fire-and-forget**: a closing page cannot wait for it, so use
  `fetch(url, { keepalive: true })` or `navigator.sendBeacon`. The robust pattern is to **commit first** (a soft delete on the server when
  the user acts) and let `undo` restore on the server, so a missed `onCommit` only leaves a soft-deleted row.
  A **route change closes undo toasts** that were already showing (and commits them), so an undo never fires on a page that is gone; a toast
  shown within 2 s before the change (`TOAST_NAV_GRACE`) is the action's own navigation (delete on a detail page, then `router.push(list)`) and stays.
- **`toast.promise(p, { loading, success, error, timeout })`:** `timeout` (default 30000 ms, `0` = none) ends a wait that never settles:
  the toast turns into the neutral "Vẫn đang xử lý…" (locale `stillWorking`; not an error, the work may still succeed) and closes on its normal
  timer. A rejection always shows `error`; a result that arrives later updates the toast while it is still showing. Pass `timeout: 0` to wait for ever.
  `updateToast(id, patch)` keeps the id, so a second update and `dismissToast(id)` still work.
- **`confirmDelete({ name, message?, confirmLabel? })`** is `confirmDialog` with `tone: "danger"`; `ConfirmHost` takes `deleteTitle(name)`,
  `deleteMessage` (empty by default: the title says it) and `delete` ("Xoá") from the **provider's locale** (English under
  `SemiLocaleProvider locale={en}`); a prop wins. Say what else goes in `message` ("12 bản in cũng bị xoá"). In a danger dialog focus starts on **Huỷ**, not on the red button.
- **Cancelling is not deleting.** An order, a booking or a subscription that stays on record is cancelled with
  `confirmDialog({ title: "Huỷ đơn DH-1042?", confirmLabel: "Huỷ đơn", cancelLabel: "Giữ đơn", tone: "danger" })`, never
  `confirmDelete` ("Xoá …?"). The dismiss button never reads "Huỷ" beside an action that begins with "Huỷ": without a
  `cancelLabel` it says "Giữ lại".
- **Lint (warning, never fails):** `local-toast` flags `sonner` / `react-hot-toast` / `react-toastify`, an import of an app-level
  `toast` / `toastStore` / `useToast` module, and an exported `toast` / `notify` / `showToast` wrapper around Semi's toast: the extras apps
  added (an action, a longer duration, promise, undo) are in Semi's toast now. `npx semi example toast`, `npx semi example confirm-dialog`.

## 14b. AI chat

Every AI conversation (assistant panel, error diagnosis, "explain this setting") is built from `Chat.tsx`. It is
**UI only**: the app keeps the conversations, streams the answer and talks to the model (provider, model picker,
settings are the app's); the parts draw them and report `onSend` / `onStop` / `onRetry`.

- **Ready-made:** `<AIChat history={chats} onSend onStop onRetry empty toolbar … />` for the app's own chat, `messages`
  + `busy` (and `onNewChat`) instead of `history` for a page's panel about one thing; with `ChatItem`
  (`role`, `content` = Markdown for answers, `pending`, `error`, `failed`). Custom bubbles via `renderUser` /
  `renderAnswer`; content under the last message via `listEnd`; model / attachment controls via `toolbar`.
- **Conversations: the app's chat has two levels** (on phones and desktop alike), a list and a conversation. A conversation
  has a back button before the title, which stays the chat's name ("Trợ lý"), never the conversation's. No "+" in the
  head. The two levels are not history (§4a **Back and overlays**): no URL.
- **History list (round 113x, X3).** Top to bottom: "Cuộc trò chuyện mới" as a plain row (a "+" and the text, no fill:
  lighter than a button), a gap, the label "Lịch sử" (`chatHistoryHeading`, `text-overline`; the list is named by it),
  then one row per conversation, **newest first** (by its `at`, the last activity: a send, or an answer that ended; as in
  Claude, ChatGPT and Gemini). A row is the person's first message (two lines at most) and under it a muted time of the
  **last message**: "14:05" today, "Hôm qua 14:05", "Hôm kia 09:12", the weekday within the week ("Thứ hai 08:00", 3 to 6
  days back), "12/11 09:12" older, with the year when it is not this year ("31/12/2025 23:05"). Days are calendar days in
  the person's time zone, read when the list opens. While an answer is on its way the row says "Đang trả lời…" instead.
  The time comes from `ChatItem.at` (ms since 1970, optional): `useChatHistory` sets it on what `send` adds and on an
  answer that stops being `pending`; **a product that keeps its own history items stores it** (the conversation's `at` is
  the fallback, and a row with neither shows no time). Each row is **one panel with its ⋯** (Y2, "A row with a menu" in §9): the hover, selected and focus fill is the row's, the ⋯ has none of its own. Each row ends in a **⋯ menu with Delete only** (no rename, search or
  pin): it removes the conversation at once, from the store too (`ChatStore.remove`), and a toast "Đã xoá cuộc trò chuyện"
  offers "Hoàn tác" (`ChatHistory.remove` returns the undo, which `save`s it again); focus goes to the next row. Without a
  `remove` in the store the list has no menu. Mount `ToastHost` (the shell does) for the undo. Texts: locale
  `chatHistoryHeading`, `chatConversationActions`, `chatDeleted`, `chatTimeOfDay`, `chatYesterday`, `chatDayBefore`,
  `chatWeekday`, `chatDate` (vi and en).
  **Hooks for a test or a query** (exact, read from the source; the names are the locale's, so a product that overrides the
  table queries its own words, shown here in vi): the chat is `getByRole("dialog", { name: <its title> })`; the list is
  `getByRole("list", { name: "Lịch sử" })` (named by its visible label, `chatHistoryHeading`; "History" in en); its rows are
  `[data-chat-row="<conversation id>"]` (a button; `data-chat-current` and `aria-current="true"` on the open one; the time is
  a `<time dateTime>` inside it, "Đang trả lời…" replaces it while an answer is on its way); the plain row is
  `getByRole("button", { name: "Cuộc trò chuyện mới" })` (`[data-chat-new]`) and the way back from a conversation is
  `getByRole("button", { name: "Các cuộc trò chuyện" })`. Each row's **⋯ button** (a sibling of the row button in the same
  list item, not inside it) is named `Thao tác với cuộc trò chuyện "<first message>"` (`chatConversationActions`; the first
  message is cut at 40 characters and ends in "…"; en: `Actions for the conversation "…"`), so
  `getByRole("button", { name: /^Thao tác với cuộc trò chuyện "Giá hạt tiêu/ })` finds one row's. Its menu has one
  `getByRole("menuitem", { name: "Xoá" })` (`delete`; en "Delete"). After it the toast reads "Đã xoá cuộc trò chuyện"
  (`chatDeleted`) with `getByRole("button", { name: "Hoàn tác" })` (`undo`, `[data-toast-action]`). The row is gone from the
  list and from the store at once, and back after "Hoàn tác". `tests/chat-history.spec.ts` uses all of these.

  ```tsx
  const chats = useChatHistory(`assistant:${user.id}`, {
    load: () => api.conversations(), // ChatConversation[] = { id, at, messages }; called once per page load
    save: (conversation) => api.put(conversation), // add it, or replace the one with that id
    remove: (id) => api.delete(id), // optional: without it the list has no Delete
  }); // or "local" instead of { load, save }: this browser

  function ask(text: string) {
    const id = Date.now();
    const chat = chats.send({ id, role: "user", content: text }, { id: id + 1, role: "assistant", content: "", pending: true });
    stream(text, (content, done) => chats.update(chat, (ms) => ms.map((m) => (m.id === id + 1 ? { ...m, content, pending: !done } : m))));
  }

  <AIChat title="Trợ lý" history={chats} shown={open} onClose={close} onSend={ask} />
  ```

  - `name` (the first argument) says which chat of whom: **put the signed-in user in it**, so another account never sees
    these conversations.
  - `send` adds to the conversation on screen and returns its id; the first send of a new one makes it a list item. Call
    it first in `onSend`, before any `await`, with the person's message and the `pending` answer together. Everything
    later goes to `update(thatId, …)`: the person may be on the list or in another conversation by then, and each
    answers on its own (`busy` = a `pending` message in the one on screen; `onStop` stops `chats.id`; `onRetry` puts
    that message back to `pending` with `update(chats.id, …)`).
  - **Where it opens** is the hook's, not the app's: the first time a new, empty conversation; after closing (or
    unmounting) the chat, the same place, conversation or list, with the unsent text; after a page reload a new, empty
    conversation, with the old ones in the list. Never save or restore which one is open.
  - A reload during an answer: the hook ends it (no text yet: "Câu trả lời bị gián đoạn" with retry).
  - State your app keeps in a stored conversation (a confirmation card, say) can be stale when it is reopened: check it
    against current data before it acts.
  - "Ask about this" from a page: `chats.start()`, then `ask(…)`, then open the chat.
  - With your own parts: `<ChatPanel history={chats}>` around a `ChatView` of `chats.messages`, its `ChatComposer` on
    `chats.draft` / `chats.setDraft`.
- **Model picker:** `toolbar={<ChatModelPicker … />}`: chips under the field, left to right = provider (its logo,
  name as tooltip; shown only when more than one is ready) → model → thinking effort (only when the model takes one).
  The app supplies the ready providers, their models and logos and remembers the pick; switching provider resets the
  model to that provider's default. The chips stay usable while an answer streams (the pick applies to the next
  question). `CHAT_PICK_CHIP` for any other chip there (attachments).
- **Panel:** `ChatPanel`. A chat / assistant panel is a **floating window that never blocks the page** (no dimmer, no
  focus trap; the page stays scrollable and clickable): `placement="screen"` (default), at the bottom right, opening from
  the bottom, clear of bottom bars and toasts; Escape inside closes it, and while it covers the screen so does Back
  (§4a **Back and overlays**). It is full screen on phones (below `sm`), lifted above the iOS keyboard. **One button out
  on a phone: ×** (below `md` minimising would do the same, so that button is not there). **Minimised** (from `md`): its
  title bar at the bottom right; a window narrowed below `md` while minimised shows a round float button with its `icon`
  instead (§14, "The main header action floats on phones"), the draft, scroll and streaming answer living on behind it.
  `placement="workspace"` docks it beside a
  tool's canvas instead. **Whose chat it is:** the app's chat is mounted once in the shell or root layout and stays
  everywhere; a page's chat is mounted by that page (or given `scope="/orders/"`) and leaves with the page, child routes
  keeping it. Resizable from `sm` by dragging or ←/→ on the edge (320–900px, double click = 380px, remembered per
  `widthKey`). The head is the `Drawer` head: back (a conversation of a chat with a history) or the optional `icon`,
  title, "new chat" (only without a history, once there is a message), minimise (from `md`), close. Mount it once and
  pass `shown={open}`: the draft, the scroll and a streaming answer live on, and a
  hidden chat is out of sight, of the tab order and of assistive tech; opened over a modal, it rises above it each
  time. Mounting it only while open also works for its own close button and Escape (they slide out before `onClose`),
  and loses the draft. `onClose` comes when the panel is out, or at once on the next press anywhere, so every "open the
  chat" button works during the slide-out.
- **Inside:** `ChatView` (skeleton while settings load, `setup` in place of the chat, e.g. an `EmptyState` "AI is not
  set up" + settings button) > `ChatList` + `ChatComposer`. Messages: `UserMessage` (right, neutral tint; `failed`
  dimmed), `AssistantMessage` (left behind `ChatAvatar`, actions such as `ChatCopyButton` once done), `ChatThinking`
  (label + three dots, before the first token), `ChatError` (status tint, optional retry). Empty conversation:
  `ChatIntro` + `ChatSuggestions` of `ChatSuggestion` rows (`href` = external link). `CHAT_ROW` / `CHAT_CHIP` for
  custom rows and chips.
- **Chat or mail.** A **chat** is short messages back and forth between people (a chat with a customer, a support chat,
  comments on a record): `MessageThread` > `ThreadMessage` (`own`, `author`, `time`, `status`, `onRetry`) with
  `ChatComposer sticky` after it, in the view's own scroller (the reader, the record), so a large title scrolls with the
  thread. **Email, a ticket written as a document and other long reading are not chats**: they take the mail recipe,
  never bubbles (`npx semi example list-reader`, the inbox):
  - **Read** (`ListReaderLayout` or `DetailOverlay`): the subject as the large title with sender and time under it
    (`meta`), then recipients, the text and its files (`Attachment` in an `ItemGroup`) in the body. It opens at the top.
    Several mails of one thread are blocks one after another, each with its own sender, recipients, time and files.
  - **Reply:** the header holds back, more and **"Trả lời"** (reply all and forward in ⋯). A reply, a forward and a new
    mail open the composer form (`Modal` or a page with `FormActions` "Gửi"; recipients `MultiCombobox freeEntry`),
    never a box under the text.
  - **Send:** close the composer and hold the send behind `toast.undo("Đã gửi thư", reopen, { onCommit: send })` (§14c).
- **Where a conversation stands** (`MessageThread` and `ChatList` alike, built in): it **opens at its newest message**
  (a `MessageThread` never past that message's start: a long one is read from its beginning);
  **after the user's own send it scrolls to that message**, wherever they were; someone else's (or a streaming answer)
  is followed only while they are at the end, else a "jump to latest" button. Never write scroll code for it.
- **State is on the message**, never a toast: `status="sending"`, `status="failed"` with `onRetry`, else `time`
  (`UserMessage`, `ThreadMessage`, `ChatItem.status` / `time` in `AIChat`, whose `onRetry` gets the message). A sent
  message needs no word at all.
- **Typing never scrolls the content.** A scroller that holds a stuck composer keeps no scroll padding at its end, and
  the growing field is measured without collapsing.
- **The composer is every chat's reply box.** `ChatComposer` is one box with the field and, inside it, send (stop while
  `busy`): for the AI chat and for a chat with a person (a customer chat, a support chat, comments), so an app never
  builds the box itself. Email is written in the composer form ("Chat or mail" above). `emptyAction` (`ChatComposerAction`: "Soạn giúp") takes send's place while the field is empty and typing swaps
  send back in; `triggers` (`HintTrigger`, as `HintTextarea`) give "/" snippets and "@" mentions, the list above the box
  (say the trigger in `placeholder`); `sticky` makes it the reply box at the bottom of a reader, record or page, clear of
  the tab bar and the home indicator. `AIChat` takes `emptyAction` and `triggers` too.
- **The keyboard on a phone (below `md`).** iOS and Android lay the keyboard over the page and Safari pans the whole
  screen to show a covered field. So while a composer's field is focused, the screen that holds it (the AppShell, a
  record, the full-screen chat, a `Modal`, which does so for any field in it) is as tall as what stays visible
  (`visualViewport`): **only the composer rises, the header stays, the content scrolls**, and the tab bar is under the
  keyboard. A page that scrolls the document lifts a `sticky` composer instead. **Opening the keyboard never makes the
  screen jump:** the header stays where it is and only the bottom rises, once (on an iPhone Safari's own pan on focus is
  prevented, for every focus: also a tap from one field to the next with the keyboard up, which panned the document by
  up to 300px and moved the screen with it). **A blur never lets the screen go:** it keeps the keyboard's height across
  the blur and the next focus (the next field, a tap after "Done" while the keyboard still hides) and is released only
  when `visualViewport` says the keyboard left (or 800 ms after a blur that nothing follows), so the bottom never drops
  and rises again. Built in (`src/keyboardScreen.ts`,
  `[data-semi-kb-screen]`): write no `visualViewport` code, `interactive-widget` or `position: fixed` of your own.
- **Agent parts (`Agent.tsx`, `Terminal.tsx`):** what an agent does, in the order it happened, inside the same
  `ChatList`. `Reasoning` (open while it streams, folds to "Đã suy luận trong N giây"), `ToolCall` (name in words +
  status badge: pending / running / done / error / awaiting; opens to the input and output as JSON), `TaskList` (the
  plan: step marks + "2/5 bước"; the running step is `aria-current`), `ActionConfirmation` (human in the loop: every
  outward-facing, paid or irreversible action waits for Cho phép / Từ chối, and the outcome stays in the log; `danger`
  for what cannot be undone; stricter than the two levels for a person's own actions (§14c): an agent's such action is
  never left to its own risk judgment), `Terminal` (command + streamed output, follows the end unless scrolled up, exit code),
  `FileTree` (keyboard tree with A / M / D change marks), `Sources` + `Citation` (numbered links that match),
  `ContextMeter` (context window ring in the composer `toolbar`; amber from 80%, red from 95%). Details stay behind
  disclosures and are never live regions: only the answer is announced. Example to copy: the *Agent workspace* block (`semi add agent-run`).
- **Behaviour built in, do not re-implement:** Enter sends, Shift+Enter breaks the line, Enter while an input method
  composes (Telex / VNI) does not send; the field grows to 45% of the screen; focus returns to it after a typed
  question is answered; streamed tokens are not read out one by one, the finished answer is announced once (`role="log"` + a polite
  status).

## 15. Icons & Semantic Registry

`<Icon name="…" />` from `Icon.tsx` (new Lucide-style 24×24 paths go into `ICONS` in the semi repo). Follow the
**Semantic Icon Guide** in `docs/ICONS.md`: every icon has an explicit purpose, do's & don'ts, and canonical action mapping
(e.g. `trash` for delete, `close` for dialog dismiss, `refresh` for sync, `sliders` for process parameters, `user` for profile, `filter` for search filters).

Round caps and joins. **Outline by default**, beside text, in lists and toolbars. **Every icon has a filled variant**
(`<Icon filled>`, `src/iconFilled.ts`, shown on `/icons/`); which icon marks a state (selected, on, a status, the current
tab) is the project's choice: pick one convention and keep it. Semi's own status marks (`Alert`, a status tone) are
filled. A new name in `ICONS` comes with its twin (a test enforces it), in the 24 box, as large as the outline with its
stroke, legible at 16px. **The stroke follows the text beside it**: the role's own under a text size (TOKENS.md), 2 without one, thicker
beside semibold and bold text. Never write `strokeWidth` (`thick-stroke`). **Y3: an icon beside a label is centred on the label's line** (`flex items-center` on a one-line label; `items-start` and a `mt-*` nudge only for a label of several lines, to its first line). Never join two Tailwind alignment classes that compete (`cn(ROW, "items-center")` where `ROW` has `items-start`): `cn` only joins, the one later in the stylesheet wins, not the later in the string, so a shared row class holds no `items-*` / `justify-*` / `flex-col` and each row sets its own. One size, one stroke and optical alignment in
one list. Size by role (1.5.0+): `<Icon size="xs|sm|md|md-control|lg|xl">`
(a tag or check · chevron, close, in-field, meta · beside `text-ui` · beside `text-control` · icon-only bar button, tab bar ·
empty state); an icon-only action in the content (a card's `⋯`, a message's copy) is `md`, not `lg`. Under `legacy` that is 12 / 14 / 16 / 16 / 20 / 24px; under a text size (nothing set included, 1.6.0+) box and stroke follow the text
(TOKENS.md, "Icon sizes"). A `w-*` / `h-*` / `size-*` class or `strokeWidth` wins; `w-4 h-4` without either. No emoji or unicode pictograms (✕ ✓ ✗ ⚠) in UI
text, toasts or buttons: use `<Icon name="close" />`, `check`, etc. An app-only icon (a product logo) lives in the app
and is listed in `semi-lint.json` → `skip.inline-svg-path`.

**Company logos** are not icons: `<Logo name="vcb" />` from `@semi/ui/logos` (banks, merchant brands, tech products;
[`LOGOS.md`](LOGOS.md)). Find the id (`npx semi logos search`, MCP `semi_logo`), then `npx semi logos add <id…>`. Keep the
name in text beside it; never draw, recolour or hotlink a logo, and a company outside the set is shown as text.

**A thing with a known mark shows the mark** (a sales channel, a payment method, a bank, an e-wallet; C-123): in a row, a
cell, a card's sub line or a dashboard panel, never its name as text and never several names joined in a line. The name
stays accessible: `<Logo name="shopee" size="xs" title="Shopee" />` (`xs` sits in a line of text), or `title` left out
where the name is written beside it (a picker option, a filter, the record's own row). No mark in the set: a semantic
`Icon` with `title` where one says it (a website: `globe`), else the name.

## 16. Shared building blocks (`@semi/ui`)

| Import | Exports |
|---|---|
| `@semi/ui` → `AppShell.tsx`, `RouteHeader.tsx`, `RouteHeaderBanner.tsx`, `LargeTitleScope.tsx`, `MobileTabBar.tsx` | `AppShell` (1.0 frame: nav panel with main action, groups, pinned, the strip of the account, the assistant, search and tools at its bottom; 224px or the 72px rail, any empty area toggles it; RouteHeader; content card; phone drawer; nav shortcuts), `useAppShell` (sub-items shown, rail, shortcuts), `navShortcutKeys`, `RouteHeader` (three slots: crumbs or `left`, middle, actions + account or `right`; inside `AppShell` the app-wide actions and the account are drawn in the nav's strip from `md`), `RouteHeaderBanner` (the centre slot's announcement, `localBannerStore`, types `RouteHeaderBannerProps`, `RouteHeaderBannerStore`), `AccountMenu` (the account avatar menu), `useRecordCrumb` (a detail page names its record), `LargeTitleScope` (a frame of your own whose `RouteHeader` takes a large title, §4a), `MobileTabBar`, `TAB_BAR_PAD` (opt-in `mobileNav="tabs"`) (§4) |
| `MegaMenu.tsx`, `MinimalHeader.tsx`, `TextTabs.tsx`, `PillTabs.tsx`, `SegmentedControl.tsx`, `useTabParam.ts` | `MegaMenu` (flyout of category columns, `text-overline` headers, New badges, See all), `MinimalHeader` (optional short title left, one link + one primary right; under `AppShell` no Breadcrumb: the route header has the trail), `TextTabs` (big display tabs for 2–4 top-level views, brand underline, `href`, `onBeforeChange`, `activation`), `PillTabs` (default section tabs for 5+ sections or sections with icons, sliding `item-hover` pill, `tabpanel`, `href`, `onBeforeChange`, `activation`), `SegmentedControl` (2–5 filter values with counts, sliding soft pill, `radiogroup`), `useTabParam` (`?tab=` URL state without history spam per arrow key) (§4, §4h) |
| `Page.tsx`, `PageEnter.tsx`, `ListReader.tsx` | `Page` (shared 1.0 page anatomy and `work` / `reading` / `two-column` layouts + vertical rhythm + `enter`, `false` = never), `PageEnter` (`display: contents` wrapper of the page change animation: the page content as one group and the title words that changed, for a tab, nav or SubNav switch only; off until the person turns it on in the shell's settings, `<PageEnter defaultOn>` / `<PageEnter disabled>` once in the layout), `SubNav` (240px sub-nav card, a 64px icon rail when collapsed, with `text-nav-label` groups and h32 items), `PageSection` (20/500 heading + 16px content gap), `PageGrid` (8px `@container` grid), `ListReaderLayout` (two independent scrollers on `fixed` mode, `?open=`, `useRecordCrumb`, phone swap, `hideList` 1.5.0+), type `PaneHideOptions` (`hideList`: a pane people can hide; `Page hideSubNav` tunes the SubNav's rail), `ReaderHeader` (sticky one-row reader header: wrapping title left, `[•••]` + one main action right) (§4a, §4g) |
| `PageTitle.tsx`, `SubpageToolbar.tsx` | `PageTitle` (22/500 UI sans on the action row, plain text takes two lines then a toggle; `variant="reading"` 44/500 display title for one-column reading pages; `largeTitle` / `barTitle`: large on touch, collapsing into the route header), `SubpageToolbar` (`STICKY_TOOLBAR` + icon-only CTA + search + refresh; phone layout with `filters` / `collapseFilters` / `secondaryActions`), `ToolbarFilters` (§4a) |
| `SearchPill.tsx`, `FilterChipRow.tsx`, `oneRowBar.ts`, `ViewSwitch.tsx`, `FilterPanel.tsx`, `FilterSheet.tsx`, `OptionSheet.tsx`, `CheckRow.tsx`, `matchText.tsx`, `historyLayer.ts`, `historyLayerCore.ts`, `filterParams.ts`, `urlState.ts` | `StickyContextBar` (sticky search + filter bar, native `position: sticky` in the page's scroller, `data-stuck` / `data-searching`, `--semi-sticky-head`), `BarActions` + `BarAction` (pinned actions outside the pill: one round button, or one round `•••` menu), `SearchPill` (wide pill search, debounce, `/`, `trailing`, `config` the phone's round filters-and-sort button, `actions` the slot of BarActions), `SortDef`, `FilterChipRow` (one-line chips, fade + chevron overflow, Xoá lọc, leading views, trailing `sort` + `selection` in-place bulk bar + `ViewSwitch`), `useListSelection` (selection state hook), `BulkAction`, `ListSelection`, `FilterChip`, `FilterOptions`, `useFilterParams` (URL filter + `?sort=key.dir` state, `legacy` rewrite, `patch`, Back / Forward), `FilterParamsOptions`, `FilterParamsSortOptions`, `LegacyParamsMap`, `replaceFilters`, `writeSearch`, `ViewSwitch` (list ↔ grid, density), `PhoneFilterBar` (views · Bộ lọc · sort / in-place selection bar; a page without a `SearchPill`), `FilterPanel` (full-screen / side-sheet filters; `search` slot, `history`), `FilterSheet` (the phone bottom sheet: a row per group and the sort), `OptionSheet` + `SheetOption` (check rows, search above 5), `CheckRow`, `MatchText` / `matchRange`; URL helpers `readFilters`, `readFilterValues`, `writeFilters`, `clearFilters`, `activeFilterCount`, `toQueryString`, `readSort`, `writeSort`, `parseSort`, `formatSort`, `SORT_PARAM`, types `FilterSpec`, `FilterDef`, `FilterOption`, `FilterValues` (§4, §4d, §4e) |
| `SplitButton.tsx`, `CardActions.tsx`, `DetailOverlay.tsx` | `SplitButton` (main action + ▾ `Menu` of its variants, one button on phones, G1), `CardActions` (hover / focus icon actions + ⋯ on cards, ⋯ only on touch), `DetailOverlay` (record over its list: ‹ › with n / N, side panel, scroll kept), `useDetailParam` (`?open=` in the URL, Back closes), `openDetail` (open one from anywhere on the route), types `CardAction`, `DetailParamState` (§4, §9) |
| `WorkspaceLayout.tsx`, `GuidedEmptyState.tsx`, `FeatureIntro.tsx`, `HintTextarea.tsx` | `WorkspaceLayout` (page type workspace: control panel + sticky main action, result), `WorkspaceHeader` (back + tool name, tabs), `WorkspaceSection` (`text-overline` label + counter), `Stepper` (− value +, spinbutton), `GuidedEmptyState` (EmptyState variant guided: step carousel or numbered steps, starting points), `FeatureIntro` (once-per-user feature dialog, `localIntroStore`), `HintTextarea` (@ / `/` hints and suggestions), types `GuideStep`, `GuideTemplate`, `GuideTemplateGroup`, `FeatureIntroSlide`, `FeatureIntroStore`, `HintToken`, `HintTrigger` (§4, §9b, §13, §14) |
| `StepIndicator.tsx` | `StepIndicator` (where the user is in an ordered 3–8 step flow, #339: `<nav aria-label><ol>`, `items` `{ id, label, disabled?, skipped? }`, `value` the current id, state from position: before it done (check marker, "đã xong" for screen readers), after it upcoming; `onChange` makes done and upcoming steps buttons and is never called for the current one, which stays a focusable `aria-current="step"` button; omit it for read-only (0 tab stops); `disabled` = not reachable (a done + `disabled` one is a finished step that cannot be reopened); `skipped` is a string shown as visible caption and said once as "bỏ qua: …", never a tab stop; one line that wraps from `sm`, below `sm` "Bước n / N · label" with a hairline `Progress` and no reopening; no `href` in 1.x; not `Stepper`, not `GuidedEmptyState`, not `Progress`) |
| `SectionHeader.tsx`, `MediaCard.tsx` | `SectionHeader` (discovery / gallery section head: 20 / 500 title, description, `actions`, ‹ › `pager` of subtle icon Buttons over a rail or handlers; types `SectionHeaderProps`, `SectionHeaderPager`, `SectionHeaderPagerHandlers`, `SectionHeaderPagerTarget`), `MediaCard` (16:9 media card, caption + overline meta, optional `topLeft` / `bottomRight` slots, one link or button, hover scale; type `MediaCardProps`) (§8) |
| `KpiCard.tsx`, `Modal.tsx` | `KpiCard` (metric card in the brand's figure font, neutral icon, `featured` for the screen's main number, `action` for one control that opens the figure, `chart` for a `Sparkline`, pulsing `loading`), `Modal` (shared portal dialog with `MODAL_HEAD` + `MODAL_FOOT`) (§13, §14) |
| `DescriptionList.tsx` | `DescriptionList` (`label` = `aria-label`, `labelWidth` sm 9rem / md 12rem / lg 14rem, `card`), `DescriptionItem` (`term`, value, `numeric`): a record's read-only label / value pairs as a real `<dl>`; stacks by the list's own width (container query), empty value "—" (§17) |
| `Icon.tsx` | `Icon`, `ICONS`, `IconName`, `IconTile`, `TILE_TONES`, `TONE_TEXT`, `TileTone` |
| `AppHeader.tsx` | `AppHeader` (stand-alone app top bar, §4b) |
| `PageActions.tsx` | `PageActions` (a tab's header buttons), `PageActionsSlot` + `PageActionsProvider` |
| `Skeleton.tsx` | `Skeleton`, `SkeletonCard`, `SkeletonGrid`, `SkeletonRows`, `SkeletonList`, `SkeletonTable`, `SkeletonDetail` (shaped: list rows, table rows, a record), `PageSkeleton` (`shape` cards / list / detail / workspace), `Loading`, `BootLoader` (boot / session gate only) (§13b) |
| `FormActions.tsx`, `useUnsavedGuard.ts`, `formValidation.tsx`, `fieldKinds.ts` | `FormActions` (Huỷ + Lưu / Tạo, sticky on a page, `placement="modal"` footer), `useUnsavedGuard` (reload, tab close, link, back), `useFormValidation` + `FormErrorSummary` (blur, then change; Alert summary), `FIELD_KINDS` / `FieldKind` (§9b) |
| `Feedback.tsx`, `States.tsx` | `Alert`, `Progress`, `Avatar` (`size` sm 24 · md 32 · lg 40 · xl 64 · 2xl 96, `initials={1 \| 2}`, `tone="auto \| neutral"`), `LetterAvatar` (one-letter avatar on a name colour, `vi` locale), `EmptyState` (`variant` first-use / no-results, `onClearFilters`), `ErrorState`, `NotFound`, `Forbidden` (§13, §13c) |
| `FileDrop.tsx` | `FileDrop`, `DropZone` (compact FileDrop for a workspace panel), `DropZoneProps`, `FileDropItem`, `FileRejection`, `matchesAccept`, `formatFileSize`, `classifyFiles`, `FileRejectReason` (§13b uploads: `FileDrop` + `Progress`) |
| `confirmDialog.tsx` | `confirmDialog()`, `confirmDelete()`, `ConfirmHost`, `ConfirmOptions`, `ConfirmDeleteOptions` (§14, §14c) |
| `TaskHost.tsx` | `startTask()`, `TaskHost`, `TaskOptions`, `TaskHandle` (blocking task overlay, §13b) |
| `ThemeProvider.tsx` | `ThemeProvider`, `useTheme`, `ThemeToggle`, `ThemeSwitcher` (segmented, or `variant="menu"`), `useThemeUtility` (§2) |
| `Markdown.tsx` | `Markdown` (AI answers) |
| `chatHistory.ts` | `useChatHistory`, `ChatHistory` (`remove`), `ChatConversation`, `ChatStore` (`remove`), `ChatItem.at` (§14b History list) |
| `Chat.tsx` | `AIChat`, `ChatPanel`, `ChatView`, `ChatList`, `ChatComposer`, `UserMessage`, `AssistantMessage`, `ChatAnswer`, `ChatError`, `ChatThinking`, `ChatIntro`, `ChatSuggestion(s)`, `ChatAvatar`, `ChatCopyButton`, `ChatModelPicker`, `CHAT_ROW`, `CHAT_CHIP`, `CHAT_PICK_CHIP`, `ChatItem`, `ChatComposerAction` (§14b) |
| `MessageThread.tsx` | `MessageThread`, `ThreadMessage`, `MessageStatus`: a chat between people in the scroller around it (not email); opens at the newest message, never past its start, follows the user's own send, "jump to latest" otherwise; each message says sending / failed + retry / its time (§14b) |
| `ExternalLink.tsx` | `ExternalLink` |
| `Chip.tsx` | on-off chips (`Chip`, `CHIP_BASE`, `CHIP_CHECK`, `chipClass`, `chipIconClass`, `TAG`, `TONE_DOT`) |
| `SearchInput`, `CustomSelect`, `CustomCombobox`, `MultiCombobox`, `OptionCards`, `DatePicker`, `Pagination` (with `LoadMore` and `usePagedList`: chunks on a touch device and below `md`; `paging`, `loadMore`) | toolbar and form inputs (`CustomCombobox` & `MultiCombobox`: diacritic-aware, IME-safe search + `group` headings; `OptionCards`: selectable radio-group cards with neutral `item-selected` fill, 8px grid gap, a check on the chosen one below `md`; phone pickers: §9b) |
| `NumberInput` (+ `NumPadPopup`, `useTouchDevice`) | every number field (app numpad on a touch device: the primary pointer is coarse; `useCoarsePointer` is its old name) |
| `ColorInput` (+ `normalizeHex`, `hexToHsl`, `hslToHex`) | a colour the user owns as data (label, template text, filament, LED, chart series): swatch + hex field, themed picker with preset swatches and Hue / Saturation / Lightness sliders (no gradient area, C-022); the colour is set through `--semi-swatch`, so the app writes no `style` |
| `SidePanel`, `SidePanelToggle`, `RefreshButton` | tool-app left panel, icon-only reload action |
| Hooks (`Field.tsx`, `a11y.ts`, `floating.ts`) | `useField` (a custom control reads its `Field`: id, `aria-describedby`, invalid), `useDialog` (focus trap + scroll lock + Escape + Back for a modal-like surface; `history: false` adds no history entry; built on `useFocusTrap` and `useScrollLock`; `modal: false`, 1.5.0+, leaves the page usable: no trap, no lock, Escape only from inside), `focusFirstField(root)` (focuses the first field only on `(hover: hover) and (pointer: fine)` unless focus already sits in a field; `Modal` and `Drawer` run it on open by default, `autoFocusFirstField={false}` opts out), `useBackdropClose` (a backdrop that wraps its panel closes only on a click that starts and ends on it), `useAnchoredPosition` (fixed menu / tooltip next to its trigger, flips above, never clipped), `closedByBrowser()` (true for 400 ms after a Back the browser already animated: an overlay with an exit animation of its own skips it, §4a), `useTouchDevice()` (the one definition of a touch device: the primary pointer is coarse; `isTouchDevice()` outside React, `touch:` / `not-touch:` in a class; `useCoarsePointer` is the deprecated old name, now the same), `useTheme` |
| `@semi/ui/styles` → `surfaces.ts` | `SHELL_*`, `CARD`, `CARD_ROW`, `PRESSABLE` (an app's own clickable tile or row on a link: hover fill, the same fill pressed, focus ring, no shrink; §4g), `CARD_HOVER`, `CARD_BORDERED`, `CARD_BORDERED_HOVER`, `CARD_ACTIVE`, `HERO`, `TILE`, `SECTION_*`, `COUNT_PILL`, `EMPTY`, `ICON_BTN` / `ICON_BTN_DANGER`, `STATUS_PILL`, `STATUS_DOT`, `STICKY_TOOLBAR`, `MODAL_*`, `FIELD_LABEL`, `FIELD_INPUT`, `FIELD_TEXTAREA`, `FORM_PAGE`, `FORM_ACTIONS`, `FORM_ACTIONS_STICKY` |
| `buttons.ts` | `BTN_PRIMARY`, `BTN_SECONDARY`, `BTN_OUTLINE`, `BTN_DANGER`, `BTN_DANGER_SUBTLE`, `BTN_ICON`, `BTN_LG`, `BTN_PILL`, `MODAL_BTN_*` (incl. `MODAL_BTN_OUTLINE`, `MODAL_BTN_DANGER_SUBTLE`) |
| `appChrome.ts` | `HEADER_ICON_*`, `headerPrimary`, `HEADER_PILL`, `VIEWPORT_*` |

Components are client components (`"use client"`), shipped as TypeScript source: the app adds
`transpilePackages: ["@semi/ui"]` to `next.config.*` and `@source` lines for `src` and `styles` to its CSS (README).

A component used by **two or more Semi apps** belongs here; open a change in the semi repo instead of copying it.

## Form fields

Wrap every control in `<Field label hint error required kind>` (`kind` sets the phone keyboard and autofill, §9b): it renders the label (`FIELD_LABEL`), links the hint / error
with `aria-describedby`, sets `aria-invalid` and announces the error (`role="alert"`). `Input`, `Textarea`,
`NumberInput`, `ColorInput`, `CustomSelect` (`variant="field"`) and `CustomCombobox` read the Field automatically:

```tsx
<Field label="Tên máy in" hint="Hiện trên thẻ." error={errors.name} required>
  <Input value={name} onChange={(e) => setName(e.target.value)} icon="printer" />
</Field>
```

Input surface: `FIELD_INPUT` (quiet 1.0 field: `bg-field border border-field-line rounded-control px-3 h-field text-ui max-sm:text-input`; on focus `border-field-line-focus bg-field-focus`, no glow ring; on keyboard focus `:focus-visible` a 2px `outline-focus` outline shared with buttons); invalid adds `border-danger-fg` (`danger-border` is too faint for an input's edge). Never `outline-none` without a visible focus indicator. Choices: `Checkbox` (with `indeterminate`), `Switch` (settings that apply at once), `RadioGroup` (2–5 exclusive
options; more → `CustomSelect`; it reads its `Field`: label, hint, error, `required`; without one pass `hint` / `error`, #233), `OptionCards` (selectable radio-group cards with neutral `item-selected`, 8px gap), `MultiCombobox` (searchable multi-select with removable chips and option groups; `single`: strict searchable single pick, a field-styled button with chevron; `freeEntry`: typed values as chips in a field, `validate`). A `Switch` or `Checkbox` without a visible `label` (on a card whose title names it, a
table row) gets `aria-labelledby` (the title's id) or `aria-label`; `label` wins, and in development an unnamed one logs
a warning. Both get `HIT_AREA`: a 24 × 24 px click area (44 × 44 px on touch screens) from a pseudo-element, so the
visible size (`size="sm" | "md"`) and the layout stay the same.

## 17. Primitives (`@semi/ui`)

| Need | Use |
|---|---|
| Any action | `Button` (`variant` subtle (default) / surface / inverse / outline / ghost / primary / brand and secondary (opt-in) / danger, `size` xs / sm / md / modal, `badge` (attention count: after the text of a button with text, else the corner), `icon`, `iconOnly` + `aria-label`, `shape="round"` for a round icon button, `loading`); `Spinner` only inside a button or field running its own action, never for a page) |
| Where the user is in an ordered multi-step flow (checkout, onboarding, pairing, import; done / current / upcoming / skipped steps) | `StepIndicator` (§16; `Stepper` is a − value + control) |
| Overflow actions of a row / card / page | `Menu` (icon-only "more" trigger or your own; `danger` items always last; `group`, `description`, `leading`, `meta`, `checked`, `loading`, `href`, `hidden`; a bottom sheet below `sm`) (§9 G2, G4, G5) |
| Other ways to start the main action | `SplitButton` (Thêm khách hàng \| ▾ Nhập từ file) (§9 G1) |
| Quick actions on a card or media tile | `CardActions` (inside a `group relative` card; `label` names the item) |
| Open a record from a list and step through it | `DetailOverlay` + `useDetailParam` (§4) |
| A chat between people: short messages back and forth (customer chat, support chat, comments) | `MessageThread` + `ThreadMessage`, `ChatComposer sticky` under it (§14b) |
| Email or another long message to read and answer | the mail recipe (§14b, "Chat or mail"): `ReaderHeader` / `DetailOverlay` with "Trả lời", `Attachment`, the composer form, `toast.undo` |
| A record's read-only attributes (label / value pairs) | `DescriptionList` + `DescriptionItem` (1.11.0+; `label` required, `labelWidth` `sm` / `md` / `lg` = 9 / 12 / 14rem, one per page; `card={false}` inside a panel that is already a card, e.g. `DetailOverlay`'s 360px column). Real `<dl>` / `<dt>` / `<dd>`; the term sits above the value until the list's own width is label + 16rem (a container query, not the viewport, so a side column stacks too); values wrap (`break-words`); an empty value (`null`, `undefined`, `false`, `""`; `0` is a value) shows an `aria-hidden` "—" and the `emptyValue` locale string for screen readers; `numeric` = `tabular-nums`. Not `Item` (an interactive row), `KpiCard` (one number), `Field` (editable). Put it in a block with a width, never a `w-fit` flex child (`@container` = inline-size containment). No `SkeletonDetail` pairing: its skeleton has the label above the value and would jump |
| Hint for an icon-only control | `Tooltip` (never essential text: touch screens do not show it) |
| Feedback after an action whose result is not on screen (§14c) | `toast.success|error|warning|info(title)`, `toast.undo(title, restore)`, `toast.promise(p, { loading, success, error })` (§14c) + `<ToastHost />` in the layout (`label` when a page section is also called "Thông báo"). Dangerous: `confirmDelete({ name })` first, then undo |
| A job the user must wait for | `startTask({ label, onCancel, timer })` + `<TaskHost />` in the layout |
| Something waits for the user (unread, to approve); a new item | `CountBadge` (brand fill, 99+; `tone="neutral"` for a plain count) or Button `badge`; `NewTag` ("Mới": neutral grey, the strong text) |
| Persistent message in a page | `Alert` (tone, title, action, `onDismiss`) |
| Save / Cancel under a form; losing typed work; field errors | `FormActions`, `useUnsavedGuard`, `useFormValidation` + `FormErrorSummary` (§9b) |
| Secondary task beside the page | `Drawer` (right / left / bottom / top sheet; `detents` on a bottom sheet for phones, 1.5.0+, §14) |
| Sections of one page (5+, or with icons); 2–5 filter values with counts; 2–4 top-level views; sections of one record | `PillTabs` (5+ sections / icons) · `SegmentedControl` (2–5 filter values with counts) · big `TextTabs` (2–4 top-level views as the page heading, display face + brand underline) · `Tabs` (underline, sections of one record inside a card) · `useTabParam` (`?tab=` in the URL) (§4h) |
| Top row of a detail / settings page | `MinimalHeader` (under `AppShell` no `left`, the route header has the trail; one link + one primary right) |
| Title row of a list page (title + create action + refresh) | `PageTitle actions` above the `StickyContextBar` (block `list-page`) |
| Many destinations of one area in a few groups | `MegaMenu` (AppShell item `mega`, or its own trigger) |
| Compared rows | `Table` + `THead` / `TBody` / `TR` / `TH` / `TD numeric`; no borders and no head fill, rows tint alternately (neither shade equals the surface); a two-line cell is `CellStack` (title + one secondary line); cells stay on one line and the table scrolls sideways on phones (`TD wrap` for a long-text column); entity overviews stay Bento `Card`s |
| Progress / quota | `Progress` (determinate or indeterminate) |
| Choose or drop files, per-file upload progress | `FileDrop` (controlled `items`; `onAdd` accepted files, `onReject` (type, size, directory, duplicate, multiple), `onRemove`, `onRetry`; `accept`, `maxSize`; inside `Field`). Never a native `<input type="file">` |
| People | `Avatar` (photo or 1–2 initials on a stable tone), `LetterAvatar` (one letter upper-cased with `vi` locale, `?` when empty, a colour picked from the name); `size="xl" \| "2xl"` (64 / 96px) for a profile header, their initials sized from the circle |
| Nothing to show yet | `EmptyState` (icon, one line, action) |
| Related buttons as one control | `ButtonGroup` (‹ Hôm nay ›, zoom, view mode: G3); a main action with variants → `SplitButton` |
| Pressed state / icon option sets | `Toggle` (one, `aria-pressed`); `ToggleGroup` (`type` single = radio group, multiple = toolbar). Text filter sets use `SegmentedControl` |
| A bar of many tools (editor formatting, a tool strip) | `Toolbar` (WAI-ARIA toolbar: one Tab stop, ←/→ or ↑/↓ with `orientation="vertical"`, Home / End, `loop`, `wrap`, `size` sm / md) with `ToolbarButton` (`icon` + `label`, `pressed` → `aria-pressed` and `bg-item-selected`, `disabled` → `aria-disabled`, still focusable, `preserveFocus` for editors), `ToolbarItem` (any Semi control: `CustomSelect`, a `Menu` trigger, in horizontal bars only since ↑/↓ open them; a text field keeps ←/→), `ToolbarGroup` (`role="group"`), `ToolbarSeparator`. No surface of its own. A few joined buttons stay a `ButtonGroup` |
| Fixed parts around an input | `InputGroup` (`start` / `end`: prefix, unit, small button) |
| A number by dragging | `Slider` (one thumb, or `range` for min–max; `format` for units) |
| Pick a day / a range on the page | `Calendar` (`mode` single / range); a date field → `DatePicker` (uses Calendar). The month heading opens a year grid (12 years, ‹ › by 12) then a month grid, so a date years away is a few taps; `defaultMonth` ("YYYY-MM") is where it opens with no value (a birthday: 20 years back) |
| A colour that is content (label, template text, LED) | `ColorInput` (`swatches` for the app's presets, kept in one file with a `literal-colour-value` skip, reason "data colours"); status colours → `Chip` / `Badge` tones, never a colour picker for the UI's own theme |
| Where the page sits | `Breadcrumb` (collapses the middle into "…" past `maxItems`) |
| Hide / show sections | `Collapsible` (one), `Accordion` (list; `type` single / multiple) |
| Small interactive panel under a trigger | `Popover` (non-modal dialog; a press or focus in a Menu, select list or Modal opened from inside it keeps it open); a hover preview of a link → `HoverCard` |
| Actions at the pointer | `ContextMenu` (right-click, long-press, Menu key); the same actions must exist in a visible `Menu` |
| Jump / run anything from the keyboard | `CommandPalette` once in the root layout (⌘K, pages add items with `useRegisterCommands`, `openCommandPalette()`); `CommandDialog` + `useHotkey` for a palette of your own, `Command` inline; matching ignores Vietnamese marks |
| Sort / filter / select / page rows | `DataTable` (`columns`, `search`, `selected` / `bulkActions` show the checkboxes, on a touch device after a long press; `pageSize`, `loading`). Many columns (a tablet beside the rail, a split view): give the less important ones `priority` 1–3; they fold into the first column's second line (meta size, each fact its column's `icon` + value, the header read to screen readers) when the table's **own box** is too narrow (3 first; the first column and columns without a priority never fold). The sorted column never folds (its header is the sort control). Folding is measured after hydration, so such a table may shift once on first load. What still does not fit scrolls sideways with a 2px strong line (outline-line) on each edge that has columns past it and the scroll box focusable; `stickyFirstColumn` keeps the names in place. A row with no figures yet shows one message over those columns with the column's `colSpan(row)` (#237): the same columns whatever is folded, on those of them still shown, on the folded line when none is; a covered column shows nothing of its own. With `stickyFirstColumn` a first cell over several columns wraps and never widens its columns. A new search, sort or page size starts at page 1; when rows go away and no longer reach the current page, the last page that has some shows. The order it shows is `sortRows(searchRows(rows, columns, search), columns, sort)` (pure, also for a DetailOverlay's ‹ ›) |
| Fixed-height scrolling list | `ScrollArea` (edge lines, optional thin scrollbar, keyboard focusable) |
| Show that your own scroller on `bg-panel` continues | `useScrollEdges(ref)` + `SCROLL_EDGE` (the scroll edge effect, §14; built into `Modal`, `Drawer`, `confirmDialog`) |
| Divider / key cap | `Separator` (horizontal, vertical, with a label); `Kbd` (`keys={["⌘", "K"]}`) |
| Charts | `BarChart` (grouped / `stacked`), `LineChart` (`area`), `DonutChart` (≤ 5 parts), `Sparkline` (trend in a KPI tile). Series colours are the fixed `chart-1…8` tokens in order, a 9th series folds into “Khác”; one y axis only; legend for 2+ series, keyboard tooltip and table view built in |
| One-time code / PIN | `InputOTP` (one real input, paste and SMS autofill work) |
| Slides in a row | `Carousel` (`perView`, scroll-snap, no auto-play) |
| Areas people resize | `ResizablePanels` (`direction`, `defaultSizes`, `storageKey`) |
| Media at a fixed ratio | `AspectRatio` (`ratio`, default 16 / 9) |
| A gallery or discovery section | `SectionHeader` (title, `actions` "Xem tất cả", ‹ › `pager`) over a grid or rail of `MediaCard` (§8) |
| Website top navigation | `NavigationMenu` (links + panels of described links; a sheet below md) |
| Commands of a desktop-style tool | `Menubar` (Tệp · Sửa · Xem; items like `Menu`) |
| Code to read or copy | `CodeBlock` (`title`, `language` for syntax colours, copy button) |
| A code a phone scans (VietQR, link) | `QRCode` (`value`, `label`, `errorCorrection`, `caption`, `copyValue`, `print` for receipts). Modules are always black on white with a 4-module quiet zone, in both themes: a documented exception, never recolour |
| Long-form text (articles, Markdown) | `Prose` |
| A file someone attached, to open or save | `Attachment` (`name`, `size`, `href`, `downloadHref` for another origin, `type`, `onOpen`, `onDownload`) in an `ItemGroup`; picking and uploading is `FileDrop` |
| List rows | `Item` (icon / media, title, description, meta, actions, `href`) in an `ItemGroup`. `aria-label` gives a row one clear name; a locked row is `aria-disabled` with `disabledReason` (stays reachable, does nothing, no hover, #241) |

The full inventory with props is generated into `components.json` (`npm run build:manifest`).

**Attachments** (`Attachment`, in an `ItemGroup`; C-123): a file that came with a mail, a message or a record is a row
with its **name underlined** as a link and its **size under it**. Pressing the name (or the row) downloads the file and,
for an image or a PDF, opens it in a new tab; the download button only downloads. A web page cannot open a saved file, so
other types (SVG too, which would run its own scripts) only download. A file on another origin needs `downloadHref`, a
URL answered with `Content-Disposition: attachment`: a browser ignores `download` there. Never hand-build this row.

## 17b. `data-semi`: component names in the DOM (#194)

Every exported component marks its root element with `data-semi="<ComponentName>"` (the idea of shadcn's `data-slot`); a significant part carries `<Component>.<Part>` (`ToastHost.Toast`). Floating layers carry the name of what they are: the bubble of `Tooltip` and the panel of `Menu` / `Popover` / `HoverCard` (they render in `document.body`, away from their trigger; `ContextMenu` and `Menubar` lists are `Menu` panels too). A component whose root is another Semi component passes its own name down (`SkeletonGrid` renders `<Loading data-semi="SkeletonGrid">`) through the internal `SemiName` prop (`src/a11y.ts`; API tables leave `data-*` props out), and `Menu` / `Popover` put a given `data-semi` on their trigger (`FilterChip`, `AccountMenu`). Context providers and `ThemeScript` render no element and carry none. On a component that spreads its other props onto the root (`Button`, `Card`, `ExternalLink`), a `data-semi` you pass replaces its own.

- **Use it for:** debugging (`document.querySelectorAll('[data-semi="Button"]')`), tests (`page.locator('[data-semi="Card"]')`) and the docs site's component inspector (docs/COMPONENT_DOCS.md).
- **Never style by it:** no `[data-semi=…]` selector, no `data-[semi=…]:` variant. `lint/test/data-semi.test.mjs` fails on one in `src/` or `styles/`, and on an exported component without its `data-semi`.
- **Stable:** the value is the exported name; it changes only when the component is renamed.
- **A new component:** put `data-semi="<Name>"` first on its root element (before a `{...rest}` spread, so a wrapping component's name wins).

## 18. Accessibility & UI strings

- Contrast: every text / background pair ≥ 4.5:1 (3:1 for ≥ 24px) in **both** themes; `npm run test:ui` checks every
  Storybook page in light and dark, plus axe (WCAG 2.2 AA), control boundaries ≥ 3:1 and focus in forced colours.
  One explicit owner exception (#147): inactive tabs of big `TextTabs` render `text-strong` at `opacity-20` (hover
  raises opacity, keyboard `:focus-visible` restores full opacity).
- Keyboard: every control is reachable and shows `FOCUS_RING` (`focus-visible` only); dialogs (`Modal`, `Drawer`,
  `confirmDialog`, `NumPadPopup`) trap focus, close on Escape and return focus to the opener (`useDialog`), in the
  commit that sets `open`, whether a click, a timer or a fetch set it (a `Drawer` with `nonModalAtMedium` at medium is the
  one that does not trap, §14); menus, tabs and comboboxes follow the WAI-ARIA keyboard patterns.
- Layers in a dialog: a select list, popover, menu, date picker or tooltip open inside a dialog gets Escape first
  (one Escape closes the layer, the next the dialog). A custom layer does the same by handling Escape in its own
  `onKeyDown` with `preventDefault()` (or `stopPropagation()`); the trap ignores a handled key. Layers portaled to
  `body` keep their own Tab handling; focus that leaves the dialog anywhere else is sent back.
- Triggers keep their own props: `Popover`, `HoverCard`, `Tooltip` and `Menu` add theirs to the trigger element
  without replacing its `ref` or handlers (the trigger's handler runs first; `preventDefault()` there skips ours).
- Boundaries and states (WCAG 1.4.11): checkboxes and radios keep `border-control-line` (≥ 3:1). Text-like fields
  (`Input`, `NumberInput`, `Textarea`, `HintTextarea`, `CustomSelect`, `CustomCombobox`, `MultiCombobox`, `DatePicker`, `ColorInput`,
  `SearchInput`, `SearchPill`, `Command`, `InputGroup`, `InputOTP`) use the 1.0 quiet field style (`bg-field`, 1px
  `border-field-line`, `rounded-control`; on focus `border-field-line-focus` + `bg-field-focus`, no glow ring). Their
  resting edge is below 3:1 by the owner's choice (C-007; 3:1 under increased contrast, next point), backed by a keyboard-only (`:focus-visible`) 2px
  `outline-focus` outline (≥ 3:1 in both themes, shared with buttons). The chosen segment of a segmented control
  (`Toggle`, theme switcher) uses `SEGMENT_ON`: its inset ring marks which one is on.
- Increase contrast (`prefers-contrast: more`, #245, 1.5.0+): the tokens follow the system setting in both themes, apps
  and components do nothing. Secondary text moves one tier up, hairlines, field borders (the quiet resting edge included)
  and other control borders reach 3:1 on every surface and item fill, the focus ring stays, brand fills do not change (TOKENS.md
  "Increase contrast"). Never draw a hairline or a grey as a hex (it would not follow), and write no `contrast-more:` variant for a Semi token.
  `tests/prefers-contrast.spec.ts` runs the audit and a border check on every docs page under it. The inactive
  `TextTabs` exception above stays under the setting.
- Dialog autofocus: `Modal` and `Drawer` focus their first field only on devices with a physical keyboard
  (`(hover: hover) and (pointer: fine)`), never when focus already sits in a field, and opt out with
  `autoFocusFirstField={false}`; touch phones keep the on-screen keyboard closed. Use `focusFirstField(root)` for the
  same rule after a tab change.
- Dialog focus target: a control marked `data-autofocus` is focused by the trap after it has recorded the opener, so
  closing returns focus to the opener, on every device: touch phones get the on-screen keyboard. Use it only on a field
  where typing is the point (the palette input: deliberate, a palette exists to type; C-068 covers filter fields only);
  leave other fields to `autoFocusFirstField`, or use the `SearchField` pattern (a wrapper `data-autofocus` on touch).
  Never use React's `autoFocus` inside a `Modal`, `Drawer` or palette (it runs before the trap and the opener is
  lost); `Command autoFocus` follows this itself (#342).
- Forced colours (Windows high contrast) drop box-shadow, so `base.css` draws a system-colour outline on
  `:focus-visible`; keep `base.css` imported, and never rely on a shadow alone to show focus.
- Names: icon-only controls carry `aria-label` (Button's type requires it); form controls get their label from `Field`.
- Target size (WCAG 2.5.8): every control is at least 24 × 24 px or keeps 24px from the next one. A control drawn
  smaller (a carousel dot, a slider thumb, a text button in a line, a 16px checkbox) takes `HIT_AREA`
  (`@semi/ui/styles`): a pseudo-element that grows the click area to 24px, 44px on a touch screen below 640px, while the
  visible size and layout stay; the control needs `relative` and no `::before` of its own.
- Touch targets (#186): below 640px every control has a tap area of at least 44 × 44px on a touch screen; **from 640px a
  touch screen looks and measures like the desktop** (1.12.0+: no 44px areas or touch sizes there; only field text stays
  16px, or iOS zooms in). Two shared helpers, nothing hand-made: `BTN_HIT` (`pointer-coarse` + `max-sm`, touch phones only,
  real growth; in `Button`, `BTN_ICON`, `HEADER_ICON_BTN`, `MODAL_CLOSE`) for a control in a dense row or above
  content, whose 44px pseudo-element would cover a neighbour (Pagination, ViewSwitch, GuidedEmptyState step nav,
  `SidePanelToggle`), and `HIT_AREA` (an invisible `::before`: 24px, 44px below 640px with a touch screen) for an isolated small control (Alert dismiss, MultiCombobox chip remove,
  SidePanel expand, CardActions ⋯, Calendar month nav). Never `HIT_AREA` on a row of small targets: Carousel dots sit in
  real buttons with no gap (24 × 24, `max-sm:any-pointer-coarse:size-11`), the dot drawn 6px inside. Inline chips (`Citation`)
  get their own area: 4px wider each side (half the 8px between two chips, `mx-1`, so it is at least 24px wide), 24px
  tall, 44px on touch phones, so adjacent chips never overlap. A chevron inside a field (`CustomCombobox`) becomes its
  own 44px column with matching input padding, so its area never reaches the text. Pagination shows first · current ·
  last on a touch phone, chosen after mount (one list; the server renders the full window). `tests/touch-targets.spec.ts`
  measures a sample of each at 390 × 844 (touch), taps near each edge of the 44px box with `elementFromPoint`, checks the
  Carousel dots on a touch tablet and with a mouse, and checks the drawn size at 1440.
- Rows of icon-only controls (`TOUCH_ROW`, `@semi/ui/styles`) need nothing from 640px since 1.12.0 (the 44px
  centre-to-centre spacing of 1.5.0 is gone with the touch sizes there); below 640px the controls are 44px themselves.
  `SubNav` group actions keep 24px between them where their area is 44px. `semi a11y` still warns `touch-spacing` where two
  areas overlap.
- Touch targets under a text size (#249; nothing set included from 1.6.0): every rule here applies below 640px (also a
  narrow desktop window), and the size is 44px in every density: each
  `pointer-coarse:max-sm:` class has a `semi-touch:` pair on `--semi-touch-target`, `h-control` / `h-field` are at least
  44px, and nav rows, sub-items, crumbs, menu and select options, calendar days and small icon buttons grow too. A `Table` /
  `DataTable` row is at least 44px there in compact density too (clickable or not, so loading rows match; #279); a cell's own `h-*` still
  wins (`tests/table-touch.spec.ts`). `data-text-size="legacy"`: as in v1.4.0 (`tests/text-size.spec.ts`).
- Touch targets, selection controls (#187): items of a dense row grow to 44px on a touch phone (`BTN_HIT`,
  `pointer-coarse` + `max-sm`, real size, so neighbours never share a tap point): `SegmentedControl` (the track
  grows to 52px), `PillTabs`, `Tabs`, `TextTabs` (44px tall, the word stays on the baseline), `ToggleGroup` /
  `Toggle`, `ThemeSwitcher` segments, `Menubar` menus, `FilterChipRow` chips and "Xoá lọc", `ChatModelPicker` chips,
  `Breadcrumb` links and "…", the `DataTable` sort buttons and select-all cell (the header row is 44px there, so a tap near any edge of select-all's
  44px area lands on it, #302), the
  `Stepper` − + (44 × 44, flush with its 44px track). Rows that scroll keep scrolling sideways on one row; a
  `ToggleGroup` is never wider than its container and scrolls inside its own track (labels never wrap; ←/→ keep the
  focused option in view), so an app needs no wrapper. A labelled
  `Checkbox`, `RadioGroup` option or `Switch` is one `<label>` row: a tap anywhere on it toggles, and on a touch
  phone it gets 12px above and below (at least 44px tall); a box or switch without a visible label keeps `HIT_AREA`.
  Inside a text size (dense, the default, and standard), below 640px (`semi-touch:`, a mouse there too), a `Checkbox` without a label takes 24 × 24px of the layout (4px around the 16px box, WCAG 2.5.8; the
  `DataTable` check column is 48px there, 40px elsewhere), so a list row with 10px above and below (`py-2.5`) is 44px
  from the next and the 44px areas of two select boxes never overlap. Known trade-off: a `py-2` list stays under 44px
  apart and still overlaps, so a list of select boxes keeps `py-2.5` or more; a 44px `Breadcrumb` link drops the `semi-marks` pair there, so it
  sits on the row of the "…" button (#294).
  `tests/touch-targets.spec.ts` covers
  one of each at 390 × 844 (touch), the dense rows (one row, no overlap, no page overflow), a tap on a label row, and
  the drawn sizes at 1440.
- Motion: animations respect `prefers-reduced-motion`.

**Measured in apps.** Semi's components pass the checks above in `test:ui`, but a screen made of them can still fail:
muted text on a tinted card, an icon button without a name, a field whose edge disappears on a grey panel, a
hand-made control with no ring. `npx semi a11y <url…>` (`lint/a11y.mjs`) checks the rendered page in dark and light at
1280px and 375px, and adds axe-core's serious WCAG 2.2 AA findings (`axe/<id>`) when the app has `axe-core`
installed. Without Playwright, `--snippet` prints an expression to evaluate with a browser tool (once per theme).
`/semi-check` runs it as phase 6; `test:ui` runs the same audit on every docs and brand book page.

| Rule | Fails when |
|---|---|
| `contrast` | Text is under 4.5:1 against the surface under it, translucent tints blended in (3:1 from 24px, or bold from 18.66px); disabled controls are exempt |
| `edge` | A field you type in or pick from (input, textarea, select, combobox) shows no edge, or an edge below 3:1 without a quiet edge (≥ 1.2:1, `border-field-line`) backed by a 2px ≥ 3:1 `:focus-visible` outline; a wrapper hugging the field (an input group, a composer) counts as its edge, and one marked `data-field-frame` however tall the rows under the field inside it (a `HintTextarea` hint row that wraps, #293); a border of 1px or more as written never counts as absent, also where the browser rounds it below 1px (110% zoom, a 125% display), and the 2px outline is judged before that rounding; an open combobox (a command palette) is told apart by its list |
| `name` | A button, link, field or ARIA control has no name (text, `aria-label`, `aria-labelledby`, a label, `title`), or only a placeholder |
| `focus-ring` | Focusing a control from the keyboard changes nothing on it, its three wrappers or its siblings (outline, shadow, border, fill, colour), compared with the control unfocused (the focus a dialog's trap already put on it is taken off first; a control that takes focus back on blur is reported as "could not be moved off", a control focus cannot land on while another element keeps it as "could not be moved onto"; the page behind an `aria-modal` dialog is left out) |
| `target-size` | A control is smaller than 24 × 24 px (its `::before` / `::after` hit area included) and a 24px circle on its centre touches another target or another small target's circle; links in a sentence are exempt |
| `touch-spacing` | Warning only (exit code unchanged), with a coarse pointer: two icon-only controls next to each other have hit areas that overlap, or, below 640px, are under 44px from centre to centre. Segments of one choice (`radiogroup`, `tablist`, `ViewSwitch`) are left out. `semi a11y` checks it at 375px and on an 820px touch tablet (in the first theme) and counts warnings apart from hits (`warnings` in `--json`; `hits` are the errors). Fix: a wider gap, or 44px controls below 640px |
| `img-alt` | An `<img>` has no `alt`, or a `role="img"` has no name |
| `lang` | `<html>` has no `lang` |
| `field-size` | At a viewport under 640px, an input, textarea or select you type in has text under 16px (iOS Safari zooms the page on focus and never zooms back); read-only and disabled fields are exempt. Fix: `FIELD_INPUT`, or `max-sm:text-input` |
| `zoom-lock` | The viewport meta has `user-scalable=no` or `maximum-scale` below 2 |

`data-a11y-skip="<reason>"` marks a specimen that breaks a rule on purpose (a contrast sample in a brand book); never
put it on an app screen to silence a hit.
- Strings: shared components never hard-code UI text; they read `useSemiLocale()` (Vietnamese default). Apps switch
  language with `<SemiLocaleProvider locale={en}>` or override single strings (`locale={{ close: "Thoát" }}`).

## 19. Product look & the generic AI look

Every AI-made app tends towards the same screen: sidebar, title, four equal KPI cards with a coloured icon each, a
table; a landing page with a hero and three feature cards ("Fast / Secure / Dedicated"). Semi screens avoid it in two
ways.

**The product's look.** Colour (the two brand fills), fonts and voice come from the brand; shape, title weight and the
font of big numbers are Semi's one look (`tokens.json` "shape"). Density, type scale and text size belong to each **product**, because one brand has a dense dashboard and a
roomy store: `data-density` / `data-type-scale` / `data-text-size` on `<html>` (or any wrapper; portaled overlays follow `<html>`), mirrored as `"density"` /
`"typeScale"` / `"textSize"` in `semi-lint.json`; all three are picked in `/semi-new-app` by the kind of product (text size: `dense` for a tool or an app, `standard` for a store or a landing page). The text size is dense by default (1.6.0+; on 1.5.x it was opt-in): an app that sets nothing gets `dense`, and an unknown, empty or computed `undefined` value on `<html>` is dense too. **`data-text-size="legacy"` on `<html>`** (with `"textSize": "legacy"` in `semi-lint.json`; one command: `look.mjs --text-size legacy`, which `/semi-sync` prints) keeps the v1.4.0 sizes. It works on `<html>` only and must be in the server-rendered `<html>`: set after mount, the app shows dense first. An app changes it with `look.mjs --text-size dense|standard|legacy` ("chữ to hơn").

| Choice | Set by | Token | Read by |
|---|---|---|---|
| Density compact / regular / airy | product | `--spacing` (Tailwind's unit: every `p-*`, `gap-*`, `space-*`) | everything |
| Control size small 28 / regular 34 / large 40 (rows 36 / 44 / 52) | region, or product on `<html>`; compact defaults to small | `--spacing-control`, `--spacing-field`, `--spacing-row` | controls, fields, table cells (`TOKENS.md` "Control size tiers") |
| Type scale even / contrast | product | `--text-figure` … `--text-tab-xl` | `PageTitle`, `KpiCard`, headings |
| Text size dense (the default from 1.6.0) / standard / legacy (the v1.4.0 sizes, on `<html>` only; `TOKENS.md` "Text size") | product | every `--text-*` size | all text |
| Title weight | shape | `font-title` (`--font-weight-title`) | `PageTitle`, `KpiCard` |
| Font of big numbers | shape | `font-figure` | `KpiCard` |

Titles are 500 (`font-title`, headings are not bold) and figures use the sans. Apps use `font-title`
and `font-figure` for their own titles and big numbers, change density, type scale and text size only through the attributes,
and never override the variables (`brand-override`).

**Composition rules** (agents and reviewers; `/semi-check` reviews them, `semi-lint` catches the colour one):

- One main block per screen, bigger than the rest: the thing the user came for. `KpiCard featured` for the main
  number of a row; not four equal cards by default.
- KPI and card icons are neutral or left out; colour means a status (`tone`, a status `iconTone`), never one
  decorative colour per card (`decorative-icon-tones`: three or more icon colours in a file).
- No row of three feature cards with an icon, a one-word title and a vague promise: show proof (a product shot,
  a real number in `font-figure`, a customer quote).
- Icons where they help scanning (navigation, actions, status), not in front of every label or row.
- Sample, placeholder and empty-state text comes from the brand's brief and voice, never "Lorem", "John Doe", "Acme"
  or another product's domain.
- Vary the rhythm: plain sections, dividers and white space next to cards, not every block a card with the same
  padding.
- A field, column, number or button is there because someone acts on it here. The backend sending a value is not a reason
  to show it, and one it can store is not a reason to ask for it.
- Adding to an existing screen says what the new part replaces or joins (name over its meta in one cell), never one more
  column, card or filter at the end.
- At 1280 a short value (a code, a date, an amount, a status, a name of normal length) stays on one line. When it does not,
  there are too many columns.
- The first record or field and the main button show without scrolling at 1440 × 900 and 375 × 667, in a create dialog too.
- A status has one colour and one word in the whole app: lists, details, charts and legends.
- A featured number that is 0 or empty gives its place to what to do next.
- Stay inside the density budgets (§4c): frames, text sizes, colours, filled buttons, row and box padding. The density
  audit measures them; the rest of this list is a person's judgement.

### 19b. Screen review

What a person (or an agent with a browser) answers for every key screen before it ships, and what `/semi-check`
walks through per screen. The measured rows are already caught by tools; the review is for the questions no tool can
answer. A "no" is fixed, or written down with its reason.

| Factor | Measured by | Ask of each screen |
|---|---|---|
| Visual hierarchy | `primary-actions`, `type-mix` | Is it clear in two seconds what the screen is for and what to do next? Is there one main block, bigger than the rest (§19)? Where does the main action sit (title row, dialog footer, reader header), with no brand-coloured buttons beside it (§0, §9)? |
| Typography | `semi-lint` (sizes, weights, case) | Do titles, labels and numbers read as three levels? Do long names wrap, or truncate with the full text reachable without hover? |
| Spacing & layout | `semi density` (§4c), phone overflow | Do related things sit together and unrelated ones apart, with no result-count row between the filter bar and the list (§4d)? Does it still read at 375px, and on a 1440px screen? |
| Colour | `contrast`, `colour-noise`, `no-fixed-tone-text` | Does every colour mean something (§3)? Would the screen still make sense in greyscale? |
| Consistency | `semi-lint` (no own primitives), `/semi-check` phase 4 | Does the same thing look and behave the same as on the other screens (button names that name the action, icons, where the main action sits)? Are there two pages that do the same job, or a hand-made step indicator instead of `StepIndicator` (§16), `Stepper` or `GuidedEmptyState` (§9b, §13)? |
| Accessibility | `semi a11y` (§18), axe | Can the whole task be done with the keyboard alone, and does a screen reader announce what changed? |
| Usability & conventions | — | Does it follow the platform: Escape closes, Enter submits, the back gesture and the browser's back work, a link opens in a new tab with ⌘-click? Does every destructive action offer undo (`toast.undo`), and does a dangerous one confirm first (§14c)? Does a form keep what was typed after an error? |
| States & micro-interactions | — | Does the screen have every state: **loading** (skeleton of the real shape, §13b), **empty** (first-use with the action that fills it, and "no result" for a search or filter, §13), **error** (what failed and a retry on a load error, keeping the data that loaded), **partial** (some items failed), **no permission**, **offline** when the app works offline, and **too much** (a long name, 1000 rows, a 7-digit number)? Does every action answer within 100 ms (pressed state, a spinner in its own button, then the changed data, or a toast where the result is not on screen)? |
| Brand & feeling | `semi_brand` voice | Do the words sound like the brand's voice, in the user's language, with real sample data and human labels instead of raw codes (`ENUM_CODE`, slugs, status keys) shown as text (§19)? Does the screen feel like this product, not a template? |

## Anti-patterns (enforced by `semi-lint`)

**Re-creating instead of composing (0.30.0)** — the corpus in `lint/test/invented-ui.test.mjs` lists what each rule
catches and what it must not:
- **Raw controls (`raw-control`):** `<button>`, `<input>`, `<textarea>`, `<table>` in app code: use `Button` /
  `IconButton`, `Input` / `Textarea` / `NumberInput` / `SearchInput` in a `Field`, `Checkbox` / `Switch` /
  `RadioGroup`, `DataTable`. Allowed: a hidden `type="file"` / `"hidden"` / `"color"` input, and a native element
  styled by a Semi constant (`HEADER_ICON_BTN`, `headerPrimary()`, `BTN_*`).
- **Another UI kit (`foreign-ui`):** `lucide-react`, `react-icons`, `@radix-ui/*`, `@mui/*`, `@headlessui/react`,
  `@heroicons/*`, `@chakra-ui/*`, `antd`, `@mantine/*`, `@tabler/icons-react`, `react-bootstrap`, `@heroui/*`, a
  shadcn `@/components/ui/*` copy. A missing piece goes to `/semi-propose`.
- **Own primitives (`local-primitive`):** `export function Card | Badge | Tooltip | Spinner | …` in an app. Product
  components with their own name (`OrderCard`) compose Semi.
- **Hand-made layers (`custom-overlay`, `custom-spinner`):** `fixed inset-0 bg-overlay|bg-black` → `Modal`, `Drawer`,
  `confirmDialog`, `Sheet`; `animate-spin` borders → `Spinner` (a spinning `<Icon>` is fine).
- **Escape hatches:** `p-[13px]`, `gap-[7px]`, `z-[9999]`, `bg-panel/[0.05]`, `bg-[var(--semi-…)]`
  (`arbitrary-value`; widths, heights, grid templates, `env()` safe areas and viewport units stay allowed;
  the one spacing exception is the pair `pt-[0.12em] -mt-[0.12em]` in one class string, not in `@apply`: `docs/TOKENS.md` "Text size");
  `shadow-sm…2xl` (`tw-shadow`); `uppercase` (`text-case`); `leading-*` other than `leading-tight` / `leading-none`
  (`leading-override`); colours, type or radii in `style={{}}` (`inline-style-value`; data colours are a per-file skip)
  or in a stylesheet (`css-raw-value`).
- **Keyboard (`click-target`, `focus-hidden`):** `<div onClick>` without a role (a backdrop is `role="presentation"`),
  `outline-none` with no focus style on the same element (a text field's caret counts).
- **Forms (warnings):** `form-no-guard`, `action-order`, `toast-for-validation`, `field-input-mode` (§9b). They print and never fail the run.
- **Feedback (warning):** `local-toast` (§14c): a toast library or an app-level toast wrapper instead of `toast` from `@semi/ui`.
- **The #94 patterns (#107, warnings, C-021):** `no-spinner-in-list` (a `Spinner`, a lucide `Loader2`, an `animate-spin` element or "Đang tải" / "Loading…" in a
  list, grid or table body, as the other branch of `loading ? … : rows.map(…)` or as an early `if (loading) return <Spinner />`
  of a component that renders a list: show the shape, §13b; a spinner inside the button or field that runs its own action is
  fine), `filter-chip-wrap` (clickable chips, hand-made or `Chip`, that filter, in a `flex-wrap`: `FilterChipRow` +
  `useFilterParams`, §4), `raw-pill-button` (a `rounded-full` button or link of 28px or more with a tint / field / panel fill, or a white / black alpha such as `bg-white/[0.06]`, or a class constant of one:
  `<Button iconOnly shape="round">`), `detail-overlay-url` (a `DetailOverlay` in a file that reads no URL state:
  `useDetailParam`; a wrapper that passes its own `open` prop on is fine), `overline-place` (an allow-list, C-032: `text-overline` only on
  a plain, non-clickable section or form-group label (`div`, `span`, `p`, `h2`–`h6`, `dt`, `figcaption`, `header`, `legend`) whose text is a label
  of 40 characters or less; anywhere else (a control, link, single field label `<label>` / `<Field labelClassName>`, `h1`, table cell, any component) it warns; a class
  constant is not checked). One hard rule: `card-hover-actions-touch` (`<CardActions>` without `label`: on touch the ⋯ is the only
  control). The fixtures are `lint/test/patterns.test.mjs`.
- **The 1.0 design rules (#145, warnings, fixtures in `lint/test/v1-rules.test.mjs`):**
  - **`one-brand-button`:** warns on a second filled main button (`variant="primary"` / `"brand"` / `"secondary"`, `BTN_PRIMARY`, `BTN_BRAND`, `BTN_SECONDARY` and their `MODAL_` forms) in the same standalone page or modal. `AppShell` `mainAction`, separate modals, neutral variants and mutually exclusive branches (`tab === "a" && (...)`, ternaries) are excluded. Fix by moving ordinary actions to neutral variants (`subtle`, `surface`, `inverse`, `outline`, `ghost`).
  - **`brand-colour-use`:** warns when brand utilities (`bg-primary`, `bg-secondary`, `text-primary`, `border-primary`, `bg-primary/10` …) are used outside 1.0's allowed places (brand buttons, `AppShell` `mainAction`, active big-tab underline `decoration-primary`, `CountBadge`; `NewTag` is neutral grey). Fix with neutral tokens (`text-strong`, `bg-item-selected`, `border-outline-line`; focus is `FOCUS_RING`).
  - **`text-size`** (#249): warns on a `data-text-size` / `"textSize"` that is not `dense`, `standard` or `legacy` (it renders as dense), on a computed `data-text-size` with an `undefined` / `null` branch (that branch is now dense, not the v1.4.0 sizes), on `legacy` on an element other than `<html>` (it does nothing there), and on a root layout (the first `<html>` of an `app/**/layout` file; not email or print templates) that does not say what `semi-lint.json` says (a value the code computes is not checked).
  - **`text-control-place`** (#249): warns on `text-control` on an element nobody presses (`label`, `p`, a heading, a cell …): content is `text-ui`, meta is `text-chrome`.
  - **`text-chrome-pressed`** (#249): unless the app set `"textSize": "legacy"` (nothing set is dense, 1.6.0+), warns on `text-chrome` in the `className` of an element people press (`button`, `a`, `summary`, a name that ends in `Button`, `Link` or `Tab`, `motion.button`, or a pressed `role`): chrome you press is `text-control`, a row or a sentence is `text-ui`. Under `legacy` the two are the same 12 / 18 and nothing is said. Not checked: a class constant, text inside the pressed element (a count, a hint), a pressed count or time (`tabular-nums`), a footnote link, a string that also names `text-control` (`text-chrome max-lg:text-control`), a `label`, an element pressed only through `onClick` (a row is content), a text size set only on a wrapper.
  - **`icon-size`** (#248): unless the app set `"textSize": "legacy"` (1.6.0+), warns on a hand-written size (`w-*`, `h-*`, `size-*`, 12 to 28px, also in a `cn()`, a ternary or a template) in the `className` of Semi's `<Icon>` (imported from `@semi/ui`): `<Icon size>` takes the role. Always a warning. With `legacy` nothing is said: the role and the class draw the same. Not checked: a class constant, a lookup or a computed size, a size no role has (a 10px mark, a 32px illustration), `em`, `full` and variables, a brand mark (`name="shopee"`), an icon in a tile or a picture's placeholder of the app (a square of 28px and up, or one that fills its frame, that nobody presses), other icon libraries, an app's `<svg>`; `import * as` and a default import beside the names (`import S, { Icon }`); a variant that names its parent (`[.dark_&]:w-4`); an icon after an apostrophe or a URL's `//` in text on the same line, or after a backtick or a `/*` in JSX text (the string reader loses its place there).
  - **`control-size-mixed`** (#383, warning until 1.0, C-021): a `size="sm"` Button beside a field, select, segmented control or tabs of one bar; give the region one size (`data-control-size="small"` or `controlSize`, docs/TOKENS.md "Control size tiers"). Not said when `semi-lint.json` makes small the product default (`"controlSize": "small"`, or compact density). Not checked: the value of a computed `data-control-size={x}` / `controlSize={x}`, its region counts as small.
  - **`height-token`, `focus-style`, `motion-raw`** (#357, warnings until 1.0, C-021): a control you press with a raw `h-8…h-12` (not `h-control` / `h-field`), a `focus-visible:ring-*` focus instead of the one outline look, and `transition-all` or a raw `duration-*` / `ease-*` instead of the motion tokens. Allow an owner-approved exception per line with `// semi-lint-allow <rule>: <reason>` (rule = `height-token`, `focus-style` or `motion-raw`; e.g. a touch-first key or row: `// semi-lint-allow height-token: <reason>`).
  - **`logo-hotlink`** (#420): warns on an image URL of a logo service (`logo.clearbit.com`, `api.vietqr.io/img/`, `vnlogos` on a package CDN): use `<Logo name>` (`docs/LOGOS.md`).
  - **`filter-under-search`** (#401, a warning only): a file with a `SearchPill` and a `FilterChipRow` and no `StickyContextBar` leaves the filters stacked under the search on wide screens (§4e "Same row"). File level: a bar drawn by another file is not seen (allow it with a reason).
  - **`removed-token`:** warns on tokens, classes, CSS variables and style attributes removed in 1.0 (`bg-accent-subtle`, `border-accent-line`, `text-accent-fg`, `text-contrast`, `text-caption`, `text-label`, `text-title*`, `text-heading*`, `text-kpi`, `z-keypad`, `data-style`, `@semi/ui/styles.json`), naming the 1.0 replacement from `docs/MIGRATION-1.0.md`.
  - **`page-narrowed`** (§4a): warns on a `max-w-*` on Semi's `<Page>` (its `className`, a selector onto its body, a `div` / `main` / `section` / `article` around it) or on `AppShell` `containerClassName`; `max-w-full` / `max-w-none`, a form column and a section inside the page are fine. Not seen: a box in a layout file above the page.
  - **`one-large-button` (#189):** warns on a second `<Button size="lg">` (or `SplitButton`) inside the same page header (`RouteHeader`, `AppHeader`, `WorkspaceHeader`, `MinimalHeader`, `ReaderHeader`, `PageHeader` or a `<header>`: its props such as `actions={…}` and its children). `lg` is the one call to action; give the other actions `md`. Mutually exclusive branches count once; `lg` outside a header is not checked.
  - **`no-manifest` (round 114a, C-160):** warns once per app, at the layout that renders `AppShell`, when the app has no web app manifest (`app/manifest.ts` / `public/manifest.webmanifest`, or `manifest` in the root layout's metadata or a `rel="manifest"` link). Fix: §2c. An app that is never installed skips it in `semi-lint.json` with a reason, or `// semi-lint-allow no-manifest: <reason>` at the `<AppShell`. Semi's own package root is exempt.
  - **`own-blur` (round 113z, C-154):** warns on `backdrop-blur-*`, `backdrop-saturate-*` and `backdrop-filter` in an app's markup or CSS: the flat rule (§0) has one blurred material, the phone toast banner that `ToastHost` draws. Semi's own package root is exempt. Use `bg-app` / `bg-overlay` without blur for a header or scrim.
  - **`heading-weight`:** warns on `font-semibold` / `font-bold` (≥ 600; a `text-lead` title is 600) on `<h1>`–`<h6>`, `PageTitle`, or heading/display utilities (`text-hero`, `text-title-xl`, `text-tab-xl`, `text-section`), and `font-medium`+ on big `TextTabs` (`text-tab-xl`, which Semi draws at 700). `text-overline` headings are exempt.
  - **Opt-in allowance (with a reason):** for what the app's user asked for instead of a rule (every rule, at any tier; also a false warning), add `// semi-lint-allow <rule-id>: <reason>` on the same or immediately preceding line, or name the file with a reason under `skip` in `semi-lint.json` (`"skip": { "one-brand-button": { "app/checkout/page.tsx": "owner: dual CTA" } }`). An allowance without a reason is ignored.
- **Emoji as icons (`emoji-icon`):** a brand whose voice allows emoji in copy disables the rule in `semi-lint.json`.

**The baseline only shrinks.** `semi-lint --update-baseline` lowers it to what is left and refuses new hits;
`--accept-new` records them only after a Semi upgrade (`/semi-sync` runs it) or with the user's OK. `semi-lint --ci`
(a step of any workflow in the app's `.github/workflows`; `/semi-new-app` and `/semi-check` write `semi.yml` when none
has it) also fails when the baseline, a
`skip` or a disabled rule grew against the base branch, and while `semi-upgrade.md` is there (an upgrade whose hand work is not
answered, `migrations/README.md`). The edit hook lints `.css` too and flags any edit of
`semi-lint.json` or the baseline.

- **Physical / literal colors (`no-literal-palette`):** Never use neutral / white / black colour classes on any prefix or variant (`bg-white`, `text-slate-900`, `border-b-gray-200`, `divide-zinc-100`, `ring-slate-300`, `from-white`, `dark:bg-slate-800`). Always use Semantic Tokens (`bg-panel`, `bg-field`, `text-strong`, `text-body`, `text-muted`, `border-line`, `divide-divider`).
- **Fixed chromatic text (`no-fixed-tone-text`):** `text-emerald-400`, `text-rose-700 dark:text-rose-300`, `fill-amber-500` cannot pass contrast in both themes: use `text-strong`, `text-*-fg` or `text-tone-<hue>`.
- **Brand scale as a state colour (`accent-state-token`):** `ring-primary-500/50`, `bg-primary-500/15`, `border-primary-500/30` are not themed and vanish for light brands on light surfaces (a yellow ring is ≈ 1.3:1 on white): use `FOCUS_RING` for focus, `border-focus`, `bg-item-selected` / `bg-item-checked`, `border-outline-line`. `/semi-check` rewrites them.
- **Brand scale as a fill or border (`primary-fill`):** `bg-primary-500`, `hover:bg-primary-600`, `border-primary-500`. The `primary-50…900` scale is removed in 1.0. Main actions are `BTN_PRIMARY` (§0), "on" marks `bg-inverted`, selected borders `border-outline-line`, focused ones `border-focus`; charts use `chart-1…8`. The `/semi-check` codemod rewrites `bg-primary-400…600` to `bg-primary` when the same class list has `text-white` / `text-on-primary`, and reports the rest.
- **Solid pastel surfaces (`no-solid-pastel-surfaces`), arbitrary colours (`hex-colour-class`), literal colours in code (`literal-colour-value`), off-scale sizes (`arbitrary-text-size`).**
- The colour / size rules read class tokens from every string literal (className, `cn()`, constants, template parts, `@apply`), not lines, so any spelling of a colour is caught.
- **Illustrations and data colours** (a device drawing, a 3D scene palette, other companies' logos) are content, not UI chrome: name each file under `skip` in `semi-lint.json` with a reason, for `literal-colour-value`, `inline-svg-path` or `no-literal-palette` only: `"skip": { "literal-colour-value": { "lib/scenePalette.ts": "data colours: 3D scene" } }`. The `/semi-check` audit lists each one ("Minh hoạ / màu dữ liệu") and its codemod leaves them; never a whole folder, never the baseline.
- **Overriding Card component (`card-class-override`):** Never pass any `bg-*` or `shadow-*` (with or without a variant such as `hover:`) to `<Card />`; use `TONAL_CONTAINER` on a plain element for a tinted card.
- Gradients (`bg-gradient-*`, Tailwind 4 `bg-linear-*` / `bg-radial` / `bg-conic`, `linear-gradient()`), glow blobs, coloured glow shadows (`shadow-[0_0_…]`), "glassmorphism" panels. The one exception is an edge fade that says there is more content, drawn by Semi (§0, §14).
- Solid greys for surfaces (`bg-gray-800/900`), `border-gray-700`, hard-coded hex colour classes (`bg-[#...]`, `text-[#...]`).
- `font-bold` / `extrabold` / `black`, or a heading heavier than 500 (`font-semibold` on a title); `text-[9px]` / `text-[10px]`; `text-xs` / `text-sm`; `uppercase` labels; ALL-CAPS button text.
- Raw or arbitrary radii (`rounded-lg`, `rounded-[10px]`) instead of the shape tokens; `font-mono` for numbers (fine on `<code>`, `<pre>`, `CodeBlock`, `Terminal` and `textarea` / `contentEditable` code editors); coloured icon tiles in front of every card title; one decorative icon colour per card (`decorative-icon-tones`, §19).
- Emoji or unicode pictograms as icons; a filled glyph as decoration (filled marks a state); a hand-set icon stroke; new inline `<svg>` paths.
- Native `<select>`, `type="date"`, `type="number"`, `window.confirm` / `alert`.
- Tokens are named by role, like the large design systems (Material, Carbon, Primer: a type role, a layer), never by
  one component: `text-figure` (was `text-kpi`), `z-sheet` (was `z-keypad`). 1.0 removed the old names; the 0.30.0 and
  1.0.0 migrations rewrite them (`MIGRATION-1.0.md`).
- `AppShell` in a page or in a component a page imports (`app-shell-in-page`); a shell gated behind a page skeleton (`shell-gate`); sidebar routing through `onSelect` + `router.push` instead of item `href` (`shell-nav-href`); `BootLoader` in a page, a `loading.tsx` or shell content (`boot-loader-place`).
- "Đang tải…" text or a page spinner instead of a skeleton (`loading-text`). A step label of a progress bar (`Progress label`, a call with a `fraction` / `value`), text in a `role="status"` / `role="progressbar"` element and a `TaskHost` label are fine.
- A Home button in an app header; subtitles under page titles.
- Coloured nav icons; a count on a nav item the app's owner did not ask for (a dot), or a count or dot drawn
  by hand (`count` / `dot`, "Nav marks"); the brand fill anywhere the brand colour rule (§0) does not list; chips or tags with different background colours.
- Narrow `max-w-5xl` page containers that waste horizontal space (a page never narrows itself; only a form column or a section inside it may, §4a) (`narrow-container`; a dialog or drawer with `MODAL_PANEL`, `Modal`, `Drawer` or `role="dialog"` keeps its max width).
- Copies of `@semi/ui/styles` class strings (app chrome) instead of the constants; `window.open` / bare external links.

## App extensions

An app may have screens Semi does not cover (a 3D viewport, a printer dashboard, a code editor). It documents them in
its **own** extension doc (e.g. `docs/UI_EXTENSIONS.md`) that builds on these rules and never contradicts them. When a
pattern there is needed by a second app, move it into Semi.

## Implementation notes

1. Tokens: edit `tokens/tokens.json` in the semi repo, run `node scripts/build-tokens.mjs`; never edit `tokens.css`.
2. Pages are client components where they use Semi components (`"use client"`); Semi works with static export.
3. Persisted UI prefs use `localStorage` wrapped in try/catch, keys prefixed per app.
4. After UI edits: `npm run semi:lint` + `tsc --noEmit` + build, then look at 375px, iPad and 1440px.

The history of decisions is in `DECISIONS.md`.

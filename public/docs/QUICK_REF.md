# Semi Design System — Quick Reference

Component pages for agents: `docs/components/README.md` → `docs/components/<id>.md` (when to use, what instead, examples,
API from the types). Cheatsheet of `DESIGN_SYSTEM.md`, which is the **single source of truth for UI rules** across the Semi ecosystem: a new
or changed rule goes into `docs/DESIGN_SYSTEM.md`, `docs/QUICK_REF.md`, `docs/DECISIONS.md` (+ `lint/semi-lint.mjs` when
checkable) in the `semi-ui-kit` repo, tagged with a new release. The repo's change checklist (`AGENTS.md`) says when it also goes into the plugin rules or the semi-ui skill. Apps keep no copy of their own in agent memory, skills or `AGENTS.md`.

**Every rule is a default:** if the app's user asks otherwise, say the Semi way, why and the cost, then do what they
decide, and record it (the app's `AGENTS.md`, `// semi-lint-allow <rule>: <reason>`).

Look (1.0, `DESIGN_SYSTEM.md` §0): restrained dark & light (`data-theme="dark|light"`), one look for every brand, flat
(no gradients, no glow, no card borders or shadows), neutral grey frame (`bg-canvas`) around the nav panel and the
content column, 12px meta (`text-chrome`) and chrome you press (`text-control`, 1.5.0+) around 14px content, headings 400 / 500, minimal text. **Main buttons and brand:** the one main
button of a page or modal (`variant="primary"`, at most one) and the nav's main action are neutral (`bg-main-button`); the
brand fill on buttons is opt-in: `"buttons": "brand"` in `brand.json` / `<html data-buttons="brand">` (all main buttons)
or `variant="brand"` (one signature action). Otherwise `bg-primary` / `bg-secondary` only for the active big-tab
underline, attention count badges (a "Mới" tag is neutral grey), or a case the app's owner asks for. **When to use which** (buttons, tabs, page layouts): `DESIGN_SYSTEM.md` §0. Moving from
0.x: `MIGRATION-1.0.md`. All T1–T9 1.0 components, tokens, lint rules and motion are shipped; never build a local stand-in.
Shell: `AppShell` (the nav panel and the content column on `bg-canvas`; the route header with crumbs and the account
avatar menu above the content card; from `md` the avatar, Settings, the assistant, search and the tools are the strip at the bottom of the nav, 5 slots at most, B1 / E5), every route view a `Page` (title and `actions` through `Page`; a `SubpageToolbar title`
inside it), list pages with `StickyContextBar`. Phones (`< md`) get the route header's menu button and the full-screen
drawer; never a hand-made slide-over. `mobileNav="tabs"` keeps `MobileTabBar`, with `mobileTabIds` naming its items. Which one: tabs when the product owner says phones are a main way of use; when they say nothing, 5 nav items or fewer: tabs, more than 5: the drawer; an explicit request from the owner wins. With tabs the page where the main job starts carries `mainAction` in its title row on phones (`md:hidden`).

**Tokens (1.0, full list and values: `docs/TOKENS.md`):** one look, pure neutral surfaces the same for every brand.
| Group | Classes |
|---|---|
| Surfaces | `bg-canvas` (#101010 / #ebebeb) · `bg-app` (#161616 / #f3f3f3) · `bg-panel` (#1a1a1a / #fff) · `bg-field` · `bg-field-focus` · `bg-raised` · `bg-raised-2` · `bg-card` · `bg-card-field` · `bg-panel-0…4` |
| Text (AA on panel / app / canvas / card; faint never on card-field, raised or a row fill) | `text-strong` (titles, active, values) · `text-body` · `text-muted` (descriptions, inactive, placeholders) · `text-faint` (group labels, kbd hints) |
| Lines | `border-line` · `border-divider` · `border-control-line` (checkbox, radio) · `border-field-line` / `border-field-line-focus` (fields) · `border-outline-line` (outline button, selected card) |
| Neutral states | `bg-item-hover` · `bg-item-selected` (open record, selected nav item / option) · `bg-item-checked` (checked rows) · `bg-subtle-button` · `bg-tint` · `bg-inverted` + `text-on-inverted` (checked controls) · `outline-focus` / `border-focus` (neutral) |
| Main button (neutral; brand by opt-in) | `bg-main-button hover:bg-main-button-hover text-on-main-button` |
| Brand (opt-in buttons, attention) | `bg-primary hover:bg-primary-hover text-on-primary` · `bg-secondary hover:bg-secondary-hover text-on-secondary` |
| Status (fixed for every brand) | `text-*-fg` · `bg-*-bg` + `border-*-border` · `bg-*-solid` + `text-on-solid` · `text-tone-*` |

*Surfaces (C-030):* pages separate by tone, not borders: cards are `bg-card` (never `bg-panel`, the sidebar step), `<Card bordered>` / `CARD_BORDERED` only for a dense data view; secondary buttons `bg-subtle-button` without border (`outline` keeps the frame); the main button is `bg-primary hover:bg-primary-hover text-on-primary`.

*Brand & status (AA in both themes):* the brand fill only on opted-in buttons (`data-buttons="brand"`, `variant="brand"`), attention count badges, "New" tags, the active big-tab underline, or a case the app's owner asks for · checked / "on" marks `bg-inverted text-on-inverted` · links, check marks, active tabs `text-strong` · focus `FOCUS_RING` / focused field `border-focus` · selection `bg-item-selected` / `bg-item-checked`, hover `bg-item-hover` · status text `text-danger-fg` / `text-success-fg` / `text-warning-fg` / `text-info-fg`.

*CSS:* one `app/globals.css` (`@import "tailwindcss"` + `@semi/ui/tokens.css` + `@semi/ui/base.css` + `@source`). An existing app moving to Semi in stages, with legacy screens on their own Tailwind build: `@semi/ui/scoped.css` (Semi's theme and utilities in a `semi` layer after `utilities`) from a sheet linked only by the migrated routes, every file rendered there `@source`d in it; transitional, back to one `globals.css` after the last legacy screen (`docs/BRANDS.md`, "Migrating an app in stages").

*Theme:* `<html suppressHydrationWarning>` + `<ThemeScript />` in `<head>` (no flash) + `<ThemeProvider defaultTheme="dark">` (same options); people choose the theme in one place, "Giao diện", an item of Settings (the shell draws it from `header.account`; an app with no Settings nav item keeps one "Giao diện" item in the avatar menu, which opens a dialog); only an app with no avatar menu puts `<ThemeSwitcher />` (Sáng · Tối · Hệ thống) in its settings page. `useThemeUtility()` (an AppShell `tools` item) only when the app has neither an avatar menu nor a settings page; `<ThemeSwitcher variant="menu" />` and `<ThemeToggle />` are for screens outside an app (a docs or marketing header); in code `const { theme, resolvedTheme, mounted, setTheme } = useTheme()`. `data-theme="system"` follows the OS.
*Install as an app (§2c):* an `AppShell` product adds `app/manifest.ts` (`appManifest({ name, brand, root })`: `scope` = `start_url` = the app root, so every route stays inside; a link outside it shows iOS's browser bar), `metadata = { title, ...appMetadata({ name }) }` and `viewport = appViewport()` (Apple meta tags, `viewport-fit=cover`) in the root layout, PNG icons in `public/` and `app/apple-icon.png`; `semi-lint` warns `no-manifest` without one. `AppShell` pads the safe areas from `md`, `ThemeProvider` keeps the installed app's status bar on the theme. In a browser tab with the Fullscreen API, "Giao diện" has a "Toàn màn hình" switch (`FullscreenRow`, `useFullscreen()`); never in an installed app.

**Logos:** a bank, merchant or tech product is `<Logo name>` from `@semi/ui/logos` (id from `semi logos search`, files from `semi logos add`, `docs/LOGOS.md`); never drawn or hotlinked. A thing with a known mark (sales channel, payment method, bank) shows the mark, not its name as text: `<Logo size="xs" title="Shopee">` (name accessible).
**Phones:** the status bar is the screen's ground and a tap on the active tab goes back to its first screen, then to the top (both drawn by Semi). A file someone attached is `<Attachment name size href>` in an `ItemGroup` (name underlined = open and download, button = download).

**Colour:** neutral everywhere; the brand fill (Semi default `#00AE42`; a product gets its own from its brand kit, never in its own CSS) only on opted-in buttons and attention marks (`bg-primary`); main buttons are neutral (`bg-main-button`). Status tokens carry meaning only: success = online/done · warning = busy/paused · danger = error/destructive · info = news/cost. Category tints on tags, tiles and dots: `<Badge tone>`, `TONAL_SURFACE`, `text-tone-<hue>` (§3). Nav menu: grey 16px icons; a nav item with something new takes `dot`, a number (`count`) only when the owner asks (both drawn by Semi: nav, rail, tab bar, drawer), active = `bg-item-selected text-strong`.
Chips (`Chip`, `chipClass(active)`): `rounded-full h-control px-3.5`, no border; off = `bg-subtle-button`, on = `bg-raised` (or the tone's tint) + a leading check (`CHIP_CHECK`); 44px on a phone. Tags (`TAG`, `<Badge>`) have no border; `<Badge tone="overlay">` only on images / video. Colour only on a
leading dot or icon (`TONE_DOT`, `chipIconClass(tone)`). Card tiles keep their area tint. No gradients but the edge fade that signals more content, no glow
blobs, no `shadow-[0_0_…]` (status dots and power buttons too). Active card = `CARD_ACTIVE` (`border-outline-line`).

**Type (`docs/TOKENS.md`; the sizes under `legacy`, nothing set = dense from 1.6.0):** `text-hero` 36 (32 below sm) · `text-title-xl` 44 · `text-tab-xl` 28 (24 below sm) · `text-section` 20 · `text-figure` 18 · `text-lead` 15 · **`text-ui` 14, the content size** (rows, form labels and help, fields, buttons, menu items, dialogs, body; compact 13) · `text-input` 16 (typed text below sm: `max-sm:text-input`) · **`text-control` 12, chrome you press** (1.5.0+; older: `text-chrome`; a nav item, a toolbar button, a tab, a segment, a small chip; never a form label) · **`text-chrome` 12, meta that is not pressed** (a time, a count, a hint, kbd) · `text-tag` 10 · `text-badge` 10 · `text-overline` 11. `font-sans` (Geist or the brand's) everywhere; `font-display` (the brand's display face, else the sans) only for hero, reading-page titles, big tabs, editorial heads. Headings are not bold: 400 / 500 (`font-title` 500); 600 for overlines and `text-lead` titles, 700 for count badges and big `TextTabs`. `tabular-nums` for numbers, `font-mono` only for code. **Text size** (1.5.0+; dense by default from 1.6.0): `data-text-size="dense|standard"` on `<html>` + `"textSize"` in `semi-lint.json`; nothing set = `dense`; `data-text-size="legacy"` on the server-rendered `<html>` (+ `"textSize": "legacy"`) = these sizes (v1.4.0); under a text size pressed chrome is larger than meta, fields are 17 and controls 44px on touch, and the app's own `truncate` needs `pt-[0.12em] -mt-[0.12em]` for stacked capitals (that pair, in one class string, not in `@apply`). No `text-xs/sm`, no `text-[13px]` ·
sentence case, no ALL CAPS. The one exception is `text-overline` (uppercase, tracked) for section labels: a sidebar or drawer group, a palette group, a mega menu column, a form or detail section ("MODEL", "PROMPT"; never a single field's `<label>`) (C-032); anywhere but a plain, non-clickable label element it warns (`overline-place`).

**Status, layers, elevation:** callouts / badges `bg-{danger,success,warning,info}-bg border-*-border text-*-fg` (`Alert`) ·
dots / bars `bg-*-solid` · backdrop `bg-overlay` · floating layers `shadow-overlay` (canvas controls `shadow-float`) ·
layers `z-sticky` < `z-drawer` < `z-modal` < `z-dialog` < `z-sheet` < `z-popover` < `z-toast` < `z-tooltip` (no `z-[9999]`).

**A11y & strings:** icon-only controls need `aria-label` · forms use `Field` (label / hint / error wired) · dialogs are
`Modal` / `Drawer` / `confirmDialog` (focus trap, Escape, focus return; never React's `autoFocus` inside one, it hides the opener from the trap; `data-autofocus` also opens the phone keyboard, so only on a field made to type in, as the palette input does); a phone sheet with resting heights is `Drawer side="bottom" detents` (1.5.0+) · keep `FOCUS_RING` on custom controls · a
control drawn under 24px gets `HIT_AREA` · at most two levels in the nav, then a list page or a `SubNav` (§4) · UI text in shared components comes from `useSemiLocale()`
(`<SemiLocaleProvider locale={en}>`). Checked on the rendered page in both themes by `npx semi a11y <url>` (§18):
`contrast`, `edge`, `name`, `focus-ring`, `target-size`, `img-alt`, `lang`, `zoom-lock`, + axe-core when installed.
The tokens follow the system's increase-contrast setting by themselves (1.5.0+): no `contrast-more:` variant, no hex line.

**Principles first:** `docs/DESIGN_SYSTEM.md` §0 (as little text as possible, show only what the row needs, one sticky layer, undo over asking …).

**Look & shape (`docs/TOKENS.md`):** one look for every app (no styles, no `data-style`). Control sizes `h-control` / `h-field` (by the region's size tier, 34px regular; 44px on touch below 640px: toolbar buttons, pills, chips, tabs, inputs, selects; the page's `SearchPill` is 44px; sm 28, pill 24, lg 40); one focus look (`outline` 2px, offset 2px, `--color-focus`; inset in clipped containers); capsule = SegmentedControl, PillTabs, Slider, Switch and chips always, Button, Toggle and ToggleGroup only at touch size, and SearchPill and the banner search field, rectangle = ordinary inputs, selects, containers; concentric inner = outer − inset (`rounded-in-card-<n>`); continuous corners behind `--semi-corner-shape` (`round` turns off); card border `border-card` (in `CARD`); radii: marks / checkboxes / inline code `rounded-chip` · controls / tiles / rows `rounded-control` · cards / popovers / menus / toasts `rounded-card` · panels / hero / modal / sidebar `rounded-panel` · pills / avatars / dots `rounded-full` · resting card shadow `shadow-card` (none). Never `h-[34px]`, `rounded`, `rounded-lg/xl/2xl`, `rounded-[Npx]` or `[data-style]` selectors.

**Use the shared blocks (`@semi/ui` and `@semi/ui/styles`) — never create a local `ui.tsx` wrapper barrel:**
- **Layout & Structure (`@semi/ui`):**
  - `ThemeProvider`, `useTheme`, `ThemeToggle`: Zero-runtime-overhead dual-theme management via `data-theme` attribute and CSS variables.
  - `AppShell` (+ `MobileTabBar`, `TAB_BAR_PAD` for `mobileNav="tabs"`), 1.0 (#144): a `bg-canvas` frame with the nav panel (224px or the 72px rail; the rail is the default between `lg` and 1280px, `railBelow`, and always between `md` and `lg`) and the content column, which holds the `RouteHeader` (three slot containers, always rendered: crumbs left (`header.left` replaces them), the centre `header.middle` or `header.banner` (a `RouteHeaderBanner` announcement, closed per id; below `md` it is the first row of the page content instead), the right the page's actions (`header.right` is the app's own content there; `header.actions` and `header.account` are app-wide: below `md` with the drawer they sit here)) above the content card (`page="fixed"`, `flush`; a fixed screen is `AppShell page="fixed"` + `Page fixed`, and one `AppShell` shared by routes that scroll differently passes `page` per route from the path). From `md` the page's `title` (large, one line, ellipsis) and `actions` are in the route header: muted parents as the prefix when the page has any, the actions at the right end, folded into a ⋯ when they do not fit; nothing app-wide in the header (B1); the card has no title row; pages change nothing (`Page title` / `actions`). Nav top to bottom: logo + collapse, `mainAction` (the nav's one main action: a control-size tile with the icon on the neutral main-button fill, the brand fill with `brand: true`, and its label as plain text after it; the tile alone in the rail), `sections` / `pinned` (labels `text-nav-label`), the strip pinned at the bottom (B1, E5: at most 5 slots with the avatar, the 5th a "more" menu with the rest and its labels; the account avatar `header.account: { name, detail, items, onSignOut }`, then the system items as icon buttons (from `md`: `systemIds`, default the `settingsId` item; phones unchanged, they stay in `sections`; `systemIds={[]}` for none), the assistant `header.floatAction: { label, icon, onClick, opensChat }` (an icon button; on phones a round float button on every screen, hidden on records, create / edit screens, dialogs, sheets, the open chat and with the keyboard up), `header.actions` (search…), `tools` (`w-control h-control` icon buttons, `count` badges), `toolsMenu` •••; a row expanded, one column in the rail, what does not fit goes into the •••; a notification panel is a `tools` entry with `count` that opens a `Drawer` of `Item`s; Semi draws them from the props, a product writes nothing twice). Any empty area of the nav toggles it (B4; at `md` a layer with a scrim). ⌥ / Alt + 1–9 opens the nth item (`navShortcutKeys`). A detail page names its record with `useRecordCrumb(label)`. Phones: the route header's menu button opens a full-screen drawer; with `mobileNav="tabs"` there is no header bar at all (C-105): `‹` to the parent crumb and, on the home screen (`homeId`, default the first item; `false`: Settings), the header's actions (not `floatAction`) are in the title row (a line above it when the page has `actions`), the account menu is a row on top of Settings (`settingsId`; not a screen: the profile is a `SubNav` item), theme and `account.preferences` (language) are the "Giao diện" item there (the screen of a sibling item, `?sub=appearance`), the selected nav item is one mark that slides (sidebar, tab bar, `SubNav`; always on, §4g), a record (`DetailOverlay`, the reader) is a full screen above the tab bar, and a scrolled-away title collapses into a thin bar. A nav item with `mega` opens a `MegaMenu`. Items may carry `children` (one level, optional grey icon, no colour or count): closed by default, open only while the parent or a child is active; hidden in the rail / below `lg` / phones, so pages check `useAppShell().submenuVisible` and offer their own picker.
  - `PillTabs`, `SegmentedControl`, `TextTabs`, `useTabParam` (§4h, #147): `PillTabs` for 5+ sections or sections with icons (quiet round track, h28 round pills, 400, one soft sliding pill, `tabpanel`); `SegmentedControl` for 2–5 filter values shown in full with tabular-nums counts (the same round track, h34, sliding pill, `radiogroup` / `radio`; replaces deprecated `Pills`); big `TextTabs` for 2–4 top-level views of a discovery or reading page (`font-display text-tab-xl` 700; the page title, with no `PageTitle` above and the page actions on its row; replaces deprecated `PageTabsTitle`). All three share overflow edge cues and an opt-in `sticky` (as `Tabs`), `activation="manual"`, sync/async `onBeforeChange` on button and `href` tabs, `useTabParam` (`?tab=` without history spam per arrow key), and reduced-motion support. Underline `Tabs` (sections of one record) passes the same `{ via }` and skips the current tab (#330): `useTabParam(..., { history: "push" })` plugs in directly.
  - `Page`, `SubNav`, `PageSection`, `PageGrid`, `ListReaderLayout`, `ReaderHeader`, `PageEnter` (§4a, §4g): `Page` (every layout in the shell container: centred max 1440px, content left aligned, sides 16 phone / 24 from `sm` / 64 from 1920px, top 16 / 24, so titles line up; a page never narrows itself, only a form column or section inside it may (`max-w-2xl`); panels side by side keep a 16px bottom; `layout="work"`, settings too; `"reading"` article pages only (display title); `"two-column"` title on top, then a 240px `SubNav` beside the content; below `md` the `SubNav` is the page's list screen and a tap opens the item's screen, one title row ‹ + the item's name with the actions at its end, icons only (`?sub=`, C-102; the Page writes it on every width and closes an open record on a switch: keep `activeId` in useState, no `useTabParam`, no `close()` in `onSelect`; `useSubScreen()` says which screen shows), so title the area, not the item; `fixed`; page change animation is off until the person turns on "Hiệu ứng chuyển trang" (the shell adds the switch to the account menu and a phone's "Giao diện"; reduced motion forces it off): then only a tab bar / Workspace tab, nav item or `SubNav` item fades the content in as one group (450ms, 6px) after the title words, which rise only when the title's text changed; never the first open, Back / Forward, another link, filter, search, sort or `?tab=`; `enter={false}` is never for a page, `<PageEnter defaultOn>` makes it on for everybody (the owner says so), `<PageEnter disabled>` once in the layout removes it; show a skeleton while a list loads so rows rise in once). `ListReaderLayout` + sticky `ReaderHeader` for list + reader pages (`?open=`, `useRecordCrumb`). 1.5.0+, opt-in: `hideList` lets people hide the list (toggle in the pane that stays, Alt / ⌥ + `\`); the `SubNav` of a two-column page always collapses to an icon rail (round 114b, 114c: no collapse icon, tap any empty area of the card or Alt / ⌥ + `[`, plus one visually hidden toggle for keyboard and screen readers; `hideSubNav` only tunes it); when it has no room beside the content a trigger opening a dropdown `Menu` of its items is in the route header after the title (its `header`, section `actions` and the appearance row are not in it: a `header` that is the page's main action also goes in `Page actions`).
  - `PageTitle`, `PageTabsTitle` (deprecated → `TextTabs`): `PageTitle` (`variant="work"` default) is `text-page-title` 22 / 500 UI sans on the action row (`actions`: `inverse` or `primary` + `•••`), a plain-text title two lines at most, then a toggle shows it in full (no prop; a title with a component or a class is cut on one line, two on touch under a text size); `variant="reading"` opts into 44 / 500 `text-title-xl` display on one-column reading pages; `largeTitle` (also on `Page`, opt-in, 1.5.0+) is `text-hero` on touch and collapses into the route header, `barTitle` its text there (a title with a `Badge`); `DetailOverlay` has both too: there the title is a large `h2` on top of the content that collapses into the overlay's own header.
  - `SubpageToolbar`: sticky toolbar (`STICKY_TOOLBAR`) with `left` filters and `right` icon-only `BTN_PRIMARY BTN_ICON` + `SearchInput` + `RefreshButton`; `title` puts the page title on the same row (then no `PageTitle`).
    Phone layout (opt-in): `filters` (typed, `FilterDef[]`; more than two collapse into "Bộ lọc · N" + active chips) or `collapseFilters` (for `left`), and `secondaryActions` (a ⋯ menu below `sm`).
  - Overlay and actions (§4, §9, #102): a list record opens in `<DetailOverlay open onClose index total onPrev onNext actions side related>` driven by `useDetailParam()` (`?open=`, Back closes, ‹ › replace; `actions` = SplitButton / main button + ⋯, pinned at the bottom below 1024px (in the header below `md`), facts in `side`; a link styled as a button is `<Button href>`; over a `DataTable` its results are `sortRows(searchRows(rows, columns, q), columns, sort)` or `onResultsChange`, never a copied comparator); a `DataTable` with many columns gives the minor ones `priority` 1–3 (they fold into the first column when the table's own box is narrow, e.g. 834 px beside the rail) and `stickyFirstColumn` when it can still scroll, `colSpan(row)` for one message over several columns, plus `activeRowId` (`bg-item-selected`); cards get `<CardActions label actions menu>` inside a `group relative` card (`label` is required: lint `card-hover-actions-touch`, hard); round icon buttons are `<Button iconOnly shape="round">` (`raw-pill-button`); a `DetailOverlay` without `useDetailParam` warns (`detail-overlay-url`); one `<CommandPalette items>` in the root layout (⌘K; pages add `useRegisterCommands(items)`, a button calls `openCommandPalette()`). Grouping (G1–G12): alternatives of the main action → `<SplitButton label onClick items menuLabel>` (`fullWidth` for workspace action bars); secondary page / row actions → ⋯ `Menu` (a row's own ⋯ is `<Menu inRow>` (Y2: no fill, the row is the one panel; an `Item`'s `actions`, or a row built on `ROW_PANEL`); items: `group`, `description`, `checked`, `loading`, `href`, `hidden`, `disabled: "reason"`; danger always last; bottom sheet below `sm`); `ButtonGroup` only for toggles / steps of one control; one filled primary per view.
  - Phones (§4d, §4a): a stuck row has no title and no action buttons (`‹` added); `Page fixed` + `ListReaderLayout` scrolls as one; a `SubNav` list screen looks like iOS Settings (Settings adds "Giao diện" as its last item on every device: the screen of a sibling, `?sub=appearance`, content = theme + `account.preferences` + the shell's "Hiệu ứng chuyển trang" switch only), on the same ground as every screen with each group a card (plain icons; `SubNavItem.tone` only when the owner asks; `meta`, `sections` = groups, `header.account` = the card).
  - Phones (§4, "A phone's headers"): a stuck header is one row: back, at most a one-line title and sub line, the main action at the top right, every other in one ⋯ left of it. `DetailOverlay` / `ReaderHeader`: title and sender large on top of the body (in a chat the title is the customer's name), in the header once scrolled away; `DetailOverlay`'s ‹ › are a floating pill at the bottom. A page with a back button: `‹` + `PageTitle` actions (⋯, main last) on top, title large under them. `FormActions` in a form screen or `Modal`: Submit top right, no Cancel, no footer, `moreActions` + `destructive` in ⋯, `×` at the left. All from the same props; nothing from `md` changes.
  - Phones (§4, "the title is the top of the screen", main pages): nothing renders above the title; the home actions share its row with the page's action and wrap under it; banner, `PageActions`, `MinimalHeader` and `WorkspaceHeader` tabs move under it.
  - Phones (§4a): normal title size on main pages (no `largeTitle` in a tab-bar app unless the owner asks); a title sticks only where there is a way back; a record (`DetailOverlay`, open reader, `useRecordCrumb` route) covers the tab bar, and so does a create / edit screen (`Modal`, or a route with `FormActions create` + `onCancel`; not on a `SubNav` item screen).
  - Search and filters (§4d, §4e): `<StickyContextBar>` (native sticky in the page's one scroller; Semi never scrolls the page for it; on md+ under `AppShell` its `SearchPill` is drawn in the route header at the right end, 160px, 320px on focus or "/", the bar keeps the filters; nothing to write) with `<SearchPill config={{ onClick, badge }} actions={<BarActions … />} />`, `<FilterChipRow className="max-sm:hidden" leading={<SegmentedControl … />} sort={…} selection={…} trailing={<ViewSwitch/>} />` (views in `leading`; `FilterSpec kind: "single"` + `clearValue` for one-of-N facets; `searchable: true` for long option lists; `sort` and in-place zero-shift `selection` via `useListSelection`), on phones `SearchPill config={{ filters, onChange, onClear, sort, views, resultCount }}` (the one button in the search field for filters, sort and views, also with selection; opens `<FilterSheet>` (one iOS inset grouped bottom sheet: "Đặt lại" · title · "Xong" in the head, a row per group and the sort that pushes its check rows inside the same sheet; a single pick returns to the list; search + `suggested` above 5 options; the results count is a footnote; Back returns to the list, then closes) or, with `config={{ onClick, badge }}`, a panel of the page's own; `PhoneFilterBar` only on a page without a `SearchPill`). Lists show checkboxes by default, no "Select" button; the bulk actions follow the ticks; on a touch device (phone, iPad) selection starts with a long press on a row (`Item`, `DataTable`). Controls hug their content; reserved room is free space of the parent, never a widened control. **One filter with at most 10 options** ("All" not counted): show them all, `<FilterChipRow inline>` (one of ≤5: segmented; else chips), also on phones (one scrolling row; sort goes to `config`); labels too long, more options or 2+ filters: leave it off (#385). No `ResultLine` on 1.0 list pages. One line of chips, never wrapped rows; state in the URL with `useFilterParams(specs, { legacy, sort })` (`patch`, `sort`, `setSort`, `sortDef`) or `readFilters` / `writeFilters` / `replaceFilters` / `writeSearch` / `clearFilters` / `readSort` / `writeSort`.
  - `KpiCard`: metric card with a `tabular-nums` value in the style's figure font (`font-figure`), optional neutral icon (`iconTone` only for a status), `featured` for the screen's main number, pulsing `loading` state.
  - `DescriptionList` + `DescriptionItem` (1.11.0+): a record's read-only label / value pairs as a `<dl>`; `label` required, `labelWidth` sm / md / lg (one per page), `card={false}` inside a card panel, `numeric`; term above value in a narrow list; empty value "—".
  - `Modal`: portal dialog with `MODAL_BACKDROP`, `MODAL_PANEL`, `MODAL_HEAD`, `MODAL_CLOSE`, and `footer` (`MODAL_FOOT`).
  - Back (§4a): whatever blocks the page closes on Back; a Back the browser already animated (the iPhone's swipe: `hasUAVisualTransition`, else a touch screen) plays no exit animation of ours: an app's own overlay that animates its exit skips it while `closedByBrowser()`.
- **Controls (`@semi/ui`):**
  - `Icon` by role (1.5.0+; older: `w-4 h-4`): `size="xs"` tag, check 12 · `"sm"` chevron, close, in-field, meta 14 · `"md"` beside `text-ui` 16 · `"md-control"` beside `text-control` 16 · `"lg"` alone in a bar's button, tab bar 20 · `"xl"` empty state 24, stroke 2 without a text size; under one, box and stroke follow the text (`docs/TOKENS.md` Icon sizes); an icon-only action in the content stays `md`; no `w-* h-*` class or `strokeWidth` (`icon-size` warns unless the app set `"textSize": "legacy"`). `IconTile` (`size="sm|md|lg"`). Follow semantic icon mapping in `docs/ICONS.md` (e.g. `trash` for delete, `close` for dialog dismiss, `refresh` for sync, `sliders` for parameters, `user` for profiles, `filter` for lists, `sun`/`moon` for theme). New icons go into `ICONS` in `@semi/ui` (never inline `<svg><path>`; no ✕ ✓ ✗ glyphs).
  - `Chip` (+ `tone`), `Badge` (`tone="purple|blue|emerald|amber|rose|sky|..."`), `SearchInput`, `CustomSelect` (toolbar default vs `variant="field"` in forms), `CustomCombobox`, `DatePicker`, `ColorInput` (a colour the user owns as data), `Pagination`, `NumberInput` (+ `NumPadPopup`). Never native `<select>`, `type="date"`, `type="number"`.
  - `AppHeader` (stand-alone tool/3D app top bar), `PageActions`, `SidePanel`, `RefreshButton`, `ExternalLink`, `Markdown`.
  - Loading: `Skeleton` / `SkeletonCard` / `SkeletonGrid` / `SkeletonRows` / `PageSkeleton` (`shape="cards|list|detail|workspace"`, quiet `motion-pulse` opacity pulse, stops under reduced motion; never a shimmer / moving sheen, neither for page loading nor on a register / sign-up page); no "Đang tải…" text or page spinners. Only exception: `BootLoader` (below).
  - States (§13, §13c): `EmptyState variant="first-use"` (one icon, one sentence, one primary action) or `"no-results"` (+ `onClearFilters` → "Xoá lọc"); hide the title-row primary while the empty state shows its own; `ErrorState onRetry`, `NotFound`, `Forbidden` (link home). Each route group ships `loading.tsx` (`<PageSkeleton shape inShell />`), `error.tsx` (`<ErrorState headingLevel={1} onRetry={reset} />`), `not-found.tsx` (`<NotFound />`), plus root `app/error.tsx` and `app/global-error.tsx`; `npx semi example states`.
  - Shell and loading: `AppShell` once in `app/(app)/layout.tsx` (never in a page, `app-shell-in-page`); items routed by `href` (`shell-nav-href`); the session check once in that layout, best on the server; before the layout is known `if (!session) return <BootLoader />` (centred spinner, layouts only, `boot-loader-place`); content loading is a `loading.tsx` beside the layout with `PageSkeleton`, never a skeleton around the shell (`shell-gate`).
  - Forms (§9b): `FormActions` (Huỷ ghost, then Lưu / Tạo; `moreActions` = rare ones in ⋯; `destructive` on the left: `subtle` + `trash` to discard a draft or anything with an undo, solid `danger` only to delete a stored record, after `confirmDelete`; sticky on a page, `placement="modal"` in a Modal footer), `useUnsavedGuard(dirty, { onDiscard })` (Y4: "Rời đi" always drops the draft, on every device and way out: reset it in `onDiscard`, which Semi calls once on confirm, before leaving; without it the app's state is kept. X1: asks where the values are, on a phone and a desktop: another `SubNav` item, the phone's list, a tab, a link, Back; X2: only for a record edit or written text, never for search, filters, view options or a one-field quick input; + `<ConfirmHost />`; `confirmLeave(() => router.push(…))` for your own navigation), `<Field kind="email|tel|number|money|url|search|password">`, `useFormValidation` (error on blur, then change) + `FormErrorSummary`; page forms `max-w-2xl`; a field problem is never a toast. Lint warnings `form-no-guard`, `action-order`, `toast-for-validation`, `field-input-mode`; `npx semi example form-actions`.
  - Confirmations: `confirmDialog({ title, message, confirmLabel, tone, icon })` + `<ConfirmHost />`, never `window.confirm`; one that stays open while its action runs: `Modal role="alertdialog" busy={…}`.
  - Feedback (§14c): one toast API: `toast.success|error|warning|info(title)`, `toast.undo(title, restore)` (every destructive action: Hoàn tác, 8 s), `toast.promise(p, { loading, success, error })`, `updateToast`; a dangerous one asks first, `confirmDelete({ name })` (names the object, red Xoá, Huỷ), then still offers the undo (§14c); a toast only when the result is not in front of the user, or the action is dangerous or serious (an email sent: `toast.undo` holding the send), never after a save or switch the screen shows, never for a chat message, never a modal; no toast libraries or local wrappers (`local-toast`, warning). On a phone a toast is an iOS-style banner (slides down from the top, swipe up dismisses, the timer pauses while touched, blurred translucent material; nothing to do in an app).
  - Replies (§14b): every reply or chat box is `ChatComposer` (send inside; `emptyAction` in its place while empty, `triggers` for / snippets, `sticky` under a thread). On a phone only the composer rises over the keyboard (built in; `Modal` too). A chat between people (short messages): `MessageThread` + `ThreadMessage` (opens at the newest, never past its start; follows your own send, else "jump to latest"; `status` sending / failed + `onRetry`, else `time`), the composer after it. **Email and other long reading are not chats** (mail recipe): sender, recipients, time, attachments; "Trả lời" in the header; reply / new mail open the composer form; send holds behind `toast.undo`. Long unbroken text wraps; one-line rows cut it (`Item truncate`).
  - Pickers on phones (§9b): a form field's list sits beside the field, never over it (no sheet; sheets are for filters); option `icon` = the chosen mark; a chosen option has a check.
  - AI chat (§14b): the app's chat `<AIChat history={useChatHistory(`assistant:${user.id}`, { load, save } | "local")} onSend onStop onRetry empty toolbar />` (a list of conversations and one of them, ‹ back, no "+"; the list: a plain "new" row, a gap, "Lịch sử", rows newest first with the first message and a muted time of the last one (`ChatItem.at`: "14:05", "Hôm qua 14:05", "Hôm kia 09:12", weekday, "12/11 09:12"), a ⋯ with Delete + undo (`store.remove`); `onSend` calls `send(message, pendingAnswer)` first and streams into `update(id, …)`), a page's panel `<AIChat messages busy onSend onNewChat />` (or `ChatPanel` > `ChatView` > `ChatList` + `ChatComposer` with `UserMessage` / `AssistantMessage` / `ChatError` / `ChatThinking` / `ChatIntro` / `ChatSuggestion`). The panel is a floating window that never blocks the page and opens from the bottom (a phone has × only, from `md` also minimise; give the shell's `header.floatAction` `opensChat: true` so there is one button) (`placement="workspace"` docks it in a tool); the app's chat is mounted once in the shell and stays everywhere, a page's chat leaves with the page (child routes keep it: `scope`). UI only: the app keeps messages and streaming; the provider → model → effort chips are `toolbar={<ChatModelPicker providers models efforts … />}`. Never a local composer or bubbles.
- **Style Constants (`@semi/ui/styles`):**
  - `surfaces.ts`: `SHELL_OUTER`, `SHELL_ASIDE`, `SHELL_MAIN`, `SHELL_CONTAINER`, `CARD`, `CARD_ROW` (the padding of a card that holds switch / radio / checkbox rows: `px-4 py-2`), `PRESSABLE` (an app's own clickable tile / row on a link), `ROW_PANEL` + `ROW_MENU_TRIGGER` (a row with a ⋯ `Menu inRow`), `CARD_HOVER`, `CARD_BORDERED`, `CARD_BORDERED_HOVER`, `CARD_ACTIVE`, `HERO`, `TILE`, `SECTION_*`, `COUNT_PILL`, `EMPTY`, `ICON_BTN*`, `STATUS_PILL`, `STATUS_DOT`, `TONAL_SURFACE`, `TONAL_CONTAINER`, `TONAL_HOVER`, `BADGE_BASE`, `BADGE_OVERLAY`, `STICKY_TOOLBAR`, `MODAL_*`, `FIELD_LABEL`, `FIELD_INPUT`, `FIELD_TEXTAREA`.
  - `buttons.ts` (1.0 variants): `BTN_SUBTLE` (default), `BTN_SURFACE`, `BTN_INVERSE` (a card's / list title row's main action), `BTN_OUTLINE`, `BTN_GHOST`, `BTN_PRIMARY` (the one main button of a page, dialog or nav: neutral, brand by opt-in), `BTN_BRAND` / `BTN_SECONDARY` (brand, opt-in), `BTN_DANGER` (solid red), `BTN_DANGER_SUBTLE` (the danger tint), `BTN_ICON`, `BTN_LG` (40px: the one CTA of a page header), `BTN_SM`, `BTN_XS`, `BTN_PILL` (24px pill), `MODAL_BTN_*` (`MODAL_BTN_SUBTLE` for cancel). Attention: `CountBadge` / Button `badge` (brand fill, 99+), `NewTag` ("Mới").
  - `appChrome.ts`: `HEADER_ICON_*`, `headerPrimary`, `HEADER_PILL`, `VIEWPORT_*`.
  - `utils.ts`: `cn`, `FOCUS_RING`, `PRESS` / `PRESS_ICON` / `PRESS_ROW` (the press of a button or control, three sizes by width: `motion-safe:active:scale-(--motion-press)` 0.98, `-icon` 0.95, `-row` 0.99), `HIT_AREA`, `SEGMENT_ON`, `OVERLAY`.
- **Hover & press (§4g, #218):** hover in 150ms (`transition-hover`), shown on any device with a hovering pointer (`hover:` follows `any-hover` in `base.css`: an iPad with a trackpad gets hover). Buttons and controls press with `PRESS` (98%), an icon-only control under about 48px with `PRESS_ICON` (95%), a wide pressed row with `PRESS_ROW` (99%): about 2px whatever the width, on the element itself, none under reduced motion; rows, cards, list items, options and field triggers never shrink, they keep their hover fill while pressed (`PRESSABLE` for an app's own tile on a link); a text link dims (`active:opacity-70 transition-hover`); a nav item, tab or tab bar item carries `data-nav-item` (`"tab"` for a tab) and presses to 99% (a tab or tab bar item 98%) and back; it plays once more only when something else chose it, never for the item just pressed. Every enabled pressable needs one of these (`tests/press-sweep.spec.ts`). Never hand-write `active:scale-*` (not even `scale-[0.98]`) or `duration-*` on a control (`hand-press`, warning).

**Not the generic AI screen (§19):** one main block per screen (`KpiCard featured`, not four equal cards) · KPI icons
neutral, colour only for a status (`decorative-icon-tones`) · no three feature cards with icons and vague promises: proof
(a real number, a quote, a product shot) · icons only where they help scanning · sample text from the brand brief ·
plain sections and white space next to cards. Title weight (400 / 500) and figure font come from Semi's tokens; density,
type scale and text size are the product's (`data-density`, `data-type-scale`, `data-text-size` on `<html>`, `semi-lint.json`).
**Control size** is a region's: `data-control-size="small|regular|large"` or `controlSize` (28 / 34 / 40px, rows 36 / 44 / 52,
44 on touch); compact defaults to small; one size per bar, not `size="sm"` here and there (docs/TOKENS.md).

**Density budgets (§4c, measured on the rendered page: `npx semi density <url>`, `test:ui`):** text ≥ 12px from a
box's sides, ≥ 8px from top / bottom (`tight-box`) · list rows ≥ `h-control` when clickable, 6px around their text
(`tight-row`: `Item`, `Menu`, `DataTable`) · ≤ 3 frames deep (`box-nesting`) · ≤ 4 text sizes (`type-mix`) and ≤ 3
colours (`colour-noise`) per box · 1 filled brand button per view (`primary-actions`) · ≥ 8px between boxes
(`cramped-boxes`) · one line between two things (`double-line`). Lengths scale with density. `data-density-view` on a
frame that stands for a whole screen (preview, sample app); `data-density-skip="<reason>"` only on a specimen.

## Anti-patterns & Token Rules (enforced by `npx semi-lint`)

- **Compose, never re-create (0.30.0):** no raw `<button>/<input>/<textarea>/<table>` (`raw-control`), no other UI or icon kit (`foreign-ui`), no own `Card`/`Badge`/`Tooltip`… (`local-primitive`), no hand-made overlay or spinner (`custom-overlay`, `custom-spinner`), no `<div onClick>` (`click-target`: `<Card onClick>` is keyboard-ready) or bare `outline-none` (`focus-hidden`), no emoji icons (`emoji-icon`).
- **No escape hatches:** `p-[13px]` / `z-[9999]` / `bg-panel/[0.05]` / `bg-[var(--semi-…)]` (`arbitrary-value`; one exception: the pair `pt-[0.12em] -mt-[0.12em]` in one class string, not in `@apply`), `shadow-sm…2xl` (`tw-shadow`), `uppercase` (`text-case`), `leading-*` but tight/none (`leading-override`), colours or type in `style={{}}` (`inline-style-value`) or in `.css` (`css-raw-value`).
- **The baseline only shrinks:** `--update-baseline` refuses new hits; `--accept-new` only after a Semi upgrade or with the user's OK; `semi-lint --ci` fails a PR whose baseline, skips or disabled rules grew.
- **No literal palette colors (`no-literal-palette`):** Never use direct physical classes like `bg-white`, `text-slate-900`, `border-slate-200`, `divide-slate-100`, `bg-slate-50`, `bg-gray-800/900`. Always use Semantic Tokens (`bg-panel`, `bg-field`, `text-strong`, `text-body`, `text-muted`, `border-line`, `divide-divider`).
- **No fixed chromatic text (`no-fixed-tone-text`):** `text-emerald-400`, `text-rose-700 dark:text-rose-300`, `fill-sky-500` → `text-strong`, `text-*-fg`, `text-tone-<hue>`.
- **No brand scale for states (`accent-state-token`):** `ring-primary-500/50`, `bg-primary-500/15`, `border-primary-500/30` → `outline-focus`, `bg-item-selected`, `border-outline-line` (themed, checked in both themes).
- **No brand-scale fills (`primary-fill`):** `bg-primary-500 text-white`, `border-primary-500` → `bg-primary hover:bg-primary-hover text-on-primary`, `border-outline-line` / `border-focus`. The `primary-50…900` scale is removed in 1.0; charts use `chart-1…8`.
- **No arbitrary colours / sizes:** `bg-[#…]`, `text-[rgb(…)]` (`hex-colour-class`), `"#fff"` in style props or configs (`literal-colour-value`), `text-[13px]` (`arbitrary-text-size`).
- **No solid pastel surfaces (`no-solid-pastel-surfaces`):** Never use solid pastels (`bg-*-50`, `border-*-200`) for cards, rows, or containers; in dark mode they turn into glaring light rectangles. Use the themed status surfaces (`bg-warning-bg border-warning-border text-warning-fg`, also danger / success / info) or standard `bg-panel`.
- **Tones are for categories, not surfaces:** a category colour sits on a tag, a tile or a dot (`<Badge tone>`, `TILE_TONES`, `TONAL_SURFACE` / `TONAL_HOVER`: a 10% tint, a 20% line, `text-tone-<color>`); cards, rows and buttons stay neutral (a selected row `bg-item-selected`, a checked one `bg-item-checked`).
- **No Card class override (`card-class-override`):** `<Card>` (`interactive`, `active`) owns its surface: no `bg-*` / `shadow-*` in its className.
- **Surfaces & Shadows:** Gradients (also `bg-linear-*` / `bg-radial` / `bg-conic`), glow, `shadow-[0_0_…]`, `shadow-sm/md/lg` are banned; the one exception is an edge fade that signals more content, built into Semi (scrolling panels, chip and tab rows, cut-off lists; never a copy, C-022). No blur of your own either (`backdrop-blur-*`, `backdrop-filter`: `own-blur`, warning): the one blurred material is the phone toast banner, which `ToastHost` draws (C-154). Cards separate by tone (`bg-card`), not borders or shadows (`shadow-card` is none; `<Card bordered>` only for a dense data view).
- **Typography:** `font-bold` or a heading above 500 (but `text-lead` titles at 600 and `TextTabs` at 700), `text-[9|10px]`, `text-xs/sm`, uppercase labels, ALL CAPS buttons.
- **Shell structure (`app-shell-in-page`, `shell-gate`, `shell-nav-href`, `boot-loader-place`):** AppShell only from a layout; no `if (!ready) return <PageSkeleton />` before it; `href` on page items, not `onSelect` + `router.push`; `BootLoader` only as the layout's boot gate.
- **Radii (`radius-token`):** `rounded`, `rounded-sm/md/lg/xl/2xl`, `rounded-[Npx]` (they ignore the shape tokens); `[data-style=…]` selectors (there are no styles since 1.0).
- **Navigation & Layout:** fixed `border-r` sidebars or `-translate-x-full` hamburger drawers (use `AppShell`: its phone drawer) · local `ui.tsx` wrapper barrels (`PageHeader`, `Select`, `Input`, `Button`, `Modal`): use `Button`, `Field` + `Input`, `CustomSelect`, `Modal`, `EmptyState` from `@semi/ui`.
- **Icons & Controls:** emoji / ✕ ✓ glyphs, a stroke outside 1.75–2.4, inline `<path>` · native `<select>` / date / number inputs, `window.confirm` · "Đang tải…" text (a progress step label or a `role="status"` line is fine) · Home button in app headers, page subtitles, a second text button on the page title row.
- **Content colours:** illustrations and data palettes go under `skip` with a reason per file (`"skip": { "literal-colour-value": { "lib/scenePalette.ts": "data colours: 3D scene" } }`; `literal-colour-value`, `inline-svg-path`, `no-literal-palette` only), not in the baseline. `font-mono` only on code (`<code>`, `<pre>`, `CodeBlock`, `Terminal`, code editors); `max-w-4xl…6xl` only on dialogs and drawers.

## Component inventory

<!-- generated:components:start (scripts/build-manifest.mjs) -->
**Components (195)** — full props / summaries in `node_modules/@semi/ui/components.json`:

- `Agent`: `Reasoning`, `ToolCall`, `Sources`, `Citation`, `TaskList`, `ActionConfirmation`, `FileTree`, `ContextMeter`
- `AppHeader`: `AppHeader`
- `AppShell`: `AppShell`
- `AspectRatio`: `AspectRatio`
- `Attachment`: `Attachment`
- `Badge`: `Badge`
- `Breadcrumb`: `Breadcrumb`
- `Button`: `Spinner`, `Button`
- `ButtonGroup`: `ButtonGroup`
- `Calendar`: `Calendar`
- `Card`: `Card`
- `CardActions`: `CardActions`
- `Carousel`: `Carousel`
- `Chart`: `BarChart`, `LineChart`, `DonutChart`, `Sparkline`
- `Chat`: `ChatAvatar`, `ChatThinking`, `UserMessage`, `AssistantMessage`, `ChatError`, `ChatCopyButton`, `ChatIntro`, `ChatSuggestion`, `ChatSuggestions`, `ChatList`, `ChatComposer`, `ChatModelPicker`, `ChatView`, `ChatPanel`, `ChatAnswer`, `AIChat`
- `CheckRow`: `CheckRow`
- `Chip`: `Chip`
- `Choice`: `Checkbox`, `Switch`, `RadioGroup`
- `CodeBlock`: `CodeBlock`
- `ColorInput`: `ColorInput`
- `Command`: `Command`, `CommandDialog`, `CommandPalette`
- `CountBadge`: `CountBadge`, `NewTag`
- `CustomCombobox`: `CustomCombobox`
- `CustomSelect`: `CustomSelect`
- `DataTable`: `DataTable`
- `DatePicker`: `DatePicker`
- `DescriptionList`: `DescriptionList`, `DescriptionItem`
- `DetailOverlay`: `DetailOverlay`
- `Disclosure`: `Collapsible`, `Accordion`
- `Drawer`: `Drawer`
- `ExternalLink`: `ExternalLink`
- `FeatureIntro`: `FeatureIntro`
- `Feedback`: `Alert`, `Progress`, `Avatar`, `LetterAvatar`, `EmptyState`
- `Field`: `Field`, `Input`, `Textarea`
- `FileDrop`: `DropZone`, `FileDrop`
- `FilterChipRow`: `FilterChip`, `FilterOptions`, `FilterChipRow`
- `FilterPanel`: `PhoneFilterBar`, `FilterPanel`
- `FilterSheet`: `FilterSheet`
- `FormActions`: `FormActions`
- `FullscreenRow`: `FullscreenRow`
- `GuidedEmptyState`: `GuidedEmptyState`
- `HintTextarea`: `HintTextarea`
- `Icon`: `Icon`, `IconTile`
- `InputGroup`: `InputGroup`
- `InputOTP`: `InputOTP`
- `Item`: `Item`, `ItemGroup`
- `Kbd`: `Kbd`
- `KpiCard`: `KpiCard`
- `LargeTitleScope`: `LargeTitleScope`
- `ListReader`: `ReaderHeader`, `ListReaderLayout`
- `LoadMore`: `LoadMore`
- `Markdown`: `Markdown`
- `MediaCard`: `MediaCard`
- `MegaMenu`: `MegaMenu`
- `MessageThread`: `MessageThread`, `ThreadMessage`
- `MinimalHeader`: `MinimalHeader`
- `MobileTabBar`: `MobileTabBar`
- `Modal`: `Modal`
- `MultiCombobox`: `MultiCombobox`
- `NavigationMenu`: `NavigationMenu`
- `NumPadPopup`: `NumPadPopup`
- `NumberInput`: `NumberInput`
- `OptionCards`: `OptionCards`
- `OptionSheet`: `OptionSheet`
- `Overlay`: `Tooltip`, `Menu`, `ContextMenu`, `Menubar`
- `Page`: `SubNav`, `PageSection`, `PageGrid`, `Page`
- `PageActions`: `PageActionsProvider`, `PageActionsSlot`, `PageActions`
- `PageEnter`: `PageEnter`
- `PageTitle`: `PageTitle`
- `Pagination`: `Pagination`
- `PillTabs`: `PillTabs`
- `Popover`: `Popover`, `HoverCard`
- `Prose`: `Prose`
- `QRCode`: `QRCode`
- `RefreshButton`: `RefreshButton`
- `Resizable`: `ResizablePanels`
- `RouteHeader`: `AccountMenu`, `RouteHeader`
- `RouteHeaderBanner`: `RouteHeaderBanner`
- `ScrollArea`: `ScrollArea`
- `SearchInput`: `SearchInput`
- `SearchPill`: `BarActions`, `StickyContextBar`, `SearchPill`
- `SectionHeader`: `SectionHeader`
- `SegmentedControl`: `SegmentedControl`
- `Separator`: `Separator`
- `SidePanel`: `SidePanelToggle`, `SidePanel`
- `Skeleton`: `Skeleton`, `Loading`, `SkeletonCard`, `SkeletonGrid`, `SkeletonRows`, `SkeletonList`, `SkeletonTable`, `SkeletonDetail`, `PageSkeleton`, `BootLoader`
- `Slider`: `Slider`
- `SplitButton`: `SplitButton`
- `States`: `ErrorState`, `NotFound`, `Forbidden`
- `StepIndicator`: `StepIndicator`
- `SubpageToolbar`: `SubpageToolbar`
- `Table`: `Table`, `THead`, `TBody`, `TR`, `TH`, `TD`, `CellStack`
- `Tabs`: `Tabs`
- `TaskHost`: `TaskHost`
- `Terminal`: `Terminal`
- `TextTabs`: `TextTabs`
- `ThemeProvider`: `ThemeProvider`, `ThemeToggle`, `ThemeSwitcher`
- `ThemeScript`: `ThemeScript`
- `Toast`: `ToastHost`
- `Toggle`: `Toggle`, `ToggleGroup`
- `Toolbar`: `Toolbar`, `ToolbarButton`, `ToolbarItem`, `ToolbarGroup`, `ToolbarSeparator`
- `ViewSwitch`: `ViewSwitch`
- `WorkspaceLayout`: `WorkspaceLayout`, `WorkspaceHeader`, `WorkspaceSection`, `Stepper`
- `confirmDialog`: `ConfirmHost`
- `formValidation`: `FormErrorSummary`
- `locale`: `SemiLocaleProvider`
- `logos/Logo`: `Logo`
- `matchText`: `MatchText`

**Hooks:** `useAppShell`, `useHotkey`, `useRegisterCommands`, `useDetailParam`, `useField`, `useListSelection`, `useFilterParams`, `useCoarsePointer`, `useSubScreen`, `useRecordCrumb`, `useTheme`, `useOptionalTheme`, `useThemeChoices`, `useThemeUtility`, `useScrollLock`, `useBackdropClose`, `useFocusTrap`, `useDialog`, `useChatHistory`, `useAnchoredPosition`, `useFormValidation`, `useSemiLocale`, `useChunked`, `useScrollEdges`, `useTouchDevice`, `useFullscreen`, `usePagedList`, `useTabParam`, `useUnsavedGuard` · **Functions:** `navScript`, `isoDay`, `parseDay`, `chipClass`, `chipIconClass`, `filterCommands`, `openCommandPalette`, `openDetail`, `isSelecting`, `pageWindow`, `startTask`, `themeChoices`, `themeScript`, `updateToast`, `dismissToast`, `focusFirstField`, `ensureFocusModality`, `appManifest`, `appMetadata`, `appViewport`, `closedByBrowser`, `scriptedStep`, `normalizeHex`, `hexToHsl`, `hslToHex`, `confirmDialog`, `confirmDelete`, `kindAttrs`, `readFilterValues`, `readFilters`, `writeFilters`, `clearFilters`, `activeFilterCount`, `toQueryString`, `parseSort`, `formatSort`, `readSort`, `writeSort`, `composeRefs`, `cloneTrigger`, `normalizeSearch`, `searchRows`, `sortRows`, `isLogoName`, `logoSrc`, `matchRange`, `isTouchDevice`, `currentSearch`, `hasStep`, `isStep`, `isPopping`, `popEntry`, `entryId`, `resultsSearch`, `navigationApi`, `subscribeUrl`, `holdPending`, `flushPending`, `writeSearch`, `patchSearch`, `replaceFilters`, `isInstalledApp`, `cn`
<!-- generated:components:end -->

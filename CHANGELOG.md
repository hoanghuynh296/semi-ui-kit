# Changelog

All notable changes to the **Semi Design System** (`@semi/ui` and `ui-kit` plugin) are documented in this file.

## Unreleased

- **Changed (trial): a phone's item screen of a two-column page has one title row,** as on iOS: `‹` + the item's name (the `h1`) with the page's `actions` at its end, in place of the page title and the back row under it. A labelled action with an icon shows the icon alone there (its label stays the accessible name); the thin bar of a title scrolled away keeps `‹`; with a record open the reader's `‹` is the only back control and the row holds just the actions. The list screen, wider screens and other pages are unchanged. *Migration:* none; check that the main action of a two-column page has an `icon`, that no test expects the page title on a phone's item screen, and that a test which selects `h1` by CSS takes the visible one (the page holds both; the hidden one is out of the accessibility tree).
- **Fixed: one history model for two-column pages, records and dirty forms (owner feedback; `DESIGN_SYSTEM.md` §4a History):** choosing another `SubNav` item with a record open closes it and drops its history entry (it came back to the old item); `useDetailParam().close()` stays on the item shown, can be called twice, and URL writes right after it land on the list's entry; a record opened from a phone's list closes to the list (was an item screen); a link to the page without `?sub=` selects the default item (the URL and the selection disagreed); `useUnsavedGuard` no longer asks on another `?sub=` item or on a phone's way back to the list (nothing is lost there). `close()` after a reload needs no `sessionStorage`. *Migration:* drop a `close()` or `setParams` written in `onSelect` to close a record (harmless if left). A form whose values live inside a section that unmounts on a switch must move them to the page component.
- **Fixed: on a phone the `‹` of a title row without actions is centred on the title's first line** (was 3px above it with touch, more with a mouse in a narrow window).
- **Changed: the home title row on a phone with the tab bar:** when the home page has its own `actions` too, the header's actions take a line of their own above the title, at the right; title and action stay on one line below. Before, the row wrapped by label width and put the icons under the action.
- **Changed: a two-column page writes `?sub=` on every width:** a chosen in-page `SubNav` item is in the URL on wide screens too (replaced, not pushed), an `activeId` changed by the app follows it, and Back / Forward calls `onSelect` again. *Migration:* drop a `useTabParam` or own param that mirrored the same choice; keep `activeId` in `useState`.
- **Changed: a phone's list screen has no selection:** no `SubNav` row is highlighted or `aria-current` there.
- **Added: `useSubScreen()`**: `"list"` / `"item"` inside a two-column `Page` on a phone, else `null`.
- **Changed: `SubNav` with a `leading` mark** puts every icon and mark in one 24px column, so labels align.
- **Changed: the phone's account row** is named with everything it shows ("Tài khoản: Lan Anh, lan@…", axe `label-content-name-mismatch`), shows `⌄` (it is a menu), and leaves out `account.items` whose `href` is in Settings.
- **Fixed: "Encountered a script tag while rendering React component" in development:** `Page` and `AppShell` render their before-paint scripts from the server HTML only.
- **Changed: phones with the bottom tab bar have no header bar (owner decision, C-105):** an `AppShell` with `mobileNav="tabs"` (or only `mobileTabIds`) hides its route header below `md`. The way back is a `‹` to the parent crumb in the title row (deeper screens only); `header.actions` / `header.right` are at the end of the title row of the home screen; `header.account` is a row on top of Settings; a title that scrolls away collapses into a thin bar. From `md` and with the drawer nothing changes. **Apps with the tab bar must check:** (1) search, assistant and other header actions now open from the home screen only: it is the first nav item unless you set `homeId` (`homeId={false}` for an app with no dashboard: they go on Settings); (2) the Settings nav item needs id `settings`, or set `settingsId`, else the account avatar stays on the home screen; (3) `header.left` and `header.middle` are not shown on phones: put what people need there in the page; (4) pages need a Semi title row (`Page title`, `PageTitle`, `TextTabs`, `SubpageToolbar title`) for the way back and the actions to sit in; any other page gets them in a row at its top; (5) a browser test that looks for the route header at phone width must look in the page. No code migration.
- **Added: `AppShell homeId` and `settingsId`** (phones with the tab bar, above).
- **Changed: on a phone a two-column page's `SubNav` is the page's main screen (owner decision, C-102):** below `md` a `Page layout="two-column"` with a `<SubNav>` opens on the list of its items (sections, labels, icons, counts, a `›` per row) under the title row; a tap opens that item's screen, with a back row under the title (`‹` + the item's name, `data-page-subnav-back`) that returns to the list. It replaces the select-like trigger and its sheet (#196) on phones; from `md` the trigger stays where list + reader + SubNav do not fit. The screen is in the URL: `?sub=<id>` (new view param; a tap on an item without `href` pushes it, Back returns, a deep link selects the item), an `href` item's own route, `?sub=` (empty) for the list at an item's own URL; a URL with `?open=` / `?tab=` opens on the item's screen. An inline script sets it before paint (no wrong screen on load); focus moves to the back row and back to the item's row; a window that narrows keeps the active item's screen. Also: on a phone an open record (`ListReaderLayout` in place of its list) keeps the page's title row when it holds `actions`, so compose stays reachable (was hidden with the header). `PageTitle` marks its row `data-page-title-row` and its actions `data-page-actions`. *Migration:* nothing is required. Check three things: (1) title a two-column page after the area ("Cài đặt", "Hộp thư"), not the active item (the list screen shows the title; the back row names the item); (2) an app that builds links to an in-page item can add `?sub=<id>`; a route item needs its own route, and the area's index should not redirect to the first item (it is the phone's list); (3) an app test or CSS that relied on `[data-page-subnav-trigger]` below `md` now finds the list (`[data-page-subnav]`) or the back row.
- **Added: `SubNavItem.leading`, a logo in place of the icon:** a source menu (Facebook, Zalo) shows the brand's `Logo` (`leading: <Logo name="zalo" size="sm" />` from `@semi/ui/logos`); `icon` still takes an icon name. *Migration:* none.
- **Changed: the phone bottom sheets look and behave like Apple's (owner feedback; part of 1.13.0, #379):** `FilterSheet` is one sheet in iOS's inset grouped look: a `bg-canvas` surface, rows in rounded `bg-panel` groups (the views and the sort, then the filters) with separators inset to the text, "Đặt lại" (disabled while no filter is set) · the centred title · "Xong" in the head, and the number of results as a footnote under the last group (was a footer of "Xoá lọc" · "Xem N kết quả"). A row pushes its options inside the same sheet with a back button (was a second sheet on top); a single pick returns to the list, Back (the back swipe, Escape) returns to the list and the next Back closes the sheet; a pushed page owns one history entry. Every row of a group has an icon or none does (a switch row too). `OptionSheet` on its own (and so a phone `CustomSelect`) has the same look, with "Bỏ chọn" · title · "Xong" in the head (was a footer). New on `Drawer`: `headStart` / `headEnd` (actions at both sides of the head, the title centred, no X) and `grouped` (the canvas surface). New locale string `resetFilters` ("Đặt lại" / "Reset"). *Migration:* none (unreleased).
- **Changed: the "Mới" / "New" tag is neutral grey in every brand (C-008 narrowed):** `NewTag` / `NEW_TAG` (`bg-new-tag` + `text-on-new-tag`) is the track fill with the strong text in both themes, not the brand at 18%; count badges and dots keep the brand fill. The brand generator no longer writes `--semi-new-tag-text-dark|light` (deprecated tokens, unused; a kit that still sets them changes nothing: `/semi-brand update` drops them). `brand-colour-use` no longer allows brand classes on `NewTag`. `Item badge` documents `<NewTag />` for "Mới" (was `<Badge size="sm">`).
- **Changed: which phone navigation an app chooses (rules only, the default stays the drawer):** the bottom tab bar (`mobileNav="tabs"`) when the product owner says phones are a main way of use; when they say nothing, tabs for 5 nav items or fewer and the drawer above 5; an explicit request from the owner wins. With tabs the page where the main job starts carries `mainAction` in its title row on phones.
- **Fixed: a `CustomSelect` phone sheet is titled by its label, and its search no longer covers the first row:** the sheet's heading (and the popover list's name) is `aria-label`, else the `Field` label, else the placeholder (was the placeholder, "Chọn…"). In an `OptionSheet` with a search (also `FilterSheet`) the search stuck 20px low, inside the sheet body's padding, over the first row (a chosen first row sat half hidden); it now sits at the top edge. `FieldState` gets `label` (the label's text).
- **Changed: one place for the theme choice (rules only):** in an app, the route header's account avatar menu; only an app with no avatar menu puts `ThemeSwitcher` in its settings page, and `useThemeUtility()` is for an app with neither. `ThemeSwitcher variant="menu"` and `ThemeToggle` are for screens outside an app (docs, marketing).
- **Changed: icon-only buttons beside ⋯ (rules only):** at most two icon-only buttons in a row beside ⋯, which does not count; a third goes into ⋯ (G8, `semi-ui` skill, `DetailOverlay actions`).
- **Fixed: in `AppShell` the bottom fade of a long scrolling `Page` stays at the bottom of the card (owner feedback):** the shell container under a scrolling `Page` kept the card's height (`min-height: 0`) while the page ran past it, so the fade, which follows that box, sat at the card's height and scrolled up into the page. The container is now as tall as its page (also with `flush`); a `fixed` Page keeps the card's height. v1.12.0 had the same bug.
- **Changed: rules review, one statement per rule, docs match the code (#370; part of 1.13.0):** no component or lint behaviour changes. Fixed: the phone filter setup in QUICK_REF left 640-767px without filters; DESIGN_SYSTEM still gave `PhoneFilterBar` + `FilterPanel` as the phone rule (now the `config` button + `FilterSheet`), 32px nav and header controls, a ring focus, weight 400 for big `TextTabs` and compact at 34px; the control size tiers are now stated in DESIGN_SYSTEM and the app rules block; component docs and the SKILL follow the current phone filters, sheets, title size and `tools`; `semi-lint` messages drop fixed type sizes, `ring-focus`, the missing `Sheet` export and the 34-only control height. *Migration:* none; `/semi-sync` refreshes the rules block.
- **Added: `FilterChipRow inline`, one filter with few options shown in full (#385; part of 1.13.0):** where `filters` holds exactly one `multi` or `single` filter with at most 10 options ("All" not counted), every option is on the row: a `SegmentedControl` (single with `clearValue`, up to 5) or toggle chips, one row at every width (scrolling sideways on phones, a chosen chip scrolled into view on load; below 640px `sort`, "Chọn" and `trailing` are hidden there, and a selection bar takes the choices' place on the same line). Rule in DESIGN_SYSTEM §4d; examples in the Filter chip row doc; test `tests/inline-filter.spec.ts`. *Migration:* none, opt-in. To adopt it on a page with one short filter: add `inline`, drop `max-sm:hidden` from the row, keep only the sort behind `SearchPill config` (a sort-only `OptionSheet`), or drop `config` without a sort.
- **Changed: control size tiers, a region picks small 28 / regular 34 / large 40 (#383, C-071, C-072; part of 1.13.0):** new `data-control-size="small|regular|large"` (on `<html>` as the product default, or on any wrapper; inner wins) and a `controlSize` prop on `DataTable`, `FilterChipRow`, `Drawer`, `SegmentedControl` and `PillTabs`. `h-control`, `h-field` and table cells (36 / 44 / 52; new `h-row`) follow the tier; `h-control-sm` (28) and `h-control-lg` (40) are the fixed sizes of `Button size="sm" | "lg"` (`BTN_SM`, `BTN_LG`). Every tier is at least 44px on touch under a text size. Always regular: menus, listboxes, pickers, popovers and hover cards, dialogs (`ConfirmHost` and `TaskHost` too), `FilterPanel`, `DetailOverlay`, `Chat` / `ChatPanel` with `placement="screen"` and `AppShell`'s phone nav. Only `Drawer` follows the product default or its `controlSize`; `FilterPanel` / `DetailOverlay` get small only through an inner `data-control-size="small"` wrapper. New lint warning `control-size-mixed` (error in 1.0, C-021); `semi-lint.json` takes `"controlSize"`. What looks different with a mouse:
  - **`data-density="compact"` now defaults to `small`:** controls and fields 28px (were 34), table rows 36px (were about 39.6), `lg` buttons 40 (were 36), `sm` buttons 28 (were 25.2). The items of `SegmentedControl` / `PillTabs` are 22px (were 25.2): under the 24px of WCAG 2.5.8, they pass only by its spacing exception with a mouse. Table cell padding is 4px (was 7.2). The text stays compact's.
  - **`data-density="airy"`:** table rows 44px (were about 50.6) with 8px cell padding (was 9.2), `sm` buttons 28 (were 32.2), `lg` buttons 40 (were 46), the items of `SegmentedControl` / `PillTabs` 28 (were 32.2). `h-control` stays 34. These sizes are computed from the density unit.
  - **Regular (no density):** nothing changes.
  - A region with `data-control-size="small"` (or `<html>`) reads `text-control` for `text-ui`; typed text on a phone stays 16px or more.
  - **What apps must do:** nothing is required. A compact app that wants 34px controls and 44px rows sets `data-control-size="regular"` on `<html>` (and `"controlSize": "regular"` in `semi-lint.json`) once. An airy app that wants its old taller rows puts a height on its cells (`<TD className="h-12">` still wins). A bar that mixed `size="sm"` buttons with regular fields sets `controlSize="small"` on its region instead. An app's own popup mounted in `<body>` adds `data-control-size="regular"` if it must not follow a small product default.
  - UNVERIFIED: a real iPhone and iPad.

- **Changed: on wide screens filter and sort share the row of the search when the bar is wide enough (#380; part of 1.13.0):** from 1024px (`lg`) `StickyContextBar` lays its children out as one wrapping row: beside a 16rem search (`SearchPill`), the filters slot (`FilterChipRow`, a select, or the inline choices of #385) takes the rest when the bar has room for its reserved width; before, the filters always stacked under a full-width pill. The reserve is 30rem for a `FilterChipRow` (bar content of 748px or more), 46rem for one with page views (1004px), 16rem for any other slot (524px), and only wider content counts instead, so selection mode, a ticked row or another sort never add or remove a row. In a narrower bar the filters drop to their own row and the search fills the first, as before. The stuck bar keeps the same layout; while the pinned actions show, the pill shares its 16rem with them. Below 1024px nothing changes; a search alone, or one whose slot is hidden at that width, stays full width. Pages that put the search and its filters in a `StickyContextBar` get it with no change (the docs page `/icons/` too). *Migration:* none. Rule in DESIGN_SYSTEM §4e and the `StickyContextBar`, `SearchPill` and `FilterChipRow` docs; test `tests/same-row.spec.ts`. *Not in this change (deferred):* the same row inside `ListPage` layouts, and a lint that flags a filter or select placed after the search outside a `StickyContextBar`.

- **Changed: the bottom fade of a scroller is an overlay, not a mask on its content (#369; part of 1.13.0):** every vertical scroller with more below (page card, nav, drawers, popovers, menus, option lists, `ScrollArea`, panels) used to fade its *children* with `mask-image`, recomputed on each scroll event, so a fast scroll lagged and "jumped", and a pinned footer or a fixed layer inside needed special cases. The fade is now the scroller's own `::after` (`[data-scroll-fade]`, a sticky box of no net height, painted in the surface the scroller sits on): it does not move with the content, works the same in a fixed, z-indexed popover as in a page (it is the scroller's own pseudo-element, so `CustomSelect`, `Overlay` and `Command` get it the same way; only the popover, `ScrollArea` and flex / grid scrollers have a spec), adds no node to a parent React owns (no `:first-child` / `space-y` / `first:` side effect), is clipped by the scroller's own radius and goes with the element; its observers and the document-wide resize / theme listeners are removed with it. A reader panel beside a list under a `StickyContextBar` now sticks the moment the bar sticks and always ends at the bottom of the view. *Migration:* none for apps that use Semi's scrollers. An app whose **own CSS relied on the mask** (a `mask-image` / `-webkit-mask-image` on the children of a Semi scroller, or a selector on them) should drop it: nothing sets it any more. An app that gives its own `::after` to a Semi scroller (e.g. `after:` classes on a `ScrollArea`'s scroller) loses it to the fade while the fade shows: put it on a child. A scroller whose `background` is only on a far ancestor is fine (the fade finds the nearest opaque surface); one on an image or a gradient is painted in the nearest colour. A scroller with `display: grid` and a row gap shows no fade (the gap before the extra row would grow its scroll range); grid with fixed / `1fr` auto rows and Firefox sticky-in-grid are unverified. `semi-lint`: the line exception for the old mask in `src/scrollFade.ts` is gone (the gradient now lives in `styles/base-global.css`); the rules for apps are unchanged.

- **Fixed: the brand kit's `semi-update.yml` ignores pull requests from forks (#336):** a fork's pull request from a branch named like the bot branch (`semi-update/<tag>`) no longer counts as open or closed, so it cannot make the run end green with nothing delivered. *Migration:* none for the kit; regenerate the workflow with `/semi-brand update` to take it.

- **Changed: the squircle exclusion covers every capsule form (#386, part of 1.13.0):** a corner or side capsule (`rounded-tl/tr/bl/br-full`, the logical `ss/se/es/ee/s/e` forms), a huge arbitrary radius (`rounded-[999px]`, `[100vmax]`, `[1e5px]`, `[100%]`, also per side) and their `!` / variant forms (`md:`, `hover:`, `dark:`) keep their round ends instead of becoming a squircle. *Migration:* none.

- **Changed: the phone filter panel is a bottom sheet; form selects are bottom sheets on phones (#379; part of 1.13.0):** new `FilterSheet` (same props as `FilterPanel`) is the panel behind the `SearchPill` config button: a `Drawer side="bottom"` (medium and large) with one iOS row per filter group and the sort, each opening its own `OptionSheet` of check rows (footer "Bỏ chọn" · "Xong"). A group's `kind` decides single (a pick closes) or multi (stays open); a search field and "Gợi ý" (new `FilterOption.suggested`) show only above 5 options; a sheet with a search opens at large, a long list at medium and grows to large on scroll. **Every `CustomSelect` is now the same sheet below 640px** (the popover stays from 640px up). Closing the Drawer gaps: `Drawer closeButton={false}` hides the X, `Drawer history` gives an open sheet one history entry so the back swipe closes it (stacked sheets one at a time; filters written to the URL meanwhile are kept), `FilterPanel` gets a `search` slot under its heading and `history`; new `CheckRow` and `MatchText` / `matchRange` (accent-insensitive match highlight). Demo: `/demo/sticky-list/?panel=sheet`. *Migration:* pass `FilterSheet` instead of `FilterPanel` where the config button opens it (same props); a `CustomSelect` on a phone that must keep the popover takes `sheet={false}`; nothing else changes (every new prop is opt-in). Not done: a windowed list (only if lists pass ~200 options). Review fixes in the same release: a long list (above 12 options, so it has a search) opens at medium and grows to large when its body scrolls (`Drawer onBodyScroll`, new), a short list with a search opens at large; `historyLayer` is rewritten on one queue (new internal `historyLayerCore.ts`), so StrictMode, a close followed at once by an open and two sheets closing together leave no stale entry or wrong query, a filter written with `push` while a sheet is open is undone by Back before the sheet closes (closing by hand pops it all), and the entry of a layer whose page was left is stepped over by Back; `FilterSheet` writes with `replace` and closes its open child with itself; the rows are one tab stop with ↑ ↓ Home End and the match count is spoken; `CustomSelect` ignores its trigger keys while its sheet is open and passes `title` and (`iconsInList`) icons to the sheet rows; the `CustomSelect` sheet has `history` on (Back closes it on a phone); `CheckRow` gets `icon`, `leading`, `title`. **UNVERIFIED:** keyboard, back swipe and touch on a real iPhone.

- **Changed: a phone list page has one round config button, and the pinned page actions sit outside the pill (#378, fixes #355; part of 1.13.0):** `SearchPill` gets `config={{ onClick, badge, label, open }}`: below 640px one round filters-and-sort button at the right end of the pill (badge = filter groups with a selection + 1 when the sort is not the default; no search field in the panel it opens). `BarActions` now goes in the new `SearchPill` `actions` prop, **outside the pill at its right**, shown only while the bar is stuck and the field is not focused: one action is a round 44px button, more than one are all in one round `•••` menu button (the primary first); icon-only, a label only with the new `BarAction.showLabel`. The `•••` uses a filled glyph (`<Icon name="more" filled />`; the stroked one was too thin). #355 is fixed: the buttons no longer fill the 44px pill and overflow its border. *Migration:* move `trailing={<BarActions … />}` to `actions={<BarActions … />}` (in `trailing` it still renders inside the pill, but its 44px buttons then overflow the pill's border, and a development warning says to move it); the old `[•••][main]` two-slot layout is gone (several actions are one `•••` menu, main first); on phones replace the `PhoneFilterBar` of a page without views or selection by `config`.

- **Added: `Page collapseHeader` and `SubNav header` (#367):** on a fixed page whose panels scroll alone (e.g. `ListReaderLayout`), everything above the body collapses when a person scrolls a panel down and the panels grow into the freed height; it opens again on a new upward gesture (wheel, touch, ↑ / PageUp / Home) from a panel at its top or from where no panel scrolls, by Shift+Tab from the first control of the body, and by itself when nothing scrolls any more (content fits). A scroll the app starts (`scrollIntoView` on a selected row) never collapses it; the hidden header is `inert`. `SubNav header` pins the page's main action (a compose `Button`) at the top of the sub-nav card. Default off: nothing changes for existing pages. Demo: `/demo/collapse-reader/`. A collapsed header keeps a visually hidden "Hiện đầu trang" / "Show page header" button as the first stop of the body for keyboard and screen reader users; ↑ on a row that handles the key itself no longer opens it. *Migration:* none; `collapseHeader` is off by default (no action), `SubNav header` is optional.

**Summary (v1.13.0 group, #357; the owner approved the five Apple consistency rules).** Every control now follows one set of rules, measured on all 114 component pages: **one focus look**, **one regular height** (34px on a pointer, 44px on touch), **concentric radii**, **capsule vs rounded rectangle by one rule**, and **continuous corners** behind one token. Apps get the new look without code changes; fields are 2px shorter and the focus outline replaces the ring. Warnings (`height-token`, `focus-style`, `motion-raw`) tell an app's own code where it still differs. Compact layouts will see a second height change: compact controls are 34px for now, and control size tiers (#383, v1.13.0) will make compact default to small.

**What apps must do.** Run `/semi-sync` (no migration script: nothing can be rewritten safely). Check by hand:
1. **Own controls with a raw `h-8…h-12`, `w-8` or a `focus-visible:ring-*`:** use `h-control` / `h-field` and `FOCUS_RING` (`semi-lint` warns, `/semi-check` lists them).
2. **Layouts that counted on 36px fields or 32px buttons:** both are 34px now (the touch size stays 44px). **The `data-text-size="legacy"` opt-out follows the 34px control token too:** it is no longer exact for control heights (field, modal close, `h-control`), only for text. **Compact layouts:** compact controls are 34px for now; control size tiers (#383, v1.13.0) will make compact default to small, so expect a second height change.
3. **Brand kits:** nothing to rebuild (no brand token changed).
4. **To keep round corners instead of continuous ones:** set `--semi-corner-shape: round` on `:root` (the one token; browsers without `corner-shape`, i.e. Safari and Firefox today, already show plain radii).

**Verified.** `npm run check` (exit 0); the new corner, focus and height rules were looked at in the Chromium of the Claude app (docs site, both themes) and by the stage-1 probe on every component page.

**UNVERIFIED:** the browser specs of `test:ui` (no Playwright browser on the build Mac; CI runs them), a real iPhone and iPad, Safari `corner-shape`, Firefox.

### Added

- Token `--semi-corner-shape` (`squircle`; `round` turns continuous corners off) and one rule giving every `rounded-*` box except `rounded-full` that shape.
- Utilities `rounded-in-control-<n>`, `rounded-in-card-<n>`, `rounded-in-panel-<n>`: the concentric inner radius (outer radius minus an inset of *n* spacing units).
- Lint warnings `height-token` (a raw `h-8…h-12` / `w-8` on a control you press: use `h-control` / `h-field`), `focus-style` (a `focus-visible:ring-*` or a focus colour of your own: use `FOCUS_RING`) and `motion-raw` (`transition-all`, or a raw `duration-*` / `ease-*` on a control or surface: use `transition-hover` / `--motion-hover` / `--motion-slide`). Warnings now, errors in 1.0 (C-021). An owner-approved exception is allowed per line with `// semi-lint-allow <rule>: <reason>` (for example `// semi-lint-allow height-token: <reason>`); the rules are listed in DESIGN_SYSTEM.md with the other lint rules.

### Changed

- **Focus (visible):** every focusable control shows one look: a 2px outline, offset 2px, in `--color-focus` (`FOCUS_RING`; inset where an element is clipped). It replaces the ring-and-panel-offset halo (51 classes in 28 files), and the Slider thumb, Drawer handle and AppShell focus-within follow. Pagination, the number stepper and the SidePanel toggles had the browser default and now match.
- **Height (visible):** toolbar controls on `h-8` (32px) or `h-9` (36px) are `h-control` (34px, 44px on touch): AppShell nav rows and tools, Tabs, Pagination, Calendar, FilterChipRow, SearchPill clear, Carousel, CardActions, the modal close, ViewSwitch, menus' option rows. `--semi-spacing-field` 36 → 34, so inputs and selects are 2px shorter. SegmentedControl and PillTabs are 34px (thumb 28px, padding `p-0.5`), were 38px / 36px. The control height is a shape token (`--semi-spacing-control`, 34px) like the field height: **data-density no longer scales it** (a compact `h-8` was 28.8px, now 34px; padding, gaps and text still follow the density). The AppShell rail pads itself by `--spacing-control`, so its items are 34px wide (32px before), and the rail icons centre on the same line. In compact, controls are 34px for now. Control size tiers (#383, v1.13.0) will make compact default to small, so this value will change.
- **Shape (visible):** Button, Toggle and ToggleGroup are `rounded-control` on a pointer and capsules on touch; SearchPill and the RouteHeaderBanner field stay capsules (a search field is always a capsule, as on Apple platforms); ordinary inputs and selects are rounded rectangles. SegmentedControl, PillTabs, Slider and Switch are always capsules (their inner thumb and items are concentric with the capsule); chips are capsules too.
- **Concentric padding (visible):** the floating toolbar (`p-1`), chat composer, HintTextarea list and NavigationMenu panel pad `p-1`, so inner radius = outer radius − inset.
- **Corners (visible):** continuous corners in Chromium 139+ (Safari and Firefox keep plain radii); `--semi-corner-shape: round` turns them off.
- **Motion:** `transition-all` (Carousel and FeatureIntro dots) and raw `duration-*` (large title, RouteHeader, Feedback, Agent ring, AppShell nav width 200 → 300ms) use `--motion-hover` / `--motion-slide`. CardActions round buttons lose their shadow.

### Other changes in this release (not part of the Apple chain)

- **Added: `CodeBlock` highlights syntax (#381):** the block showed every snippet as plain text (no highlighter existed; the docs site's examples passed no language either). It now colours `ts`, `tsx`, `js`, `jsx`, `json`, `css`, `html`, `bash` and `python` (aliases such as `sh`, `py`, `typescript` work) with a new `language` prop; left out, the extension of `title` decides (`app/globals.css` → css), and with neither the code stays plain. A small built-in lexer (`src/highlight.ts`, no dependency, pure, so the server and the client render the same spans): colours only, no bold or italic, so nothing shifts. Token colours are the existing themed `text-tone-*` tokens (no new tokens, no raw colours), 7.09:1 or more on the block surface in both themes (measured per token, table in `docs/DECISIONS.md`). Indentation is kept (`tab-size` 2), long lines still scroll sideways, the copy button and the focusable block are unchanged; input over 40,000 characters stays plain. Every code example and import line on the docs site, and `ToolCall`'s JSON input and output, now show highlighted.
  - **Changed (visible):** the docs home page's install snippet is two blocks (a shell command, then `app/globals.css`) so each is coloured as its own language. *Migration:* none; code without a `language` or a recognised title looks as before.

- **Fixed: the docs gallery tile of `CardActions` no longer wraps text one letter per line (#376):** the example grid (`examples/card-actions/grid.tsx`) now sizes its columns by the width of its container (auto-fill, 15rem minimum) instead of the viewport. The gallery tile (`site/ComponentIndex.tsx`) is now a container of its own, so an example's `@` breakpoints follow the tile, not the whole page (`Alert`, `KPI card`, `Progress` and others no longer get the wide-page layout inside a 356px tile); `examples/card/states.tsx` uses `@lg` instead of `sm`. Docs site and examples only, no component or migration change.

- **Changed: pages with panels in a row keep 16px, not 24px, to their sides and bottom (#368):** a work or two-column page whose content has two or more panels side by side (`ListReaderLayout`, horizontal `ResizablePanels`; they mark themselves `data-panels`) spends the width on the panels. One CSS rule (`styles/base-global.css`), nothing to pass; the 32px above the header and pages without such panels are unchanged. The rule is unlayered, so a `className` padding (`px-*`, `pb-*`) on such a `Page` no longer applies; panels deeper in the page (a `ResizablePanels` widget in a card) do not count. `WorkspaceLayout` has no `data-panels`: its panel is a fixed 380px column, so it keeps the page's padding. *Migration:* none in code; a list + reader page gets 8px more width on each side and at the bottom, so check a fixed-width design that assumed 24px.

- **`StickyContextBar`: a hard upward scroll never unpins the bar (#366):** the browser still sticks the bar natively, but an upward mouse-wheel or trackpad scroll over the page is now applied by the bar and stops at the pin; after 120ms without wheel events the next scroll up releases it (owner rules: sticks on scroll down, a hard upward scroll never unpins, it unpins only after reaching the pin, stopping and scrolling again). A wheel the browser will not let the bar cancel (`cancelable` false, Chrome mid-fling) is clamped back at the pin on the next scroll event. Keyboard, `scrollTo` and touch use native sticky only. Fixes with it: the docs example no longer shows a blank area under the list (the page-height fill goes on the box that holds the bar), and a bar already stuck at the first measure gets the right `--sticky-pin`.
  - **Changed (visible):** the reader panel beside a list under the bar now has `overscroll-behavior: contain` (was `auto`): at its end a scroll no longer carries on into the page, so it cannot unpin the bar. The page itself keeps the browser's default overscroll (chaining, pull-to-refresh, rubber band). No migration: CSS only, nothing to rewrite; an app that relied on the reader handing its scroll to the page scrolls the page itself instead.

## 1.12.0 - 2026-12-11

**Summary.** Minor (#353; the owner's feedback batch). Looks and several defaults change, mostly for the better without code: a recoloured light theme, borderless striped tables, status as icon + text, stronger big tabs and work page titles, desktop sizes on touch screens from 640px, one native scroller, and undo as the answer to destructive actions. No export, prop, class constant or token is removed or renamed (`Badge dot` is deprecated and draws nothing).

**What apps must do.** Run `/semi-sync`. There is no `1.12.0` migration script: nothing can be rewritten safely by a codemod. Check these by hand:
1. **Destructive actions (new rule):** every one offers `toast.undo` (hold the real delete or send until `onCommit`); a dangerous one (data, something sensitive, money) also confirms first. `confirmDelete`'s default message is now **empty**: where an action really cannot be undone, pass `message` and say so.
2. **A page with big `TextTabs`:** remove its `PageTitle` (the tabs are the title) and move the page buttons to `TextTabs actions`.
3. **Pages that relied on a sticky table header:** `DataTable stickyHeader` (opt-in now). Tab bars: `sticky` (opt-in), only where nothing else holds the top.
4. **Tablets and touch laptops:** from 640px there are desktop sizes and no 44px floor. Look at your pages at 820 and 1180 with touch.
5. **Code that relied on fills or marks:** `Badge` has no fill (a status draws a filled icon); `Menu` shows a check column only for items whose `checked` is set; a filter that was really a command list is `FilterSpec kind: "action"`.
6. **Brand kits with a static display face:** rebuild the kit (`/semi-brand update`) so the face's 700 is loaded for `TextTabs`; a one-weight face gets a warning.
7. **Own overrides** of colours, table borders or icon stroke widths: drop them and see the new defaults first.

**Verified.** `npm run check` (exit 0).

**UNVERIFIED:** a real iPad or phone (scrolling, the sticky bar, tab bar swipe, the keyboard); the `ListReader` under a sticky bar on iPad; a table that scrolls sideways has no sticky header; edge fades in the light theme and on a phone; Safari and Firefox; Vietnamese IME in search fields.

### Added

- `KpiCard action` (one control at the end of the label row) and `chart` (a small chart under the figure).
- `CellStack` (`title`, `secondary`): a two-line table cell; `DataTable` column `icon` (shown with the value when the column folds) and `stickyHeader`.
- `sticky` on `TextTabs`, `PillTabs`, `Tabs`, `SegmentedControl`; `TextTabs actions`.
- `FilterSpec kind: "action"` with `onPick`: a menu of commands in the filter row; never written to the URL.
- `animate` on the charts, `Sparkline`, `ContextMeter` and `Progress` (default true; the reduced-motion setting stops it).
- `<Icon filled>` and filled twins of the status glyphs.
- Tokens: `text-page-title`, `text-field-floor`, `bg-track`, `text-{danger,success,warning,info}-icon`; private chip and table stripe colours.

### Changed

Each is a changed default; the migration is in "What apps must do" or none.

- **Feedback rule** (§14c): confirm and undo for dangerous actions, undo alone for the rest; `deleteMessage` is empty.
- **Rules** are rewritten as principles with one source each (`DESIGN_SYSTEM.md` §0): as little text as possible, show only what a row needs, a fill never matches what is under it, one sticky layer.
- **Light theme** recoloured (lighter canvas and app, quieter item fills, brighter status icons); **item fills** quieter in both themes.
- **Tables:** no border, no header fill, alternating rows (2% / 6%); folded values read as icon + value.
- **Status** (`Badge`): coloured icon + text, no fill, a distinct icon per tone; `dot` deprecated. **Avatar** initials take a colour picked from the name.
- **Type:** work page title 22 / 500; `text-lead` titles 600 with 16/22 (15/20 compact); big `TextTabs` 700; filter chips, sort and clear use `text-control`.
- **Icons:** outline stroke follows the weight of the text beside it (1.75 to 2.4); filled for status and selection.
- **Touch:** the touch sizes apply below 640px only (`pointer: coarse` no longer counts from 640px); field text stays at least 16px.
- **Scrolling:** one native scroller; scrolling up releases the sticky search bar in the same gesture; a filter or sort change keeps it stuck; a list + reader under the bar scrolls with the page; no page scroll under `AppShell` on iPad.
- **`TOUCH_ROW`** changes nothing any more (the touch spacing of 1.5.0 is gone with the touch sizes from 640px); it stays exported. `semi a11y` asks for 44px centre to centre only below 640px.
- **Long labels** in `Item`, `MediaCard`, `KpiCard`, `WorkspaceHeader` and menus wrap in full instead of being cut.
- **Breadcrumb** links and the toast action are at least 24px tall.
- **`Page` with `tabs={<TextTabs />}`:** the tabs are the page title now, so `Page` ignores `title`, `largeTitle` and `barTitle` and puts `actions` on the tab row. Pass `PillTabs` if the page needs its own title.
- **Status icons** amber, yellow and cyan are darker in the light theme (3:1).
- **Overflow:** chip and tab rows show an edge fade with a bare chevron and move only sideways; cut-off lists fade at the cut edge (the one allowed gradient).
- **Breadcrumb:** the current page's crumb is left out while its title is on screen.
- **Confirm dialog** spacing, **filter option popovers** compact, **Menu** reserves a check column only for state items.
- **semi-lint:** only relaxes: Semi's own edge fades and the 700 `TextTabs` pass, `text-lead` titles may be 600, messages state the new stroke range. No new error.

## 1.11.0 - 2026-12-10

**Summary.** Minor (#339, #340, #341, #344; group "v1.11.0"). New: `StepIndicator` (where the user is in an ordered multi-step flow, #339) and `DescriptionList` / `DescriptionItem` (a record's read-only label / value pairs, #340). Changed: `MinimalHeader` `left` is optional and docs no longer show a `Breadcrumb` under `AppShell`; `/semi-check` gains the warn-only `duplicate-breadcrumb` (#344). Fixed: `/semi-check` false positives of `tab-url` and `subpage-toolbar`, plus the `// semi-check-allow subpage-toolbar: <reason>` comment (#341). No export, prop or token is renamed or removed; `tokens/tokens.json`, `styles/`, `brand/generate.mjs` and `lint/semi-lint.mjs` are as in 1.10.1.

**What apps must do.** Run `/semi-sync`. There is no `1.11.0` migration script and no code change is required.
1. **Locale:** an app that passes a **full `SemiStrings` object** (not a `Partial`) to `SemiLocaleProvider` adds 3 keys, or `tsc` fails (TS2741 / TS2739): `emptyValue` (`"không có"` / `"none"`), `stepDone` (`"đã xong"` / `"done"`) and `stepSkipped(reason)` (`` `bỏ qua: ${reason}` `` / `` `skipped: ${reason}` ``); same as the 1.8.0 and 1.5.0 entries. Apps with a partial override or no custom locale: nothing.
2. **`MinimalHeader` under `AppShell`:** optional: drop a `Breadcrumb` in `left` (the route header already shows the trail); `/semi-check` flags it (`duplicate-breadcrumb`, warn-only, not in `--ci`; `keep` silences it).
3. **`/semi-check`:** run it again after `/semi-sync`; a `tab-url` or `subpage-toolbar` finding that went away was a false positive. A page that is a real exception and not a form adds `// semi-check-allow subpage-toolbar: <reason>`.

**Verified.** `npm run check` (exit 0, 448 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook`, `build:brand-book` and `build:prerender-test` (exit 0), run locally on this release's tree. Browser specs of the included PRs: `tests/step-indicator.spec.ts`, `tests/description-list.spec.ts` and `tests/prerender.spec.ts`, 42 passed, 2 skipped (dev-server only). On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): semi-lint v1.10.1 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0; warnings 1, 284, 15, 0, 46, 1553 and 127; ratchet growth 14 on one app, 0 on the others, in both). The `/semi-check` audit (static, `--no-write --json`) of v1.10.1 and this tree differs on one app only: `tab-url` 5 to 0 and `subpage-toolbar` 9 to 7 (the false positives of #341); the other 6 apps are identical (issue counts 86, 15, 17, 12, 663 and 53 unchanged). A consumer trial of this tree on the smallest app that builds without secrets (npm, on 1.10.0 with brand kit 3.0.1): `/semi-sync` with `SEMI_UI_SOURCE=github:…#<commit>` installed 1.11.0, found no migration, kept the brand kit; typecheck exit 0 and `next build` exit 0 before and after, semi-lint clean (0 hard, 1 warning, as before).

**UNVERIFIED:** Safari and Firefox; a real touch device; VoiceOver on `StepIndicator` (skipped reason said once, current step) and on `DescriptionList`; the click checklist of #339 by a person (Tab through the examples, below 640px, hover, dark and light); `StepIndicator` and `DescriptionList` on consumer pages in a browser; `duplicate-breadcrumb` misses `left={crumbs}` and `header={headerConfig}` passed through variables; the full `npm run test:ui` (CI runs it).

### Added

- **`StepIndicator` (#339):** where the user is in an ordered multi-step flow (checkout, onboarding, device pairing, import): `<StepIndicator label value onChange? items={[{ id, label, disabled?, skipped? }]} />`. Before `value` = done, after = upcoming; `onChange` makes done and upcoming steps buttons (never called for the current step, which stays a focusable `aria-current="step"` button); omit it for read-only. `disabled` = not reachable (on a done step: cannot be reopened); `skipped` is a visible reason, said once to screen readers. One line that wraps from `sm`; below `sm` "Bước n / N · label" plus a hairline bar. Examples in `examples/step-indicator/`; the §19b screen review now points to it instead of "a hand-made stepper".
- **`DescriptionList` and `DescriptionItem` (#340):** a record's read-only label / value pairs as a real `<dl>` (`label`, `labelWidth` sm / md / lg, `card`, `numeric`). Side by side by the list's own width, term above value below it; an empty value shows "—" (read as `emptyValue`). Example and doc `examples/description-list/`.
- **`// semi-check-allow subpage-toolbar: <reason>` (#341):** in a page's `page.tsx` or the file that holds its list, it keeps that page out of `subpage-toolbar` (a wizard's result table, a report), also a 1.6.0 blocking finding, like `keep` in `semi-lint.json`. The reason is required and is printed in the summary and in `semi-check.md`.
- **`/semi-check` `duplicate-breadcrumb` (#344):** warn-only, not in `--ci`: a `Breadcrumb` in the `left` of a `MinimalHeader` under an `AppShell` that shows the trail; silence with `keep`.

### Changed

- **`MinimalHeader` `left` is now optional** (#344). Under `AppShell` the route header already shows the trail, so leave `left` out (or pass a short title); with neither `left` nor `primary` the row renders nothing below `sm`. Docs and examples no longer show a `Breadcrumb` under `AppShell` (a second example covers a frame without it). **Migration:** none; existing code keeps working; drop that `left` Breadcrumb.
- **`/semi-check` `tab-url` and `subpage-toolbar` report less** (#341; warnings only). Migration: none; nothing new in `--ci` / `--verify` (a 1.6.0 blocking `subpage-toolbar` finding stays blocking after form signals). `tab-url` no longer reports a tab strip whose URL state is in the app's own `use*` hook wrapping `useTabParam` / `useFilterParams` (one level: the hook is resolved from the import of a page's own or layout file, whatever the depth or sharing of the hook's file, and its own body is read, not the hooks it calls; a hook in a sibling file of the tab strip the page renders counts too); it also reads a generic call, `useTabParam<T>(`, which it missed. `subpage-toolbar` no longer reports a form page (JSX `<form` or `<FormActions`, or `useUnsavedGuard(` in a file with no overlay, in the file that holds the list, outside Modal / Drawer and the components rendered in them; a `<Field` alone is a filter row and does not count): such a page leaves the finding and the structure question's counts.

## 1.10.1 - 2026-12-09

**Summary.** Patch (#345, #346; group "v1.10.1"). Fixed: `AppShell` keeps its padding and max-width when a kept-alive hidden `Page` sits beside a visible plain view under Next 16 `cacheComponents` (#343); `CommandPalette` / `CommandDialog` search row follows the panel's rounded top corners, closing returns focus to the opener, and a picked item that focuses a field or opens a `Drawer` keeps focus there (#342). Added: the `/semi-check` `page-wrapper` warning (warn-only, #343). No export, prop or token is renamed or removed; `tokens/tokens.json`, `lint/semi-lint.mjs` and `brand/generate.mjs` are as in 1.10.0.

**What apps must do.** Run `/semi-sync`. There is no `1.10.1` migration script and no code change is required.
1. **`AppShell` routes:** a route that draws `PageTitle` / `SubpageToolbar` without `Page` gets the shell padding back when a hidden `Page` is kept alive beside it; `/semi-check` flags such a route (`page-wrapper`, warn-only, not in `--ci` / `--verify`). Wrapping it in `Page` is optional.
2. **Command palettes:** nothing. An item whose `onSelect` focuses a field or opens a `Drawer` now keeps that focus, because the palette is already closed when `onSelect` runs.

**Verified.** `npm run check` (exit 0, 440 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), `build:brand-book` and `build:prerender-test` (exit 0), run locally on this release's tree. Browser specs of the included PRs: `tests/command-focus.spec.ts` and `tests/prerender.spec.ts`, 31 passed, 2 skipped (dev-server only). On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): semi-lint v1.10.0 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0; warnings 1, 284, 15, 0, 46, 1553 and 127; ratchet growth 14 on one app, 0 on the others, in both). The new `page-wrapper` (a `/semi-check` finding, not a semi-lint rule) flags 0, 35, 4, 6, 0, 0 and 3 routes on the 7 apps. A consumer trial of this tree on the smallest app that builds without secrets (npm, on 1.9.0 with a brand kit): `/semi-sync` with `SEMI_UI_SOURCE=github:…#<commit>` installed 1.10.1, found no migration, moved the brand kit 3.0.0 to 3.0.1; typecheck exit 0 and `next build` exit 0 before and after, semi-lint clean (0 hard, 0 warnings).

**UNVERIFIED:** Safari and Firefox; a real touch device; VoiceOver on the palette and its returned focus; a real Next app on `cacheComponents` (only the prerender app with `Activity`); consumer pages in a browser; the full `npm run test:ui` (CI runs it).

### Fixed

- **`CommandPalette` and `CommandDialog` focus (#342):** the search row's focus ring is no longer clipped at the panel's rounded top corners (the row follows `rounded-t-panel`); closing returns focus to the button that opened the palette (WCAG 2.4.3; it went to the page body, because React's `autoFocus` ran before the focus trap recorded the opener, so the input was taken for it). The input is now marked `data-autofocus`, the trap's own convention, and an inline `<Command autoFocus>` still focuses itself on mount. A pick closes the palette before its `onSelect` runs (`flushSync`), so an item that focuses a field or opens a `Drawer` keeps focus there, and closing that `Drawer` returns to the palette's opener. No prop, export or token changes; no migration.
- **`AppShell` padding with a hidden `Page` (#343):** under Next 16 `cacheComponents` (React `Activity`) a kept-alive hidden `Page` beside a visible plain view stripped the shell container's padding and max-width (`:has()` matched the `display: none` element). The rules, the `--semi-sheet-inset` ones included, now skip a hidden one. Apps whose routes are all `Page` do not change. **What apps must do:** nothing; a route that draws `PageTitle` / `SubpageToolbar` without `Page` gets the shell padding back and is flagged by `/semi-check` (`page-wrapper`, warn-only).

### Added

- **`/semi-check` `page-wrapper` (#343):** a warning for a route under an `AppShell` layout that renders `PageTitle` or `SubpageToolbar` with no `Page` in its rendered files (not in `--ci` / `--verify` in 1.x).

## 1.10.0 - 2026-12-09

**Summary.** Minor (#333, #334, #335, #337; group "searchable filters"). New: `FilterSpec.searchable`, a search field over a long filter option list in `FilterChipRow` (multi popover, single chip as a combobox) and `FilterPanel` (#337, #332). Changed: `Tabs` passes `{ via }` to `onChange` and no longer calls it for the current tab (#335, #330). Fixed: `Popover` moves focus in once per opening, long single-menu labels wrap at 360px (#337), the `semi-ui` skill in the package ships its `look.mjs` (#333, #329), and the brand kit's `semi-update.yml` fails instead of ending green with nothing delivered (#334, #331). No export, token or semi-lint rule is renamed or removed; `tokens/tokens.json`, `styles/`, `brand/generate.mjs` and `lint/semi-lint.mjs` are as in 1.9.1.

**What apps must do.** Run `/semi-sync`. There is no `1.10.0` migration script.
1. **`Tabs`:** if a re-click on the active tab was used as an action (refresh, scroll up), move it elsewhere: `onChange` is no longer called for the current tab. A workaround that tracked arrow keys around `Tabs` can be removed. One-argument callbacks and `setState` keep working; a callback with its own optional second parameter of another type now fails `tsc` (wrap it: `onChange={(k) => fn(k)}`).
2. **Filters:** the prop is opt-in; set `searchable: options.length > 10` on long facets. Without it, a single chip's menu now wraps long labels at 360px instead of widening, and `Popover` no longer pulls focus back on scroll or resize (every app).
3. **Brand kits:** no colour, token or CSS changes, so no kit rebuild and no release is needed for this version. To get the fixed weekly workflow, run `/semi-brand update` in the kit (it rewrites `.github/workflows/semi-update.yml`), then commit and push that file; keep "Allow GitHub Actions to create and approve pull requests" on, without it the run is now red.

**Verified.** `npm run check` (exit 0, 438 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. Browser specs of the included PRs on the built docs, brand book and prerender app: `filter-search.spec.ts`, `prerender.spec.ts` and the filter / tab tests of `storybook.spec.ts`, 116 passed, 2 skipped (dev-server only); the one failure (`storybook.spec.ts:349`, a known flaky test) passed on rerun. `npm pack --dry-run` lists `plugin/skills/semi-new-app/scripts/look.mjs` (756 files). On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): semi-lint v1.9.1 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0; warnings 1, 284, 15, 0, 46, 1553 and 127; ratchet growth 14 on one app, 0 on the others, in both). A consumer trial of this tree on the smallest app that builds without secrets (npm, on 1.9.1 with a brand kit): `/semi-sync` with `SEMI_UI_SOURCE=github:…#<commit>` installed 1.10.0, found no migration, reported the brand kit current; typecheck exit 0 before and after, `next build` completed, semi-lint hard errors 0, 1 warning.

**UNVERIFIED:** real iPad and phone (no autofocus of the search field on touch devices is tested by emulation only); VoiceOver on the focused field wrapper on touch; Safari and Firefox; a real Telex keyboard (the IME tests simulate composing events); consumer pages in a browser with `searchable` turned on; the `semi-update.yml` workflow on GitHub Actions (job outputs and artifact hand-over after a failed `build`, push with the `gh` credential helper, `gh pr list` / `create` with the workflow token, `semi-brand site` in that job); an install of the packaged skill from the release tag in a consumer app; the full `npm run test:ui` (CI runs it).

### Added

- **`FilterSpec.searchable` (#332):** a search field over a long filter option list, default off. A `multi` chip's popover gets the field above its checkboxes (↑/↓ walk the field and the boxes); a `single` chip opens a combobox + listbox instead of its radio menu (opens on the chosen option, ↑/↓ Home End, Enter picks, closes and returns to the chip); `FilterPanel` pins the field at the top of the facet's accordion over its checkboxes or radios. The field takes focus on open only on a device with a physical keyboard: on touch devices (phones, iPads) the popover holds focus until the field is tapped, and in `FilterPanel` it never takes focus. Matching ignores case and Vietnamese marks (`normalizeSearch`) on the label and the value and is IME-safe; checked options stay listed while they match; "Không có kết quả" when nothing does; Escape clears the query, then closes. The query is never written to the URL. Searchable popovers are 320px wide. New examples `filter-chip-row/searchable` and `filter-panel/searchable` (about 250 countries, 1300 codes). Turn it on where a list is long: `searchable: options.length > 10`.
- **`Tabs` example `linked` (#330):** `useTabParam` with `history: "push"` passed to `Tabs` as is.

### Changed

- **`Tabs` (#330):** `onChange(key, meta)` receives `{ via: "keyboard" }` for ←/→/Home/End and `{ via: "click" }` for click / Enter / Space, and is no longer called when the chosen tab is already `value`, so `useTabParam(first, { values, history: "push" })` can be passed as is: Back walks the tabs chosen by click or Enter / Space, never one entry per arrow key. `Tabs` now behaves like `TextTabs`, `PillTabs` and `SegmentedControl` with URL state. No visual change.

### Fixed

- **`Popover` keeps focus where the user took it (#332):** it moved focus back to its first field whenever it was placed again (a scroll or a resize while open), so a scroll could pull focus off a checkbox, and an Escape right after a list change could leave focus on the page instead of the trigger. Focus now moves in once per opening.
- **Long labels in filter popovers and single-choice menus (#332):** a single chip's radio menu grew with its longest label (852px on a 1280px screen, past its right edge); its labels now wrap at 360px (at most the screen less 16px). A multi chip's popover is capped the same way. Short labels look as before.
- **`semi-ui` skill in the package (#329):** the package shipped the skill pointing to `look.mjs` (density, type scale, text size) without shipping it; it now ships `plugin/skills/semi-new-app/scripts/look.mjs` and the files it imports at the path the skill uses, so the command works without the `ui-kit` plugin. A test fails when a packaged `SKILL.md` points to a file `npm pack` leaves out.
- **`/semi-brand` weekly workflow (#331):** the kit's `semi-update.yml` fails when it cannot deliver (the build writes nothing, no release tag is found, the check fails, the pull request cannot be opened) instead of ending green. It skips when a pull request from `semi-update/<tag>` is open or was closed unmerged, rebuilds a branch left by a failed run (and fails if its last commit is not the bot's), no longer keeps the write token in the git config during `npm install`, and checks the rebuilt kit itself in a read-only job; a failed check still opens the PR, says so, and leaves the run red. Existing kits get it with `/semi-brand update`.

## 1.9.1 - 2026-12-07

**Summary.** Patch (#325, #327; group "draft-live"). Changed, agent guidance only: the Semi rules block that `/semi-sync` writes into a product's `AGENTS.md` goes from 18,388 to 5,622 characters, the rules for choosing and building move to the `semi-ui` skill (now also shipped in the package), the brand block is capped at 2,500 characters (#327, #326), and the skill's draft review is live on a dev server instead of screenshots (#325, #324). No component, style, token or semi-lint rule changed: `src/`, `styles/`, `tokens/tokens.json`, `lint/semi-lint.mjs` and `brand/generate.mjs` are as in 1.9.0.

**What apps must do.** Run `/semi-sync`. There is no `1.9.1` migration script and no code change.
1. **Rules block.** The block is replaced where it already is. A repo with no block yet gets it in the web app's own `AGENTS.md` when the app folder has one, else in the root's. A repo whose root `AGENTS.md` also serves backend agents: move the `semi-design-system` and `semi-brand` blocks, markers included, into the web app's `AGENTS.md` once. When both files hold the Semi block, `/semi-sync` says so.
2. **Agents without the `ui-kit` plugin** read the skill at `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`; the block says so.
3. **Brand kits:** run `/semi-brand update` and release a tag to get the short brand block. Until then `semi-brand check` reports `AGENTS.brand.md` stale; colours and CSS are unchanged. `semi-brand build` now fails when the fixed brand facts alone (name, package, fonts, logo, voice) pass 2,500 characters.
4. **The old repo name.** The repo was renamed to `hoanghuynh296/semi-ui-kit` in 1.8.0; change any pin on `github:hoanghuynh296/semi-nextjs-codebase`. `/semi-sync` rewrites the `@semi/ui` line of each web app it finds, not that of another workspace package that also depends on `@semi/ui`: change that one by hand. GitHub redirects the old name, so such a pin may still install (it did here), but without a lockfile pnpm fetches it with git instead of GitHub's tarball, which can fail where git or its access is missing.

**Verified.** `npm run check` (exit 0, 429 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. No UI source changed, so no browser spec was run locally. `npm pack --dry-run` lists `plugin/skills/semi-ui/SKILL.md`. On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): semi-lint v1.9.0 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0; warnings 284, 15, 0, 1, 46, 127 and 1553; ratchet growth 14 on one app, 0 on the others, in both). A consumer trial of this tree on an app that builds without secrets (npm, on 1.5.1, old repo pin): `/semi-sync` with `SEMI_UI_SOURCE=github:…#<head>` installed 1.9.1 and rewrote the pin and lockfile to `semi-ui-kit`; the rules block in the web app's `AGENTS.md` went from 18,311 to 5,626 characters and stayed in that file; typecheck and build exit 0 before and after; semi-lint hard errors 0, ratchet growth 0, 1 warning; a fresh `npm ci` after the sync exit 0. Old pin with pnpm 11.10.0 and an empty store, on a second app: install exit 0 with its lockfile and without one; `/semi-sync` rewrote the web app's pin, not the one of a second workspace package (that app, on 0.35.0, then needs the hand steps of 0.36 to 1.0: 2 type errors).

**UNVERIFIED:** the before / after sample page in #327 ran on its first push, not on the final rules block, and one run per side is a smoke test: no agent run used the final block or skill; a real brand kit rebuilt with `/semi-brand update` (the cap is covered by unit tests on sample kits); the live draft review of #325 in a real task; installing the 1.9.1 plugin; a failing install of the old repo pin (not reproduced); consumer pages in a browser and `semi density` on a consumer app.

### Changed

- **Smaller agent rules (#327, #326):** the Semi block keeps what applies to any UI edit and `semi-lint` cannot check (at most 6,000 characters, tested); shell, layouts, button variants, tabs, forms and page recipes are in the `semi-ui` skill, which the block tells agents to load before UI work and which the package now ships. Details that lint checks are left to the lint messages, token lists and version history to the docs. A rule moved to the skill now depends on the agent loading it.
- **Brand block capped at 2,500 characters (#327):** `AGENTS.brand.md` holds only the brand's own facts and no longer repeats the Semi block. Voice and content lines are added while they fit, the brand's own before the rules a tone shares; what is left out is named, to be read from `BRAND.md` or `semi_brand`.
- **Where a new block goes (#327):** `/semi-sync` and `/semi-check` refresh a block where it is; a new one prefers the web app's own `AGENTS.md`. Documented in `docs/AGENT_TOOLS.md`.
- **`semi-ui` skill, "Draft first" (#325, #324):** the draft is reviewed live on the worktree's own dev server with a fictional seeded account, and the report ends with [Gửi ảnh] / [Duyệt]; screenshots are sent on request (they are the default when the owner is away from the machine). The owner may skip the draft for a task ([Bỏ qua nháp]).

## 1.9.0 - 2026-12-06

**Summary.** Minor (#321, #322; group "strict single pick"). New: `MultiCombobox` `single` mode, a strict searchable single pick (`single`, `placeholder`, `clearable`, `emptyOption`; #322, #311). Changed: the marketplace `semi` now lives in `hoanghuynh296/semi-plugins`, `.claude-plugin/marketplace.json` is removed from this repo, and `npm run bump` no longer touches a marketplace pin (#321, #320). No prop, export or token is renamed or removed; `tokens/tokens.json`, `brand/generate.mjs` and `styles/` are as in 1.8.0, and no semi-lint rule changed.

**What apps must do.** Nothing for the component: `single` is additive, and multi mode and its markup are unchanged. An app that wrote its own strict wrapper around `CustomCombobox` / `MultiCombobox` can replace it with `<MultiCombobox single>`; no migration. There is no `1.9.0` migration script. For the plugin: an install under `semi-marketplace` moves once to `ui-kit@semi`: `/plugin uninstall <id>@semi-marketplace`, `/plugin marketplace add hoanghuynh296/semi-plugins`, `/plugin install ui-kit@semi`, restart the session (`/semi-sync` prints the step). Run `/semi-sync` as usual to take the release.

**Verified.** `npm run check` (exit 0, 424 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. #321 and #322 each passed the 9 CI checks of their PRs; #322 also ran `tests/multi-combobox-single.spec.ts` (pick, Escape, Space, IME Enter, `clearable`, `emptyOption`, ARIA, strict, 375px in both themes, multi mode unchanged). On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): semi-lint v1.8.0 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0; ratchet growth unchanged). A consumer trial of this tree on the smallest app that builds without secrets (on 1.5.1): `/semi-sync` with `SEMI_UI_SOURCE=github:…#<head>` installed 1.9.0; typecheck and build exit 0 before and after; semi-lint hard errors 0, ratchet growth 0.

**UNVERIFIED:** the plugin move on a real old install (uninstall, add `hoanghuynh296/semi-plugins`, install `ui-kit@semi`); a real iPhone, iPad or Android phone; Safari and Firefox; `semi density` on a consumer app (it needs a running app; not run in the trial); `MultiCombobox single` in a consumer app's own pages.

### Added

- **`MultiCombobox` `single` mode (#322, #311):** a strict searchable single pick in one component, no `SearchSelect`. New props `single`, `placeholder`, `clearable`, `emptyOption`; `value` / `onChange` keep the `string[]` shape with at most one value. The trigger is a field-styled button with the chosen label (or `placeholder`) and a chevron, with no chips and no add button. A pick replaces the value, closes the popover and returns focus; the listbox has no `aria-multiselectable` and no checkboxes, the chosen option has `aria-selected="true"` and a check icon. Enter picks, Space types in the search, Escape closes with no change. Search, groups, hints, IME handling, `Field` wiring and `aria-invalid` are shared with multi mode. `clearable` shows a clear control that calls `onChange([])`; `emptyOption="Mọi quốc gia"` adds a first option meaning no value. Values come only from the list, never free text. New examples `multi-combobox/single` and `single-filter`. Additive: multi mode is unchanged.

### Changed

- **Marketplace moved (#321, #320):** `.claude-plugin/marketplace.json` is removed; the marketplace `semi` lives in `hoanghuynh296/semi-plugins`. Install `ui-kit@semi` (`/plugin marketplace add hoanghuynh296/semi-plugins`). An install under `semi-marketplace` moves once (see "What apps must do"). `npm run bump` no longer touches a marketplace pin: after the tag, move the `ui-kit` pin in `semi-plugins`.

## 1.8.0 - 2026-12-06

**Summary.** Minor (#312, #313, #314, #315, #316, #318). New: `Toolbar` (#316, #238), `ColorInput` (#314, #256), and a month and year view on `Calendar` / `DatePicker` with `defaultMonth` (#315, #232). Fixed: DataTable's select-all header row is 44px on any coarse pointer, `legacy` included (#313, #302); `/semi-sync` with a `SEMI_UI_SOURCE` override reads the real version of the source instead of `0.1.0` (#312, #310). Renamed: the repo is `hoanghuynh296/semi-ui-kit` and the plugin is `ui-kit` (#318, #317); the marketplace lists `ui-kit` and the deprecated `semi-design`. One shared change touches every Semi button: an `aria-disabled` button no longer shrinks on press (#316). No prop, export or token is renamed or removed; `tokens/tokens.json` and `brand/generate.mjs` are as in 1.7.0. All new checks are warn-only (group decision C-021): no new hard error.

**What apps must do.** Run `/semi-sync`, then `/semi-check`. There is no `1.8.0` migration script, and the semi-lint hard rules and the `/semi-check` blocking findings are the same as in 1.7.0. By what applies:
1. **An app that passes a full `SemiStrings` object to `SemiLocaleProvider`** (not a `Partial` override) gets TS2739 until it adds **15** keys. #315 says 7; `SemiStrings` is `typeof vi` and `ColorInput` (#314) added 8 more. Calendar: `chooseMonthYear`, `chooseYear`, `prevYear`, `nextYear`, `prevYears`, `nextYears`, `monthsShort`. ColorInput: `colourPicker`, `pickColour`, `colourHex`, `colourSwatches`, `hue`, `saturation`, `lightness`, `eyeDropper`. Copy the `vi` / `en` values from `src/locale.tsx`. A `Partial` override is not affected.
2. **DataTable header row, 36 to 44px on touch, also under `legacy` (#313).** On a touch tablet or laptop (`any-pointer-coarse`) the select-all header cell (`th[data-check]`) is now 44px tall (was 40x36 under `legacy` at 820 and 1180: its edge taps hit the scroller or the first row). Under nothing set, `dense` and `standard` it was already 44px or more; with a mouse nothing changes (36px header, 44px rows at 1440). **Migration:** none in code. An app on `legacy` with a `DataTable` `selectable` re-records the screenshots and visual tests of its touch widths, and checks a layout that counted on a 36px header (a sticky offset under the header, a fixed table height). An app that hid the check cell or set its own height on `th[data-check]` re-checks it.
3. **Every Semi button: `aria-disabled:active:!scale-100` (#316).** `BTN_*` core classes gain it: a button that is `aria-disabled` (a `ToolbarButton`, or your own) no longer shrinks on press, as `disabled` never did. Nothing to change. **semi-lint `hand-press`** now accepts an `aria-disabled:` reset like `disabled:` (a hand-written press scale with only an `aria-disabled:active:scale-100` undo is no longer reported). The rule only accepts more; no count goes up.
4. **`/semi-sync` with `SEMI_UI_SOURCE`** (maintainers, and apps that try a branch): `github:…#<sha>`, a branch or `file:` now installs the source's own version and runs the migrations between the installed version and that one; an older source is still refused (#312).
5. **The rename (#318).** Slash commands, the marketplace name `semi-marketplace`, the MCP server name `semi`, `@semi/ui` and the `semi-design-system:start` / `:end` block markers do not change. See Changed for what an app sees.
6. **Brand kits** need no rebuild: `git diff v1.7.0` shows `brand/generate.mjs`, `tokens/tokens.json` and `styles/` (but `buttons.ts`, above) as before; `brand/cli.mjs` differs by the docs-site URL of its preview link, `tokens.css` by the version stamp.

**Verified.** `npm run check` (exit 0, 425 tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): the `/semi-check` audit of v1.6.0 and of this tree (`--json`): v1.6.0 findings lost 0 and made warn-only 0 on every app, blocking findings equal (3, 2, 42, 2, 4, 4, 650), new warn-only findings 137 (7 `semi-version`, 130 of the structure checks added in 1.7.0: those are 1.7.0's, not new in 1.8.0), clean verdicts 0 to 0 (no app was clean in either version); semi-lint v1.6.0 and this tree (`--json`): the output is byte-identical on all 7 (hard errors 0, ratchet growth unchanged, warnings 307, 46, 127, 6, 15, 284 and 1553). A consumer trial of this tree on a real app that was on 1.3.0 (the `/semi-sync` steps: `SEMI_UI_SOURCE=github:…#<head>`, the migrations of 1.4 to 1.8 where only `1.6.0 text-size-default` ran and changed nothing, `semi-lint --update-baseline`; typecheck, build and semi-lint exit 0 before and after; hard errors 0 and 0, warnings 4 to 6: the dense default's `icon-size` and `text-chrome-pressed`; the `/semi-check` audit read only after the sync: 0 blocking findings, 38 warn-only, `semi-version` gone).

**UNVERIFIED:** a real iPhone, iPad or Android phone; Safari and Firefox; `semi density` on a consumer app (it needs a running app; not run in the trial); pages of a consumer app in a browser; that an installed `semi-design` keeps updating from the marketplace (the file keeps the entry and `check:version` guards it; no real old install was updated); the plugin cache layout `.../cache/<marketplace>/<id>/<version>/` that `plugin-id.mjs` reads the install id from (inferred, also said in its code comment); that the MCP tools become `mcp__plugin_ui-kit_semi__*` after the move (inferred from the `mcp__plugin_<install id>_semi__*` pattern); that the install id becomes `ui-kit@semi` once the group's `semi` marketplace exists (future); `/plugin install ui-kit@semi-marketplace` itself (the `ui-kit` entry exists from this release, nobody has installed it); axe and contrast of the `Calendar` year and month grids and of the `ColorInput` picker in the docs-page sweeps, webkit and firefox; the lists of the PR bodies #312 to #316 and #318 (their authors' runs: the red-then-green tests, the spec files, the CI shards of each merged PR).

### Added

- **`Toolbar`, `ToolbarButton`, `ToolbarItem`, `ToolbarGroup`, `ToolbarSeparator` (#316, #238):** a WAI-ARIA toolbar: `role="toolbar"` with `aria-label` and `aria-orientation`, one Tab stop (the last focused tool, else the first that is not disabled), ←/→ (↑/↓ when `orientation="vertical"`), Home / End, `loop` (default `true`), `wrap`, `size` `sm` / `md`. `ToolbarButton`: a ghost `Button`, icon-only with `label` or text; `pressed` gives `aria-pressed`; `disabled` gives `aria-disabled` and the tool stays focusable and in the arrow order; `preserveFocus` keeps an editor's selection on a pointer press. `ToolbarItem` lets any focusable Semi control (a select, a Menu or Popover trigger) join the arrow order; arrows are left to text fields, an open control and a key a control already handled. Selects and menus belong in horizontal bars (↑/↓ open them). Additive: no existing component changed except the button core (Changed).
- **`ColorInput`, `normalizeHex`, `hexToHsl`, `hslToHex`, `Hsl` (#314, #256):** a colour the user owns as data (a label colour, a template field's text colour, a filament or LED colour): a swatch and its hex in one field, and a themed popover with the app's preset `swatches`, Hue / Saturation / Lightness sliders and, where the browser has it, an eye dropper. `onChange` always gets lower-case `#rrggbb`; `#rrggbb` counts as typed, `#rgb` on blur or Enter; invalid text sets `aria-invalid` and goes back to the last valid colour on blur; inside a `Field` it takes the field's id, label, hint and error. The colour is set as the CSS custom property `--semi-swatch`, so the app writes no style; its own preset colours are data and take a `literal-colour-value` skip in `semi-lint.json`, reason "data colours" (the shipped examples have one). Not for a status colour (Chip / Badge tones) or for theming the app (the brand kit). Never `type="color"`.
- **`Calendar` / `DatePicker` month and year view (#315, #232):** the month heading is a button that opens a year grid (12 years, ‹ › by 12 years), then a month grid (‹ › by one year); picking a month returns to the days on that month, and nothing is picked until a day is. Both grids are `role="grid"` with `aria-selected` and roving focus: arrows (Up / Down by a row of 3), Home / End, PageUp / PageDown, Enter / Space, Escape goes back one view (month, year, day), and years and months outside `min` / `max` are disabled. In a `DatePicker` Escape goes back to the days first, then closes as before; a Modal around it stays open.
- **`defaultMonth` (`"YYYY-MM"`, months 01 to 12) on `Calendar` and `DatePicker` (#315):** the month shown while there is no value (deterministic on the server too); a value wins; a malformed one is ignored. New example `date-picker/birthday`.
- **Locale strings (#314, #315):** 15 keys in `vi` and `en`, listed under "What apps must do" 1.

### Changed

- **DataTable select-all header row is 44px on any coarse pointer (#313, #302):** `any-pointer-coarse:h-11` replaces `pointer-coarse:max-sm:h-11` on `th[data-check]`, so under `legacy` a tap near any edge of the 44px area lands at 820 and 1180 on a touch tablet or laptop. `HIT_AREA` is unchanged. See "What apps must do" 2.
- **An `aria-disabled` button no longer press-scales (#316):** `aria-disabled:active:!scale-100` in the button core (`styles/buttons.ts`), which touches every Semi button; `hand-press` accepts an `aria-disabled:` reset (`lint/semi-lint.mjs`, vendored into the plugin; fixture in `lint/test/patterns.test.mjs`).
- **Renamed: the repo `hoanghuynh296/semi-nextjs-codebase` is now `hoanghuynh296/semi-ui-kit`, the plugin `semi-design` is now `ui-kit` (#318, #317).** The marketplace `semi-marketplace` lists the plugin as `ui-kit` and, with the same version and pin, as `semi-design` ("deprecated: use ui-kit"), so an install under the old id keeps updating (UNVERIFIED, above); `check:version` fails when either entry is missing or the two disagree, and `npm run bump` moves both. **Migration (what an app sees after `/semi-sync`):**
  1. **Plugin:** install it as `ui-kit@semi-marketplace`. An install under `semi-design@semi-marketplace` keeps working; to move it: `/plugin uninstall semi-design@semi-marketplace`, `/plugin install ui-kit@semi-marketplace`, restart the session (`/semi-sync` run under the old id prints the move once; its text names `ui-kit@semi-marketplace` and notes it becomes `ui-kit@semi` once the group's `semi` marketplace exists). After the move `enabledPlugins` in `.claude/settings.json` names `ui-kit@semi-marketplace`, and the MCP tools are expected to be called `mcp__plugin_ui-kit_semi__*` (UNVERIFIED): update permission allowlists that name `mcp__plugin_semi-design_semi__*` after checking. Antigravity: `scripts/install-plugin.sh` installs to `~/.gemini/config/plugins/ui-kit`; delete the old `plugins/semi-design` folder by hand.
  2. **`package.json`:** `/semi-sync` installs `@semi/ui` from `github:hoanghuynh296/semi-ui-kit#vX.Y.Z`, so the dependency line and the lockfile's `resolved` URL change once. No code change.
  3. **AGENTS.md:** the Semi rules block keeps its markers and is replaced in place; only its repo URL changes.
  4. **Docs site** is at `https://hoanghuynh296.github.io/semi-ui-kit/` (GitHub Pages does not redirect the old path), `llms.txt` and the brand preview link included.
  5. **Brand kits** need no rebuild. Their `@semi/ui` dev dependency and the `.github/workflows/semi-update.yml` from `/semi-brand` may still name the old URL, which GitHub redirects; change them on the kit's next update.
- **Docs:** README and `docs/PLUGIN.md` install lines say `ui-kit@semi-marketplace` and keep the old-install note.

### Fixed

- **`/semi-sync` and `/semi-brand update` with `SEMI_UI_SOURCE` (#312, #310):** `resolveTargetSpec()` returned a made-up `0.1.0` for any override, so every override looked like a downgrade, the installed `@semi/ui` was kept and no migration ran. It now reads the version from `file:<dir>/package.json`, from a `#vX.Y.Z` tag, or from the `package.json` of one commit fetched with `git fetch --depth 1`; `null` when unreadable (installed as asked, with a note), never a made-up version. An older override is refused with its own message.
- **DataTable select-all edge taps under `legacy` at 820 and 1180 touch (#313, #302):** see Changed.

## 1.7.0 - 2026-12-05

**Summary.** Minor (#306, #307, #308; group "semi-check honest", #285). A clean `/semi-check` now means the app follows Semi, not only that `page.tsx` passed: each route page is judged on what it renders (its local imports up to 3 deep, through views, barrels, tsconfig paths and `dynamic()` / `lazy()`, plus its route layouts), semi-lint warnings are listed in the report, a static audit with 0 issues says what it did not check yet (screen review, density, accessibility) and the skill goes on to those phases, and an `@semi/ui` older than the plugin is reported (`semi-version`) (#306). `semi density` warns on `action-off-screen` (a button, switch or button-styled link outside a horizontal scroller's visible width at rest) at 1280px and at 820px and 375px on touch, in dark and light (#307). Ten structure `decision` checks run on the resolved page (#308). Every new check is warn-only in 1.x: it is reported and never fails `--ci` / `--verify` or the `semi density` exit code (group decision C-021). No component, prop, export, token or semi-lint rule changes: `src/`, `styles/`, `tokens/tokens.json`, `brand/` and `lint/semi-lint.mjs` are as in 1.6.0.

**What apps must do.** Run `/semi-sync`, then `/semi-check`. No migration is needed (there is no `1.7.0` migration script) and no hard error is new: expect new warnings and decisions only.
1. **New `/semi-check` findings, all warn-only** (marked *(mới, chưa tính --ci)* in `semi-check.md`): `semi-version` (run `/semi-sync`), `subpage-toolbar` on list pages found through a view, and the ten structure decisions of #308. Fix them, or record a deliberate exception under `"keep"` in `semi-lint.json` by the route page or layout path (the report shows the view's `file:line` as `where`). Every finding 1.6.0 made is still made and still fails `--ci` / `--verify`.
2. **`semi-check.md` stays** while semi-lint warnings are left (it was deleted at 0 issues); its fingerprint changes once, so the next run audits again.
3. **`semi density`** now runs 6 passes per URL by default (1280, 820 and 375 × dark and light; 820 and 375 with touch) instead of 1280 and 375: pass `--width` / `--theme` to keep a run short. `action-off-screen` warnings print but exit 0; fix them with `DataTable` `priority` on secondary columns, row actions in `DetailOverlay` or a `•••` `Menu`, or a toolbar that wraps.
4. **Lint baselines:** semi-lint did not change, so `semi-lint-baseline.json` needs nothing; `--update-baseline` only lowers entries (#282).
5. **Brand kits** need no rebuild: nothing a kit generates from changed (`git diff v1.6.0`: `brand/`, `scripts/` and `tokens/tokens.json` untouched; `tokens.css` differs by its version stamp only).

**Verified.** `npm run check` (exit 0, 408 unit tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. On the 7 consumer apps with `@semi/ui` and a `semi-lint.json` on their default branch (copies, read only): the `/semi-check` audit of v1.6.0 and of this tree (`--json`): v1.6.0 findings lost 0 and made warn-only 0 on every app, blocking findings equal (3, 2, 5, 4, 651, 42, 3), new warn-only findings 153 (7 `semi-version`, 17 `subpage-toolbar`, 113 of the ten #308 checks, as PR #308 counted), clean verdicts 0 → 0 (no app was clean in either version); semi-lint v1.6.0 and this tree (`--json`): every count per rule equal on all 7 (hard errors 0, ratchet growth unchanged). A consumer trial of this tree on a real app that was on 1.3.0 (the `/semi-sync` steps: install, the migrations of 1.4 to 1.7 where only `1.6.0 text-size-default` ran and changed nothing; `semi-lint --update-baseline --accept-new`; typecheck and build exit 0 before and after; semi-lint 0 hard errors before and after, warnings 4 → 6 with the 1.6.0 dense default's `icon-size` and `text-chrome-pressed`; the `/semi-check` audit read only: `semi-version` gone, 1 blocking finding, 38 warn-only).

**UNVERIFIED:** a real iPhone, iPad or Android phone; Safari and Firefox; `semi density` on a consumer app (it needs a running app; not run in the trial); pages of a consumer app in a browser; the lists of the PR bodies #306, #307 and #308 (their authors' runs: the red-then-green mutations, the docs-site `semi density` run of 48 passes, `tests/density.spec.ts`, the hand checks of new findings, which found 5 false `subpage-toolbar` positives on 2 apps, and the CI shards of each merged PR).

### Added

- **`/semi-check` structure checks on the resolved page (#304, #308):** `list-filter-url` (list search and filters not in the URL: `useFilterParams`), `tab-url` (page tabs not in the URL: `useTabParam`), `table-fold` (a `DataTable` with 6 or more columns under the 1.6.0 dense default, or a column of buttons / `PageActions`, and no column `priority`), `detail-header`, `record-overlay` (`DetailOverlay` + `useDetailParam` for a record opened from a row), `nav-account` (`header.account`), `screen-state`, `route-states` (`loading.tsx` / `error.tsx` / `not-found.tsx` for the route group), `loading-shape` (a shaped `Skeleton*`), and `app-shell` per page beyond the app-wide check. Each is a `structure` `decision` with `warnOnly: true` and honours `"keep"`. A zoom-locking viewport stays with `semi a11y` (`zoom-lock`, phase 6).
- **`semi density` `action-off-screen` warning (#305, #307):** a button, `[role=switch]` or button-styled link / `[role=button]` whose box passes the visible width of an overflowing horizontal scroller at rest. Left alone: chip rows, `[role=tablist]` / `[role=radiogroup]`, carousels and card rails whose first action is visible, folded `DataTable`s whose columns fit, column sort headers, plain text links, and `data-density-skip`. It shows as `warning` in the text output, in `warnings` with `level: "warning"` in `--json`, and in `--snippet`.
- **`semi-version`** (`/semi-check` foundation, manual, warn-only; #306): the app's own `@semi/ui` (its `node_modules` copy, else the pinned `#vX.Y.Z`; never a brand kit's) is older than the plugin. `fix.mjs foundation` lists it under "Làm tay": run `/semi-sync`, then `/semi-check` again.
- **Screen review §19b (#308):** phase 4b and `DESIGN_SYSTEM.md` §19b add where the main action sits, brand-coloured buttons beside it, retry on a load error, button names, raw codes shown as text, result-count rows, hand-made steppers, duplicate pages doing one job, and destructive actions without confirm or undo.

### Changed

- **`/semi-check` judges each route page on what it renders (#285, #306):** the page's relative and tsconfig / jsconfig `paths` imports (with `baseUrl` and `extends`), folder `index` files, re-exports, `dynamic()` / `lazy()` / `import()`, up to 3 deep, inside the app only; the layouts of its own route segments count for its toolbar (the root layout does not). A list page is a `DataTable` with `rows=` or a mapped row / item / card list inside a table, list, `ItemGroup` or grid with columns, not a centring grid, a nav menu or a `.map(` that builds data. A file reached by 3 or more pages and by more than half of them is shared chrome. The 1.6.0 verdict is a floor: a page 1.6.0 flagged stays flagged and blocking. `--json` gains `structure.pages`, `listPagesCount`, `listInViewCount`, `limits`, `lint.warnings`, `stack.pluginVersion`, and issues may carry `where` and `warnOnly`; `structure.toolbarPagesCount` now counts list pages with a toolbar.
- **Honest summary (#306):** semi-lint warnings get a section per rule in `semi-check.md` (count, files, first `file:line`) and a line in the summary; they never change `--ci` / `--verify`. 0 issues prints `Kiểm tra tĩnh: 0 vấn đề. Chưa kiểm: rà màn hình (4b), mật độ (5), tiếp cận (6).` and "Audit không đọc được: …" for what it could not read (`.jsx` / `.js` pages, a `pages/` folder, no `page.tsx`, a computed `import()`); the stage is "tĩnh xong, còn 4b–6" (was "✅ xong"), and `SKILL.md` step 1 goes on to 4b, 5 and 6 instead of stopping. The issue count says how many are new from 1.7 and not counted by `--ci`.
- **`--ci` / `--verify` count blocking findings only (C-021):** `totals()` gains `blocking`, `warnOnly` and `warnings`; a finding new in 1.x carries `warnOnly: true` and is left out of the exit code until 2.0.
- **`semi density` defaults (#307):** widths `1280,820,375` (was `1280,375`), touch emulation (`isMobile`, `hasTouch`) at 820px and below (was below 500px), themes `dark,light` (`--theme dark|light|dark,light`). The eight §4c budgets still exit 1; warnings alone exit 0.

### Fixed

- **A clean `/semi-check` was not proof that the app follows Semi (#285, #306):** a thin `page.tsx` that rendered a view passed the structure checks unread, every semi-lint warning was dropped, and the audit stopped at 0 issues before the screen, density and accessibility phases. See Changed.
- **`subpage-toolbar` and the page-headers question agree (#306):** both count the resolved list pages ("N/M list pages without …"); the question is asked only when a list page lacks a toolbar or there are wrapper files.
- **Staleness of `semi-check.md` (#306)** hashes every file the pages reach, layout imports, `tsconfig.json` and its `extends` parents, `jsconfig.json` and the installed `@semi/ui` version, so an edit in a view runs the audit again.

## 1.6.0 - 2026-12-02

**Summary.** Minor (#286, #287, #289, #292 to #296). Dense is the default text size (owner decision C-046): an app that sets no `data-text-size` on `<html>` now renders as `data-text-size="dense"` did on 1.5.1. The opt-out `legacy` (`data-text-size="legacy"` on `<html>` and `"textSize": "legacy"` in `semi-lint.json`) keeps the 1.5.x sizes exactly (the sizes of 1.4.0 for an app that set nothing). Five dense fixes (#292 to #296): `RouteHeaderBanner` on a phone, `PhoneFilterBar` selection mode, `semi a11y` on a tall `HintTextarea` frame, edge taps on a label-less `Checkbox`, the large title's collapsed bar. The docs site (Storybook) deploys on a release only. No prop, export or token is renamed or removed; `tokens.json` gains the keys `product.textSize.$default` and `$optOut`.

**What apps must do.** Run `/semi-sync`. The `1.6.0 text-size-default` migration writes nothing: it lists what needs a hand look (a computed `data-text-size`, one set or removed after mount, `legacy` on a wrapper), and the script prints the command that keeps the old sizes. Then, by what applies:
1. **An app that sets no text size is dense from 1.6.0** (15px content, 44px controls and fields on touch, icons by role). Look at the key pages at 390, 820, 1180 and 1440, both themes (the "Migration" list below). To keep the 1.5.x sizes for now: `"textSize": "legacy"` in `semi-lint.json` **and** `data-text-size="legacy"` on `<html>` (the two must agree, `text-size` warns otherwise): `node "<semi-new-app skill>/scripts/look.mjs" --cwd "<app>" --text-size legacy` writes both. It works on `<html>` only, and only when the server renders it there.
2. **New semi-lint warnings in an app with no `"textSize"`:** `icon-size` and `text-chrome-pressed` run now. Warnings never fail a run and are not in `semi-lint-baseline.json`. Across 7 consumer apps, 5 of them gained `icon-size` warnings (357 in all: 1, 19, 294, 10 and 33) and 2 gained one `text-chrome-pressed` each; hard errors stayed 0 in all 7. `"textSize": "legacy"` silences both.
3. **Screenshots and visual tests change under dense** (heights, font sizes, icon sizes, hit areas); re-record them, or set the opt-out first.
4. **Storybook and the docs site** show a release only: a merge into `main` no longer publishes them.
5. **Brand kits** need no rebuild: nothing a kit generates from changed. Against v1.5.1, `brand/generate.mjs` and `brand/cli.mjs` are untouched; `brand/` differs by a sentence of the brand book's preview page, `scripts/` by `token-css.mjs` (the generator of Semi's own `tokens.css`, which apps get from `@semi/ui`), and `tokens/tokens.json` by the new `textSize` keys and their notes; `tokens.css` differs by the version stamp and the text size selectors. (Checked by reading `git diff v1.5.1`; a kit was not rebuilt on this head.)

**Verified.** `npm run check` (exit 0, 369 unit tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release's tree. A consumer trial of this tree on a real app that was on 1.1.0 (`/semi-sync` steps: install, the migrations of 1.2 to 1.6 where only `1.6.0 text-size-default` printed, and it listed nothing; the text size note printed; typecheck, build and semi-lint equal before and after the install except 19 `icon-size` and 1 `text-chrome-pressed` warnings, 0 new errors; the `/semi-check` audit read-only, one finding, a font in the layout; then the opt-out: typecheck, build and semi-lint back to the 26 warnings of 1.1.0, hard errors 0 and no ratchet growth in all three runs). The compiled CSS of that app: with the opt-out it is the same file as without (the choice is the attribute, not the build), and 1.6.0 against 1.1.0 adds 59KB and the text size rules (`:root:where(:not([data-text-size=legacy]))` 10 times, `dense` and `legacy` 206 times each, `standard` 207). semi-lint v1.5.1 and this tree (`--json`, read only) on the 7 consumer apps on their default branches: hard errors 0 and 0, the opt-out gives the same counts per rule as v1.5.1 on all 7 (the `text-size` warning in both is the config saying `legacy` on a page that does not yet).

**UNVERIFIED:** a real iPhone, iPad or Android phone; Safari and Firefox; Telex in Safari; a brand kit rebuilt on this tree; pages of a consumer app in a browser (only typecheck, build and lint ran); the lists of the PR bodies #286, #287, #289 and #292 to #296 (their authors' runs: the spec files, `semi a11y` and `semi density` runs, the review checks, the CI shards of each merged PR).

### Changed

- **Dense is the default text size (#287, #289; owner decision C-046).** An app that sets no `data-text-size` now renders and behaves as `data-text-size="dense"` did on 1.5.1, on desktop and touch, in every density and type scale. **What a current app sees:** on a desktop, `text-ui` 15/22 (was 14/22), `text-control` 13/18 and pressed chrome larger than meta, `text-lead` 16, badges, tags and nav labels 11; on touch (`(width < 64rem), (pointer: coarse)`: phones, tablets both ways, a narrow window) content 15/20, pressed chrome 15/20, meta 13/18, fields 17px on every touch width, controls, fields, rows and options at least 44px, labels that truncated take a second line, `MobileTabBar` labels 11; icons follow their role (on touch `icon-md` 20, `icon-lg` 24, stroke 1.4 to 1.9). Full table: `docs/TOKENS.md` "Text size" and Foundations › Text size. `standard` and an explicit `dense` are unchanged from 1.5.1, but for the five faults that dense and standard had on touch, fixed before this release (see Fixed: `RouteHeaderBanner` two lines, `PhoneFilterBar` selection height, `semi a11y` field frame, select-box edge taps, large title bar copy; #292 to #296).
- **The opt-out `legacy` keeps the 1.4.0 sizes:** `data-text-size="legacy"` on `<html>` and `"textSize": "legacy"` in `semi-lint.json` give every size, height, hit area, icon and lint result of 1.5.1 with nothing set. It works on `<html>` only (on a wrapper it does nothing and `text-size` warns), and only in the server-rendered `<html>`: set after mount (`setAttribute`, `dataset`, an effect) the app shows dense first, then jumps. A `dense` / `standard` wrapper still switches its subtree under a `legacy` `<html>`. Portals follow `<html>`.
- **Unknown, empty and computed `undefined` values on `<html>` are dense now.** `data-text-size={big ? "standard" : undefined}` was the 1.4.0 sizes on its `undefined` branch and is dense from 1.6.0; write `"legacy"` there to keep it.
- **semi-lint:** no `"textSize"` means dense, so `icon-size` (a hand-written size on Semi's `<Icon>`) and `text-chrome-pressed` (`text-chrome` on an element people press) now run in every app that did not opt out. They stay warnings: they print, never fail a run and are not in `semi-lint-baseline.json`. **Expect many:** `icon-size` alone gave 357 new warnings in 5 of 7 consumer apps with no `"textSize"`. `text-size` also warns on a computed value with an `undefined` / `null` branch and on `legacy` on a wrapper. An app with `"textSize": "legacy"` gets exactly the 1.5.1 lint output. `semi density` treats nothing set as dense.
- **Plugin:** `/semi-new-app` still writes `dense` for a tool or an app and `standard` for a store or a landing page (not left to the default: a brand kit may pin a 1.5.x `@semi/ui`); `--text-size legacy` (or `none`) writes the opt-out from 1.6.0 and nothing on 1.5.x, where nothing set is the 1.4.0 sizes. `look.mjs --text-size dense|standard|legacy`. `/semi-sync` across 1.6.0 says that an app with nothing set is now dense and prints the one command that keeps the old sizes.

### Migration

`/semi-sync` runs `1.6.0 text-size-default`. It changes no file; it lists every `data-text-size` the app computes (and says which have an `undefined` / `null` / empty branch, now dense), every one set after mount (`setAttribute`, `dataset.textSize`), every one removed after mount (`removeAttribute`, `delete …dataset.textSize`: that meant the 1.4.0 sizes and now means dense), and `legacy` on an element other than `<html>`. The script then prints, for an app that sets no text size (on an `<html {...props}>` it says what to write by hand instead):

```bash
node "<semi-new-app skill>/scripts/look.mjs" --cwd "<app>" --text-size legacy
```

Run it only if the app must keep the 1.4.0 look for now. Otherwise, by hand (the 1.5.0 notes 1 and 6, which now reach every app):
1. Look at the key pages at 390, 820 (touch), 1180 (touch) and 1440, both themes.
2. **Collisions:** an app's own `text-control` (`--text-control`, `--color-control`, `@utility text-control`) now changes Semi's pressed chrome (nav items, compact buttons, tabs, segments, breadcrumbs): rename it. Semi's pressed chrome ignores an app's own `--text-chrome` / `.text-chrome` override: set `--text-control` too. An app's own `icon-xs` … `icon-xl` class styles Semi's icons: rename it.
3. An app's own `truncate` / `line-clamp-*` text cuts the top mark of a stacked Vietnamese capital (Ẫ, Ổ): add `pt-[0.12em] -mt-[0.12em]` in one class string, with no other top margin or padding.
4. The new `icon-size` and `text-chrome-pressed` warnings name the places (357 `icon-size` warnings in 5 of 7 consumer apps with no `"textSize"`: plan for them; they never fail a run): `<Icon size>` by role, pressed chrome `text-control`. `"textSize": "legacy"` silences both until the app moves.
5. A computed `data-text-size` with an `undefined` branch: decide per branch (`"legacy"` keeps the old sizes).

What the migration cannot do: choose for the app between dense and `legacy`, or fix a branch it flags.

### Fixed
- **`RouteHeaderBanner` below `md` keeps to two lines on a touch phone** (#292). Under a text size (dense, the default since #287, and standard) the inline row's 13px text could take a third line on touch (`semi-touch:line-clamp-3`): at 390px the row grew from 44px to 62px. It is cut with … after the second line at every text size again, as the prop docs say; the opt-out (`legacy`) is unchanged. A longer message is cut sooner on a phone: keep `text` to one short sentence.
- **`PhoneFilterBar`: entering selection mode no longer moves the list on a phone under a text size** (#296, #149). Under dense (the default) or standard on touch, a label of the bar may take two lines (#249), making the row 47.97px (dense) or 52px (standard); the selection bar that replaced it was 44px, so the list moved up 3.97px or 8px. The row now stays, invisible and inert, in the same grid cell under the selection bar, so the bar takes the taller height from the first paint, also after a resize or a text size change while selecting. Legacy and mouse widths: unchanged (44px both ways).
- **`semi a11y` takes a `data-field-frame` wrapper as the field's edge however tall the rows under the field** (#293). A `HintTextarea` at 375px, with nothing set (dense, the 1.6.0 default) or under standard, wraps its hint row to 3 lines and its frame grows 80px to 86px taller than the text area: the audit stopped at 64px and reported "no visible edge" on a field whose 1px frame border is drawn. The frame is still judged by what it draws (an unmarked wrapper that tall, or a marked one with a faint border, still fails). Nothing changes in `HintTextarea` itself; apps that run `semi a11y` lose that false hit.
- **Selection controls: an edge tap lands on its control under dense** (#294). Inside a text size (dense, the default since #287, and standard), on touch or in a window under 64rem (`semi-touch:`, so a mouse there too), a `Checkbox` without a label takes 24 × 24px of the layout (4px around the 16px box): a list row with `py-2.5` is 44px from the next (41px at the dense line height before), so the 44px areas of two select boxes no longer overlap and a tap near the bottom edge of one no longer toggles the next. Its drawn size and the `legacy` opt-out are unchanged; a row of select boxes is up to 4px taller there (41 → 45px dense, 43 → 45px standard in a `py-2.5` list), and the `DataTable` check column grows from 40 to 48px there. Known trade-off: the rows must have 10px or more above and below (`py-2.5`); a `py-2` list stays under 44px apart and its 44px areas still overlap. A 44px `Breadcrumb` link drops the `semi-marks` padding pair, which pulled its box 1.8px above the "…" button on the same row.
- **Large title: the collapsed bar copy's box is centred in the bar under a text size** (#295). Under dense (the default from 1.6.0) and standard its box sat 1.02px high, in `RouteHeader` and `DetailOverlay`: the room `semi-marks` gives above the line (0.12em, for stacked Vietnamese marks) now has a match below it. The text itself does not move (it was centred already); the box, which clips the line, is now symmetric and gives descenders the same room. Legacy is unchanged.

### Changed (docs site)
- The Pages workflow **deploys on a release only** (#286). A merge into `main` is still built and tested (`npm run check`, 6 browser shards) but no longer published, so the live docs never show components no app can install yet. A manual run deploys only on a release tag. The "@semi/ui vX · main" label is gone (`NEXT_PUBLIC_SEMI_UNRELEASED` and its code in `SiteShell` are removed).

## 1.5.1 - 2026-12-01

**Summary.** Patch (#282, #283). `semi-lint` accepts the 1.5.0 advice `pt-[0.12em] -mt-[0.12em]` when both classes stand in one class string. Every row of `Table` / `DataTable` reaches 44px on touch under a text size in compact density (39.6px before), and the text of a sortable header sits in the middle of its cell. Nothing else changes: no new prop, no renamed or removed export, no new token.

**What apps must do.** Run `/semi-sync` as usual (no migration script). Nothing is required to keep working; check by hand what applies:
1. **The `pt-[0.12em] -mt-[0.12em]` pair passes the lint (#282).** The fix 1.5.0 gave for an app's own `truncate` / `line-clamp-*` text under a text size is no longer an `arbitrary-value` finding when both classes are in one class string (`className="truncate pt-[0.12em] -mt-[0.12em]"`, one string of a `cn()`). Still findings: one half alone, a variant (`md:`), `!`, another value, unit or side, the two halves in two strings of one `cn()`, and the pair in `@apply` in a CSS file. The lint does not check that the box truncates or has no other top margin or padding. An app with the pair already recorded in `semi-lint-baseline.json`: nothing breaks; run `npx semi-lint --update-baseline` to lower the count (until then two other new `arbitrary-value` hits in that file pass).
2. **Table rows on touch (#279).** With `data-text-size="dense"` or `"standard"`, on a coarse pointer or a window under 64rem, every body row of `Table` / `DataTable` is at least 44px in compact density (39.6px in 1.5.0), clickable or not. Nothing set, regular and airy density, and a mouse at 64rem and wider: every row as in 1.5.0. A cell's own `h-*` class still wins (`TABLE_CELL` takes `h-11-touch` beside `h-11`). Look at a compact table under a text size on a phone: it is 4.4px taller per row. Two limits: an app with two Tailwind builds whose later sheet compiles its own `h-11` keeps the 39.6px row; an app that copied the `TABLE_CELL` string instead of importing it does not get the fix, and one that passes the raw `TABLE_CELL` through tailwind-merge or `.replace("h-11", ...)` keeps `h-11-touch` and must drop it too.
3. **Sortable header (#280).** The text of a sortable `DataTable` header (a numeric one sat 1.5px to 1.8px high in compact density at 1280 with a mouse) is in the middle of its cell, as a plain header's is. The sort button is still `inline-flex`; it follows the cell's `text-align` as in 1.5.0 (centred, RTL). Header heights are unchanged.
4. **Brand kits** need no rebuild: nothing in `brand/`, `scripts/` or `tokens/tokens.json` differs from 1.5.0 (`git diff v1.5.0`); `tokens.css` differs by its version stamp only.

**Verified.** `npm run check` (exit 0, 363 unit tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release head; a consumer trial of this head on a real app that was on 1.1.0 (the `/semi-sync` steps: install, no migration above 1.1.0, typecheck; then typecheck, build and semi-lint equal before and after: 0 new errors, 0 new warnings; the compiled CSS compared; the `/semi-check` audit read-only, its one finding unchanged from 1.5.0's audit); a `DataTable` with clickable rows and numeric sortable columns on 1.5.0 and on this head, for `data-text-size` unset / dense / standard × `data-density` unset / compact / airy at 375 touch, 820 touch and 1280 mouse (27 combinations each, emulated touch in a headless Chromium): compact rows 39.6px → 44px under a text size on touch, every other row height identical (regular 44, airy 50.6, compact without a text size or with a mouse 39.6); the numeric sortable header text has the same top and bottom as a plain header's in all 27 (on 1.5.0 it was 1.5px to 1.8px off at 820 and 1280, and `semi density` found `tight-row` on touch and `tight-box` at 1280 in compact under a text size; on this head 0 findings in all 27); and a read-only semi-lint comparison of v1.5.0 against this head on 9 apps (0 new errors, 0 new warnings, 0 findings gone): see the release PR.

**UNVERIFIED:** a real iPhone, iPad or Android phone (the row height and header text were measured in emulated touch only); Safari and Firefox; the sentence about two Tailwind builds (cascade reasoning in #283, not run); `--update-baseline` lowering a recorded pair (stated in #282, not run here); the lists of #282 and #283 (the 24-test `marks-pair` file against 1.5.0's lint, the differential fuzz of 400,000 sources, the red proofs and 1,728 sort-button readings are their authors' reports); a header whose font differs from the system font (distances up to 1.0px with Semi's font per #283).

### Fixed

- **`arbitrary-value` accepts `pt-[0.12em] -mt-[0.12em]` as a pair in one class string** (#281, #282): the fix `docs/TOKENS.md` "Text size" gives for an app's own truncated text.
- **`Table` / `DataTable` rows are at least 44px on touch under a text size in compact density** (#279, #283), 39.6px before; a cell's own `h-*` still wins.
- **`DataTable`: the text of a sortable header is in the middle of its cell** (#280, #283), as a plain header's is; a numeric one sat 1.5px to 1.8px high.

## 1.5.0 - 2026-12-01

**Summary.** Group "touch and text size" (24 merged PRs, #253 to #277). A product can opt in to a larger, Apple-scale text size (`data-text-size="dense" | "standard"`) with 44px controls and fields, a second line instead of a cut label, and icons that follow it; nothing set keeps every size of 1.4.0. Pages get a large title that collapses into the top bar (`largeTitle`), a bottom `Drawer` with detents, panes people can hide (`hideList`, `hideSubNav`), and a `WorkspaceLayout` that switches by its own width. On a touch screen icon-only neighbours are 44px apart. Semi follows the system "increase contrast" setting. New: `Modal` `alertdialog` / `busy`, `Pagination disabled`, `SearchInput` search on Enter, `DataTable` `colSpan`, `RadioGroup` in a `Field`, locked `Item` rows, Avatar `xl` / `2xl`, 6 icons, and `semi-gate` that reads any workflow.

**What apps must do.** Run `/semi-sync` as usual (no migration script: nothing is renamed or removed). Nothing else is required to keep working; then check by hand what applies:
1. **Text size is opt-in (#249).** An app that sets no `data-text-size` keeps every size, height and hit area of 1.4.0. To opt in: `/semi-new-app` sets it for new apps by kind (`dense` for a tool or an app, `standard` for a store or a landing page; `--text-size` overrides), and for an existing app run `look.mjs --text-size dense|standard|none` ("chữ to hơn"), then look at the pages at 390, 820 (touch), 1180 (touch) and 1440. **Collision:** an app that defines its own `text-control` (`--text-control`, `--color-control`, `@utility text-control`) now changes Semi's pressed chrome (nav items, compact buttons, tabs, segments, breadcrumbs): rename it. Semi's pressed chrome also ignores an app's own `--text-chrome` / `.text-chrome` override now: set `--text-control` too. The same for an app's own `icon-xs`, `icon-sm`, `icon-md`, `icon-md-control`, `icon-lg` or `icon-xl` class (it now styles Semi's icons). An app's own `truncate` / `line-clamp-*` text under a text size cuts the top mark of a stacked Vietnamese capital: add `pt-[0.12em] -mt-[0.12em]` (nothing else on its top margin or padding).
2. **Increase contrast (#245).** For people whose system asks for more contrast, hairlines, field borders, secondary, status and tone text are stronger (below). Text on a `bg-line` fill of anything but a `button`, `a` or `[role="button"]` (`summary`, `input`, `label`, `[role=tab]`, `span`), and on `bg-line/50` anywhere, falls to 2.2 to 3.1:1 under the setting: use `bg-tint` / `bg-tint-hover`.
3. **`WorkspaceLayout` switches by its own width (#268).** Side by side from 832px of the layout, no longer from a 1024px window. In the shell with the rail, a window of 976 to 1023px is now side by side (380 + 436 to 483); with the menu opened by hand, 1024 to 1127px now stacks. 390, 820, 1180 and 1440 are unchanged. Screenshot tests at 976 to 1127px change. By hand: the two regions sit two boxes inside the root, so a display class (`flex`, `grid`, `grid-cols-*`), `divide-x`, `[&>section]:*` and `lg:items-*` / `lg:flex-*` in `className` no longer reach them (`gap-*`, size and placement do); the width inside the padding counts (850px with `p-4` is 818: stacked); in a parent that shrinks to fit (a flex column with `mx-auto`) the layout takes the room there is: limit it with `max-w-*`; in a flex row give a neighbour `shrink-0` and a width; `md:` / `lg:` classes in the result that assumed the 1024px switch become `@min-…:` in an `@container`.
4. **Touch spacing (#272).** With a coarse pointer from 640px (tablets), Semi's icon-only controls next to each other are 44px from centre to centre, each with a 44px hit area; drawn sizes stay. Wider gaps (12px instead of 4 to 8, 16 between 28px buttons) in the shell's rail and bottom row, route header, page title, toolbars, section pager, `Item` actions, reader, chat and AI headers; the shell rail's nav items are 8px taller each on tablets (it scrolls as before); the bottom row holds four tools, a fifth wraps. Nothing changes with a mouse, below 640px, or under a text size. For a row of your own: `cn("flex gap-2", TOUCH_ROW)` (controls as direct children). A larger plain gap class of yours stays (`gap-4` up, `gap-5` up between 28px buttons, `gap-7` up between 24px ones); `md:gap-6`, `gap-x-6`, `gap-[24px]` or a CSS-layer gap becomes the step: write `gap-6`. Hide a control with `max-sm:hidden`, not `hidden sm:flex`; size it with the size prop. **Two findings the PR did not list.** (B) A Semi icon-only control in such a row (`BTN_ICON` and so `RefreshButton`, `ICON_BTN`, `ICON_BTN_DANGER`, `HEADER_ICON_BTN`, `MODAL_CLOSE`, `SearchInput`'s folded button) now has `contain: layout` there, which makes it a stacking context: where it used to be static it now paints over an earlier `sticky` / `absolute` / `fixed` bar that has no `z-index` while the page scrolls under that bar (measured in Chromium: the static control stays behind the bar, the contained one is on top). Give such a bar a `z-index` (`z-sticky`). Also, its children's `z-index` stays inside it, a `fixed` child is placed from it, and a child positioned by your own stylesheet is placed from it. (C) `SubNav` puts an app's ReactNode `actions` 24px apart on touch too (`semi-touch-actions` wraps both the `{label, onClick}[]` form and a node), on any touch screen at every width, not only Semi's own action buttons. `semi a11y` also warns (`touch-spacing`) about icon-only neighbours that are too close on touch; `--json` has a new `warnings` list, `hits` are still the errors. More than four bottom-row tools: move the rest to `toolsMenu`.
5. **Work titles wrap to two lines with a toggle (#242, #264), no prop.** `PageTitle` (work), `Page title` and `SubpageToolbar title` that are plain text (a string, a number, fragments of them, unstyled inline elements) take two lines (45px instead of 22.5; 47.2 instead of 24.7 at 1440 under a text size), then a toggle shows the rest; a title that fits one line is unchanged. A long title with a component (a `Badge`), a class or a style keeps one cut line (two on touch under a text size) and no toggle: pass a string to get the two lines. Pages with long titles get up to 22.5px taller: look at a screen that counts on the title row or a sticky `SubpageToolbar`. Remove a local `h1` written only to avoid the cut title. The shared clamp hook now also waits for fonts: `Modal`, `Drawer`, `DetailOverlay` and `ReaderHeader` titles get that too.
6. **Icon sizes (#248, #265, #266).** `<Icon size="xs|sm|md|md-control|lg|xl">` and `icon-*` utilities: without a text size every Semi icon draws its old size and stroke (pixel for pixel; only its class changes from `w-4 h-4` to `icon-md`, so a snapshot of Semi's markup sees that); under `data-text-size` they follow the text size (12 to 28px, stroke 1.4 to 1.9). A size your app passes (`w-*`, `h-*`, `size-*`, `strokeWidth`, a style) still wins. New warn-only semi-lint rule `icon-size` fires only in an app with a `"textSize"`: a hand-written size on Semi's `<Icon>`; use the role, or `// semi-lint-allow icon-size: <reason>`. An app that does not opt in sees nothing.
7. **Sheets (#269, #274).** Only for apps that pass `detents` to a bottom `Drawer`. A modal sheet makes the page behind `inert`, except `ToastHost`, 1px visually hidden live regions, floating layers, dialogs above it, and nodes added to `body` after it rendered. A node of your own that was on the page before and must stay usable over a modal sheet (a chat widget, a custom live region) takes the attribute `data-semi-floating`: it is not inert and focus in it counts as inside every Semi dialog. While a `nonModalAtMedium` sheet is open `--semi-sheet-inset` on `<html>` is the covered height: `AppShell` makes room by it (do not also pad your own element with `pb-(--semi-sheet-inset)`); a page without `AppShell` that scrolls the document pads its end by hand. A task (`TaskHost`) started over such a sheet and the phone nav render on `body`, so a theme or text size set on an element inside the app (not on `<html>`) does not reach them.
8. **New locale strings.** `SemiStrings` gains five keys: `expandSheet`, `hideList`, `showList`, `hideSubNav`, `showSubNav` (Vietnamese and English added). An app that supplies a **full** object typed `SemiStrings` must add them: TypeScript fails with TS2739 "missing the following properties" otherwise (checked). `SemiLocaleProvider` takes `Partial<SemiStrings>` and merges over its parent, so an app that overrides a few strings is fine.
9. **Smaller changes to check.** `Modal` / `RadioGroup` / `Item` (#258): a `RadioGroup` already inside a `Field` now takes the Field's label as its name, its hint / error as description, `aria-invalid` and `aria-required` (attributes only): check tests that find the group by name and remove a hand-made `aria-labelledby`; `aria-label` and `aria-disabled` on `Item` and `aria-describedby` on `RadioGroup` now apply (an `Item` with `aria-disabled` and `href` / `onClick` no longer acts); a dialog whose `data-autofocus` target is disabled sends focus to the next usable control instead of leaving it on the opener behind. `Pagination` (#255): a `page` above `pages` now renders (where `pages <= 1` rendered nothing, also `pages={0}` with `?page=2`): leave it out until the count is known, and remove an own `pages > 1` check around it. `SearchInput` (#255): Enter and Escape while an input method is composing are left to it. `Button badge` in a button with text (#262): the count now follows the text (a small button is 22px wider for one digit) and is neutral on a solid fill; check `fullWidth` buttons and fixed narrow text buttons; icon-only buttons and buttons whose children are an icon, a component or a label hidden at some width keep the corner. `DataTable` (#264): when rows no longer reach the current page it shows the last page that has some; whether a table scrolls no longer depends on its 2px edge lines (a table scrolls 2 to 4px later when widening). Dialogs (#261): a close by state (`open` to false) removes the focus trap and returns focus in the closing commit, and every `useDialog` / `useFocusTrap` caller renders once more per open and per close: a test that counts renders or waits after a close may notice. Replace an empty cell that stood for a spanned one with `colSpan`.
10. **Tools.** `semi a11y` and `semi density` honour `PW_CHROMIUM=<path to a chromium binary>` and never start Chrome then; unset is unchanged (#273). `/semi-check` accepts a `semi-lint --ci` step of any workflow in the app's folder or a parent (#254). The `edge` rule of `semi a11y` no longer misreads a quiet field at a fractional browser zoom (#257): an ignored "Semi-side" `edge` finding goes away.
11. **Brand kits** need no rebuild: a rebuilt `brand.css` and `brand.json` differ from 1.4.0's only in the version stamp (checked on the sample kit `tests/fixtures/brand.json`). Only the generated `BRAND.md` and `AGENTS.brand.md` gain one wording line (density, type scale and text size), so `semi-brand check` in a kit built on 1.4.0 exits 1 ("not regenerated") until `semi-brand build` is run once.

**Verified.** `npm run check` (exit 0, 339 unit tests, 0 fail) with `PW_CHROMIUM` set, and `npm run build:storybook` (exit 0), run locally on this release head; CI (`check`, `test:ui`) on each merged PR as their authors reported; a consumer trial of this head on a real app (on 1.1.0, so the 1.2 to 1.5 notes at once: `/semi-sync` steps, typecheck, build and semi-lint equal before and after, the compiled CSS compared, the `/semi-check` audit read-only, its `WorkspaceLayout` composition at 976, 1000 and 1023px) and a read-only semi-lint comparison of v1.4.0 against this head on 9 apps (0 new errors, 0 new warnings; none has a text size): see the release PR. Also run for these notes: the five new locale keys against a full `SemiStrings` object (TS2739) and a `Partial` (no error); a sample kit built with 1.4.0 and with this head (`brand.css` and `brand.json` equal but the version stamp; `semi-brand check` exit 1 on the two wording lines); a static control with `contain: layout` painting over an earlier sticky bar that has no `z-index`; the docs `TOKENS.md`, `DESIGN_SYSTEM.md` §19 and `examples/typography/meta.json` agree that apps may use the text size.

**UNVERIFIED:** a real iPhone and iPad (large title rubber band and rotation, the sheet inset and keyboard, touch spacing taps, text size, also with a trackpad), Android (also tablets that report `hover: hover` with a coarse pointer); VoiceOver and TalkBack; forced colors (the sheet's transparent border shows as a band at its corners); Safari and Firefox (also `contain: layout` ink overflow on the touch hit areas, the Safari 16 fallback of `WorkspaceLayout`, focus hand-over on resize, `scrollMargin` for the large title); a real system "increase contrast" setting (emulated only); a real input method (synthetic key events only); `Alt` + `\` / `[` on a Vietnamese Windows layout; a title passed from a server component page; `DataTable` with several overlapping spans of different rows (the needed width is an estimate); `/semi-new-app` against a released 1.5.0 (it picks the text size only when the installed `@semi/ui` has it).

### Added

- **Text size of a product, opt-in (#249, #253, #259, #262, #263):** `data-text-size="dense"` or `"standard"` on `<html>` (or a wrapper; portaled overlays follow `<html>`), mirrored as `"textSize"` in `semi-lint.json`, switches the type tokens to Apple's scale per device (touch = `(width < 64rem), (pointer: coarse)`), in `rem`; generated from `tokens.json` `product.textSize`. Nothing set keeps every size of 1.4.0 (`tests/text-size.spec.ts` compares them with a fixture measured on v1.4.0). Components use it: chrome you press is `text-control`, typed text is 17px on every touch width (tablets too), controls, fields and hit areas are at least 44px on touch, labels that truncated take a second line, crowded rows wrap, `MobileTabBar` labels are 11px, and stacked Vietnamese capitals are no longer cut in Semi's own truncating labels. Docs: `TOKENS.md` "Text size", Foundations › Text size, `DESIGN_SYSTEM.md` §19. This replaces the "tokens only" preview wording: apps may use the text size from 1.5.0.
- **`text-control`** (12/18 like `text-chrome`; 13/18 and 15/20 under a text size): the size of chrome you press (a nav item, a toolbar button, a tab, a segment, a small chip; never a form label). A new name: `text-label` stays removed (`removed-token`), and an app's own `text-label` is untouched.
- **`semi-touch:` variant and `--semi-touch-target`** (`base.css`, `tokens.css`): the touch condition of the token table plus inside a text size, no added specificity; `h-control` / `h-field` are `max(<token>, <target>)`, so a kit's larger size stays.
- **`/semi-new-app` picks the text size by the kind of product** (`tool`, `app` → `dense`; `store`, `landing` → `standard`; `--text-size dense|standard|none` overrides) only when the installed `@semi/ui` has it; `look.mjs --text-size` for an existing app (refuses before 1.5.0) and leaves a computed density, type scale or text size on `<html>` alone instead of doubling it. The brand book's Apps tab and the kit rules name the three choices.
- **semi-lint warnings** (warnings only, in no baseline): `text-size` (an unknown value, or a root layout and `semi-lint.json` that differ), `text-control-place` (`text-control` on an element nobody presses), `text-chrome-pressed` (`text-chrome` on a pressed element; only in an app with a `"textSize"`), `icon-size` (a hand-written size on Semi's `<Icon>`; only in an app with a `"textSize"`).
- **Icon roles (#248, #265, #266):** `<Icon size="xs|sm|md|md-control|lg|xl">` (new prop) and the utilities `icon-xs|sm|md|md-control|lg|xl` from `tokens.json` "icon"; inside `data-text-size` they publish `--semi-icon-<role>` and `--semi-icon-<role>-stroke`. Every Semi icon takes a role (`icon-unset-<n>` keeps the call site's own size while no text size is set). New example `icon/roles`; the `thick-stroke` message says the stroke comes with the role.
- **Follows the system's increase-contrast setting (#245, #267):** `@media (prefers-contrast: more) and (forced-colors: none)` in `tokens.css`, both themes: `text-muted` and `text-faint` one tier up, `line` / `field-line` / `outline-line` / `control-line` at 3:1 or more, `divider` at 2:1 or more, status borders in their text colour, `outline-line` and `field-line-focus` the pure contrast colour, status and tone text a step up (every text pair 4.5:1); surfaces, fills, `text-strong`, `text-body`, the focus ring and brand fills stay. A `bg-line` on a `button`, `a` or `[role="button"]` keeps its value without the setting. The context meter's track follows. Not under forced colors. Docs: `TOKENS.md` "Increase contrast".
- **Large page title (#246, #275, #276):** `largeTitle` and `barTitle` on `Page`, `PageTitle` and `DetailOverlay`, and the export `LargeTitleScope`: on touch the work title is large at rest and collapses into the route header (or the overlay's own header) once it scrolls under it. Opt-in. `--semi-bar-top` in the style attribute of a document-scroller frame makes a `StickyContextBar` stick under a sticky `RouteHeader`.
- **`Drawer side="bottom"` detents (#247, #269, #274):** `detents={["medium", "large"]}` (below `sm`, opt-in) with a grabber, drag, `detent` / `defaultDetent` / `onDetentChange` and `nonModalAtMedium`; type `DrawerDetent`; `useDialog` / `useFocusTrap` option `modal` (default `true`); locale key `expandSheet`; `--semi-sheet-inset` on the root while a non-modal sheet is open. `AppShell` makes room for it (card end padding, `FormActions`, the `WorkspaceLayout` action and `ChatComposer` sit on the sheet, `MobileTabBar` under it is `inert`), and the phone nav and a `TaskHost` task started over such a sheet are above it. Nothing changes without a sheet. An unset `Drawer` is identical to 1.4.0 in the 66 cases measured.
- **Panes people can hide (#250, #270):** `ListReaderLayout hideList` and `Page hideSubNav` (`boolean | PaneHideOptions { defaultHidden, storageKey, shortcut, onHiddenChange }`, off by default): a toggle in the pane that stays, or `Alt` / `⌥` + `\` (list) and `Alt` / `⌥` + `[` (sub-nav), while the panes sit side by side. Four locale strings: `hideList`, `showList`, `hideSubNav`, `showSubNav`.
- **`TOUCH_ROW`** (`@semi/ui/styles`) and the `semi a11y` rule `touch-spacing` (#250, #272): see What apps must do, 4.
- **`DataTableColumn.colSpan?: (row) => number`** (#237, #264): one cell covers the columns after it (one message where a row has no figures yet); it composes with folding, pinning and selection. **`SubpageToolbar`** forwards `onSearchSubmit`, `onSearchClear`, `searchActive`, `searchDisabled`.
- **`Modal`: `role="dialog" | "alertdialog"`, `closeButton`, `busy` (#224, #258):** a confirmation that stays open while its action runs or fails. `busy` holds the dialog (Escape, the backdrop and the X do nothing) for 10 seconds at most, keeps focus in it and announces "still working" after that. An `alertdialog` points `aria-describedby` at its description and body and has no X when it has a `footer`.
- **`RadioGroup` `hint`, `error`, `aria-describedby`; `Item` `aria-label`, `aria-disabled`, `disabledReason` (#233, #241, #258):** a locked `Item` row stays in the tab order, says why and does nothing.
- **`Pagination` `disabled` (#240, #255)** locks every button while a page loads (the current page keeps `aria-current`; focus comes back on unlock). **`SearchInput` `onSubmit`, `onClear`, `active`, `disabled` (#228, #255):** search on Enter; an empty draft stays open while a search is applied.
- **`Avatar` and `LetterAvatar` `size="xl"` (64px) and `"2xl"` (96px)** (#235, #257) for profile headers, fixed in every density, initials 3/8 of the circle.
- **Icons (#236, #239, #254):** `hourglass`, `circleX` (a failed result, never a close button), `equal`, `globe`, `thumbsUp`, `thumbsDown`. `suggestIcon` answers `không thích` / `dislike` with `thumbsDown`, `đồng hồ cát` / `sand-timer` with `hourglass`, `x-circle` / `failed` with `circleX`, `draw` with `equal`; `like` stays `heart`.
- **Plugin (#231, #254):** `/semi-check` accepts a `semi-lint --ci` step of any workflow that runs in the app's folder or a parent (directly or through a package script) and `AGENTS.md` names that workflow, per app when they differ. A `semi.yml` without the step, a switched-off step or job, and a sibling app's gate no longer count. Not read: `make`, composite actions, reusable workflows of other repositories, flow-style steps.
- **`semi a11y` / `semi density` honour `PW_CHROMIUM`** (#273): start that binary and never Chrome; an unstartable one fails naming the variable.

### Changed

- **Text size, other sizes of Semi's own pieces (#249):** density budget `type-mix` counts `text-control` and `text-chrome` as one size inside a text size; the `tw-text-size`, `arbitrary-text-size`, `thick-stroke` and `removed-token` messages name `text-control` (1.5.0+) and the role. Nothing set: unchanged.
- **Touch spacing (#272):** see What apps must do, 4. **`SubNav` group actions** are 24px apart on touch at every width (their hit areas overlapped by 20px).
- **`WorkspaceLayout` by its own width (#268):** see What apps must do, 3. `PageSkeleton shape="workspace"` follows.
- **Work titles wrap (#242, #264):** see What apps must do, 5. A plain-text `SubpageToolbar` title that is not one string is now its `h1` in page title type, as a string already was.
- **`Button` `badge` in a button with text (#262):** follows the text instead of covering its last letter; never squeezed; neutral on `primary` / `secondary` / `danger`.
- **`Pagination` past the last page (#227, #255):** renders whenever `page > pages`; no page is current; Previous goes to the last page (page 1 when there is none), Next is disabled. **`DataTable` (#227, #264)** shows the last page that has rows when rows no longer reach the current one; a new search, sort or `pageSize` lands on page 1 in one commit.
- **Dialogs (#261):** a dialog opened by a timer or a fetch takes Escape, traps Tab and moves focus in the commit that opens it; a close by state returns focus in the closing commit (one more render per open and per close).
- **`semi a11y` rule `edge` (#257)** never counts a border of 1px or more as written as absent and judges the 2px focus outline before the browser rounds it, so Semi's quiet fields pass at every browser zoom and display scale in Chrome. At 50% zoom a 1px focus outline no longer passes as 2px.
- **Brand kits** need no rebuild (see What apps must do, 11).

### Fixed

- **Dialogs take Escape from their first frame (#261):** a dialog that opens without a click or key (`FeatureIntro`, a timer, a fetch) lost an Escape pressed in its first moments.
- **Scroll anchoring on a cut title (#275):** measuring a cut work title changed its row's height for a moment, so a page scrolled past it jumped on a reload or a resize (700 became 893).
- **`NumPadPopup` ⌫ key** has an accessible name (`Xoá` / `Delete`).
- **Phone selection bar:** "n đã chọn" takes a second line on touch under a text size instead of being cut.
- **Option cards example (#236):** `icon: "globe"` was not an icon and printed the word; it draws the globe.
- **Internal, nothing ships to apps (#260, #261, #271, #273, #277):** six flaky browser tests (the busy Modal limit, the reply box drag, a table header's sort icon, the unsaved guard's back and forward, the `HintTextarea` listbox, the `FeatureIntro` Escape check) no longer race React; the repo's own `semi a11y` / `density` tests use `PW_CHROMIUM`.

## 1.4.0 - 2026-11-29

**Summary.** Group "dialogs that fit + Windows and Workers fixes" (#214, #215, #216, #222, #223, plus the scroll edge effect C-022). Dialog titles wrap instead of being cut (Modal and Drawer: 3 lines and a "show full title" toggle), `confirmDialog` never grows past 92dvh and scrolls its message above the buttons, and Modal, Drawer and `confirmDialog` get a soft scroll edge (`SCROLL_EDGE`, `useScrollEdges`). `AccountMenu` works without `ThemeProvider` when the app owns its theme, `@semi/ui` type-checks in apps that also load the Cloudflare Workers types, and the plugin's scripts run on Windows without a shell. semi-lint gains a warning `gradient-form`.

**What apps must do.** Run `/semi-sync` as usual (no migration script: nothing is renamed or removed). Then check by hand:
1. `MODAL_TITLE` (public in `@semi/ui/styles`) now wraps (`break-words`) instead of truncating. An app that uses it on its own one-line heading adds `truncate`.
2. Modal and Drawer titles wrap at 3 lines with a toggle; `confirmDialog` titles wrap. Snapshot or screenshot tests of long titles change; `confirmDialog` never exceeds 92dvh.
3. A `Drawer` whose panel gets another `bg-*` (through `className`) needs `bg-panel` on it, so the scroll fade matches the panel.
4. semi-lint reports the new warning `gradient-form` for Tailwind's `bg-linear-*`, `bg-radial`, `bg-conic` and for `conic-gradient`. It is a warning in 1.x and an error from the next major release; 1.3's gradient errors are unchanged, and nothing that passed on 1.3 fails now. For a scroll edge on your own scroller use `SCROLL_EDGE` + `useScrollEdges`, never a copy.
5. Windows users: run `/semi-sync` to get the plugin fixes (#216).

**Verified.** `npm run check` (exit 0, 291 unit tests) and `npm run build:storybook` on this release head, run locally; CI (`check` job incl. the `windows-latest` job, `test:ui`) on each merged PR as their authors reported; consumer trial of this head on a real app and a read-only semi-lint comparison on 9 apps (see the release PR).

**UNVERIFIED:** a real iPhone and iPad (the dialog fit and the scroll edge ran in desktop Chromium with phone-sized viewports only), Firefox and Safari, dynamic browser bars (`dvh`) on a real phone, iOS overlay scrollbars, a real Windows machine outside CI (the `windows` CI job covers the win32 branch).

### Added

- **Scroll edge effect (C-022, #222, #223):** Modal body, Drawer body and the `confirmDialog` message show a soft fade only on the side that has more content, gone at the end (opacity in 150ms, none under reduced motion, `pointer-events-none`, `aria-hidden`, fading from `bg-panel`: no new token). For your own scroller: `SCROLL_EDGE` (`@semi/ui/styles`) and `useScrollEdges(ref)` (`@semi/ui`, with the type `ScrollEdgeState`; it sees text, `display: contents` and subtree growth, and returns `focusable`). New doc `scroll-edge`; examples for `modal`, `drawer` and `confirm-dialog` with long content. `SCROLL_EDGE` is the one gradient semi-lint allows (see Changed).
- **Example "The app's own theme in the account menu" (#215):** `examples/app-shell/own-theme.tsx`: an app that owns its theme puts its own Light / Dark / System radio items in `account.items`.

### Changed

- **`MODAL_TITLE` wraps (#222):** `break-words` instead of truncating. It is a public constant, so an app that uses it on its own heading now gets wrapping text: add `truncate` where one line is wanted. `Modal` and `Drawer` clamp the title to 3 lines with the existing clamp toggle; an expanded very long title is capped at 40dvh and scrolls; the close button stays top-aligned.
- **`confirmDialog` fits the screen (#223):** the panel is a flex column with `max-h-[92dvh]`; icon, title and message scroll together above the buttons, and the button row never shrinks. The scroller is keyboard-focusable while it scrolls and while it has focus, labelled by the title and described by the message.
- **semi-lint `gradient-form` (#222):** the forms 1.3 did not cover (`bg-linear-*`, `bg-radial`, `bg-conic`, `conic-gradient`) are a warning, an error from the next major release; 1.3's gradient errors stay errors. Only Semi's own two exact `SCROLL_EDGE` lines pass, inside the `@semi/ui` package; an app's own `styles/surfaces.ts` gets no exemption. The plugin's vendored copy is synced.
- **`AccountMenu` without `ThemeProvider` (#215):** `AccountMenu` / `header.account` with `theme: false` works with no provider. With `theme: true` and no provider it shows no choices and warns in development instead of crashing at render. `ThemeToggle`, `ThemeSwitcher` and `useThemeUtility` still need the provider.
- **Repo-internal (#229, #243):** the Storybook deploy workflow is split into plan, build, 6 test shards and deploy, with one deploy per release; the repo gets a lean agent tool set. Nothing ships to apps.

### Fixed

- **`@semi/ui` type-checks under the Cloudflare Workers `Element` (#214):** the `AppShell` effect cleanup no longer returns an `Element`, and `focusFirstField` accepts `ParentNode | Element | Document | DocumentFragment | null` (existing callers still compile). `npm run check` now guards it (`tsconfig.workers.json`, `lint/test/workers-types.test.mjs`).
- **Plugin scripts on Windows (#216):** `/semi-sync`, `/semi-new-app` and `/semi-brand` run npm, pnpm and the app's tools (tsc, semi-lint) through node with their JS entry instead of a `.cmd` (EINVAL since Node's CVE-2024-27980 fix). A tool that cannot start is reported as "could not run <bin>" with a non-zero exit. `/semi-sync` no longer says the lint baseline was written when semi-lint did not run, and prints the CHANGELOG of 1.x releases (`## 1.2.0 - date` headings) again. Windows users run `/semi-sync` to get this.

## 1.3.0 - 2026-11-27

**Summary.** Group "editor icons + control feedback" (#217, #218). Every button and control now gives the same hover and press feedback (a 98% shrink while pressed, in the hover timing), rows and cards keep a fill instead of shrinking, `hover:` now follows `any-hover` so an iPad with a trackpad or mouse shows hover, and a warn-only lint rule `hand-press` flags hand-written `active:scale-*`. 62 new icons cover rich-text / WYSIWYG editor toolbars (domain `editor`; `hyperlink`, not `link`). The Storybook Icons page loses its colour chips.

**What apps must do.** Nothing is required: run `/semi-sync` as usual (no migration script; nothing is renamed or removed). `hand-press` is a warning only: replace a hand-written `active:scale-*` on a control with the shared `PRESS`, and on a clickable tile or row with `PRESSABLE`. Know the `hover:` change and its tradeoffs: an iPad with a trackpad now shows hover; a finger tap there, or on an Android phone that reports `any-hover: hover` (stylus or mouse support), can leave a hover until the next tap. Apps with a local editor-icon `<svg>` can drop it.

**Verified.** `npm run check` and CI (`check` job, `test:ui`) on each merged PR and on this release head; the owner checked hover and press on a computer in a local build; consumer trial of this head on a real app (typecheck, build, semi-lint, compiled CSS compared, `/semi-check` audit: see the release PR); `npm run build:storybook` locally.

**UNVERIFIED:** hover on a real iPad with a trackpad (the `any-hover` change), a real Android phone with stylus or mouse, a real iPhone, Safari and Firefox, and the `hand-press` rule on the product apps' code.

### Added

- **`PRESSABLE` and `PRESS` in `@semi/ui/styles` (#218):** `PRESSABLE` (`surfaces.ts`) for an app's own clickable tile or row on a link: `transition-hover hover:bg-item-hover active:bg-item-hover cursor-pointer` + `FOCUS_RING`, no shrink. `PRESS` (`utils.ts`, `motion-safe:active:scale-[0.98]`) is the one press of a button or control. New Button example "Hover and press" (light and dark on the docs site). New semi-lint warning `hand-press`: a hand-written `active:scale-*` (use `PRESS`; rows and tiles: `PRESSABLE`); a warning only, never a hard error.
- **Rich-text / WYSIWYG editor icon set (#217):** 62 icons so no app needs an inline `<svg>` for an editor toolbar (24 grid, stroke 1.75, round caps; geometry from Lucide (ISC) or drawn on the same grid; licence note in `docs/ICONS.md` §5). Text style: `bold`, `italic`, `underline`, `strikethrough`, `subscript`, `superscript`, `fontSize`, `fontFamily`, `textColor`, `highlight`, `clearFormatting`, `textCase`, `upperCase`, `lowerCase`. Paragraph: `heading`, `heading1`..`heading6`, `paragraph`, `quote`, `codeBlock`, `horizontalRule`, `pageBreak`, `lineHeight`, `textDirectionLtr`, `textDirectionRtl`. Align and indent: `alignLeft`, `alignCenter`, `alignRight`, `alignJustify`, `indent`, `outdent`. Lists: `list`, `orderedList`, `checklist`, `nestedList`. Insert: `hyperlink`, `unlink`, `imageInsert`, `embed`, `mention`, `emoji`, `footnote`, `specialCharacter`, `formula`, `comment`. Table: `table` (header row line, so it differs from `grid`), `tableInsertRowAbove`, `tableInsertRowBelow`, `tableInsertColumnLeft`, `tableInsertColumnRight`, `tableDeleteRow`, `tableDeleteColumn`, `tableDelete`, `tableMergeCells`, `tableSplitCell`, `tableHeaderRow`. Actions: `findReplace`, `spellcheck`. Reused, not duplicated: `undo`, `redo`, `image`, `code` (also source view), `eraser`, `printer`, `expand` / `shrink` (fullscreen), `paperclip`, `search`, `video`. `hyperlink` (aliases `chain`, `insert_link`) is the editor link: `link` stays an alias of `external`, so no app changes. Each icon has aliases (snake and kebab, e.g. `h1`, `align_left`, `ol`, `clear_format`, `tx_color`), the catalog domain `editor` and the keywords "soạn thảo" / "editor"; the Icons page gets a "Trình soạn thảo" filter. Apps with a local editor-icon `<svg>` can drop it after `/semi-sync`. No migration: nothing is renamed or removed. Guide: `docs/ICONS.md` §2.12.

### Changed

- **Storybook Icons page (#217):** the colour chips ("Xanh lá", "Hồng", …) are removed; icons render in the one default colour (`currentColor` on the text colour, as in apps). `Icon` / `IconTile` are unchanged.
- **Hover follows `any-hover` (#218):** `base.css` (`base-global.css`) redefines Tailwind's `hover:` variant as `@media (any-hover: hover) { &:hover }` instead of Tailwind's default `(hover: hover)`. This affects every `hover:`, `group-hover:` and `peer-hover:` class in an app that imports Semi's base CSS, the app's own classes included. Effect: hover now shows on an iPad with a trackpad or mouse attached (iPadOS reports its primary input as touch, so it had no hover at all); a phone or a tablet with no hovering pointer still gets none. Tradeoffs: on an iPad with a trackpad attached a finger tap can leave a hover until the next tap elsewhere; some Android phones with stylus or mouse support report `any-hover: hover` while their primary input is touch, so a hover can stick after a tap there too (not tested on a real phone). `CardActions` keeps `(hover: hover)` for which control it shows, so touch always reaches the `⋯`. No migration needed.
- **One press for buttons and controls (#218):** every `Button` variant and `BTN_*` / `MODAL_BTN_*` now shrinks to 98% while pressed (before: only the filled ones; subtle, surface, outline, ghost and danger-subtle did not); `appChrome.ts`, `ICON_BTN`, `ICON_BTN_DANGER`, `MODAL_CLOSE`, `ThemeToggle`, `AppHeader`'s brand and `MobileTabBar` move from 95% to 98%; chips (`Chip`, `CHIP_BASE`, `FilterChip`), `Toggle`, `Checkbox`, `Switch` and `CardActions` buttons gain it. The press is `motion-safe:` (none under reduced motion) and animates in the hover timing: `transition-hover` now also transitions `scale`. No migration needed.
- **Rows and cards never shrink (#218):** `CARD_HOVER` / `CARD_BORDERED_HOVER` (`Card interactive` / `onClick`) lose `active:scale-[0.99]` and keep the hover border while pressed; clickable `TR` / `DataTable` rows (`TABLE_ROW_HOVER`), `Item`, `Menu` items, `CustomSelect` / `CustomCombobox` / `MultiCombobox` options, `SubNav` and `NavigationMenu` links keep their hover fill while pressed (`active:bg-item-hover`), so a tap on a touch screen shows feedback. No migration needed.
- **Hover timing gaps (#218):** `CustomCombobox` / `MultiCombobox` options and chips moved from Tailwind's `transition-colors` / `transition` to `transition-hover` (150ms ease-in-out, `--motion-hover`); `Switch` gains a hover (`raised-2` off, `inverted-hover` on); FilterChipRow's clear and scroll buttons, `NavigationMenu` links and `AppShell`'s drawer buttons gain `transition-hover`. No new motion tokens.

## 1.2.0 - 2026-11-26

**Summary.** Group "staged-migration" (#184) plus a Windows fix (#185). New `@semi/ui/scoped.css` lets an app that moves to Semi screen by screen keep its own Tailwind build for the screens not migrated yet, without Semi's AppShell classes losing to the app's. `base.css` is split into `base-layers.css` and `base-global.css` (same rules, same output for apps on one `globals.css`). `/semi-check` reports a second Tailwind build that does not use the scoped entry (`second-build`). `/semi-propose` and `/semi-triage` now find the GitHub token on Windows.

**What apps must do.** Nothing for apps on the single `globals.css` setup (`/semi-sync` as usual). Apps migrating screen by screen can adopt `scoped.css` (guide: `docs/BRANDS.md`, "Migrating an app in stages"). Windows users: run `/semi-sync` to get the plugin fix. No migration script: nothing is renamed or removed.

**Verified.** `npm run check` and CI (`check` job incl. the `windows-latest` job, `test:ui`) on each merged PR and on this release head; `npm run build:storybook` locally (the `base.css` split is imported there); consumer trial of this head on a real app (typecheck, build, semi-lint, compiled CSS compared, `/semi-check` audit: see the release PR).

**UNVERIFIED:** a real Vite / React Router app on `scoped.css`, Next dev-mode stylesheet order, a real Windows machine outside CI, Safari and Firefox.

### Added

- **`@semi/ui/scoped.css` (#184):** an entry for an existing app that moves to Semi in stages and keeps its own Tailwind build for the screens not migrated yet (transitional). Semi's Tailwind theme and utilities sit in a cascade layer `semi` declared after `utilities`, so AppShell's responsive variants (`md:hidden`, `md:flex-row`) win over the app's `.flex` / `.hidden` whichever sheet loads first, in dev and in production; Semi's layered base rules sit in `semi.base`, so the app's own base (page background, text colour, border colour) never replaces them; tokens and rules are those of `tokens.css` / `base.css`. `base.css` now imports `base-layers.css` and `base-global.css` (the same rules, split so the scoped entry can layer one half): an app on `globals.css` gets the same CSS. The app's legacy build must be layered (Tailwind 4); unlayered CSS still wins (see the guide). The app imports it from a sheet linked only by its migrated routes (Next: the route group's `layout.tsx`; Vite / React Router: `?url` + the route's `links`) and adds `@source` lines for the migrated folders. Guide, limit and exit step: `docs/BRANDS.md`, "Migrating an app in stages". Nothing changes for apps on one `globals.css`.
- **`/semi-check` foundation item `second-build` (#184):** reported when the app has its own `@import "tailwindcss"` and Semi's `tokens.css` / `base.css` come from a second file that does not use the scoped entry ("second Tailwind build: Semi utilities share @layer utilities with the app's"). An app whose Semi CSS lives in such a sheet or in a scoped sheet no longer gets a `semi-css` item (foundation would have wired `globals.css`), and its brand `brand.css` is looked for there; `fix.mjs foundation` (and `/semi-sync`) then wire the brand kit's `brand.css` into that sheet and never write `globals.css`. A Semi sheet that the app's `globals.css` @imports is one build, not a second. SKILL.md stage 1 has the branch for apps with legacy screens and the exit step.

### Fixed

- **`/semi-propose` and `/semi-triage` find the GitHub token on Windows (#185):** `getGitHubToken()` piped `printf` into `git credential fill` with `2>/dev/null` through a shell, which always fails under cmd.exe, so signed-in Windows users got `NO_TOKEN`. It now runs `git credential fill` with `execFileSync` and stdin input (no shell; `GCM_INTERACTIVE=never` so Git Credential Manager never opens a window), then falls back to `gh auth token`: `gh auth login` is enough, `gh auth setup-git` is optional. No flag or output changes. `lint/test/github-token.test.mjs` keeps the two copies identical and shell-free; a `windows-latest` job in `check.yml` runs it with the scripts' `--help`.

## 1.1.0 - 2026-11-26

**Summary.** Group "Responsive + Magnific parity" (#186–#194, #196, #206, #207). Controls get 44px touch targets on touch phones (icon buttons, tabs, segmented controls, toggles, chips, pagination), narrow layouts work at phone, tablet and small-laptop widths (`ListReaderLayout` splits by its own width, `ReaderHeader` / `DetailOverlay` titles clamp with a "show full title" toggle, a SubNav that collapses into a Drawer trigger), `Button` gets `lg` and `pill` sizes and a solid red `danger` (old look: `danger-subtle`), chips and tags lose their border, new `SectionHeader`, `MediaCard`, `Badge tone="overlay"` and `RouteHeaderBanner`, every component marks its root with `data-semi`, and `StickyContextBar` no longer flickers or unpins on one upward gesture. The docs site gains a component inspector, live previews of full-screen examples and a rail nav with one icon per group.

**What apps must do.** Run `/semi-sync` (no migration script for 1.1.0: nothing is renamed or removed). Then check by hand:
1. `Button variant="danger"` / `BTN_DANGER` / `MODAL_BTN_DANGER` is now a solid red fill; where the old tinted look is wanted, use `variant="danger-subtle"` (`BTN_DANGER_SUBTLE`, `MODAL_BTN_DANGER_SUBTLE`).
2. `ListReaderLayout` `className` now lands on a wrapper; move grid classes (gap, columns) to `gridClassName`.
3. Hand-built chips (`CHIP_BASE` + `chipClass`) add `{active && <Icon name="check" className={CHIP_CHECK} />}` to match `Chip`.
4. HTML snapshot tests will show the new `data-semi` attributes; touch-phone rows get taller (44px targets).

**Verified.** `npm run check` (tokens, vendor, version, manifest, typecheck, semi-lint, unit tests) and the Playwright suite `test:ui` (docs site contrast AA in both themes, axe, phone width, keyboard flows, `tests/prerender-app` under Next's router, StickyContextBar wheel / trackpad simulations) green on each merged PR and on this release head in CI; consumer trial of this head on a real app (typecheck, build, semi-lint, see the release PR). The owner reviewed the Storybook docs site.

**UNVERIFIED:** a real iPhone (touch targets, phone layouts), Safari and Firefox (all browser tests run in Chromium), and the real trackpad / mouse-wheel feel of the `StickyContextBar` pin (tested with simulated wheel events only).

### Added

- **Docs site: component inspector (#194):** on example previews and `/demo/*` pages, resting the pointer on a piece for 300ms outlines it and shows its component name, one-line description and the chain of components around it (`ButtonGroup › Button`); a name opens that component's page (⌘ / Ctrl-click: new tab); the card takes clicks only after the pointer rests on it, so presses on the example always reach it. Keyboard: `Alt`+`↑` / `↓` from a focused element, `Enter` opens. The header switch "Soi component" and the `I` key turn it off (remembered). Docs site only (`app/inspector/`): nothing ships to apps. The example preview container now carries `data-example-preview` (`@semi/ui/site` `ExampleBlock`).
- **`data-semi` attributes (#194):** every exported component marks its root element with `data-semi="<ComponentName>"` (`Tooltip`, `Menu`, `Popover`, `HoverCard` on their floating panel; a part as `ToastHost.Toast`), a stable hook for debugging and tests, never for styling (docs/DESIGN_SYSTEM.md §17b). Additive: no class, role or layout changes. `Menu` and `Popover` pass a `data-semi` given to them on to their trigger.
- **`SectionHeader` and `MediaCard` (#191, C-014):** `SectionHeader` is the header row of a discovery or gallery section: title (20 / 500), optional description, an `actions` slot (usually a ghost "Xem tất cả" `Button`) and an optional `pager` of two subtle round icon-only `Button`s ‹ › that scroll a rail by one view (`target` ref) or call `onPrev` / `onNext`, disabled at the ends (locale `prevItem` / `nextItem` names them). `MediaCard` is a 16:9 media card (`rounded-card`), caption 14 / 500, optional `text-overline` meta line and optional `topLeft` / `bottomRight` slots that take any node (`Badge tone="overlay"`, Avatar + name, `Button size="pill"`); the whole card is one link (`href`) or button (`onClick`) with the focus ring around it, and hover scales the media to 1.05 in 300ms ease-out (still under reduced motion). Grid and rail recipes in DESIGN_SYSTEM §8 and the docs. Nothing existing changes.
- **`Badge tone="overlay"` (#190):** for text on an image or video only (a duration, "Video"): the canvas grey at 55% with a 12px backdrop blur and the strong text (`BADGE_OVERLAY`). Never on a page or card surface.
- **Button sizes `lg` and `pill` (#189):** `size="lg"` (`BTN_LG`): 40px, 14px / 500, the control radius (8), for the one call to action of a page header; `size="pill"` (`BTN_PILL`): 24px, 12px / 500, fully rounded, a small pill CTA. On a touch phone both grow to 44px like every Button (`BTN_HIT`). The default stays `md` (34px): nothing changes for existing buttons.
- **`variant="danger-subtle"` (#189):** the previous danger look (danger tint, line and danger text) as its own variant, with `BTN_DANGER_SUBTLE` and `MODAL_BTN_DANGER_SUBTLE`.
- **Tokens `danger-fill` / `danger-fill-hover` (#189):** the solid danger button fill, red-600 `#dc2626` (hover red-700 `#b91c1c`) in both themes: the lightest red step with white text at 4.5:1 (4.83:1, hover 6.47:1). The token build checks both, and `danger-subtle`, at 4.5:1 over every page surface and the card in both themes.
- **`RouteHeaderBanner` (#192):** one announcement in the route header's centre slot: a `Badge` tag ("Mới"), one line of text that truncates first, an optional date / sub text, a `Button size="pill"` CTA and a close button, each with an invisible 44px touch area (the row stays about 40px tall on phones). Closed once per `id` in a store (`localBannerStore`, `localStorage["semi_banner_<id>"]`, or your own, like `FeatureIntro`), read after mount; below `md` the row appears after mount, so the page content moves down once. With `header.middle` too, the banner covers it only while it shows (`fallback`). `AppShell` `header.banner` renders it in the header's centre from `md` and as one row at the top of the page content below `md`; closing either hides both. Locale key `bannerClose`.
- **`RouteHeader` slot props (#192):** `left` and `right` replace the trail and the actions + account group (`AppShell` `header.left` / `header.right`); `crumbs` is now optional. `buttonClass(…, { hit: false })` leaves out the phone touch size (`BTN_HIT`) for a control that gets `HIT_AREA` instead.
- **Lint `one-large-button` (#189, warning):** a second `size="lg"` Button in the same page header (`RouteHeader`, `AppHeader`, `WorkspaceHeader`, `MinimalHeader`, `ReaderHeader`, `PageHeader`, `<header>`) warns: `lg` is the one CTA.

### Changed

- **Docs site: live preview for full-screen examples (#206):** an example with `preview: "none"` (AppShell, a root layout, a route file; 14 of them) is no longer code only on the Semi docs: it shows a 560px lazy iframe of its own full-screen route `/demo/example/<id>/<file>/`, a "Mở toàn màn hình" link and the Preview / Code switch. `@semi/ui/site`: `ComponentPage` takes `framesBase` and `ExampleBlock` `frameHref` (both optional; without them, e.g. brand previews, nothing changes).
- **Docs site: examples cannot change the site header (#206):** `ExampleBlock` gives every preview a no-op record-crumb store, so the inbox example's open mail (`recordTitle`) no longer appears in the docs page's breadcrumb.
- **Docs nav (#206):** `DocsShell` keeps the nav expanded from 1024px (was the rail from 1024 to 1279px). In the rail (768–1023px, or when collapsed by the person) the component docs are one icon per group, with a tooltip, opening the group's pages in a Menu, instead of one cut-text entry per component ("Bu", "B…"). The phone drawer is unchanged.
- **Rendered HTML gains `data-semi` (#194):** every component's root element (and the `Tooltip` / `Menu` / `Popover` / `HoverCard` panel) now carries `data-semi="<Name>"`; nothing else in the markup, classes or behaviour changes. HTML snapshot tests of app pages will show the new attribute. A `data-semi` passed to `Menu` or `Popover` now lands on its trigger.
- **Chips and tags without a border (#190):** `Chip`, `TAG` and `Badge` (`BADGE_BASE`, every tone) lose their 1px border; size (Badge 12px, Chip 34px / 14px), tint, dot and radius stay. An unselected `Chip` (`chipClass(false)`) now has the subtle button fill (`bg-subtle-button`, hover `tint-hover`) and body text, where it was transparent with muted text; a selected `Chip` keeps its tint (`bg-raised` or its tone) and shows a **leading check icon** (`CHIP_CHECK`, new), so it is a little wider when on. Hand-built chips with `CHIP_BASE` + `chipClass` lose the border too but get no check: add `{active && <Icon name="check" className={CHIP_CHECK} />}`. On touch phones (`pointer: coarse`, below `sm`) `Chip` / `CHIP_BASE` now grow to at least 44 × 44px (34 → 44; with a mouse the 34px stays). `FilterChipRow`'s off chips use `bg-subtle-button` instead of `bg-tint` (dark 7% → 5%). Avatar keeps its tinted border.
- **44px touch targets for selection controls (#187):** on touch phones only (`pointer: coarse` and below `sm`; with a mouse, on tablets and on desktop the drawn size stays) these grow to at least 44 × 44px, so their rows get taller there: `SegmentedControl` items (24 → 44, track 32 → 52), `PillTabs` (30 → 44), `Tabs` (36 → 44), `TextTabs` (29 → 44 tall), `ToggleGroup` options and `ThemeSwitcher` segments (26 → 44), `Toggle` (34 → 44), `Menubar` menus (28 → 44), `FilterChipRow` chips and "Xoá lọc" (32 → 44), `ChatModelPicker` chips (24 → 44), `Breadcrumb` links and "…" (18 → 44), the `DataTable` sort buttons (18 → 44; the header row becomes 44px, and the select-all box's 44px area is no longer cut off at the table's top edge) and the `Stepper` − + buttons (36 → 44, flush with the track). A labelled `Checkbox` or `RadioGroup` option gets 12px above and below on touch phones, so the label row is at least 44px tall. Every device: a labelled `Switch` is now one `<label>` row, so a tap or click anywhere on the row (label, description, the space before the switch) toggles it; before, only the label text did. `ToggleGroup` / `Toggle` labels no longer wrap inside a button (every device): a `ToggleGroup` is never wider than its container, and when its options do not fit it scrolls sideways inside its own track (no scrollbar; the focused option is scrolled into view), so apps need no wrapper. `Chip` is unchanged (34px, #190).
- **`Button variant="danger"` is solid red (#189):** `danger`, `BTN_DANGER` and `MODAL_BTN_DANGER` change from the danger tint (tint, line, red text) to a solid red fill (`bg-danger-fill`, hover one step darker) with white text, and press like the brand fills (`active:scale-[0.98]`). Every place that uses them follows: the confirm button of `confirmDelete` / `confirmDialog({ tone: "danger" })` (and so `useUnsavedGuard`'s "Rời trang"), `ActionConfirmation`'s approve button when `danger`, a `FormActions` destructive action, the docs examples. The confirm dialog's layout and focus order are unchanged; `Menu` danger items keep their red text (they do not use the Button variant). **Migration:** to keep the old look, use `variant="danger-subtle"` (`BTN_DANGER_SUBTLE`, `MODAL_BTN_DANGER_SUBTLE`); nothing is renamed, so there is no codemod.
- **44px touch targets (#186):** Icon-only buttons and small dismiss / remove controls get a bigger tap area. Three scopes:
  - **Touch phones only** (`pointer: coarse` and below `sm`, `BTN_HIT`, real size; with a mouse the drawn size stays): `BTN_ICON`, `HEADER_ICON_BTN` and `MODAL_CLOSE` now carry `BTN_HIT`, so hand-built icon buttons (`RefreshButton`, the `SubpageToolbar` add CTA, the `Menu` / theme triggers, the AppHeader icons, dialog, Drawer and AiChat close) grow from 34 / 36 to 44px. `Pagination`, `ViewSwitch`, the `GuidedEmptyState` step nav and the `SidePanelToggle` grow to 44px boxes too. `Pagination` shows first · current · last (`‹ 1 … 3 … 12 ›`, gap 0) there, picked after mount (server HTML and other devices keep the full window, and only one list is ever rendered). The `CustomCombobox` chevron becomes its own 44px column at the field's right edge (the input's right padding grows to match). The `Citation` area is 44px tall there.
  - **Any device with a touch screen** (`any-pointer: coarse`, any width: phones, tablets, touch laptops): `Alert` dismiss, `MultiCombobox` chip remove, `SidePanel` expand, the `CardActions` ⋯ trigger and the `Calendar` month nav get an invisible 44px area (`HIT_AREA`, a `::before`); with a mouse only they keep their drawn size (all ≥ 24px). `Carousel` dots sit in 44 × 44 buttons (the dot stays 6px; the row is taller).
  - **Every device, desktop included:** `Carousel` dots no longer use `HIT_AREA` (its areas overlapped, so a tap could open the next slide): each dot sits in a real 24 × 24 button with no gap, so the dots are 24px apart (were about 12px). `Citation` chips sit 8px apart instead of 4px (`mx-0.5` → `mx-1`) and each gets its own area reaching 4px past the chip, at least 24px wide and 24px tall, that never overlaps the next chip.
- **`RouteHeader` keeps three slot containers (#192):** left, centre and right are always in the DOM (`data-route-slot`), even when empty, and the right group is always justified to the row's end, so emptying the centre (closing a banner) never moves it. With a `middle`, the trail and the right group now share the space beside the centre equally (the right group's own content stays at the right edge), so the centre stays centred; the centre is capped at 40% of the row and gives way first (its content shrinks instead of keeping its full width). Without a `middle` the row looks as before.
- **`StickyContextBar` scrolling up while pinned (#193, #207):** one upward gesture never unpins the bar, with or without layout-pin: it stops at the pin, and only a new upward wheel gesture after the user stops there unpins it (the rule of 1.0, now everywhere). Visible changes: the stop that separates two gestures is now 400ms without a wheel event (was 200ms), so a slow trackpad scroll with short pauses no longer unpins, and a new unpinning gesture right after a fling needs that pause. Below `md`, or in a scroller outside `AppShell`'s page structure (no layout-pin), wheel scrolling over the page while the bar is pinned is driven by the bar from each gesture's first event (prevented, then eased `scrollTop` steps clamped at the pin) instead of the browser's own smooth scrolling, and no longer flickers on the way up (it used to be snapped back every frame). From `md` inside `AppShell` (layout-pin) scrolling stays native as before.
- **`StickyContextBar` in a padded scroller (#193):** `--sticky-pin` and `data-stuck` are measured from the scroller's padding edge, where the bar actually sticks; a scroller with `padding-top` (e.g. the component doc example) now gets `data-stuck` (shadow and `BarActions`) and a pin that matches the stuck position, previously off by the padding.
- **Narrow layouts (#188):** visible changes at phone, tablet and small-laptop widths; the desktop sizes stay the same.
  - `ListReaderLayout` sits side by side only while its **own width** holds the list + 16px + a 360px reader (664 / 728 / 776px for `listWidth` sm / md / lg; a container query, no longer the `lg` viewport breakpoint). Narrower, the reader replaces the list with `ReaderHeader`'s Back button, e.g. at 1024px with the rail and a `SubNav` (before: a ~270px reader); wider layouts between `md` and `lg` now show both panes when they fit. The root element is now a wrapper (`data-list-reader`, the container the split is measured on) around the grid. **Migration:** `className` now lands on that wrapper (size, placement); classes meant for the grid of the two panes (gap, columns) move to the new `gridClassName` prop. The container classes come from `@semi/ui/src`, which the README's `@source "../node_modules/@semi/ui/src"` line already scans (nothing to add for apps set up per the README).
  - `ListReaderLayout` focus: when one pane replaces the other, focus moves to what took its place (opening: the reader's title, `ReaderHeader` h2 with `tabIndex=-1`, else the reader pane; Back: the row that was open or focused last), so it never drops to `<body>`. Side by side nothing moves.
  - `ReaderHeader`: the title keeps at least 70% of the row and clamps to 3 lines (a string title shows in full as the native tooltip); the `[•••]` + main action wrap to their own row under the title, on the right, when they do not fit beside it (before: a ~90–120px title column wrapping to 5–8 lines). Its Back button follows the layout's split instead of `lg`, also with an app's own `onBack`; outside a `ListReaderLayout` it shows below `lg` as before.
  - `DetailOverlay` header: in a narrow dialog the copy link, "n / N" and ‹ › wrap to a row under the title, which then may take 3 lines (string titles get the native tooltip); one 56px row as before when it fits.
  - `RouteHeader`: below `sm` the breadcrumb shows only the current page; the header's horizontal padding is 16px at every width (was 8px on phones), the same inset as the content. The phone menu button keeps its icon at 16px.
- **Narrow layouts follow-up (#196):**
  - `Page layout="two-column"` with a `SubNav` and a `ListReaderLayout` inside: while the page is narrower than the SubNav (240px) + 4px gap + the main card's 48px padding + the layout's side-by-side width (956 / 1020 / 1068px for `listWidth` sm / md / lg), the SubNav card hides and a select-like trigger at the top of the main card (the active item's icon and label, `aria-haspopup="dialog"`) opens it in a left `Drawer`; choosing an item closes it. At 1024px with the rail, list and reader now sit side by side again instead of the reader replacing the list; on phones the folder trigger replaces the SubNav stacked above the list. Pages without a `ListReaderLayout` (settings) keep the SubNav card as before. Pure CSS (container query + `:has()`), so the server HTML is exact.
  - `ReaderHeader` and `DetailOverlay`: a title cut by its clamp (3 lines) or truncation (one line in a wide `DetailOverlay`) gets a 24px chevron toggle beside it (`aria-expanded`, `aria-controls` the heading, locale `fullTitle`, 44px hit area on touch) that shows the whole title; touch screens never show the native `title` tooltip. It renders only after mount and only while the title is cut, and collapses again for another item.

### Fixed

- **`buttonClass` with `HIT_AREA` in `className` (#192):** `before:absolute` was read as positioning the button itself, so it lost `relative` and its 44px area was laid out against the nearest positioned ancestor (a whole-row area). Only `::before` / `::after` variants are ignored now; an `absolute` / `fixed` / `sticky` button still keeps its own position.
- **`StickyContextBar` flicker while scrolling up (#193):** the wheel handler and the `scroll` listener wrote `scrollTop` back while Chrome was already scrolling natively (non-cancelable wheel events of a trackpad or mouse-wheel sequence), so the page showed the native and the written position on alternate frames. `scrollTop` is now written only for wheel events the bar prevented itself; holds are decided on a gesture's first, cancelable event. CSS variables, `data-stuck` and the short-list `min-height` are only written when their value changes.

## 1.0.1 - 2026-11-25

**Summary.** Patch release adding `AppShell.navFooter`, replacing Storybook's header global search with a sticky bottom `Tìm nhanh ⌘K` `CommandDialog` trigger, and adding Vietnamese IME composition guards in `Command` and `useFocusTrap` (#181, PR #182).

### Added

- **`AppShell.navFooter` (#181, PR #182):** Added optional `navFooter` prop to `AppShell` (pinned at the bottom of the desktop sidebar above `tools` and at the bottom of `PhoneDrawer`).

### Changed

- **Storybook global search in `DocsShell` (#181, PR #182):** Removed global search from `RouteHeader` and replaced it with a sticky bottom `navFooter` trigger (`Tìm nhanh` + `⌘K` in the expanded sidebar, search icon with `Tooltip` in the 72px rail) opening `CommandDialog` across all pages, component docs, and icons (`/icons/?q=`).

### Fixed

- **Vietnamese IME composition guards (#181, PR #182):** Guarded `Command` and `useFocusTrap` key handlers against active IME composition (`isComposing` / keyCode 229) so Escape/Enter during Vietnamese input does not prematurely dismiss dialogs or select items.

## 1.0.0 - 2026-11-25

**Summary.** Semi Design System 1.0 — one breaking release delivering one look for every brand, pure neutral surfaces, four AA-verified text tiers, brand colour restricted to main buttons and attention marks, a two-tier UI type scale (14px content `text-ui`, 12px shell chrome `text-chrome`), the 1.0 `AppShell` frame + `RouteHeader` + `AccountMenu`, neutral-default buttons and attention marks, three clear tab controls (`PillTabs`, `SegmentedControl`, big `TextTabs`), quiet fields and reply boxes, three page layouts (`work`, `reading`, `two-column`) with `ListReaderLayout`, trackpad-proven `StickyContextBar` layout-pinning with `BarActions`, once-per-route `PageEnter` and motion tokens, 1.0 `semi-lint` / `/semi-check` rules, and the C-013 legacy cleanup.

**What apps must do.** Follow [`docs/MIGRATION-1.0.md`](docs/MIGRATION-1.0.md) in order:
1. Rebuild and release your brand kit first (`/semi-brand update`, major rebuild for the 1.0 `brand.json` schema).
2. Run `/semi-sync` (installs `@semi/ui@1.0.0`, refreshes the `AGENTS.md` Semi block, and runs migrations `1.0.0-foundation`, `1.0.0-app-shell`, `1.0.0-buttons`, and `1.0.0-tabs` in order — idempotent on re-run).
3. Complete the flagged hand fixes and delete any `semi-pending` / local stand-ins replaced by 1.0.
4. Verify `npx semi-lint`, `npx tsc --noEmit`, build, and visual checks at 375px and 1280px in both themes.

**Pre-1.0 unreleased items:** `#133` (text-on-`accent-subtle` contrast workaround) is **dropped** because `accent-subtle` is removed in 1.0; `#134`'s account-in-rail render-prop pattern is **superseded** by `RouteHeader`'s `header.account` avatar menu (while `#134`'s `mobileTabIds` + `mobileNav="tabs"`, `ShellNavItem.menu`, `useThemeUtility()`, and `ThemeSwitcher variant="menu"` are **kept**); `#137` (list-page anatomy) and `#138` (`DataTable` priority columns, scroll cue, `stickyFirstColumn`, `sortRows`/`searchRows`) are **kept** and integrated into 1.0.

### Breaking

- **Foundation & styles removed (T1, #141):**
  - **One look:** Flat / Sharp / Soft styles, `tokens/styles/*.json`, `tokens/styles.json`, the `@semi/ui/styles.json` export, `data-style`, `docs/STYLES.md`, and the docs-site style switcher are removed. `tokens.json` `shape` defines the single look (radii 4 · 8 · 12 · 16, no card shadow, controls 34 / fields 36). `semi-lint.json` `"style"` / `"palette"` and `<html>` `data-style` / `data-palette` are ignored (removed by `/semi-check` foundation). `semi-new-app/scripts/style.mjs` → `look.mjs`.
  - **Pure neutral surfaces:** canvas `#101010` / `#ebebeb`, app `#161616` / `#f3f3f3`, panel `#1a1a1a` / `#ffffff`, field `#222222` / `#ffffff`, raised `#2b2b2b` / `#e6e6e6` (dark / light), plus `bg-field-focus` and `bg-raised-2`. No brand-tinted greys. Pure black overlay/shadows in light.
  - **Text tiers:** `text-contrast` → **`text-strong`** (`--color-text-contrast` → `--color-text-strong`, `--color-contrast` → `--color-strong`, `--semi-text-contrast` → `--semi-text-strong`); new **`text-faint`**.
  - **Brand-derived colour removed:** `accent-subtle` / `accent-subtle-hover` → `item-selected`; `accent-line` → `outline-line`; `accent-fg` → `strong`; `accent` / `action` (+ `-hover`, `on-*`) → `primary` (+ `-hover`, `on-primary`); `primary-50…900` scale and static `color-primary` hex removed. Focus is neutral (`ring-focus`, `border-focus`, `outline-focus`).
  - **Type scale & weights (T1b, #155, C-011):** `text-ui` stays 14/22 (content); new `text-chrome` 12/18 (shell chrome), `text-input` 16px (phone fields), `text-hero` 36/32, `text-title-xl` 44, `text-tab-xl` 28/24, `text-section` 20/500, `text-lead` 15, `text-tag` 10/500, `text-badge` 10/700; `text-figure` 18 and `text-overline` (+0.1em) kept. Removed: `text-caption` / `text-label` → `text-chrome`; `text-copy` → `text-ui`; `text-ui-lg` / `text-title` / `text-title-lg` → `text-lead`; `text-heading-sm` / `text-heading` → `text-section`; `text-heading-lg` / `text-display` → `text-tab-xl`; `text-kpi` → `text-figure`; `z-keypad` → `z-sheet`. `font-title` is 500 (was 600); `font-display` falls back to UI sans (Montserrat Alternates no longer loaded by default).
- **Brand kit schema (T1, T11):**
  - `brand.json` keeps `primary` (required), `secondary` (optional), `fonts.sans`, optional `fonts.display`, logo, voice, and guide. `neutral`, `primaryStyle`, `styles`, `accent`, `color.*`, `palettes`, and `fonts.figure` are ignored with a warning (`/semi-brand update` strips them as a **major** rebuild).
  - `dist/brand.css` sets only `--semi-primary*`, `--semi-secondary*`, `--semi-on-*`, `--semi-new-tag-text-*`, and `--font-*-family`.
  - Generator API removed: `SHADES`, `LADDER`, `NEUTRAL_KEYS`, `NEUTRALS`, `PRIMARY_STYLES`, `neutralMode`, `scale`, `brandStep`, `accentErrors`, `accentSubtleText`, `derivedSurfaces`, `mixOklab`; `validateBrand` / `generateBrand` no longer accept `styles`.
- **Shell (T2, #144):**
  - `AppShell` `create` → `mainAction` (`ShellCreate` → `ShellAction`, alias kept); `AppShell` / `DocsShell` `utilities` → `tools` (`ShellTool`).
  - `AppShell` `account` and `footer` are **removed** (superseded by `header={{ account }}` in `RouteHeader`, which also holds Light / Dark / System). `DocsShell` keeps `account` / `footer` deprecated (use `actions`).
  - Frame/nav sizing updated: 224px nav (was 240), 72px rail (was 60, `railWidth`), `railBelow` defaults to `1280`, default `storageKey` is `semi-nav` (`"rail"` / `"full"`, upgrading 0.x `semi_sidebar_collapsed` once on load), `SHELL_NAV` / `SHELL_COLUMN` / `SHELL_CARD` (`SHELL_ASIDE` / `SHELL_MAIN` deprecated), and `RouteHeader` is on by default (remove duplicate page-level breadcrumbs or pass `header={false}`). Add `suppressHydrationWarning` to `<html>`.
- **Buttons (T4, #146):**
  - `Button` variants: `subtle` (**new default**, was `secondary`), `surface`, `inverse`, `outline` (transparent with 1px `outline-line`), `ghost`, `primary`, `secondary` (**brand secondary fill**), `danger`.
  - Constants: `BTN_SECONDARY` (neutral) → `BTN_SUBTLE`, `MODAL_BTN_SECONDARY` → `MODAL_BTN_SUBTLE` (`BTN_SECONDARY` / `MODAL_BTN_SECONDARY` are now brand secondary). Disabled is neutral; focus is a 2px `outline-focus`. `SplitButton` variants updated.
- **Removed deprecated duplicates (C-013, #173, PR #177):**
  - `Pills` removed → use `SegmentedControl` (2–5 filter values) or `PillTabs` (5+ sections).
  - `PageTabsTitle` removed → use big `TextTabs`.
  - `Tabs variant="segmented"` removed → `Tabs` is underline-only (for sections of one record inside a card/dialog); use `SegmentedControl` / `PillTabs`.
  - `ResultLine` removed → list pages sit directly under `StickyContextBar`; move sort and selection to `FilterChipRow` / `PhoneFilterBar` `sort` and `selection`.
- **`PageTitle` default typography (T7, #149):** `PageTitle` (`variant="work"`, default) is now 18 / 400 UI sans on the same row as `actions`; pass `variant="reading"` for the 44 / 500 display title on one-column reading pages.
- **Migrations ([`docs/MIGRATION-1.0.md`](docs/MIGRATION-1.0.md)):** `/semi-sync` runs `1.0.0-foundation`, `1.0.0-app-shell`, `1.0.0-buttons`, and `1.0.0-tabs` in order, rewriting safe renames and printing remaining hand fixes via `flag(file, message)`.

### Added

- **Foundation & tokens (T1, #141):** `text-input`, `text-chrome`, `text-faint`, `text-nav-label`, `border-field-line`, `border-field-line-focus`, `border-outline-line`, `bg-item-hover`, `bg-item-selected`, `bg-item-checked`, `bg-subtle-button`, `bg-primary` / `bg-secondary` (+ `-hover`, `text-on-*`), motion tokens (`--motion-hover`, `--motion-nav`, `--motion-crumb-in/out`, `--motion-enter`, `--motion-stagger`, `--motion-pulse`, `--motion-tooltip`, `--motion-disclosure(-close)`, `--motion-slide`) and utilities, AA contrast verification in `build:tokens` (`resolveColor`, `composite`, `aaPairs`, `buttonAaErrors`), brand generator helpers (`pickOn`, `hoverOf`, `brandFill`, `colorField`, `ON_COLORS`, `REMOVED_FIELDS`), and migration `flag()`.
- **Shell & Storybook navigation (T2 #144, #140, C-013 #172 PR #176):** `RouteHeader`, `useRecordCrumb(label)`, `AccountMenu`, `Menu header`, `Tooltip content={null}`, numbered nav shortcuts (⌥ / Alt + 1–9, `navShortcutKeys`), `AppShell` `page="fixed"`, `flush`, `railBelow`, `railWidth`, `header`, `tools`, `toolsMenu`, stable slot components (#140), collapsible nav groups (`ShellNavSection.collapsible`, `defaultOpen`), `ShellAction.external`, `AppShell.navSearch`, `DocsShell.mainAction`, Storybook `NavQuickSearch`, and separate `/foundations/` and `/icons/` docs pages (#172).
- **Buttons & attention marks (T4, #146):** `subtle`, `surface`, `inverse` variants, `size="xs"`, `badge`, 44×44px phone touch target (`BTN_HIT`), `buttonClass()`, `CountBadge`, `NewTag`, and `bg-new-tag` / `text-on-new-tag`.
- **Tabs (T5, #147, #121):** `PillTabs`, `SegmentedControl`, `useTabParam`, and shared tab behaviour across `PillTabs`, `SegmentedControl`, and `TextTabs` (sideways scroll, 2px `data-edges` overflow cue, `activation="manual"`, sync/async `onBeforeChange`, reduced-motion support).
- **Fields & forms (T6, #148, #122, #117, #26):** `MultiCombobox` (removable chips, IME-safe/diacritic-aware search, option groups), `group` option groups on `CustomCombobox`, `OptionCards`, `LetterAvatar` (`Avatar initials={1}` / `tone="neutral"`), `Textarea` / `HintTextarea` `autoGrow` + `resizable` top `role="separator"` edge, `HintTextarea` Popover engine + `HintToken.insert` / `showValue`, and physical-keyboard dialog autofocus (`autoFocusFirstField` on `Modal` / `Drawer`, `focusFirstField(root)`).
- **Page layouts & lists (T7, #149, #71, #72, #116, #118, #127):** `Page` (`layout="work" | "reading" | "two-column"`, `fixed`), `SubNav`, `PageSection`, `PageGrid`, `ListReaderLayout`, `ReaderHeader`, `useListSelection`, filter-row `sort` and zero-shift `selection` on `FilterChipRow` / `PhoneFilterBar`, non-nested `selectable` / `checked` / `selected` on `Card` and `Item`, `DataTable activeRowId`, optional `WorkspaceLayout.action`, `SplitButton fullWidth`, and `PageSkeleton shape="workspace"`.
- **`StickyContextBar` pinning & URL state (T8, #150, #129, #124, #139):** layout-pin & focus-pin (`data-stuck`, `data-searching`, `--sticky-pin`, `--sticky-view`, `overscroll-behavior: contain`), `BarActions` / `BarAction` pinned slot for `SearchPill trailing`, `useFilterParams` `legacy` rewrite, `patch(values, mode)`, URL-backed `?sort=key.dir` (`sort`, `setSort`, `sortDef`, `readSort`, `writeSort`, `parseSort`, `formatSort`, `SORT_PARAM`), `replaceFilters`, `writeSearch`, and `DataTable onResultsChange`.
- **Motion wiring (T9, #151):** `PageEnter` and `<Page enter>` (`display: contents` route-level wrapper running `motion-enter` and `motion-stagger` once per route).
- **1.0 lint rules (T3, #145):** warning rules `one-brand-button`, `brand-colour-use`, `removed-token`, and `heading-weight`, plus per-line (`// semi-lint-allow <rule>: <reason>`) and per-file (`skip` with reason) opt-in allowances.
- **List-page anatomy, DataTable & shell utilities kept from pre-1.0 (#137, #138, #113, #114):** `PageTitle actions`, `FilterChipRow leading`, `FilterSpec.kind: "single"` & `clearValue`, `MenuItem.radio`, `ShellNavItem.menu` & `iconHidden`, `useThemeUtility()`, `ThemeSwitcher variant="menu"`, `DataTableColumn.priority`, `DataTable stickyFirstColumn`, `sortRows`, and `searchRows`.
- **Migration guide (T10, #152):** `docs/MIGRATION-1.0.md` (also served in `llms.txt` / `llms-full.txt`).

### Changed

- **Quiet fields (T6, #148):** all text-like fields use `bg-field`, 1px `border-field-line`, `rounded-control`, focus `border-field-line-focus` + `bg-field-focus` without glow ring, and keyboard-only 2px `outline-focus`. `semi a11y` accepts the quiet field edge when the 2px ≥ 3:1 `:focus-visible` outline is present.
- **Big `TextTabs` (T5, #147):** restyled in place to `font-display text-tab-xl font-normal`, `text-strong` with `opacity-20` inactive, and 2px `decoration-primary` underline.
- **Motion & reduced motion (T9, #151):** `Skeleton` / `PageSkeleton` / `.shimmer` use `motion-pulse` (stops under reduced motion); `Tooltip` uses `animate-tooltip-in`; `Accordion` / `Collapsible` use `--motion-disclosure(-close)` with `inert` while closed; interactive elements use `transition-hover`; reduced motion makes all entrances opacity-only.
- **Lint, density, a11y & `/semi-check` (T3, #145):** `overline-place` allows `<legend>` and flags single field labels; `semi density` scopes nav `mainAction` separately and counts both `bg-primary` and `bg-secondary`; `/semi-check` validates the 1.0 `brand.json` schema, detects `semi-pending` stand-ins, and counts `StickyContextBar` pages.
- **Legacy components & Storybook 1.0 alignment (C-013, #174 PR #175, #173 PR #177):** aligned heading weights (400/500), neutral surfaces/selections (`Toggle`, `ThemeProvider`, `Agent`, `NavigationMenu`, `Menu`/`Menubar`, `Command`), `NumPadPopup`, `FilterPanel`, `SubpageToolbar` (`BTN_INVERSE`), `States`, and Storybook examples to 1.0; removed redundant `ComponentPage` breadcrumb; merged `examples/command-palette` into `examples/command` and `examples/drop-zone` into `examples/file-drop` (all exports kept).
- **Storybook `/icons/` & header search (#179, PR #180):** `/icons/` now uses `StickyContextBar` + `SearchPill` and `NavQuickSearch` is centered in `RouteHeader.middle`.
- **Shell rail & mobile nav (T2 #144, #113):** CSS-driven rail (`data-semi-nav` before paint + `@container/nav`); `mobileTabIds` with `mobileNav="tabs"` no longer warns.
- **Docs & plugin (T10 #152, #160):** finalised `DESIGN_SYSTEM.md`, `QUICK_REF.md`, `MIGRATION-1.0.md`, `plugin/rules/AGENTS.md`, and `semi-brand` / `semi-ui` / `semi-sync` / `semi-new-app` skills for 1.0; marketplace plugin is pinned to the release tag (`ref: "v1.0.0"`).

### Fixed

- **`NavigationMenu` dropdown clipping (#174, PR #175):** portaled dropdown panel to `document.body` via `useAnchoredPosition` with null blur target guard and restored portal Tab order.
- **`semi-lint --json` pipe truncation (#142):** CLI and `/semi-check` `audit.mjs` set `process.exitCode` instead of `process.exit()` so > 64 KB piped JSON flushes completely.
- **`test:ui` parallel worktree ports (#143):** `playwright.config.ts` sets `reuseExistingServer: false` on all three servers and accepts `SEMI_PW_PORT_BASE` as an alias for `SEMI_UI_PORT`.
- **Focus outline & phone touch targets (#162):** added `focus-visible:outline-solid` on buttons and brand commit buttons, `Command` search row focus border, `CodeBlock` 44px phone copy button clearance, and stricter `semi a11y` `focus-ring` / `target-size` checks.
- **`FilterPanel` & `FilterChip` (#139):** `single` radio changes write with `"replace"` and label `role="radiogroup"` directly; empty `single` `FilterChip` is disabled.

## 0.36.1 — 2026-11-23

**Summary.** A patch with two fixes from sales-hub's 0.36.0 adoption (C-041): `SearchPill` no longer loses a query typed just before a history push (#128), and `semi a11y` no longer reports `focus-ring` on a dialog's own focused controls such as `DetailOverlay`'s close and ‹ › buttons (#126).

**What apps must do.** Run `/semi-sync`. Remove `debounce={0}` from a `SearchPill` set that way to work around #128, and drop the `focus-ring` hits on `DetailOverlay` from the app's list of known Semi issues. No migration, no brand kit rebuild (no token changed).

**Changed in behaviour.** An app `onChange` on `SearchPill` that pushes now gets its own history entry before the pushed one. `semi a11y` reports a control focus cannot be moved onto or off (`focus could not be moved …`) instead of leaving it out; the page behind an `aria-modal` dialog stays unflagged.

### Changed
- **Text on the selection tint is darker so it reads AA (#123).** `text-muted` on `bg-accent-subtle` was 4.08:1 in light (a selected row's time or snippet). On `bg-accent-subtle-hover` it was 3.6:1, and `text-accent-fg` there was 4.1:1. The fills are unchanged; the text inside them changes. `bg-accent-subtle` re-points `text-muted` inside it, in light only, a quarter of the way to `text-body`. `bg-accent-subtle-hover` (and `hover:bg-accent-subtle-hover`) re-points `text-muted` (light 45%, dark 25% toward `text-body`) and `text-accent-fg` (light 15%, dark 18% toward `text-contrast`). Worst case over every style and kit: muted on selected light 4.08 → 4.74, dark unchanged at 4.64 or more; muted on hover 3.64 → 4.57 or more; accent on hover 4.12 → 4.89 or more. Visible: secondary text moves toward `text-body`. In a selected row (light) and on a hovered selection tint in light it gets a little darker; on a hovered tint in dark it gets a little lighter. Accent text on a hovered tint moves toward `text-contrast`: deeper in light, brighter in dark. Only the utilities follow (`text-muted`, `text-accent-fg`, `border-accent-fg`, …). App CSS that reads `var(--color-text-muted)` / `var(--color-accent-fg)` directly inside a fill keeps the old colour: use the utilities there, or `var(--semi-text-muted)` / `var(--semi-accent-fg)`, which follow. Nothing else changes: IconTile, FileDrop, Chat, badges, the Calendar range and Pagination keep their fills. Brand kits need no rebuild (no generated value changes). The generator now checks this text and darkens a style's muted / body text if a new brand would still fall short. Apps can drop `active ? "text-body" : "text-muted"` workarounds.

### Fixed
- `semi a11y` no longer reports `focus-ring` on the first control of an open dialog (#126): `DetailOverlay`'s close button (and the first control of `Modal`, `Drawer`, `CommandPalette`, … whose focus trap focuses it on open) was measured against itself, already focused, so its ring counted as "nothing changes". The audit now takes the focus off first and compares the control unfocused with keyboard focus; a control with no ring is still reported, and one that takes focus back when it loses it (so it cannot be compared unfocused) is reported as "focus could not be moved off it to compare" instead of being left out, and so is every control it keeps focus from ("focus could not be moved onto it"); the page behind an `aria-modal` dialog whose focus trap keeps focus inside stays unflagged. The components were right; nothing to change in apps, the warning just goes away. The docs-site checks now audit `DetailOverlay` open, a `FilterChipRow` popover open and `ViewSwitch`, in both themes at 1280px and 375px.
- `SearchPill`: a history push during its debounce (`useDetailParam().open`, `openDetail`, a filter chip, a `useFilterParams` push) no longer loses the query. The pending text is sent first, onto the current entry (with the app's `onChange`, usually `setParams({ q }, "replace")`), then the push is made, so Back lands on the list with its query; before, the late write replaced the pushed entry (#128). A pending text is dropped when the route changes and on unmount. Apps that set `debounce={0}` as a workaround can remove it. An `onChange` that pushes (for example `setParams({ q })` with no mode, which pushes by default) now gets its own entry before the pushed one. The flush only helps an `onChange` that writes the URL at once: `useFilterParams().setParams({ q }, "replace")`; `router.replace`, nuqs or state plus an effect still land after the push.

## 0.36.0 — 2026-11-23

**Summary.** One minor release with the whole C-030 / C-031 / C-032 UX round: tone-based surfaces (#95), the new shell and navigation (#97), search and filters (#100), overlays, actions, `CommandPalette` and `SplitButton` (#105), page types and states (#110), five new `semi-lint` warnings (#108) and a faster CI (#104). Existing tokens, class constants and props keep working.

**What apps must do.** Run `/semi-sync` (it runs `migrations/0.36.0-shell.mjs` and `migrations/0.36.0-surfaces.mjs`), then review the "Migration" section below. Brand kits must be rebuilt and re-released after this version (the coordinator does it).

**Changed, in short.**
- AppShell compatibility rule (C-034): an app that sets `mobileTabIds` keeps `MobileTabBar` as before; an app that sets neither gets the phone drawer; `footer` and `mobileTabIds` are deprecated (development warning, `footer` renders as `account`).
- `Menu` and `ContextMenu` open as a bottom sheet on phones (`sheet={false}` keeps the dropdown); danger items are listed last.
- `DataTable` loading rows take the table's shape and are `aria-hidden`.
- New `semi-lint` warnings (`no-spinner-in-list`, `filter-chip-wrap`, `raw-pill-button`, `detail-overlay-url`, `overline-place`) (warnings).

Surfaces after magnific.com (C-030, #93): pages separate by **tone instead of borders**. Cards lose their border, secondary buttons become a translucent tint, and two brand-kit options arrive: `neutral: "pure"` (0% saturation greys) and `primaryStyle: "inverted"` (a neutral main button). Every existing token, class constant and prop keeps working. **Brand kits must be rebuilt and re-released** to get the new surface values (`/semi-brand update`); the new options default to today's choices (brand-tinted greys, brand-coloured primary).

Visible changes in every app after the update: every style's surfaces take the preview's small, even steps (Flat dark canvas / app / panel `#0f1011` / `#151619` / `#191b1f`, was `#0c0d0e` / `#121316` / `#202226`; light `#eff3f7` / `#f7f9fb` / `#ffffff`; field and raised follow; Soft and Sharp keep their hue); cards (`CARD`, `<Card>`, `HERO`) have no border in Flat and Soft and sit on `bg-card` (light: recessed one step below the page; dark: one step above the panel); tiles (`TILE`) lose their border; secondary buttons, `ICON_BTN` and `MODAL_CLOSE` are a tint fill without a border; the sidebar loses its line in Flat; the shell's canvas frame (`md:bg-canvas`) now shows around the sidebar and content on `md+`; five light tone texts are one shade deeper.

Shell and navigation after the same study (C-031 / C-032, #96): AppShell gets an accent **Create** action, a **pinned** group, **utilities** and **account** at the bottom, an icon rail that is the default on iPad, and on phones a **full-screen drawer** in place of MobileTabBar. New `MegaMenu`, `MinimalHeader`, `TextTabs` and the `text-overline` token.

Search and filters (C-032, #99; closes #57): a list page's search, filter chips and result line stay pinned while the rows scroll (`StickyContextBar`, `SearchPill`, `ResultLine`), filters are one line of chips with a popover each (`FilterChipRow`), phones get a segmented filter bar and a full-screen filter panel (`PhoneFilterBar`, `FilterPanel`), with filter state in the URL (`useFilterParams`, `readFilters` / `writeFilters`). `SubpageToolbar` gains an opt-in phone layout. Additive: no existing page changes.

Overlay and actions (C-032, #102; closes #90): a record opens over its list in a `DetailOverlay` with its own URL (`?open=`), ‹ › through the results and the list's scroll kept; related actions become one control (`SplitButton`, an extended `Menu`, `CardActions` on cards, rules G1–G12); the app-wide ⌘K "Tìm hoặc tạo" box is `CommandPalette` on top of `Command`. Visible in current apps: every `Menu` (and `ContextMenu`) opens as a **bottom sheet below `sm`**, and **danger items are always listed last** after a divider (G5), wherever they sit in `items`; nothing else changes until an app adopts the new pieces.

Lint rules for these patterns (C-021 / C-032, #107): five new `semi-lint` **warnings** (`no-spinner-in-list`, `filter-chip-wrap`, `raw-pill-button`, `detail-overlay-url`, `overline-place`) that print and never fail, and one hard rule (`card-hover-actions-touch`). `Button` gets `shape="round"`.

Page types and states (C-032, #106): the **workspace** page type (`WorkspaceLayout`: a control panel with sections, steppers, a drop zone and a sticky main action, the result beside it), a **guided** first-use state (`GuidedEmptyState`), a once-per-user **feature intro** (`FeatureIntro`), a text area with **@ / `/` hints** (`HintTextarea`) and **shaped skeletons** for lists, tables and detail panels. Additive; the one visible change is DataTable's loading rows (below, Changed).

### Added
- **Lint warnings (#107, warning tier until 1.0):** `no-spinner-in-list` (a `Spinner`, lucide `Loader2`, an `animate-spin` element or "Đang tải" / "Loading…" in a list, grid or table body, as the other branch of a list or an early `if (loading) return <Spinner />` of a list component: use `loading` on DataTable / List, `SkeletonRows`, `SkeletonGrid` or the shaped skeletons of #106), `filter-chip-wrap` (clickable chips that filter, hand-made or `Chip`, in a `flex-wrap`: `FilterChipRow`), `raw-pill-button` (a `rounded-full` clickable square of 28px or more with a tint / field / panel fill or a white / black alpha: `Button iconOnly shape="round"`), `detail-overlay-url` (a `DetailOverlay` in a file that reads no URL state: `useDetailParam`), `overline-place` (an allow-list, C-032: `text-overline` only on a plain, non-clickable section label element with a short label; anywhere else it warns). Fixtures in `lint/test/patterns.test.mjs`.
- **Lint rule `card-hover-actions-touch` (hard, #107):** `<CardActions>` without `label` fails (on touch the ⋯ is the only control and the label is its name).
- **`Button shape` (#107):** `"round"` makes an icon-only button a circle (media tiles, overlay headers, carousel arrows); default `"default"` keeps the style's control radius. New example `button/round`.
- **`WorkspaceLayout`, `WorkspaceHeader`, `WorkspaceSection` (L12):** page type "workspace": a `bg-panel-3` control panel (`lg:w-[380px]`, sticky, scrolls inside; named region, `panelLabel`) with `header`, `panel` and the `action` pinned to its bottom (safe-area padded), and the `result` region on the right; below `lg` the panel stacks on top and the action stays at the bottom of the screen while the panel is in view (at `bottom: var(--semi-bottom-bar, 0px)`, above MobileTabBar in AppShell tabs mode). `WorkspaceHeader`: `tabs` (a full-width ToggleGroup), a round back link (`backHref` / `onBack`, `backLabel`), `title` (h1 by default, `headingLevel`), `description`. `WorkspaceSection`: a `text-overline` label (a named group), `count` / `max` ("3/8"), `action`.
- **`Stepper`:** − value + for small counts: `value`, `onChange`, `min` (0), `max` (99), `step`, `label`, `unit`, `disabled`. The value is a spinbutton (aria-valuenow / min / max / valuetext): ↑ → / ↓ ← step, Page Up / Down ten steps, Home / End the limits; the − + buttons are named and out of the Tab order.
- **`DropZone`:** the compact `FileDrop` for a workspace panel (a dashed tile on the panel surface, smaller type, hover tint); every FileDrop prop, `items` optional. `FileDrop` itself is unchanged.
- **`GuidedEmptyState` (L13):** the EmptyState variant "guided" (`data-empty="guided"`): `title`, `steps` (`GuideStep`: icon, title, body) as a carousel ("Bước n / N", visual, ‹ ›, polite live region, focus moves to the other arrow at an end) or `layout="steps"` (a numbered list), `action`, `tutorial` link, `templates` (`GuideTemplateGroup`: category rows of `href` / `onClick` tiles with "Xem tất cả"), `headingLevel`. Phone cap (P13) on the guide card; below `sm` the starting points are one row that scrolls sideways (snap).
- **`FeatureIntro` (L14):** a once-per-user dialog for a feature (`id`, `slides`: visual, title, body; dots; "Bỏ qua" + "Tiếp" / "Bắt đầu"; a bottom sheet on phones): focus trap, focus back to where it was, Escape and the backdrop skip; `onDone("finished" | "skipped")`. "Seen" lives in a `store` (`FeatureIntroStore`, sync or async `get` / `set`; default `localIntroStore`: `localStorage["semi_intro_<id>"]`, blocked storage counts as seen), read after mount only (prerender-safe). It waits while another `aria-modal` dialog is open, and only one FeatureIntro is open at a time (a second unseen one opens after the first closes; the slot is held per instance, so StrictMode's second effect run and a remount release it). With no `slides` it renders nothing and waits for nothing. `forceOpen` for a Help menu's replay.
- **`HintTextarea` (L15):** a text area (tint fill with a `border-control-line` edge, ≥ 3:1 like SearchPill) with a hint row ("Gõ @ để nhắc …") and a suggestion listbox while the word at the caret starts with a trigger (`triggers`: `HintTrigger` with `char`, `hint`, `items: HintToken[]`); the textarea is a `role="combobox"` (`aria-expanded`, `aria-haspopup="listbox"`, `aria-autocomplete="list"`, `aria-controls`, `aria-activedescendant`); ↑ / ↓ (wrapping), Enter / Tab insert with a space, Escape closes the list only (stops the key, so a dialog around it stays open); IME composition is left alone (`isComposing`, and keyCode 229 for the Enter Safari sends to confirm Telex); matching ignores case and Vietnamese marks; at most six items; reads its `Field` (id, description, invalid).
- **`SkeletonList`, `SkeletonTable`, `SkeletonDetail` (L16):** shaped placeholders for divided list rows (`rows`, `columns`, `avatar`), table rows (`rows`, `columns`, `numeric` columns) and a record's detail (`fields`, `side`), each in `Loading` (role=status, aria-busy, one label) with the blocks hidden from assistive tech; widths vary by row, the same on server and client.
- **AppShell `--semi-bottom-bar`:** in tabs mode (`mobileNav="tabs"`, or `mobileTabIds` without `mobileNav`) `main` sets this CSS variable to the tab bar's height below `md` (0 elsewhere), so sticky bottom bars inside it sit above MobileTabBar, and `--semi-bottom-pad` (1rem) so they drop their own safe-area padding (the bar covers it). Nothing else changes.
- **Locale strings:** `workspacePanel`, `workspaceResult`, `decrease`, `increase`, `stepOf`, `prevStep`, `nextStep`, `introSkip`, `introNext`, `introDone`, `hintType`, `hintSuggestions`.
- **Docs:** new `workspace-layout`, `stepper`, `drop-zone`, `guided-empty-state`, `feature-intro`, `hint-textarea`; `skeleton` gets the `shaped` example. The prerender test app mounts a WorkspaceLayout with a FeatureIntro on a dynamic route (`/workspace/[id]`).
- **`SplitButton` (#90, G1):** the main action (`label`, `icon`, `onClick`, `loading`, `disabled`) and a ▾ menu button (`menuLabel`, aria-haspopup / aria-expanded) with the other ways to do the same job (`items`, MenuItem). `variant` primary / secondary, `size` md / sm; one filled button in total. Below `sm` one button (the icon, or the label with ▾) opens a menu with the main action first (`collapseOnPhone`, default on).
- **`Menu` items (#90):** `description` (a line under the label), `checked` (menuitemcheckbox + aria-checked), `loading` (spinner, aria-busy, cannot be picked again), `href` (a `next/link`; `onSelect` becomes optional), `disabled` as a string (the reason, shown under the label; the item stays reachable with aria-disabled), `hidden` (left out; a group whose items are all hidden disappears), `group` (consecutive items under a `text-overline` heading, role=group, a divider between groups). Type-ahead: a letter moves to the next item starting with it. `Menu sheet` (default `true`): below `sm` the list is a bottom sheet over a backdrop (P6).
- **`CardActions` (L10):** round icon actions in a card's top right corner, shown on hover or keyboard focus where the device can hover, with a ⋯ `Menu` for the rest; on touch screens one always-visible ⋯ with every action. `label` (required) names the group and the ⋯; clicks inside do not reach the card.
- **`DetailOverlay` (L9):** a modal dialog over the list (named by its title, focus trap, focus back to the opener): close, title + subtitle, copy link, "n / N" (read "Mục n trên N"), ‹ › with ← → (not inside inputs, menus, sliders; disabled at the ends), main content + `related`, a `side` action panel (right column from `lg`, below the content before). The window scroll is put back on close if anything moved it; a new item starts at its top.
- **`openDetail(id, key = "open")`:** opens a DetailOverlay item on the current route from anywhere (a CommandPalette record): use it instead of a same-route `router.push("?open=…")`, which browsers without the Navigation API (Firefox, Safari < 26) do not report to the list.
- **`useDetailParam(key = "open")`:** the open id in the URL on top of `useFilterParams` (Next App Router safe: `null` history state, deferred URL listeners, no `useSearchParams`): `open(id)` pushes (Back closes), `show(id)` replaces (‹ ›), `close()` goes back when the entry is one this page opened (an entry key kept in sessionStorage with the Navigation API, so also after Back then Forward; without it the entry the mounted list opened last, at that exact address), else removes the param (a deep link): no duplicate list entry.
- **`CommandPalette` (L1):** the app-wide "Tìm hoặc tạo" dialog on ⌘K / Ctrl+K (`hotkey`, `false` binds nothing), uncontrolled by default (`openCommandPalette()` opens it from a button) or controlled (`open`, `onOpenChange`); `items` from the layout plus the items pages register with **`useRegisterCommands(items)`** (listed first, removed on unmount); Esc key cap, key legend footer (↑↓ Chọn, ↵ Mở, ⌘↵ Mở tab mới, Esc Đóng; hidden below `sm`), `initialQuery`, `onOpenInNewTab`.
- **`Command` / `CommandItem`:** `hint` (a line under the label), `tone` (an `IconTile` colour in `size="lg"`), `href` (⌘↵ / Ctrl+↵, ⌘-click and a middle click open it in a new tab; Enter still runs `onSelect`); `Command` props `size` (`lg`: taller rows with tiles, `text-overline` group headings), `initialQuery`, `label`, `inputEnd`, `footer`, `onOpenInNewTab`, and `emptyText` as a function of the query. The default `md` list looks as before.
- **Menus:** Space activates a link item (`href`) like Enter.
- **Locale strings:** `copyLink`, `prevItem`, `nextItem`, `itemOf`, `paletteLabel`, `palettePlaceholder`, `paletteEmpty`, `paletteSelect`, `paletteOpen`, `paletteNewTab`.
- **Rules G1–G12** (C-025 / C-026) in `DESIGN_SYSTEM.md` §9 "Grouping actions", `QUICK_REF.md`, the plugin rules and the `semi-ui` skill; their lint rules come with #94 PR 6.
- **Docs:** new `split-button`, `card-actions`, `detail-overlay`, `command-palette`; `menu` gets the `grouped` example. The prerender test app mounts the palette in its root layout and a list with a DetailOverlay opened by URL on a dynamic route (`/items/[id]`).
- **Search and filters (#99):** `StickyContextBar` (`STICKY_TOOLBAR` as a column, `role=search` with `label`), `SearchPill` (wide pill search: `debounce` 250 ms by default, Escape and the clear button clear at once, `focusKey` "/" focuses it from the page, `shortcut` shows a key cap, `trailing` tools; shows a value changed from outside and drops a pending send; a `border-control-line` edge on its tint fill, ≥ 3:1 against app / panel / card in every style, theme and sample kit, `surfaces.test.mjs`), `ResultLine` (“query” · N kết quả, a polite live region, sort `Menu` on the right, `unit`, `trailing`), `SortDef`.
- **`FilterChipRow`, `FilterChip`, `FilterOptions`:** one line of chips (icon, label, the value or "Nhãn · N" when on, chevron; solid `bg-inverted` when on), a multi-select `Popover` per chip (aria-expanded) with "Bỏ chọn", switch chips (`kind: "switch"`, aria-pressed), sideways scroll with ‹ › buttons (pointer only: aria-hidden, out of the tab order), "Xoá lọc" while a filter is on, `trailing` tools behind a divider.
- **Filter state in the URL:** `filterParams.ts` (pure, no React or window; runs on the server and in tests): `readFilters`, `readFilterValues`, `writeFilters` (keeps other params), `clearFilters`, `activeFilterCount`, `toQueryString`, `FILTER_PARAM_PREFIX`, types `FilterSpec`, `FilterDef`, `FilterOption`, `FilterValues`, `ParamsInput`. Format: one repeated param per filter (`?f.status=new&f.status=won&f.big=1`), values in the options' order, unknown values dropped. `useFilterParams(specs, { prefix })`: reads the URL after hydration (`useSyncExternalStore`, prerender-safe, no `useSearchParams`), writes with `history.pushState(null, …)` so Next's App Router syncs `useSearchParams` and `router.refresh()` keeps the filters (Back undoes a filter), follows Back / Forward, every other hook on the page and, where the Navigation API exists, a Link or `router.push` to the same route (read a microtask later: Next writes history inside an insertion effect; elsewhere a hook in a layout that does not re-render can miss those, so use `useSearchParams` + `readFilters` there); `setParams` for the query / sort / view. Browser test under Next's router: `tests/prerender.spec.ts` (`test:ui` now also serves `tests/prerender-app`, so run `build:prerender-test` first). Tests: `lint/test/filter-params.test.mjs`.
- **`ViewSwitch`:** list ↔ grid toggles and an optional density toggle (`ViewMode`, `ViewDensity`).
- **`PhoneFilterBar`, `FilterPanel`:** the phone bar (views `Menu` · "Bộ lọc" with the count · settings) and the filter panel (modal dialog, focus trap, focus back to the opener; full screen on phones, a right side sheet from `sm`): sort chips first, switches, one accordion per filter (filters that are on start open), `children` for more settings, "Xem N kết quả" (`resultCount`) at the bottom.
- **`SubpageToolbar` phone layout (#57):** `filters` (`ToolbarFilters`: typed filters; up to two as chips, more collapse into "Bộ lọc · N" + the active ones as chips at every width, C-026; below `sm` always the button, opening a `FilterPanel`), `collapseFilters` + `filterCount` (below `sm`, `left` moves into a bottom `Drawer` behind "Bộ lọc · N"), `secondaryActions` (`MenuItem[]`: text buttons from `sm`, a ⋯ `Menu` below it). Below `sm` the toolbar is then at most two rows (with `collapseFilters`, `left` is mounted once: in the row, or in the sheet while it is open). Without these props it renders and wraps as before.
- **Locale strings:** `filters`, `filterCount`, `filterSelected`, `clearSelection`, `scrollLeft`, `scrollRight`, `number`, `results`, `showResults`, `sort`, `viewMode`, `viewList`, `viewGrid`, `densityCompact`, `densityComfortable`, `viewOptions`, `moreActions`.
- **Docs:** new `search-pill`, `filter-chip-row`, `view-switch`, `filter-panel`, `sticky-context-bar`; the `subpage-toolbar` doc gets the `phone` example. The prerender test app mounts the context bar on a dynamic route (`/filters/[id]`).
- **Docs builder:** a prop's `@default` TSDoc tag fills the Default column when the signature cannot show it (props read in the body).
- **AppShell (#96):** `create` (the accent action on top: a `Menu` of `items`, or one `href` / `onClick`), `pinned` (`{ label, items }` under the nav with a `text-overline` label), `utilities` (items at the bottom, usually with `onClick`), `account` (the bottom slot; its render prop gets `{ collapsed, rail }`: `rail` is true whenever the sidebar shows icons only, collapsed or at `md`, and both are false in the phone drawer), `mobileNav` (`"drawer"` or `"tabs"` for MobileTabBar; default: `"tabs"` when `mobileTabIds` is set, else `"drawer"`). Nav items gain `onClick` (act in place) and `mega` (open a MegaMenu). In the rail every item (also one with `right`, and the Create menu trigger) has an `aria-label` and a Tooltip on the right; the collapse / expand buttons have `aria-expanded` and `aria-controls` (the sidebar).
- **Phone drawer:** below `md` AppShell shows a top bar (menu button, logo, product name) and a full-screen drawer (modal dialog: focus trap, Escape goes back a level or closes, focus returns to the menu button): one accent Create row (its items open as a level), the sections, drill-down rows (›) for sub-items and mega menus with a back row (a parent with its own `href` is the level's first row, "Tất cả <label>", locale `allOf`; focus returns to the row that opened the level), the pinned group, utilities and the account at the bottom. It closes when the window grows past `md`.
- **`MegaMenu`:** flyout of category columns (`text-overline` headers as h2, links with icon / hint / New badge, See all), `placement` right (beside a sidebar) or bottom; focus moves to the first link, ↑/↓ move, Escape / outside click / Tab out close and focus returns to the trigger.
- **`MinimalHeader`:** breadcrumb (or title) left, one text link (hidden below `sm`) and one primary action right, for detail and settings pages.
- **`TextTabs`:** large text tabs as the page heading (current bright, others `text-muted`), WAI-ARIA tabs (←/→/Home/End, roving tab stop), buttons switch on focus, tabs with `href` are links (URL-driven; Enter follows), optional panel (`children`), `heading` wraps them in the `h1`.
- **`text-overline` (C-032):** 11px, `0.06em` tracking, semibold, uppercase (`tokens.json` type entries may now carry `letterSpacing`, `fontWeight`, `transform`). Only for section labels: a sidebar / drawer group, a palette group, a mega menu column.
- **`Tooltip side="right"`** (the rail). Props given to a Tooltip go on to its trigger, so it can be the `trigger` of a `Menu` or `Popover`.
- **Locale strings:** `mainMenu`, `openMenu`, `closeMenu`, `expandMenu`, `collapseMenu`, `back`, `seeAll`, `allOf`, `newBadge` (the shell's labels were hard-coded Vietnamese).
- **Docs:** the AppShell example `full` runs full screen at `/demo/app-shell/` on the docs site; new docs `mega-menu`, `minimal-header`, `text-tabs`.
- **Surface scale (#93):** `bg-panel-0` … `bg-panel-4` (`--semi-panel-0…4`, both themes, every style): `panel-0` = `canvas`, `panel-2` = `app`, `panel-4` = `panel` (the old names are the same values), `panel-1` / `panel-3` halfway between, mixed in CSS (`color-mix(in oklab, …)`) so styles and brand kits need no new values.
- **`bg-card`, `bg-card-field`:** the content-card surface (dark: `panel` + 5% text-contrast; light: `app` + 5% text-contrast, recessed) and a field / tile / table head inside a card. They are `@utility` rules (no `--color-card` theme colour, which would also create a `border-card` colour utility colliding with the style's `border-card`); `var(--color-card)` is still set for app CSS.
- **`bg-tint`, `hover:bg-tint-hover`:** translucent fill of secondary buttons (text-contrast at 7% / 11% dark, 5% / 9% light).
- **`bg-inverted`, `hover:bg-inverted-hover`, `text-on-inverted`:** a neutral solid fill opposite to the page (near-white on dark, near-black on light; ≥ 16:1).
- **`bg-action`, `hover:bg-action-hover`, `text-on-action`:** the main-button fill. Equal to the accent tokens by default; `BTN_PRIMARY`, `MODAL_BTN_PRIMARY`, `headerPrimary` and `NumPad`'s confirm now read it.
- **`CARD_BORDERED`, `CARD_BORDERED_HOVER`, `<Card bordered>`:** the pre-0.36 framed card (panel fill + `border-line`) for dense data views.
- **`BTN_OUTLINE`, `MODAL_BTN_OUTLINE`, `<Button variant="outline">`:** the pre-0.36 framed secondary button.
- **Import order for `primaryStyle: "inverted"`:** `brand.css` must be imported after `@semi/ui/tokens.css` (as the docs always showed): its block re-points `--semi-action` at the same specificity, so the later file wins.
- **Brand kits: `neutral: "pure"`** (0% saturation greys, text and lines included) and **`primaryStyle: "inverted"`** (one extra `brand.css` block points `--semi-action` at `inverted`; the accent stays for links, selection, focus, badges, switches). `neutral` may now be left out and accepts `"brand"`, the new name of `"tinted"` (still accepted, same output). The brand report (BRAND.md, `dist/brand.json`) gains text-muted on card / card-field, card vs app, and for inverted kits the main-button contrast. `/semi-brand`: `--neutral brand|pure|preset`, `--primary-style`, `set primaryStyle=inverted`. The docs Brand preview has both choices.
- **Tests:** `lint/test/surfaces.test.mjs` checks every style × theme in core and in the Semi / 3D Noobs kits (brand and pure neutrals): text-muted ≥ 4.5:1 on every panel step, the card and card-field, the scale ascends, card vs app ≥ 1.1:1 (light recessed, dark above the panel), inverted ≥ 4.5:1, every status / tone text ≥ 4.5:1 on its badge inside a card, and no plain `.bg-*` fallbacks in `tokens.css`. `brand.test.mjs` checks that the defaults (`tinted`, `brand`, missing) give byte-identical CSS, that `pure` is grey and that `inverted` only adds its block.

### Changed
- **`DataTable` loading rows (#106, L16):** the skeleton rows now take the table's shape (the first column long, `numeric` columns short and right-aligned, a checkbox block when `selectable`) instead of one `w-24` bar per cell, and are `aria-hidden` (the table keeps `aria-busy`). Same row count, no API change.
- **`Menu` and `ContextMenu` on phones (#90, P6):** below `sm` the list opens as a bottom sheet over a backdrop (rows 12px taller), not as a dropdown under the trigger. Pass `sheet={false}` to a `Menu` to keep the dropdown. `Menubar` is unchanged.
- **Danger items last (G5):** `Menu`, `ContextMenu`, `Menubar` and `SubpageToolbar`'s phone ⋯ list `danger` items after the others, with a divider, keeping their order. A menu that already ends with them looks the same.
- **Density audit `primary-actions`** (`npx semi density`, `test:ui`): a SplitButton's ▾ (`data-split-menu`) is not counted as a second filled button (G7: a SplitButton is one primary).
- **`useHotkey` (and `CommandDialog`, `CommandPalette`) on Macs:** ⌘K only (Ctrl+K stays the text field's "delete to end of line"); Ctrl+K elsewhere as before. It no longer fires when a widget already handled the key (`preventDefault()`) or focus is in a contenteditable editor.
- **`ContextMenu sheet`** (default `true`), the same opt-out as `Menu`.
- **`MenuItem.onSelect` is optional** (a `href` item navigates) and **`MenuItem.disabled` accepts a string**: code that reads these fields of an item (not just passes them to `Menu`) must handle `undefined` / a string. `AppShell`'s drawer and `SubpageToolbar` leave `hidden` items out.
- **AppShell follow-ups (#98):** the `ShellCreate.items` doc says the phone drawer shows one Create row that opens the items as a level (not tiles); `Tooltip`'s `side` shows its default `"top"` in the props table; a drawer level focuses its first enabled row (or the back button), so a disabled first row no longer drops focus to the page.
- **AppShell look (#96):** new apps get the phone drawer; an app that sets `mobileTabIds` keeps MobileTabBar as before (deprecated: set `mobileNav="tabs"` to keep it on purpose, or remove `mobileTabIds` for the drawer). An app that set neither had the tab bar built from its first items and now gets the drawer. The sidebar is `w-60` (was `w-52`) and the rail `w-[60px]` (was `w-14`); rows are `h-9` with 18px icons; the active row is `bg-tint-hover text-contrast` and the others `text-body` (were `bg-raised` / `text-muted`); the logo tile is `bg-inverted` and, collapsed, expands the rail; `SHELL_MAIN` has no border (the tone step is the edge). The phone content starts under the top bar.
- **`footer` and `mobileTabIds` are deprecated** on AppShell (`footer` also on DocsShell, rendered as `account`); a development warning names them.
- **Surface values (C-030):** `canvas`, `app`, `panel`, `field`, `raised` of Flat, Soft and Sharp move to the preview's OKLCH lightness steps (dark 0.173 / 0.200 / 0.222 / 0.256 / 0.301, light ≈ 0.96 / 0.98 / 1.0 / 0.96 / 0.92), each style keeping its hue and chroma. Dark: the sidebar (`panel`) is one small step above the content (1.05:1, was 1.16:1) and cards carry the separation (`bg-card`, 1.16:1 vs the app). Light Flat: `#eff3f7` / `#f7f9fb` / `#ffffff` (field `#eff3f7`, raised `#e1e7ef`). Kits built with this version: Semi Flat dark `#110f0f` / `#171615` / `#1c1a1a`, card `#252323`.
- **`CARD`, `HERO`** use `bg-card`; Flat's `card-border` is `1px solid transparent` (the box stays, so `CARD_HOVER`'s hover border and `CARD_ACTIVE` do not shift the layout). Soft is unchanged (already borderless); Sharp keeps its 2px line. `SHELL_ASIDE` follows `card-border`, so the Flat sidebar loses its line too.
- **`BTN_SECONDARY`, `MODAL_BTN_SECONDARY`** (the default `<Button>`), **`ICON_BTN`, `ICON_BTN_DANGER`, `MODAL_CLOSE`**: `bg-tint hover:bg-tint-hover`, no border. Focus rings unchanged.
- **`TILE`**: `rounded-control bg-card-field`, no border.
- **Core default light `accent-fg` is `primary-800`** (was 700): the default green read 4.37–4.48:1 on `bg-accent-subtle` over the recessed light card (Pagination's current page in a card); now ≥ 4.5:1. Only apps without a brand kit (and the docs site) see it. The brand generator now also requires its `accent-fg` to read on every allowed style's card, with and without the selected tint; the Semi and 3D Noobs kits already pass, so their `brand.css` is unchanged.
- **Violet is pinned** in `tokens.json` (`--color-violet-50…950`) to Tailwind 4's own OKLCH values, the ones it shipped with until now (no visual change; the other palettes stay on v3 hex), so the badge contrast test covers `text-tone-violet` too.
- **Light tone text one shade deeper (#50):** `text-tone-amber`, `-orange`, `-cyan`, `-teal`, `-pink` go from `-700` to `-800` in light. On a badge (`bg-*-500/10`) over the recessed light card they were 3.9–4.5:1; now ≥ 5.5:1 (pink 4.6:1). Dark unchanged.

### Fixed
- **The shell canvas never showed (`SHELL_OUTER bg-app md:bg-canvas`).** `tokens.css` ended with plain `.bg-app`, `.bg-canvas`, `.bg-panel`, `.text-*`, `.border-*` fallbacks in `@layer utilities`, emitted after Tailwind's own utilities, so `.bg-app` beat `md:bg-canvas` at every width. The fallbacks are removed (Tailwind generates every one of them from the theme), so `md:` / `hover:` variants of these utilities now win as written. App CSS that relied on the fallback for a class Tailwind did not scan must let Tailwind see the class.

### Migration
- `migrations/0.36.0-shell.mjs` (`/semi-sync` runs it): `footer=` → `account=` on `AppShell` and `DocsShell` (only files importing `@semi/ui`; a tag that already sets `account` is left as is and reported); it prints a warning for every tag that sets `mobileTabIds` without `mobileNav`.
- By hand: move actions out of the old footer into `utilities` (`{ id, label, icon, onClick }`: theme, help, notifications), keep who is signed in in `account`; give the app one `create`; decide per app whether phones keep the tab bar (`mobileNav="tabs"`) or move to the drawer (remove `mobileTabIds`). Apps that relied on the content panel's border see none now.
- `migrations/0.36.0-surfaces.mjs` (`/semi-sync` runs it): inside one class string, a hand-made card `bg-panel border border-line rounded-card` (not floating: no `fixed`, `absolute`, `sticky`, `shadow-overlay`, `shadow-float`, `backdrop-blur`) becomes `bg-card rounded-card`; a copied `BTN_SECONDARY` string becomes the tint fill; a copied primary button (`bg-accent hover:bg-accent-hover` + `text-on-accent`) becomes `bg-action hover:bg-action-hover` + `text-on-action`.
- After `/semi-sync`, review modal and sheet panels whose own class string is `bg-panel border border-line rounded-card` while `fixed` / `absolute` sits on a parent element: the script cannot see the parent, so they become `bg-card` (recessed in light). Put them back to `bg-panel border border-line` (or use `Modal` / `MODAL_PANEL`).
- By hand (the script cannot judge them): a `bg-panel` block in another class order that is a card → `bg-card` (or `<Card>`); a block that should keep its frame (a dense table) → `<Card bordered>` / `CARD_BORDERED`; a framed toolbar that should keep its lines → `<Button variant="outline">` / `BTN_OUTLINE`; a `bg-field border border-line` button → `<Button variant="secondary">`.
- **Brand kits must be rebuilt and re-released** (`/semi-brand update` or `semi-brand build`, then a new kit tag; the brand owner releases). Until then an installed kit keeps the old surface values over the new cards and tints. A kit opts into the other looks with `"neutral": "pure"` or `"primaryStyle": "inverted"`.

## [0.35.0] - 2026-11-22

Brand kits get a different solid accent in each theme, the light Flat page gets a visible surface step, the dark chart palette gets a plum sixth colour, and `ToastHost` no longer needs a `<Suspense>` wrapper. There is **no breaking API change**.

**Brand kits must be rebuilt and re-released** to get per-theme accents and the Flat light app step (`/semi-brand update` or `semi-brand build`, then a new kit tag); the brand owner releases the kits. A kit with equal light and dark accents fails `semi-brand check` until it is rebuilt or sets `accent.sameInBothThemes`.

Visible changes: Semi orange light becomes `#bd4516`; 3D Noobs dark becomes `#539f50` with dark text; the light Flat page gets an app step (`#f8fafc`) behind the white panels; `--semi-chart-6` is now plum.

`ToastHost` fix: apps can drop the `<Suspense>` they wrapped around it; `next build` of dynamic routes works with a bare `ToastHost`.

### Changed
- **Visible change, Flat light (the default style): the page now has a surface step (#88).** `--semi-app` was `#ffffff`, the same as `--semi-panel`, so the AppShell content panel and the sidebar blended into the page. `app` is now `#f8fafc` (OKLCH L 0.984, halfway between canvas and panel: 0.016 on both sides, Sharp's are 0.012), `panel` stays `#ffffff`, `canvas` (`#f1f5f9`), `field` and `raised` are unchanged, so the order is canvas < app < panel. Dark Flat, Soft and Sharp are unchanged. The brand generator takes the Flat light neutrals from the same token, so kits get the step too: Semi `#fcf9f8` app (was `#ffffff`) and 3D Noobs `#f9faf8` (was `#ffffff`); canvas `#f6f4f3` / `#f3f5f3` and panel `#ffffff` stay. Light hover fills on `Item` rows and `TABLE_ROW_HOVER` go from `bg-field/60` to `/80` so they still read on the new app (dark unchanged). Ships in **v0.35.0** together with #84, so the kits are rebuilt once.
- **Tests:** a surface test (`lint/test/surfaces.test.mjs`) checks every style x theme in core tokens and in built kits: dark canvas < app < panel < field < raised, light canvas < app < panel and field / raised below the panel and the app, each with an OKLCH L step of at least 0.01, and that Flat light's canvas-to-app and app-to-panel steps are at least Sharp's.

### Fixed
- **`ToastHost` no longer breaks `next build` of dynamic routes (#82).** v0.34.0's `ToastHost` called `usePathname()` (to close undo toasts on a route change), so placed bare in a root layout, as the docs show, `next build` failed to prerender any dynamic route with "usePathname() in a Client Component outside <Suspense>" (`CLIENT_HOOK_DYNAMIC`). The pathname watcher is now a small internal child inside its own `<Suspense fallback={null}>`, so the toast stack always renders and **apps do not need a `<Suspense>` around `ToastHost`**; an existing `<Suspense fallback={null}>` around it can stay or go. `ToastHost` was the only component in `@semi/ui` that uses `usePathname`, `useSearchParams` or `useParams` (`AppShell`, `NavigationMenu`, `MobileTabBar`, `ConfirmHost`, `TaskHost` and `useUnsavedGuard` use none; `Breadcrumb` uses `useRouter`, which does not suspend). Regression test: `tests/prerender-app` (Cache Components, bare `ToastHost` in the root layout, a dynamic route with no `loading.tsx`) is built by `npm run build:prerender-test` in CI; it failed on v0.34.0.
- **Brand kits no longer have the same solid accent in light and dark (#84).** `semi-brand build` now derives `--semi-accent`, `--semi-accent-hover` and `--semi-on-accent` per theme, following Apple's system-colour practice: **light** takes `primary-600` (owner decision: closest to the brand), or 700 only when 600 fails white text at 4.5:1 or the fill stands out from the page less than 3:1, **dark** takes the shade of `400…500` closest to the brand colour under the same two rules, hover moves one step in the theme's direction (deeper in light, lighter in dark), and `on-accent` follows the theme (white on the light fill, dark text on the dark fill when it reads). Rebuilt locally: Semi light `#bd4516` / `#9d3100` / white (5.22:1), dark `#dd592a` / `#e8896a` / `#0c0d0e` (5.13:1); 3D Noobs light `#008509` / `#006f06` / white (4.82:1), dark `#539f50` / `#81b67d` / `#0c0d0e` (5.97:1).
- **Visible change for 3D Noobs in the dark theme:** the primary button becomes `#539f50` with dark text (`#0c0d0e`, 5.97:1) instead of `#008509` with white text; `#008509` now appears only in the light theme (a brand that wants one accent in both themes sets `accent.sameInBothThemes: true`, as Radix and Carbon do). Semi dark stays `#dd592a`.
- **`--semi-chart-6` switches between themes and is no longer a second green.** It was `#008300` in both themes, and a darker green in dark would sit next to chart-3 (aqua) and chart-4 (yellow) under colour-vision deficiency. It is now a plum: dark `#a175b1` (4.32:1 on the dark panel, in the other dark colours' lightness band), light `#88558a` (5.66:1 on white). OKLab ΔE to every other chart colour under normal, protan, deutan and tritan vision is at least 0.081 in dark (0.10 is not reachable inside that band) and 0.125 in light. Apps that drew a series 6 in green now get plum.

### Added
- **`brand.json` `accent`**: `{ "sameInBothThemes": true }` keeps one accent for both themes as an explicit brand choice; `{ "light": { fill, hover?, on? }, "dark": { … } }` pins a theme (a shade of `primary` or a hex). `semi-brand build` and `check` now **fail when the light and dark accent are equal** unless `sameInBothThemes` is set. Docs: `BRANDS.md` "Accent theo theme".
- **Brand book and the docs Brand preview** show the button, hover, text on the button and their contrast for both themes side by side.
- **Tests:** a themed-token test over the built CSS (core `tokens.css` and a built brand kit) fails when a `--semi-*` token is equal in light and dark, except an allowlist (`--semi-on-solid` and tokens that only reference themed tokens: `accent-line`, `focus`, `control-line-hover`); the two shipped brands get different accents with AA contrast.

### Migration
- **Brand kits must be rebuilt and re-released** to pick up #84 and #88 (Flat light surfaces): `/semi-brand update` (or `semi-brand build`), then a new kit tag. Until then an installed kit keeps its old, equal accent. Brand releases are the brand owner's. A kit that wants one accent in both themes adds `"accent": { "sameInBothThemes": true }`.
- A kit's primary button now changes colour between themes (and the light theme's is deeper); `semi-brand check` fails on a kit built by an older version because the generated files are stale.

## [0.34.0] - 2026-11-22

Three kits that make every app behave the same way: **states** (first use, no results, error, not found, no access, loading), **forms** (nobody loses typed work, one action bar, the right keypad) and **feedback** (undo for what can be reversed, a named confirm for what cannot, success once). Apps get them by updating `@semi/ui`. There are **no breaking changes**, and no migration is required.

What changes without any code change in an app: `EmptyState` is compact on a phone, a toast with an action stays 8 s, and identical plain toasts show once. `semi-lint` has new **warnings** (`form-no-guard`, `action-order`, `toast-for-validation`, `field-input-mode`, `local-toast`): a warning prints, is reported as `warnings` in `--json`, stays outside the baseline and never fails CI.

How apps adopt: add `error.tsx`, `not-found.tsx` and `loading.tsx` (`PageSkeleton inShell`) to each route group (recipe in the `states` doc); call `useUnsavedGuard(dirty)` on every edit page and use `FormActions`; use `toast.undo` for a delete that can be reversed and `confirmDelete({ name })` for one that cannot; replace a local toast wrapper with `toast` from `@semi/ui`.

The states kit (#66, owner decision C-021): every app can show first use, no results, error, not found, no access and loading the same way. Additive; nothing breaks.

### Changed
- **Every existing `EmptyState` (and the `DataTable` empty row) is now compact below `sm`**: `p-4`, `gap-2`, at most 40% of the viewport (`EMPTY_PHONE_CAP`), content top-aligned and, if it still overflows, focusable and scrollable. From `sm` up nothing changes.

### Added
- **`ErrorState`**, **`NotFound`**, **`Forbidden`** (`States.tsx`): title, message, a primary retry (`onRetry`), a link home (`homeHref`), a small `detail` line. Vietnamese default texts in the locale table (`errorTitle`, `errorMessage`, `notFoundTitle`, `notFoundMessage`, `forbiddenTitle`, `forbiddenMessage`, `retry`), English in `en`.
- **`EmptyState` variants** `first-use` (one icon, one sentence, one primary action) and `no-results` (own title and hint, `onClearFilters` renders "Xoá lọc"); new locale keys `noResults`, `noResultsHint`, `clearFilters`. Below `sm` every `EmptyState` is compact and at most 40% of the viewport (`EMPTY_PHONE_CAP`).
- **`PageSkeleton shape` and `inShell`**: `cards` (as before), `list` or `detail`, so loading has the shape of the page; `inShell` drops the full-page height and padding for a route `loading.tsx`. `headingLevel` on the states sets the title's heading (h1 for a route page).
- Docs: `DESIGN_SYSTEM.md` §13 / §13c, the `states` example doc (with the route-file recipe: `loading.tsx`, `error.tsx`, `not-found.tsx`) and the `first-use` / `no-results` / `list-shape` examples; the `semi-ui` skill builds the states from them.

### Feedback kit (#75, owner decision C-021)

One way to answer an action (D20, F10, owner question 17): undo for what can be reversed, a confirm that names the object for what cannot, success once. Additive; nothing breaks. The new lint rule is a warning.

#### Changed
- **A toast with an `action` (or `undo`) now waits 8 s** instead of 4 s (WCAG 2.2.1); hover and focus still pause it. Pass `duration` to keep the old time.
- **A plain toast with the same text, tone and description as one still showing replaces it** instead of stacking (success shows once). Toasts with `action`, `undo` or `onCommit` are never merged.

#### Added
- **`toast.success|error|warning|info(title, options | ms)`**, **`toast.undo(title, onUndo, options)`** and **`toast.promise(promise, { loading, success, error })`** on the existing `toast`; `toast({ ... })` works as before. The extras the apps had added locally (Studio's `toastStore`: kind helpers, a number as duration, an action that stays longer) are in Semi now; promise toasts and undo had no local version.
- **`ToastOptions.undo`** (shows the locale's "Hoàn tác", runs it, closes) and **`pending`** (spinner, no timer); **`updateToast(id, patch)`** changes a toast still showing. A toast with an `action` or `undo` waits 8 s (was 4 s), still pausing on hover and focus.
- **`onCommit`** (the undo window closed without an undo: timeout, closed, pushed out, route change, `pagehide`; best effort, fire-and-forget with `keepalive` / `sendBeacon`) and **route-change cleanup**: undo toasts already showing close when the route changes; one shown within 2 s before it (the action's own `router.push`) stays. `onUndo` must restore on the server, not only in local state; the robust pattern is to commit first (soft delete) and let undo restore.
- **`toast.promise` `timeout`** (default 30 s, `0` = none): the toast turns into the neutral "Vẫn đang xử lý…" (locale `stillWorking`), a rejection still shows the error. **`updateToast`** keeps the toast's id.
- **`ToastHost durationScale`** (multiplies every auto-dismiss time) and **`hotkey`** (default Alt+T, `false` off; skips inputs and IME composition) that focuses the newest toast's action (WCAG 2.2.1); Firefox's Alt menu is a caveat.
- **`confirmDelete({ name, message?, confirmLabel? })`**: `confirmDialog` for an irreversible action, the title names the object, red Xoá button, Huỷ. Its texts come from the provider's locale (`ConfirmHost` resolves them); in a danger dialog focus starts on Huỷ.
- **Locale keys** (Vietnamese default, English in `en`): `undo` "Hoàn tác", `stillWorking` "Vẫn đang xử lý…", `delete` "Xoá", `deleteTitle(name)`, `deleteMessage`; Huỷ is the existing `cancel`.
- **Lint warning `local-toast`** (warning tier, like the form rules): a toast library (`sonner`, `react-hot-toast`, `react-toastify`), an import of an app-level `toast` module or an exported `toast` / `notify` wrapper around Semi's toast.
- Docs: `DESIGN_SYSTEM.md` §14c, the `toast` (new `undo`, `promise`) and `confirm-dialog` (new `delete`) example docs, the `semi-ui` skill and agent rules.

#### Migration
Optional: replace a local toast wrapper with `toast` from `@semi/ui` (`toast.success("…")` is the same call as `toast({ title, tone: "success" })`), `window.confirm` / a "bạn chắc chứ" dialog for a delete with `confirmDelete({ name })`, and a delete you can reverse with `toast.undo`. `confirmDelete` follows the locale provider (English with `locale={en}`).

### Form kit (#67, owner decision C-021)

Forms behave the same everywhere and nobody loses typed work (F2, D13, P11). Additive; nothing breaks. New lint rules are warnings.

#### Added
- **`FormActions`** (`FormActions.tsx`): `Huỷ` (ghost) then `Lưu` or `Tạo` (`create`), right-aligned, `destructive` alone on the left. Sticky at the bottom of a page, above the on-screen keyboard (`visualViewport`) and the safe-area inset, `h-11` buttons below `sm`; `placement="modal"` is a `Modal` footer. Constants `FORM_ACTIONS`, `FORM_ACTIONS_STICKY`, `FORM_PAGE` (`max-w-2xl`).
- **`useUnsavedGuard(dirty)`**: warns on reload and tab close (`beforeunload`), on link clicks (asked with `confirmDialog`, then the click is repeated, so `next/link` and `basePath` work) and on back / forward in the Next.js app router (after "Rời đi" it steps off its history entry and stops warning, so Back is one press and nothing asks twice); returns `confirmLeave(then)` for navigation the app starts itself.
- **`Field kind`** (`email`, `tel`, `number`, `money`, `url`, `search`, `password`): sets `type`, `inputMode`, `autoComplete` and `enterKeyHint` on `Input` (`NumberInput` takes `autoComplete` and `enterKeyHint`) (`FIELD_KINDS`, `FieldKind`); a prop on the control wins. `number` and `money` use the decimal keypad and hold separators: parse with the #69 helpers.
- **`useFormValidation`** (error on blur, then on every change, `validate()` on submit) and **`FormErrorSummary`** (an `Alert` above `FormActions` when there is more than one error).
- **Locale keys** (Vietnamese default, English in `en`): `save` "Lưu", `create` "Tạo", `unsavedTitle`, `unsavedChanges`, `leave`, `stay`, `formErrors`; Huỷ is the existing `cancel`.
- **Lint warnings** (new: a warning tier that prints and never fails, outside the baseline): `form-no-guard`, `action-order`, `toast-for-validation`, `field-input-mode`; `--json` reports them as `warnings`.
- Docs: `DESIGN_SYSTEM.md` §9b, the `form-actions` example doc (`page-form`, `destructive`, `modal`), a `kinds` example on `Field`, the `semi-ui` skill and agent rules.

## [0.33.0] - 2026-11-22

Text fields no longer make iOS zoom the page in. Apps get the fix by updating `@semi/ui`. `/semi-check` and `semi a11y` now also report an app's own fields whose text is under 16px on a phone (the new `field-size` rule); an app's own field adds `max-sm:text-title-lg` or `FIELD_TEXT_PHONE`. There are no breaking changes.

### Fixed
- **iOS zoomed the page in on every focused text field, and stayed zoomed after blur** (#61): field text was 12-14px, and iOS Safari zooms into a focused field under 16px. Below `sm` every text-entry control now renders its text at 16px (`max-sm:text-title-lg`): `FIELD_INPUT`, `FIELD_TEXTAREA` (so Input, Textarea, NumberInput with `FIELD_INPUT`, and InputGroup; a caller passing its own `text-ui` adds `max-sm:text-title-lg`), SearchInput, CustomCombobox, Command, the Chat composer, InputOTP, and a bare `<input>` / `<textarea>` / `<select>` through `base.css`. From `sm` up the sizes are unchanged and control heights stay `h-control` / `h-field`. The viewport is untouched: no `maximum-scale`, no `user-scalable=no`. Checked at 375px in Chromium (computed font size); focus and blur on a real iPhone / the iOS Simulator are UNVERIFIED.

### Added
- `semi a11y` rule **`field-size`**: at a viewport under 640px a field you type in with text under 16px is a hit, so apps with their own fields are caught. A field of your own adds `max-sm:text-title-lg`.
- `FIELD_TEXT_PHONE` (`@semi/ui/styles`): the class string for that.

## [0.32.0] - 2026-11-21

Density budgets, accessibility checks and a screen review: a cluttered, cramped or inaccessible screen is now measured on the app's rendered page, and what no tool can measure (missing states, conventions, voice) is a checklist per screen.

### Added
- **Density & hierarchy budgets** (`DESIGN_SYSTEM.md` §4c, `QUICK_REF.md`): text inset in a box (`tight-box`), list row height and padding (`tight-row`), frames inside frames (`box-nesting`, at most three), text sizes per box (`type-mix`, at most four), colours per box (`colour-noise`, at most three), one filled accent button per view (`primary-actions`), space between boxes (`cramped-boxes`) and double lines (`double-line`). Every length is in density units, so compact and airy products keep their own scale.
- **`lint/density.mjs`**: measures the budgets in the browser (what semi-lint, reading code a line at a time, cannot see). `npx semi density <url…>` runs it with the app's Playwright at 1280px and 375px (`--width`, `--theme`, `--scope`, `--json`); `npx semi density --snippet` prints the expression to evaluate with a browser tool when the app has no Playwright.
- `data-density-view` (a frame that stands for a whole screen: a preview, a sample app) and `data-density-skip="<reason>"` (a specimen that breaks a budget on purpose).
- **`/semi-check` phase 5 — Mật độ**: measures the app's key pages with the vendored `density.mjs` (or the browser tool) and fixes the hits with the user's yes. `/semi-ui` measures a page before finishing; the consumer rules (`AGENTS.md` block) carry the budgets.
- `test:ui`: the budgets on every docs page (1280px dark, 375px light, every style at phone width) and every brand book page from 320px to 1280px; `tests/density.spec.ts` checks each rule against a bad and a good case.
- **`lint/a11y.mjs`** and **`npx semi a11y <url…>`** (`DESIGN_SYSTEM.md` §18): checks an app's rendered pages in dark and light at 1280px and 375px for text contrast (translucent tints blended in), field edges at 3:1, control names (a placeholder is not one), a visible focus indicator, 24px targets, image alt, `lang` and a viewport that allows zoom; adds axe-core's serious WCAG 2.2 AA findings when the app has `axe-core`. `--snippet` for a browser tool; `data-a11y-skip="<reason>"` for a specimen.
- **`/semi-check` phase 6 — Tiếp cận (a11y)** runs it on the app's key pages; `/semi-ui` runs it before finishing; the consumer rules carry the checks.
- **Screen review** (`DESIGN_SYSTEM.md` §19b): the questions per key screen for visual hierarchy, typography, spacing, colour, consistency, accessibility, usability and platform conventions, states and micro-interactions, and brand, each next to the tool that already measures part of it. The states come first: loading, empty and "no result", error with retry, partial, no permission, too much data. `/semi-check` walks the key screens through it (phase 4b), `/semi-ui` builds every state, and the consumer rules carry it.
- **`HIT_AREA`** (`@semi/ui/styles`): grows a control drawn smaller than 24px to a 24 × 24 px click area (44 × 44 px on touch) with a pseudo-element, keeping its visible size and the layout.

### Changed
- Core principles no longer push towards clutter: "Icons over words" (an icon on every card and section) becomes icons where they help scanning, and "Cards, not lines" becomes space first, then frames (§19 already asked for both).
- §4 spacing: `px-2` / `py-1` are for the inside of a control, never a row's or a box's padding; a list row is at least a control tall.
- `Table`: cells get `py-2` (`TABLE_CELL`), so a wrapped cell (`wrap`) no longer touches the row lines; one-line rows keep their 44px height.
- `FileDrop`: the file list keeps 8px between files (was 6px).
- WCAG 2.5.8 target size: `Carousel` dots, `Slider` thumbs, `DataTable` sort headers and `Calendar`'s "Hôm nay" get `HIT_AREA`; `Checkbox` and `Switch` now get a 24px area on a mouse too (was 44px on touch only). Nothing changes size on screen.
- `DESIGN_SYSTEM.md` §3, §3c and §7–§14, `QUICK_REF.md`: examples and descriptions now use the themed tokens the code uses (`text-tone-*`, `TONAL_SURFACE`, status `*-bg` / `*-fg` / `*-solid`, `bg-raised`, `SEGMENT_ON`, `bg-overlay`) instead of `text-*-700 dark:text-*-300` pairs, `-300` / `-400` shades, `text-gray-*` and `bg-white/[…]`, which the lint rules forbid; agents copying them learned the wrong pattern.
- `Toggle` (single) is `h-control` tall again: its shared item class also carried `h-full`, which won over `h-control` and drew it 20px tall. Only `ToggleGroup` items fill their group's height.
- `test:ui`: the a11y audit replaces the contrast-only check on every docs page (both themes, every style, phone width) and brand book page; `tests/a11y.spec.ts` checks each rule against a bad and a good case.
- Examples: `button/icons` shows one filled button (the icon-only one is secondary); `app-header/tool` shows a canvas under the header (the frame's edge doubled the header's line).
- Brand book (`semi-brand site`): the landing sample's header button is secondary (one filled button per screen), the dashboard sample's list rows are `px-4 py-2.5` and its KPI cards `gap-stack`; the sample screens are marked `data-density-view`.

### Migration
- None. Existing apps see the budgets and the a11y checks when they run `/semi-check`, `npx semi density` or `npx semi a11y`; nothing in `semi-lint` changed.

## [0.31.0] - 2026-11-20

Design Lab: try core values of Semi on the whole docs site and on sample brands before an agent writes them.

### Added
- **Design Lab** (`/lab/` on the docs site, [docs/LAB.md](docs/LAB.md)): edit the type scale (size and line height of every `text-*`), the sizes of each density and type scale, each style's fonts, title weight, figure font, radii, control heights, card shadow and border (and any other style token), and the brand generator's parameters. A draft applies on every docs page at once (a badge pauses it to compare with the original), the brand being previewed follows its generator parameters, and a link (`#lab=…`) shares it. Tabs: Chữ, Hình khối, Màu (one sample brand before / after), So sánh brand, Thay đổi (the diff per source file, and "Copy lệnh cho agent").
- **`npm run lab:apply -- <patch.json> [--dry]`** writes a Lab patch into `tokens/tokens.json`, `tokens/styles/<id>.json` (a font change updates the style's `fonts`) and `brand/params.mjs`, then runs `build:tokens` and `sync:vendor`, and lists the docs left to update. It refuses an invalid patch, and a generator change that makes a sample brand lose an AA pair.
- **`brand/params.mjs`**: the numbers of the brand generator (lightness ladder, chroma curve, fill reach, neutral tints per style, status gap and turn), with a note each. `generateBrand(brand, { …, params })` takes overrides; `@semi/ui/brand` also exports `PARAMS` and `mergeParams`. Defaults generate byte-identical kits.
- **`semi-brand compare [--params <file>]`** and `brand/samples.mjs`: eight sample brands that are hard in different ways (yellow, light cyan, navy, red next to the error colour, orange, greyish violet, blue, the test kit's green), generated with the current and with new parameters; exit 1 when one loses an AA pair.

### Changed
- `scripts/build-tokens.mjs` shares px → rem, the style selectors and the utility-only keys with the Lab (`scripts/token-css.mjs`); `tokens.css` is unchanged.
- The accent-subtle alpha the generator checks text against is read from `tokens.json` (`color-accent-subtle`) instead of a copy in `generate.mjs`.

### Fixed
- Docs site: the brand preview badge's "Sửa" link went to `./brand` relative to the current page (a 404 from a component page); it links to `/brand/`.

### Migration
- None. Brand kits build the same colours.

## [0.30.0] - 2026-11-20

Rules an agent cannot slip past, tokens named by role, and status colours that never blend with the brand.

### Added
- **semi-lint: 15 rules for re-created UI and escape hatches** (ratchet: existing apps keep today's count in the baseline, new code may not add any):
  - Re-creating instead of composing: `raw-control` (`<button>`, `<input>`, `<textarea>`, `<table>`), `foreign-ui` (lucide-react, react-icons, Radix, MUI, Headless UI, Heroicons, Chakra, antd, Mantine, Tabler, react-bootstrap, HeroUI, shadcn `components/ui` copies), `local-primitive` (an app's own `Card`, `Badge`, `Tooltip`…), `custom-overlay`, `custom-spinner`.
  - Escape hatches: `arbitrary-value` (`p-[13px]`, `z-[9999]`, `bg-panel/[0.05]`, `bg-[var(--semi-…)]`), `tw-shadow`, `text-case` (`uppercase`), `leading-override`, `inline-style-value` (colours, type, radii in `style={{}}`), `css-raw-value` (colour literals, `border-radius`, `font-size` in `.css`).
  - Keyboard and icons: `click-target` (`<div onClick>` without a role), `focus-hidden` (`outline-none` with no focus style), `emoji-icon`.
  - Each rule has allowances found on Semi itself (safe-area `env()`, viewport units, layout widths, popover lists, Semi constants on native header buttons, a text field's caret). `lint/test/invented-ui.test.mjs` checks that every invented-UI snippet of the corpus is caught and that the correct way to write each is not flagged. Against the 34-case red team of the audit, semi-lint now catches 32 (it caught 6); the two left are by decision (`opacity-*` as muted text cannot be told from disabled; a hue tint is allowed for categories, so a status written as one is a message, not a rule).
- **`semi-lint --ci`**: also fails when `semi-lint-baseline.json`, a `skip` or a disabled rule grew against the base branch (`SEMI_LINT_BASE`, default `origin/main`), except in a change that upgrades @semi/ui.
- **The gate outside Claude Code**: `/semi-new-app` and `/semi-check` put `semi-lint` in the app's `lint` script and add `.github/workflows/semi.yml` (`semi-lint --ci` + `tsc` on every push and pull request). `/semi-check` reports an app without them (`semi-gate`).
- **Brand kits: status colours turned away from the primary.** When the primary sits within 30° of a status hue, the generator turns that status (danger / warning up to 12°, success / info up to 20°), keeping lightness and chroma; `brand.css` overrides `--semi-<status>-fg|bg|border|solid` and BRAND.md notes the turn. `/semi-brand update` reports it as a minor change.

### Changed
- **`semi-lint --update-baseline` only lowers the baseline**: new hits are refused and listed. `--accept-new` records them (after a Semi upgrade: `/semi-sync` runs it; otherwise only with the user's OK). The first baseline (adopting Semi) still records everything.
- **The edit hook** lints `.css` files too, and flags any edit of `semi-lint.json` or the baseline back to the agent.
- **Agent rules** (`AGENTS.md` block): no more "baselined workaround"; lint is never silenced, a skip needs the user's OK and a reason.
- A chromatic focus or state ring (`ring-blue-500`, `outline-sky-400`) is flagged as `accent-state-token` (use `ring-focus`, `border-accent-line`). `card-padding` also covers plain `rounded-card` boxes; `all-caps-label` ignores acronyms (HTTP, JSON…); clearer `narrow-container` and `no-solid-pastel-surfaces` messages.

### Fixed
- **`<Card onClick>`** was a mouse-only `div`: it is a button for keyboards and screen readers (`role="button"`, tab order, Enter / Space, `FOCUS_RING`; `active` becomes `aria-pressed`).
- Backdrops and click-forwarding wrappers in `AppShell`, `Chat`, `confirmDialog` and `InputOTP` are `role="presentation"`; chart axis labels use `fill-muted`.
- Docs site: Foundations icon tiles are `<Card onClick>`, the JSX copy box a `Button`; the style switcher is a `ToggleGroup`; the brand preview close button a `Button`.

### Migration
- **Token renames** (release migration `0.30.0-role-token-names`, run by `/semi-sync`): `text-kpi` → `text-figure`, `z-keypad` → `z-sheet`, in classes and CSS variables. The old names stay as deprecated aliases until 1.0.
- **New lint rules**: `/semi-sync` records what they find in existing code as baseline debt (`--update-baseline --accept-new`); fix it over time, the baseline only shrinks. Apps that add a skip or grow the baseline afterwards fail `semi-lint --ci`.
- **Scripts calling `semi-lint --update-baseline` to accept new hits** now need `--accept-new`.
- **Brand kits** whose primary is close to a status colour get a slightly turned status colour after `/semi-brand update` (minor).

## [0.29.4] - 2026-11-20

### Fixed
- **`ChatList`**: scrolling up while an answer streams no longer gets pulled back down when a stream update lands before the scroll event (the list now notices it was moved off the bottom). This also made the docs test for it flaky in CI.
- **`semi-brand storybook`** printed `…/brand.html#brand=…`, a page of the old Storybook that is gone (404); it prints `…/brand/#brand=…` (every docs page reads `#brand=`).

### Changed (docs site)
- The Pages workflow builds the site **once, with the Pages path**, and runs the browser checks on that build (`serve-static.mjs` serves requests under `NEXT_PUBLIC_BASE_PATH`), so the tested build is the deployed one. One `next build` less per deploy.
- After deploying, it **smoke-checks the live site**: `components.json` answers with this version, a doc page and its stylesheet load (cache-busted).
- It also runs on **every release**: a merge to main shows "@semi/ui vX · main" in the menu footer until the tagged release is published and redeployed without the label, so the live docs say whether they match what apps install.
- README: "Docs deploy" status badge and latest release badge.
- **Docs pages follow Semi's own rules**:
  - Foundations is rebuilt on Semi components: `Input` for search, `CustomSelect` for the group, `ToggleGroup` for the tile colour, `Badge`, `Alert` for do / don't, `EmptyState`, and `toast` for "copied". Icon tiles and the JSX box were `<div onClick>`, so a keyboard could not reach them; they are buttons with `FOCUS_RING` and `aria-pressed`.
  - Removed: physical colours (`bg-emerald-500/20`, `bg-red-500/10`, `ring-white/50`), meaningless `bg-panel/[0.05]` fills, ALL CAPS labels, decorative coloured dots, a pulsing "copied" chip, and English / Vietnamese mixed headings.
  - Menu footer: a neutral `Badge` for the icon count instead of a green status chip.
  - Home: neutral card icons, focus ring on the agent file links, inline code no longer styled like links.
  - `leading-*` overrides dropped (sizes carry their line height); component index cards use `p-card`.
- **Menu**: component items have no icon, only their group heading does (the same icon on every item said nothing). The rail shows the short name instead.
- Foundations lists `border-control-line` (input edges) next to `border-line` (cards, tables).

## [0.29.3] - 2026-11-20

### Fixed
- **Brand kit install** (0.29.2 regression): the fresh `npm install` keeps `--install-links`, so a local @semi/ui (`SEMI_UI_SOURCE`, the docs' sample brand book) is copied instead of symlinked; Turbopack could not resolve the symlink and the brand book build failed.

## [0.29.2] - 2026-11-20

### Fixed
- **`/semi-brand update` / `create` and the kit's `semi-update.yml`** write a fresh `package-lock.json` when they install @semi/ui. Installing on top of the old lock (on macOS) dropped the bundled deps of Tailwind's wasm32 binding (`@emnapi/*`), so `npm ci` failed in the kit's CI on Linux (seen on hoanghuynh296/semi-brand after 2.2.0).

## [0.29.1] - 2026-11-20

### Fixed
- **Kit workflow `brand-pages.yml`**: pull-request checks had the same concurrency group as the Pages deploy, so a pull request and a push to main cancelled each other. Pull requests now get their own group (`/semi-brand update` rewrites the workflow).

## [0.29.0] - 2026-11-20

The WCAG 2.2 AA audit (major and minor issues), and brand kits that check more and update themselves.

### Brand kits (`semi-brand`, `/semi-brand`)
- **More checks in the report**: input edges (`control-line`) ≥ 3:1 in every allowed style and theme (the generator darkens `text-muted` a little when the brand's tinted neutrals would miss it), and Semi's status text (`danger-fg`, `success-fg`, `warning-fg`, `info-fg`) ≥ 4.5:1 on the brand's surfaces. A primary close to the error / success colour now says by how much (hue difference and ΔE).
- **`color.buttonText`** (`auto` · `white` · `dark`, `set buttonText=white`): force the text colour on the main button; the generator then takes the nearest shade that reads with it (an orange brand gets white text on a deeper orange instead of dark text).
- **No logo** is a warning, and `package.json` exports `./dist/logo/*` only when the kit has a logo (`/semi-brand update` removes a dangling export).
- **`semi-brand check` ignores the `@semi/ui` version stamp**: a newer Semi that generates the same colours no longer makes the kit stale.
- **Kit workflows** (added by `/semi-brand update`): `brand-pages.yml` also checks every pull request (Pages only from main); new `semi-update.yml` rebuilds the kit with the newest @semi/ui every Monday and opens a pull request only when the generated kit changes. It needs "Allow GitHub Actions to create and approve pull requests" in the kit repo's settings.
- `/semi-brand update` says that its changes come from Semi, for a CHANGELOG "Từ Semi" section apart from the brand's own changes.

### Added
- **Token `control-line`** (`border-control-line`, `hover:border-control-line-hover`): the edge of an input you type in or tick, ≥ 3:1 on every surface in every style (WCAG 1.4.11). `border-line` stays for cards, tables and frames.
- **`SEGMENT_ON`** (`@semi/ui/styles`): the chosen segment of a segmented control, the tonal fill plus an inset `control-line` ring.

### Fixed
- **`warning-fg` in the light theme** is `amber-800` (amber-700 was 4.35:1 on Soft and 4.40:1 on Sharp fields).
- **Inputs, select field, combobox, `InputGroup`, `InputOTP`, chat composer, `SearchInput`, `Checkbox`, `RadioGroup`**: their edge was 1.2–1.9:1 against the page (the 8–20% `line` tokens); it now uses `control-line`.
- **Invalid `Input`, `Textarea`, select field, combobox, `InputOTP`, `DatePicker`**: the error edge was the faint `danger-border` (about 1.5:1); it is `border-danger-fg` now. An invalid select field shows it too (it had none).
- **Focus in forced colours** (Windows high contrast): ring focus (box-shadow) vanished and nothing replaced it; `base.css` now draws a system-colour outline on `:focus-visible`, in any app that imports it.
- **`DatePicker`** trigger, **`CustomSelect`** `toolbar` / `inline` triggers and the **`Tabs`** panel showed no keyboard focus; they show the focus ring.
- **`CustomSelect`**: with `aria-label`, the button is named by the label followed by the value it shows ("Sắp xếp: Mới nhất"; a label that already holds the value is kept as is), so speech users can say what they see (WCAG 2.5.3; the label used to replace the value).
- **`Pills`, `Toggle`, pill `Tabs`, theme / style switcher**: the chosen segment was told apart only by a 1.1:1 fill (and a 2.6:1 text colour in dark); it now has an inset ring (`SEGMENT_ON`).

### Changed
- **Font sizes in rem**: `tokens.css` emits the type scale in rem (14px → 0.875rem; `tokens.json` stays in px), so text follows the browser's default font size (WCAG 1.4.4). At the default 16px nothing moves.
- **Focused inputs** (`FIELD_INPUT`, `FIELD_TEXTAREA`, select field, combobox, `InputGroup`, composer, `SearchInput`) add a 1px focus ring to the focus border: a 2px indicator like `FOCUS_RING`. `SearchInput` showed only a faint border on focus.

### Added (minor fixes)
- **`ToastHost` `label`**: names the notification region when a page section has the same name.
- **`Breadcrumb` `aria-label`**: for a page with two trails.

### Fixed (minor)
- **`Terminal`**: the output is a named `region` (an `aria-label` on a bare `<pre>` was not announced).
- **Docs**: example titles are h2, so a preview holding a page h1 no longer breaks the heading order.

### Migration
- Tests that find a `CustomSelect` by its exact `aria-label` (`getByRole("button", { name: "Sắp xếp", exact: true })`) now see `: <value>` after the label: match the start or drop `exact`.

## [0.28.1] - 2026-11-20

The medium-severity accessibility issues of the audit.

### Fixed
- **`Slider`**: two range thumbs on the same value can be dragged apart in either direction (the press picks the side the pointer is on, or the way the drag goes); a cancelled touch or a lost pointer capture ends the drag (no leaked listeners); each range thumb has its own name ("Khoảng giá từ" / "Khoảng giá đến", locale `rangeLow` / `rangeHigh`).
- **`Tabs`**: when `value` matches no enabled tab, the first enabled tab is in the tab order (the tab list was unreachable by keyboard); ids and focus lookups use the position, so keys with spaces or quotes work.
- **`Switch`**: `className` applies when the switch has no label or description.
- **`Tooltip`**: the pointer can move onto the tooltip without it closing (WCAG 1.4.13 hoverable; it was `pointer-events-none`).
- **`ContextMenu`**: the focusable area is a named group (`aria-label` = the menu's label, `aria-keyshortcuts="Shift+F10"`) instead of an unnamed tab stop.
- **`Menubar`**: closing no longer moves focus inside a state updater (ran twice under StrictMode).
- **`NavigationMenu`**: the open panel closes when focus leaves the nav; the phone menu button has `aria-expanded` / `aria-haspopup`.
- **`Carousel`**: dots and the last page follow the one slide shown on phones (all slides reachable); arrow keys move slides only when the track itself has focus (no longer hijacked in a field inside a slide); slides off screen are `inert`.
- **`Modal`, `NumPadPopup`**: the backdrop closes only on a click that starts and ends on it, not after a drag from inside the panel (new `useBackdropClose` in `a11y.ts`, internal).
- **Scroll lock** (`useScrollLock`): the scrollbar's width is added as body padding, so the page does not shift when a dialog opens.
- **`Toast`**: `role="alert"` / `role="status"` cards were nested in a polite live region (read twice or not at all, depending on the screen reader). The stack is now a labelled region ("Thông báo", locale `notifications`) holding two sibling live regions, danger toasts assertive and the rest polite; the cards carry no live role. Danger toasts sit above the others.
- **`DatePicker`**: the calendar opens in a portal (no longer clipped by a scrolling panel or a modal) and closes when focus leaves it; it reads `Field` (id, label + date as its name, `aria-describedby`, invalid) and takes `disabled` and `id`.

### Added
- Browser test for the above (modal drag-out, hoverable tooltip, toast announcer, inert slides, equal slider thumbs).

### Migration
- No code migration. A test that found a toast with `getByRole("alert")` / `getByRole("status")` should find it by text or inside `getByRole("region", { name: "Thông báo" })`.

## [0.28.0] - 2026-11-20

Roomier, readable defaults: agents kept building cramped panels (cards with `p-2`, sentences in 12px, text against the edges). The causes were in Semi itself: a 13px body size with most examples in 12px, sizes without a line height, padding left to the call site with no rule, and spacing as bare numbers. This release fixes those and the high-severity accessibility issues of the audit.

### Changed
- **Body text is 14px** (`text-ui` 13 → 14px, `text-ui-lg` 14 → 15px) at regular and airy density; `data-density="compact"` keeps 13 / 14px. `text-label` (12px) is now documented for short marks only (field labels, buttons, times, counts); running text, table cells and list rows are `text-ui` (`docs/DESIGN_SYSTEM.md` §1, `plugin/rules/AGENTS.md`).
- **Every type size carries its line height** (`--text-*--line-height`: 1.5 for 11–16px, 1.25 for 18px and up), so `text-ui` no longer inherits a `leading-tight` from a title around it; `leading-*` still overrides.
- **`<Card>` pads itself**: new `padding` prop, `"card"` (`p-card`, default) · `"panel"` (`p-card sm:p-panel`) · `"none"`. A padding class in `className` (`p-*`, `px-*`, `py-*`) replaces it, so existing `<Card className="p-4">` keeps its padding.
- `HERO` is `p-card sm:p-panel`, `KpiCard` uses `p-card` (featured `sm:p-panel`), `PageSkeleton` cards `p-card gap-stack`; examples use the Card default.
- `lint/codemod.mjs` maps `text-[14px]` to `text-ui` (was `text-ui-lg`).

### Added
- **Semantic spacing tokens** (`tokens.json` "space", multiples of the density unit): `p-card` 16px · `p-panel` 24px · `gap-stack` 12px · `gap-group` 16px · `gap-section` 24px at regular density (90% compact, 115% airy, also on a `data-density` wrapper). Any spacing utility works (`px-card`, `space-y-stack`).
- **`card-padding`** lint rule (ratchet): a `<Card>`, `CARD` or `CARD_HOVER` with `p-0.5` … `p-2.5`. `p-0` / `padding="none"` (media to the edge) and rows inside a card are not flagged.
- `examples/modal/layers` (a select and a popover inside a modal); browser tests for Escape / Tab with layers in a Modal and for Calendar `min`.

### Security
- Dev dependency `next` 16.4.3 → 16.4.6 (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, moderate; `use cache` only, which Semi does not use). `@semi/ui` keeps its `next >=16` peer range.

### Fixed
- **Escape and Tab inside dialogs**: the focus trap of `Modal`, `Drawer`, `CommandDialog`, `confirmDialog`, `TaskHost` and `NumPadPopup` caught Escape in the capture phase and stopped it, so Escape in an open `CustomSelect`, `CustomCombobox`, `Popover`, `HoverCard`, `Menu`, `DatePicker`, `Tooltip`, `NavigationMenu` or `SearchInput` inside a dialog closed the whole dialog (and `CommandDialog` could not clear its query). The trap now listens in the bubble phase and skips a key a layer already handled (`preventDefault()` / `stopPropagation()`): the first Escape closes the layer, the next the dialog. Tab inside a layer portaled to `body` (Popover, Menu, select list) was pulled back into the dialog; the trap now leaves such layers alone (they carry `data-semi-floating`) and sends focus that leaves the dialog anywhere else back to the last focused element in it. Tab is still trapped in the capture phase, so a widget that stops its own key events cannot let focus out. `ChatPanel` handles Escape on its own panel in both placements (over a modal its portal wrapper stops key events from reaching the modal).
- **Triggers keep their own props**: `Popover`, `HoverCard`, `Tooltip` and `Menu` cloned the trigger with their own `ref`, `onClick`, `onFocus`, `onBlur`, `onKeyDown`…, silently dropping the app's. They now compose: the trigger's ref is set too, its handler runs first and `preventDefault()` there skips ours, `aria-describedby` ids are joined.
- **`Calendar` / `DatePicker` hydration and min / max**: "today" and the initial month came from `new Date()` during render, so a server in another time zone could render a different day or month than the browser (hydration mismatch). Today is now read on the client only (`useSyncExternalStore`); a calendar without a value renders its month after hydration. Arrow keys, PageUp / PageDown and the month buttons could move focus onto a disabled day outside `min` / `max`, losing keyboard focus; the focused day is now kept inside the range and a month button with no selectable day is disabled. A `value` changed from outside now shows its month.
- **`CustomSelect`**: the highlighted option is exposed with `aria-activedescendant` (options have ids, are out of the tab order), Home / End move to the first / last enabled option, typing jumps to a matching option (and picks it while closed, like a native select), and Tab closes the list.
- **`CustomCombobox`**: the list closes when focus leaves the input, renders in a portal with fixed positioning (no longer clipped by a scrolling panel or a modal), and `aria-controls` is set only while the list exists.
- **`Toast`**: auto-dismiss also pauses while keyboard focus is inside the toast, not only on hover (WCAG 2.2.1: keyboard users can reach the action).
- **`Pagination`**: page buttons' accessible name comes from the locale (`pageN`, vi "Trang 3" / en "Page 3") instead of hard-coded Vietnamese.

### Migration
- No code migration. Body text grows 1px (13 → 14px) and text gets a paired line height, so check dense screens (tables, toolbars, sidebars with fixed widths). A dense tool keeps 13px with `data-density="compact"` (also 10% tighter spacing; set it in `semi-lint.json` `"density"` and on `<html>`).
- `<Card>` without a padding class now has `p-card`: a card with an edge-to-edge image or table needs `padding="none"`.
- Replace `p-4` / `gap-3` / `gap-4` / `gap-5` on cards and sections with `p-card` / `gap-stack` / `gap-group` / `gap-section` when you touch them; `card-padding` flags only cards tighter than `p-card`.


## [0.27.0] - 2026-11-18

### Added
- **`QRCode`** (#37): a scannable QR code as one SVG (`value`, `size` default 200 / min 120, `errorCorrection` default `"M"`, required `label` as the accessible name, `caption` with tabular numbers, `copyValue` = copy button (`true` copies `value`, a string copies that), `onError`, and a `print` variant without frame or button: pure black on white with `shape-rendering="crispEdges"`). A value too long for the level does not throw: the box shows a message (locale `qrFailed`) and `onError` gets the error. Modules are always black on white with a 4-module quiet zone in both themes, a documented exception inside the component (scanners need dark-on-light; `src/QRCode.tsx` is skipped for `inline-svg-path` (the modules are one `<path>`) and `no-literal-palette` (print variant `bg-white text-black`) in `semi-lint.json`, each with its reason, semi-lint stays clean). No `logo` prop in v1 (a centre mark covers modules and forces level H). Copy says "copied" only when the browser accepted it (no clipboard API on plain http). Doc `examples/qr-code/` (VietQR payment, receipt, the four levels, UTF-8 text, too long). `test:ui` (`tests/qr-code.spec.ts`) decodes the rendered SVG back to a VietQR EMVCo payload at every level with `jsqr`, in both themes, print, too long and copy.
  - **Encoder: `uqr` 0.1.3**, pinned exact, the package's only runtime dependency. Chosen over `qrcode-generator`: MIT, zero dependencies, ESM with types, no network or DOM, tree-shakable, byte / alphanumeric / numeric modes picked automatically, all four EC levels, and it returns the module matrix so the component draws its own SVG (one path of horizontal runs). Supply-chain check of 0.1.3 (published 2026-04, 2.5 years after 0.1.2): same publisher (antfu, maintainer of the unjs repo) as earlier versions, no install scripts, the shipped `dist` has no imports, network or `eval`, and 0.1.2 → 0.1.3 is JSDoc / types / SVG renderer changes in the tagged `unjs/uqr` source (the build was not re-run to compare bytes). Test decoder `jsqr` (dev dependency only).

### Fixed
- **`/semi-sync` never downgrades `@semi/ui`; a brand `semi` range allows later 0.x minors** (#32): a brand kit declaring `^0.24.0` (a caret pins the minor in 0.x) made `/semi-sync` move an app on 0.26.0 back to 0.24.x. `update.mjs` now keeps the installed version when the brand's range resolves below it, and warns with the brand range and the fix (`/semi-brand update`, release, `/semi-sync` again). `semi-brand` create / update write `">=X.Y.0 <1.0.0"` ("this minor or later, below the next major"); `satisfies` / `resolveTargetSpec` accept `>=X.Y[.Z] <A.B[.C]` next to `^`, `~` and exact versions, and `brand.json` validation accepts it. A new major is still capped. Existing `^0.x` kits keep working (they just cap, and never downgrade). `docs/BRANDS.md` describes the form. Migration note: a brand repo should run `/semi-brand update` once to switch to the new range.

### Migration
- No code migration. Brand kits may now declare the `semi` range as `">=X.Y.0 <1.0.0"` (any later 0.x minor), and `semi-brand` writes that form. Existing `^0.x` ranges keep working (they cap, and never downgrade); run `/semi-brand update` once in a brand repo to switch to the new range.
- New dependency: `uqr` (0.1.3, exact) comes with `@semi/ui` for `QRCode`; no action needed.

## [0.26.1] - 2026-11-18

### Fixed
- **`FileDrop` names its hidden file input** (#33): the input had no accessible name, so `getByLabel(<field label>)` in a test reached only the button and `setInputFiles` failed (apps patched `aria-label` onto the input from outside). The input is now named like the button (`aria-labelledby` the button, which carries the `Field` label or the title), and FileDrop takes an `aria-label` prop that names both and wins. No behaviour change for keyboard or screen readers: the input stays hidden, the button the only control. `Field` now gives its label element an id (`labelId` in `useField()`). Doc `examples/file-drop/` shows the test locator (`getByLabel(label).and(locator('input[type=file]'))`).
- **`/semi-sync` in pnpm / yarn workspaces** (#31): `detectPkgManager` only looked for a lockfile in the app folder, so an app in a workspace (lockfile at the root, `workspace:*` dependencies) got `npm install`, which failed with `EUNSUPPORTEDPROTOCOL` and changed nothing. It now walks up to the workspace root (stops at the git root); `packageManager` in a `package.json` wins, then `pnpm-lock.yaml` / `pnpm-workspace.yaml` / `yarn.lock` / `package-lock.json`. Installs run in the app folder with the manager's own syntax (`pnpm add`, `yarn add`, `npm install --install-links`). When an install fails, `update.mjs` names the command and where to run it by hand, leaves `package.json` as it was and still writes the AGENTS.md rules block; changelog, migrations and `tsc` wait for the next run.

## [0.26.0] - 2026-11-18

### Added
- **`FileDrop`** (#22): file picker + dropzone with a row per file (name, size, `Progress` while uploading, done check, error + Retry, Remove). Controlled `items`; accepted files go to `onAdd`, files failing `accept` / `maxSize` to `onReject` (the app decides how to show them). Works inside `Field` (id, `aria-describedby`, invalid), built-in strings from `SemiLocaleProvider` (`fileDropTitle`, `fileUploading`, `fileDone`, `fileFailed`, `fileRetry`, `fileRemove`, `filesAdded`, `filesRejected`, `fileUploadFailed`; vi + en), polite live region for added / rejected / failed files. `onReject` reasons: `type`, `size`, `directory` (dropped folder), `duplicate` (same name + size as an item or earlier in the batch), `multiple` (extra files while `multiple` is off). Drag handlers sit on a wrapper, so a drop on a disabled FileDrop is cancelled instead of opening the file. Also exports `matchesAccept`, `formatFileSize`, `classifyFiles`. No new tokens. Doc `examples/file-drop/`.

### Fixed
- **CI** (#28): `.github/workflows/check.yml` was invalid YAML since 0.19.0 (an unquoted `: ` in a step name), so the `Check` workflow failed at 0 s and PRs got no checks. The name is quoted, and `npm run check:workflows` (`scripts/check-workflows.mjs`, part of `npm run check`) now parses every workflow file.

## [0.25.0] - 2026-11-16

### Added
- **`BootLoader`** (`Skeleton.tsx`, #24): the boot / session gate before the app knows its layout, once in the root or route-group layout. A full-viewport `bg-app` with a centred `Spinner` (`text-muted`), no visible text (`label` for screen readers, locale `booting`), shown after `delay` (300 ms) and stopped under reduced motion. It is the only centred spinner (§13b). Prefer a server-side session check, which needs no gate.
- **Shell lint rules** (#23, #24), ratchet (existing hits go into the baseline with `--update-baseline`):
  - `app-shell-in-page`: a `page.tsx` that renders `AppShell` or imports a module that does (relative and `@/` imports).
  - `shell-gate`: an early `return <PageSkeleton | Skeleton… | Loading` in a file that renders `AppShell`.
  - `shell-nav-href`: `AppShell onSelect` whose handler calls `router.push` / `router.replace`.
  - `boot-loader-place`: `BootLoader` in a page, a `loading.tsx` or inside `<AppShell>` content.
- App shell doc examples `boot-gate` (session gate in the layout) and `loading` (route `loading.tsx` inside the shell).

### Changed
- **`AppShell` / `MobileTabBar`**: items (and sub-items, the logo link and the phone menu sheet) with `href` render `next/link` even when `onSelect` is set; `onSelect` then fires as a click notification. Before, any `onSelect` turned every item into a button. Apps that `router.push` the same href in `onSelect` keep working (a no-op second navigation); remove that call and let the link route.

### Migration
- No code migration. Run `npx semi-lint`: if the new rules report hits, either fix them (move `AppShell` into `app/(app)/layout.tsx`, add a `loading.tsx`, use `BootLoader` for the session gate, put `href` on page items) or run `npx semi-lint --update-baseline` to record them as debt.

## [0.24.0] - 2026-11-14

### Added
- **Icons on sidebar sub-items**: `ShellNavChild.icon` (optional, grey `w-3.5 h-3.5`, same for all sub-items of a parent). The sub-menu example uses them.
- **Icons `mail` and `inbox`** (197 icons): the email area / mailbox menu item, and the inbox folder; catalog entries, `docs/ICONS.md` rows.

### Changed
- **`icon-alias`**: `mail` is a real icon now, no longer an alias of `send`. `email` and `envelope` point to `mail`, `incoming` to `inbox`; `message` still points to `send`. Code that used `<Icon name="send" />` for an email *area* may switch to `mail`; nothing breaks.

## [0.23.0] - 2026-11-14

### Added
- **Title on the toolbar row (`SubpageToolbar` `title`)**: the page title (a string becomes the `h1` in `PageTitle` type; a `PageTabsTitle` works too) shares the sticky row with the filters and actions, and the page drops its `PageTitle`. Narrow screens wrap filters and actions below the title. The two-row layout (`PageTitle` + `SubpageToolbar`) is unchanged and stays the default. Doc example `examples/subpage-toolbar/title-row.tsx`.

## [0.22.0] - 2026-11-14

### Added
- **Sidebar sub-menus (`AppShell`)**: `ShellNavItem.children` (`ShellNavChild`: `id`, `label`, `href`), one level. Closed by default; the sub-items open under their parent while the parent or one of them is `activeId`, and close when another item is chosen. Text only (no icon, dot or count), indented on a `border-divider` guide; the parent shows a chevron, `aria-expanded`, and stays `text-contrast` while a sub-item is active. `MobileTabBar` and the phone menu sheet highlight the parent of an active sub-item.
- **`useAppShell()`**: `{ submenuVisible }`, false in the `w-14` rail, below `lg` and on phones, where sub-items are not shown; pages use it to show their own picker. Doc example `examples/app-shell/submenu.tsx`.

## [0.21.2] - 2026-11-07

### Added
- **Sidebar menu item icons in desktop mode (`AppShell`)**:
  - Sidebar navigation items now render their configured `icon` alongside the label in desktop expanded mode (`lg:w-52`), with clean `gap-2.5` alignment and consistent theme coloring.
  - In collapsed rail mode (`w-14` / `md`), the icon is rendered centered in the tab button (with fallback to short label initials if an item does not specify an icon).
  - Shimmer loading state in `AppShell` now includes the icon placeholder shape matching the rendered items.

## [0.21.1] - 2026-11-05

### Added
- **Semi Calibrated Brand Color Styling & Monochrome Override (`Icon`, `IconTile`)**:
  - Added `BRAND_PATHS` and `BRAND_TONES` in `src/Icon.tsx` for all 21 Vietnamese brand/platform icons, rendering signature multi-path / dual-color stroke paths with Semi calibrated tone tokens (`text-tone-orange`, `text-tone-pink`, `text-tone-sky`, `text-tone-amber`, `text-tone-indigo`, `text-tone-cyan`, `text-tone-teal`, `text-tone-emerald`, `text-tone-blue`, `text-tone-rose`, and `text-contrast`).
  - Seamlessly respects dark and light themes without garish neon hex colors or glow shadows, fully meeting WCAG AA contrast standards.
  - Automatic monochrome override: passing explicit `text-*` classes (e.g. `<Icon name="shopee" className="text-muted" />`) renders single-path monochrome SVG.
  - Automatic tone resolution in `<IconTile name="shopee" />` without needing manual `tone="orange"` prop.
  - Expanded `TILE_TONES`, `TONE_TEXT`, and `TONE_DOT` across all 12 Semi tone families.
  - Updated Foundations Storybook showcase to render brand-calibrated tones in the icon catalogue grid and inspector.

## [0.21.0] - 2026-11-05

### Added
- **Vietnam E-Commerce Platforms & Major Brands Icon Pack (`@semi/ui`)**: Added 21 new Lucide-standard 24×24 stroke icons expanding the system to 195 icons total:
  - **Sàn Thương mại điện tử (E-Commerce Marketplaces):** `shopee` (Shopee / Shopee Mall / ShopeePay), `lazada` (Lazada / LazMall), `tiki` (Tiki / TikiNOW / Tiki Trading), `sendo` (Sendo / SenMall / Sendo Farm), `tiktok` (TikTok Shop / TikTok), `chotot` (Chợ Tốt / Sàn rao vặt TMĐT).
  - **Ví điện tử & Cổng thanh toán (Fintech & Payments):** `momo` (Ví điện tử MoMo), `zalopay` (Ví điện tử ZaloPay), `vnpay` (Cổng thanh toán & VNPAY-QR quốc dân), `viettelMoney` (Viettel Money / ViettelPay).
  - **Giao vận & Logistics (Delivery & Couriers):** `ghtk` (Giao Hàng Tiết Kiệm), `ghn` (Giao Hàng Nhanh - GHN Express), `viettelPost` (Bưu chính Viettel Post), `vnpost` (Bưu điện Việt Nam / Vietnam Post), `grab` (Grab / GrabExpress / GrabFood / GrabMart), `be` (Be Group / beDelivery / beFood).
  - **Tập đoàn & Thương hiệu lớn (Major Brands & Tech):** `zalo` (Ứng dụng Zalo / Zalo OA), `fpt` (Tập đoàn công nghệ FPT), `viettel` (Tập đoàn Viễn thông Viettel), `vinfast` (VinFast xe điện & Tập đoàn Vingroup), `tgdd` (Chuỗi bán lẻ Thế Giới Di Động / MWG / Điện Máy Xanh).
- **Brand Domain & Registry (`brand`):**
  - Added `"brand"` domain to `IconDomain` and `"brand"` category to `IconMeta`.
  - Registered full semantic metadata, usage guidelines, and search keywords for all 21 icons in `src/iconCatalog.ts`.
  - Added `"Brands & TMĐT VN"` filter tab in `app/foundations/page.tsx` for easy visual discovery.
- **Aliases & `semi-lint` Enforcement:**
  - Added 40+ canonical aliases to `ICON_ALIASES` (`shopee_mall`, `momo_pay`, `vnpay_qr`, `vtpost`, `tikivn`, `lazmall`, `giao_hang_tiet_kiem`, `thegioididong`, `dienmayxanh`, etc.).
  - Added `icon-alias` HARD check in `semi-lint` preventing direct use of platform aliases.
  - Added unit test in `lint/test/semi-lint.test.mjs`.

## [0.20.0] - 2026-11-02

Ecosystem proposals from the 3D Noobs Studio adoption (#10, #15–#19).

### Added
- **`TaskHost` + `startTask()`** (#19): one blocking overlay for a job the user must wait for (upload, import, firmware update, payment step): label, current step, progress (0–100 or indeterminate), elapsed time, optional Cancel / Escape (`onCancel`). `task.update()`, `task.done()`, `task.fail(title)` (closes and shows a danger toast). One task at a time: a new one replaces the old, whose handle then does nothing. An `alertdialog` with `aria-busy`, focus trapped. Mount `<TaskHost />` beside `<ToastHost />` / `<ConfirmHost />`; `/semi-new-app` and the `/semi-check` layout snippet now do. Doc: `examples/task-host/`.
- **`aria-label` / `aria-labelledby` on `Switch` and `Checkbox`** (#17) for controls whose label is elsewhere (a card title, a table row); `label` wins; in development a control without any name logs a warning. **On touch screens both get a 44 × 44 px hit area** (`any-pointer-coarse:` pseudo-element), the visible size and layout unchanged. `DataTable` row boxes use `aria-label`.
- `Progress` takes `aria-label` when the bar has no string `label`.
- **Icons** (#18): `redo`, `eraser`, `viewReset` (reset the camera / view; not "fit to selection", that is `focus`), `flipHorizontal` (mirror / swap sides), with catalog entries and aliases (`repeat_action`, `erase`, `clear_paint`, `view_reset`, `iso`, `home_view`, `flip`, `mirror`, `swap_side`, `flip_side`, `flipSide`), which `icon-alias` flags.
- **`primary-fill` lint rule** (ratchet, #15): solid `bg-primary-<n>` / `border-primary-<n>` in any variant. The brand colour sits on one step of the scale, so `bg-primary-500` turns pale or off-brand with a brand kit: fills use `bg-accent hover:bg-accent-hover text-on-accent`, borders `border-accent-line` / `border-focus`; `primary-*` stays for charts and illustrations (`skip` those files). The codemod rewrites `bg-primary-400…600` → `bg-accent` (hover → `bg-accent-hover`, `text-white` → `text-on-accent`) only when the class list has `text-white` / `text-on-accent`, and reports the rest.
- **`skip` with a reason** (#16): `"skip": { "literal-colour-value": { "lib/scenePalette.ts": "data colours: 3D scene" } }` for `literal-colour-value`, `inline-svg-path` and `no-literal-palette` (illustrations, data palettes, partner logos). A reason is required (semi-lint exits 2 otherwise); the array form still works. The `/semi-check` audit lists each file ("Minh hoạ / màu dữ liệu") and the codemod leaves files skipped for `no-literal-palette`.

### Changed
- **Dark surfaces separate more** (#10): `panel` `#202226`, `field` `#272a2f`, `raised` `#31343a`, `text-muted` `#9ba1aa`, `line` white 12%, `line-hover` white 20% (app → panel 1.17:1, was 1.06; `text-muted` 4.8:1 on raised). Soft and Sharp get the same panel / field / raised lightness on their own hues (so a brand fill keeps 3:1 against every page). Light theme unchanged. Brand kits get it with `/semi-brand update`.
- The docs no longer teach `bg-primary-500 text-white` (power toggle, running dot, progress bar): `bg-accent` + `text-on-accent`.

### Fixed
- Lint / audit false positives (#16): `loading-text` skips progress step labels (`label`, a `fraction` / `value` option) and text inside `role="status"` / `role="progressbar"`; `narrow-container` skips dialogs and drawers (`MODAL_PANEL`, `Modal`, `Drawer`, `role="dialog"`); `font-mono` is allowed on and inside `<code>`, `<pre>`, `CodeBlock`, `Terminal` and `textarea` / `contentEditable` editors. The audit's `duplicates` check skips a file that imports the `@semi/ui` component it is named like (and no longer skips one that only imports something else); `subpage-toolbar` only asks list / grid pages, not tool pages with `AppHeader` and a canvas.

### Migration
- Nothing to run. `primary-fill` is a new ratchet rule at 0 per file: run `/semi-check` (its codemod fixes the fills under white text), fix the rest by hand, or record the debt with `npx semi-lint --update-baseline`; chart / illustration files go under `skip`.
- Add `<TaskHost />` to the root layout to use `startTask()`. Brand kits: `/semi-brand update` for the new dark surfaces.

## [0.19.1] - 2026-11-02

`/semi-check` fixes from the first adoption of a large dark app.

### Fixed
- **The token codemod could delete source code** (#11). It deduplicated and re-joined every string it rewrote, so a "string" the tokenizer misread (code between two quotes in a big file) lost its repeated words, and real strings broke: `viewBox="0 0 24 24"` → `"0 24"`, SVG paths, `transition` values, UI text. Now a string changes only when every token is a Tailwind class, token for token (spacing, line breaks and order stay, nothing is deduplicated); `viewBox` / `d` / `points` / `style` values and tagged templates (`glsl`, `css`, `sql`, `/* glsl */`) are never touched. Before writing, a file is parsed with the app's own `typescript`; a result that no longer parses is not written. Skipped strings and refused files are listed. `tokens --dry-run` prints the counts and writes nothing.
- **A dark app was detected as light** (#12): `foundation` printed `defaultTheme="light"` and the codemod mapped greys for a light app. One detector (`detectTheme`) now reads what the page paints: `defaultTheme` / `data-theme` / `class="dark"` in the root layout, the `html` / `body` background and surface variables in the CSS (dark-mode blocks ignored), and only then the class count. When the signals disagree or are missing it says so and stops; `/semi-check` asks the user and passes `--theme dark|light` (both phases). In a dark app, solid `bg-white` / `bg-black` / `text-black` are reported for a person instead of turning into `bg-panel` / `bg-canvas`.
- **`foundation` reported undone steps as done** (#13). A failed install puts `package.json` back (with `@semi/ui` listed but not installed, the next run skipped the install and never created the lint baseline), prints what to do and stops with exit 1. `transpilePackages` is added to configs exported as a function (`const base: NextConfig = {…}` or its `return {…}`), a named variable or `defineConfig({…})`; a shape it cannot edit is in the final **Làm tay** list instead of a "done" line. `<html>` is found outside comments and strings (`data-style` went into a comment that mentioned `<html>`). `--verify` creates the baseline when it is missing.
- **The audit counted copies and other repositories** (#14): folders git ignores and nested repositories (their own `.git`) are left out with one "Bỏ qua …" line each; `--include <dir>` checks one on purpose.
- `semi-lint`: class rules no longer fire inside SVG / style values or tagged templates (`rounded` in a GLSL shader, part of #16).

### Migration
- Nothing to run. Apps that already ran the 0.19.0 codemod: check its diff for shortened `viewBox` / `d` / `transition` strings and collapsed lines (`git diff --stat` shows files that lost many lines).

## [0.19.0] - 2026-11-02

### Added
- **`brief.sample` in `brand.json`:** the product's main list, 2–5 real items, its main figure and a proof figure. The brand book's sample screens, the agent rules (`AGENTS.brand.md` "Sample content", `semi_brand brief`) and every new app's first screen use it instead of generic shop data; the build warns when a brief has no sample. `/semi-brand` drafts it from the brief.
- **`/semi-new-app --kind tool|app|store|landing`** (the "what kind of product" question): it now sets the first screen too, not only density. Tool / app: `AppShell` with the brand's logo, the main figure (`KpiCard featured`) and the sample items. Store / landing: a top bar, a hero with the tagline, the proof figure and the sample items. **`--theme light|dark|system`**: the default theme is the product's (tool / app follow the system, store / landing start light); it was always dark. Metadata comes from the brief.
- **`CLAUDE.md` with `@AGENTS.md`** in every app `/semi-new-app`, `/semi-check` (foundation) and `/semi-sync` touch: Claude Code reads `CLAUDE.md`, so the Semi and brand rules in `AGENTS.md` did not reach it. `/semi-check` reports a missing link (`agent-rules`, phase 1).
- **The brand book is checked in the browser:** `npm run build:brand-book` builds the sample kit `tests/fixtures/brand.json` from this checkout and `npm run test:ui` checks it (contrast AA in every allowed style and both themes, axe, nothing spilling at 320 / 375 / 768 / 1280px, the sample in the screens). CI runs it.
- `/semi-brand` looks at the brand book (375 and 1280px, both themes) before handing it over.

### Changed
- **The brand book is one dashboard:** the *Thương hiệu* and *Ứng dụng* pages moved from their own top-bar frame into the Semi docs shell the UI kit and component pages use (menu on the left, tab bar on phones with Thương hiệu, Ứng dụng, Kit, UI). Same URLs and content; theme and style switch at the foot of the menu. Kits get it with `/semi-brand update`.
- **The Semi rules block in an app's `AGENTS.md` is 4 KB instead of 15 KB:** the hard rules and how to ask the MCP tools; component lists and constants are left to `semi_search` / `semi_docs`, which answer from the installed version. `/semi-sync` refreshes it.
- Callouts and status surfaces in the docs and rules use the themed tokens (`bg-warning-bg border-warning-border text-warning-fg`), not `bg-amber-500/10` with a `text-amber-600 dark:text-amber-400` pair.
- The colour warning prints the real ratio ("màu gốc chỉ 2.94:1 với nền trang, cần 3:1") instead of "gần như trùng với nền trang".

### Fixed
- Brand book, Ứng dụng › Dashboard at 320px: the order rows no longer spill out of the card (code hidden, amount on one line, badge inside); KPI cards keep their own height.
- Brand book, Ứng dụng › landing page: the proof is a real figure on the brand tint, without the internal "Ví dụ: …" caption.
- Brand book, colours: the grid has as many columns as swatches; "Đổi màu" shows a recoloured name when the brand has no logo yet.
- `DonutChart`: arc coordinates are rounded, so the server and the browser render the same path (React reported a hydration mismatch on every page with a donut).
- `plugin/hooks.json` is kept identical to `plugin/hooks/hooks.json` by `npm run sync:vendor`.

### Removed
- The command aliases `/semi-init`, `/semi-audit`, `/semi-fix` and `/semi-update` (renamed in 0.16.0): use `/semi-new-app`, `/semi-check` and `/semi-sync`.

### Migration
- Nothing to run in apps. `/semi-sync` writes the shorter rules block and `CLAUDE.md`. Brand kits: `/semi-brand update`, then add `brief.sample` to `brand.json` (the build reminds you).

## [0.18.0] - 2026-11-02

First tagged release of the 0.17.0 work (0.17.0 was never tagged; the version files said 0.17.0 under the v0.18.0 tag, so the plugin kept showing 0.17.0).

### Added
- **Product density and type scale** (a product's choice, not the brand's: one brand has a dense dashboard and a roomy store): `data-density="compact|airy"` and `data-type-scale="contrast"` on `<html>` (or any wrapper), mirrored as `"density"` / `"typeScale"` in `semi-lint.json`. Density scales Tailwind's spacing unit, so every padding and gap follows; the contrast scale enlarges KPI figures and headings. `/semi-new-app` asks the kind of product and sets them (`--density`, `--type-scale`); `style.mjs` changes them later. The brand book's Ứng dụng tab shows each sample screen with its usual pick.
- **Style tokens read by every component:** `--spacing` (Tailwind's spacing unit, so the product's density scales every padding and gap), `font-title` (title and figure weight) and `font-figure` (the font of big numbers). Sharp now has bold titles and figures in its display font; Flat and Soft look as before.
- **`KpiCard featured`:** the screen's main number, larger and two columns wide.
- **Composition rules against the generic AI screen** (`DESIGN_SYSTEM.md` §19, QUICK_REF, the plugin rules, `semi-ui` and AGENTS.brand.md): one main block per screen, neutral icons, proof instead of three feature cards, icons only where they help, sample text from the brief, varied rhythm. `/semi-check` reviews key screens against them (phase 4b).
- **`decorative-icon-tones` lint rule** (ratchet): three or more `iconTone` colours in one file.

### Changed
- **`KpiCard` icons are neutral by default** (`iconTone` was `sky`): give a colour only when it means a status. The figure uses `font-figure font-title`. Pass `iconTone` explicitly to keep a coloured icon.
- `PageTitle` / `PageTabsTitle` use `font-title` (semibold unless the style says otherwise).
- The `dashboard` block, the KPI and sparkline examples and the brand book's sample screens lead with one featured number, without decorative icon colours; the brand book's landing page shows a big figure and a customer quote instead of three feature cards.
- **The `/semi-new-app` starter is the brand's first screen**, not a 3D-printer dashboard: a hero with the brand's tagline, product line and button text from the brand kit, and an empty state in its voice.
- `brand-override` also blocks `--brand-*`, `--spacing`, `--density-spacing`, `--font-figure` and `--font-weight-title` in an app with a brand kit.
- `brand.json` `density`, `typography` and `motif` (from a pre-release draft) are ignored with a warning.
- `ScrollArea` is focusable from the server HTML on (it measured only after hydration, so an early keyboard user or a11y check met a scrolling region without a tab stop).
- `DESIGN_SYSTEM.md` §2b now describes brand kits (it still told products to override `primary-*` in their CSS).

### Migration
- Nothing to run. Apps keep regular density and the even type scale until they set `data-density` / `data-type-scale`. Apps that relied on the old sky default of `KpiCard`'s icon pass `iconTone="sky"`.

## [0.16.0] - 2026-11-01

### Changed
- **The brand kit preview is a brand book**, not a copy of the docs site. Three tabs: *Thương hiệu* (cover with logo, name, tagline and personality on the brand colour; who the brand is for; logo on both backgrounds with clear space, the mark at 16–48px and what not to do: stretch, recolour, rotate, add effects, busy backgrounds; colours by role and the share of a screen each takes; type specimens; voice with do / don't and its texts on real components in light and dark; imagery), *Ứng dụng* (dashboard, phone app, landing page and email, light and dark, texts from the voice; the landing hero follows the accent use) and *UI kit* (scales, button and text shades with their distance from the brand colour, type scale, contrast table, downloads of `brand.css`, `brand.json` and the logos, and every component page in the Semi docs shell). The brand book pages have a top bar instead of the component sidebar.
- Without a logo version for dark backgrounds, the preview's top bar and sample screens show the mark (if any) next to the name on dark instead of a logo that may not read.

- **Four commands, one per place:** `/semi-brand` (brand repo), `/semi-new-app` (empty folder; was `/semi-init`, now asks the brand first and offers only its allowed styles), `/semi-check` (existing app: checks against the brand and Semi, writes `semi-check.md`, asks, then fixes phase by phase; merges `/semi-audit` and `/semi-fix`), `/semi-sync` (new brand kit or Semi release; was `/semi-update`). The old names stay one release as aliases that point to the new ones. The report file is `semi-check.md` (was `semi-audit.md`). README, plugin descriptions and docs now present Semi as a brand builder.
- **`/semi-style` is removed as a command.** Style is a brand decision (`/semi-brand` sets the allowed styles), an app picks one at `/semi-init`, and a later switch is asked in words: the `semi-ui` skill carries the steps and the script moved to `skills/semi-init/scripts/style.mjs`. No app changes.
- **`semi-ui` runs on its own** whenever the agent builds UI in a Semi app (its description says so); docs and the plugin no longer list `/semi-ui` as a command to type. It now asks `semi_brand` before writing UI text or placing colour.

### Added
- `brief.tagline` in `brand.json` (one line, ≤ 90 characters; `set tagline=…`): on the cover, the landing page and in BRAND.md.
- `color.mix` in `dist/brand.json`: the rough share of a screen for neutrals, surfaces, the primary and the secondary colour, from the accent use (restrained 80 / 15 / 5 %, balanced 70 / 20 / 10, expressive 55 / 25 / 20). BRAND.md and AGENTS.brand.md state it.

## [0.15.0] - 2026-11-01

### Added
- **Accent state tokens:** `ring-focus` / `border-focus` (focus ring, focused field), `bg-accent-subtle` / `bg-accent-subtle-hover` (selected, active), `border-accent-line` (selected border). They follow `accent-fg`, so they reach 3:1 in both themes for every brand. Every component and class constant uses them (`FOCUS_RING`, `FIELD_INPUT`, `CARD_ACTIVE`, Pagination, Combobox, Calendar, Chat, AppShell …).
- **`accent-state-token` lint rule** (ratchet): `ring-primary-500/50`, `bg-primary-500/15`, `border-primary-500/30` and other brand-scale state colours. `/semi-fix` rewrites them.
- **Brand kits:** `bg-secondary-solid` + `text-on-secondary` for a secondary colour; `brandStep` and `fidelity` (button shade and its ΔE from the brand colour, per theme) in `dist/brand.json`; the report checks the hover of the button and the focus ring (3:1), and lists "nút tách khỏi nền" as a soft finding.
- **Brand guideline, not only colours:** `brand.json` takes an optional `brief` (product, audience, personality), `logo` (full / dark / mark files, clear space, min width), `voice` (tone friendly · neutral · formal, how to address the user, emoji, do / don't, example texts), `color` (how much accent, secondary colour role) and `imagery`. The build validates them, copies logos to `dist/logo/`, and writes a full `BRAND.md` (brief, logo, colour use, voice with Semi's shared microcopy rules, imagery) and an `AGENTS.brand.md` of decisions (one primary per area, accent use, secondary role, logo import, voice and example texts), not only prohibitions. Missing voice is a warning.
- **Kit preview:** a sample product screen in light and dark side by side (texts from the voice), the logo on both backgrounds with its clear space, the voice and colour-use sections.
- **`semi_brand` MCP tool / `semi brand [voice|color|logo|brief|tokens]`:** agents in a product ask the installed brand kit how to write, use colour and place the logo.
- **`/semi-brand`:** starts from a brief and recommends from it; asks for the logo, voice and colour use; `brand.mjs colors <logo.svg>` lists a logo's colours; `create --from <brand.json>`; new `set` keys (`tone`, `address`, `we`, `emoji`, `accent`, `secondaryRole`, `product`, `audience`, `personality`, `logo`, `logoDark`, `mark`, `imagery`). A new logo is a major kit change, voice / colour use / brief a minor one.
- Docs site *Brand preview*: the button's distance from the brand colour per theme, a "Cần" column and soft findings in the contrast table; "Copy lệnh cho agent" (a `/semi-brand` prompt with the brand.json) replaces the command that had a `<plugin>` placeholder.

### Changed
- **Brand scales sit on a fixed lightness ladder** (`LADDER` in `brand/generate.mjs`) with the brand colour unchanged on its nearest shade (`brandStep`), instead of `500 = the brand colour`. Very dark and very light brands no longer get identical shades or invisible hovers. `--color-primary` / `--color-secondary` are still the exact brand colours.
- **The button keeps the brand colour where it can:** per theme, the AA shade (white or dark text) closest to the brand colour; lifted only when it would blend into the page. E.g. `#FF6B00` light theme: `#df5d00` with dark text (was `#a14100` with white); `#1E3A8A` dark theme: `#5670aa` (was `#7d93c3`). Coloured text (`accent-fg`) is the closest shade that reads on every surface and on `bg-accent-subtle`.
- The focus ring is now solid `accent-fg` (was `primary-500` at 50%): more visible in Semi's own green too.

### Migration
- `0.15.0-accent-state-tokens` rewrites brand-scale state classes in apps (`ring-primary-500/50` → `ring-focus`, `bg-primary-500/15` → `bg-accent-subtle`, `border-primary-500/30` → `border-accent-line`, `focus:border-primary-*` → `border-focus`). Solid fills (`bg-primary-500`) are left alone: if one carries text, use `bg-accent` + `text-on-accent`.
- Brand kits: run `/semi-brand update`. Most brands' shades and buttons change, so it reports a **major** change; products then get it through `/semi-update` (asked first).

## [0.14.0] - 2026-11-01

### Removed (breaking)
- **Palettes are gone.** Each style used to have three colour variants of its neutrals (`data-palette`, `"palette"` in `semi-lint.json`, `palettes` in `tokens/styles.json`, `--palette` in `/semi-init`, `/semi-fix`, `/semi-style`, `palette.<style>` in `/semi-brand`). No app or brand kit used them, and the design system pages no longer offered them. Now each style has its own neutrals (`semantic` in `tokens/styles/<id>.json`): Flat the shared neutrals, Soft the former default Sand, Sharp the former default Ink. Looks by default do not change.
- **Migration** `0.14.0-remove-palette` (run by `/semi-update`): removes `"palette"` from `semi-lint.json` and `data-palette` from `<html>`. `/semi-audit` reports a leftover palette until `/semi-fix` cleans it up.
- **Apps on a non-default palette change look.** The migration cannot keep their colours. Before updating one, ask the user whether to keep the look: the palette's values are in git history (`git show v0.13.3:tokens/styles/soft.json`, `…/sharp.json`, `…/flat.json`). Brand kits: remove `"palettes"` from `brand.json` (a warning until then); `"neutral": "preset"` keeps the style's own neutrals.
- The docs site has no palette picker (since 0.13.3) and its style tests cover the three styles.

## [0.13.3] - 2026-11-01

### Changed
- **Docs site: no palette picker.** The footer offers the styles (Flat, Soft, Sharp) only; the palette options (Graphite, Slate, Olive…) are gone from the design system pages. Apps can still set `data-palette` as before (`docs/STYLES.md`).
- **The Foundations page is generated from `tokens/`.** `scripts/foundations.mjs` writes `site/foundations.generated.ts` (surfaces and text per theme, the type scale, each style's radius, control height, card border and fonts) during `build:manifest`. The page no longer repeats hand-typed hex values, so it cannot drift from the tokens.

## [0.13.2] - 2026-11-01

### Changed
- **Tinted brands: surfaces are nearly neutral.** `brand/generate.mjs` tinted canvas, app, panel, field and raised with the primary's hue at chroma 0.010 (Flat), which read as a colour cast over large areas. Surfaces now take 0.003 (Flat), 0.004 (Soft) and 0.002 (Sharp), near Tailwind slate-50 (≈ 0.003) and Radix slate-1 (≈ 0.002). Text and borders keep their tint. A brand with `"neutral": "tinted"` gets new neutrals after `/semi-brand update` in the brand repo, then `/semi-update` in each product.

## [0.13.1] - 2026-11-01

### Changed
- **Side menu items have no icon** (`AppShell`): the item shows its label alone. In the narrow rail (collapsed, or below `lg`) the item shows its `shortLabel`, or the initials of its label, in place of the icon; the full label is the tooltip. Group headers keep their icon, and the phone tab bar and "Menu" sheet keep theirs.

### Fixed
- **The side menu no longer resets when a page is opened.** Every page mounted its own shell, so the menu remounted on each navigation and its scroll position went back to the top. The docs shell (`SiteShell`) now lives in the root layout and stays mounted across pages.

## [0.13.0] - 2026-11-01

### Added
- **`semi` CLI for agents** (`npx semi …`, no dependencies, answers from the installed package): `search` (a need in Vietnamese or English → ranked docs with why), `docs`, `example`, `props`, `list`, `blocks`, `add <block>` (writes a page into the app, never overwrites without `--force`); `--json` everywhere. Guide: `docs/AGENT_TOOLS.md`.
- **MCP server** (`semi mcp`): tools `semi_search`, `semi_docs`, `semi_example`, `semi_props`, `semi_list`, `semi_block`. The `semi-design` plugin registers it as `semi` and starts the project's own `@semi/ui` (monorepos included); without it the server explains how to add Semi.
- **Blocks** (new docs group): `dashboard`, `list-page`, `settings-page` and `agent-run` (now titled *Agent workspace*, moved from AI).
- **`/semi-ui` skill:** build a page or component from Semi docs and blocks (search → docs → example → compose → semi-lint).
- `llms.txt`, the consumer rules block and the README point agents to the CLI / MCP first.

### Fixed
- `components.json` summaries no longer end with the comment's closing `*/`.

## [0.12.0] - 2026-11-01

### Added
- **AI agent parts, each with a doc page:** `Reasoning` (open while it streams, folds to “Đã suy luận trong N giây”), `ToolCall` (status badge, input / output as JSON, error), `Sources` + `Citation` (numbered links that match), `TaskList` (plan with step marks and progress, running step `aria-current`), `ActionConfirmation` (human-in-the-loop approve / reject; the outcome stays in the log), `Terminal` (streamed command output that follows the end, exit code, copy; ANSI codes stripped), `FileTree` (keyboard tree with added / modified / deleted marks), `ContextMeter` (context window ring, amber from 80%, red from 95%). Types `ToolCallStatus`, `Source`, `TaskStep`, `TaskStatus`, `FileNode`.
- **Agent run** doc page: one full agent turn composed from the parts, to copy.
- `examples/list.json` lists each doc's `components`.
- Locale strings for the agent parts (`reasoning`, `reasoned`, `toolStatus`, `toolInput`, `toolOutput`, `sources`, `source`, `taskStatus`, `taskProgress`, `approve`, `reject`, `approved`, `rejected`, `exitCode`, `fileChange`, `contextUsage`, `contextDetail`).

### Fixed
- Charts redraw after switching back from the table view (the size observer followed the old element).
- Docs: a pattern page with no component of its own shows no empty import line.

## [0.11.0] - 2026-11-01

### Added
- **Charts in SVG, no library:** `BarChart` (grouped or `stacked`), `LineChart` (optional `area`), `DonutChart`, `Sparkline`. Series use the new `chart-1…8` colour tokens (fixed order, colour-blind checked in light and dark); legend for 2+ series, hover and keyboard tooltip (←/→, Home, End), and a table view on every chart. Types `ChartSeries`, `DonutSlice`.
- **More components, each with a doc page and examples:** `InputOTP` (one real input: paste and SMS autofill work), `Carousel` (scroll-snap, buttons, dots, arrow keys, no auto-play), `ResizablePanels` (keyboard handles, sizes can be remembered), `AspectRatio`, `NavigationMenu` (website header with link panels; a sheet on phones), `Menubar` (Tệp · Sửa · Xem, ARIA menubar), `CodeBlock` (copy button, file name), `Prose` (long-form text styles), `Item` + `ItemGroup` (list rows).
- Docs pages for Chart, Input OTP, Carousel, Resizable panels, Aspect ratio, Navigation menu, Menubar, Typography, Code block and Item.
- Locale strings `tableView`, `chartView`, `slide`, `prevSlide`, `nextSlide`, `goToSlide`, `resize`, `oneTimeCode`.

### Changed
- The docs site's `CodeBlock` (`@semi/ui/site`) is now the public `CodeBlock`.

## [0.10.0] - 2026-11-01

### Added
- **18 new pieces, no external libraries, each with a doc page and examples:** `Separator`, `Kbd`, `Breadcrumb` (collapses past `maxItems`), `ButtonGroup`, `InputGroup` (prefix / unit / button), `Toggle` + `ToggleGroup` (single = radio group, multiple = toolbar), `Collapsible`, `Accordion` (single / multiple, arrow keys), `Popover` (non-modal dialog), `HoverCard`, `ContextMenu` (right-click, long-press, Menu key / Shift+F10), `Command` + `CommandDialog` + `useHotkey` (⌘K palette; matching ignores Vietnamese marks: `normalizeSearch`, `filterCommands`), `Slider` (one thumb or `range`), `Calendar` (single / range, full grid keyboard), `ScrollArea` (edge lines, thin scrollbar, keyboard focusable), `DataTable` (sort with aria-sort, search, select + bulk actions, paging, loading and empty states).
- `Drawer side="top"` (a sheet from the top); `MenuItem.shortcut`.
- Locale strings for the new parts (`weekdaysShort`, `monthYear`, `command*`, `selectAll`, `selectRow`, `selectedCount`, `sortBy`, `showHidden`, `value`).

### Changed
- `DatePicker` uses `Calendar`: arrow / PageUp / PageDown keys in the grid, focus returns to the button, month and weekday names from the locale (no hard-coded Vietnamese).
- `Menu` and `ContextMenu` share one panel (same keyboard and look).
- The docs site mounts `ToastHost` and `ConfirmHost` once in its layout, like an app; examples no longer render their own hosts.

### Fixed
- Docs: `Pills` and `SearchInput` accessibility notes now describe what they really do.

## [0.9.0] - 2026-11-01

### Added
- **Component docs, agent first:** every component has a doc in `examples/<id>/` (`meta.json`: description, when to use, what to use instead, accessibility; one file per example, imports from `@semi/ui` only). `npm run build:manifest` generates the API tables from the TypeScript types (types, defaults, required props, TSDoc), `docs/components/<id>.md` for agents (shipped in the package and served at `/docs/components/<id>.md`), `docs/components/README.md` and the registry the docs site renders. `components.json` links each component to its page (`doc`); `llms.txt` lists every page. `check:manifest` fails when a component has no doc or an example imports a missing export; `typecheck` covers every example. Guide: `docs/COMPONENT_DOCS.md`.
- **New docs site** (replaces the Storybook pages, same URL, Semi's own look): introduction, component index with a live example of each, one page per component (Preview / Code per example, import line, API, accessibility, "Copy page" markdown), foundations, brand preview. The docs UI ships as `@semi/ui/site` (`DocsShell`, `ComponentPage`, `ComponentIndex`, `ExampleBlock`, `CodeBlock`).
- **Brand kit previews show every component:** the kit's preview site renders the same docs pages in the brand's colours (overview + all component pages).
- `semi-lint.json` `"ignore"`: path prefixes not scanned (generated files).

### Fixed
- `sr-only` text no longer stretches the document (a required `Field` in a long page let the whole page scroll past the shell).
- `DatePicker` and `ChatModelPicker` buttons: the accessible name now contains the visible value (WCAG 2.5.3).
- `external-link` lint: `<ExternalLink href="https://…">` (the fix itself) is no longer flagged.
- Brand preview: the menu marks the page you are on (it was stuck on the first section).

## [0.8.1] - 2026-11-01

### Fixed
- `/semi-brand update` and `/semi-update` install `@semi/ui` by name (`npm install @semi/ui@<tag>`): a bare `npm install` kept the commit `package-lock.json` already had for the git dependency, so a kit or app stayed on the old release while `package.json` named the new tag. Both now stop with a message when the installed version is not the one asked for.

## [0.8.0] - 2026-11-01

### Added
- **Brand kits get their own preview site:** `semi-brand preview` serves it locally (http://localhost:4600, live while the brand is adjusted) and `semi-brand site` exports it statically (`SEMI_BRAND_BASE_PATH` for GitHub Pages). It renders the brand with real `@semi/ui` components (colours, type, controls, cards, tables, contrast report; theme and allowed styles switchable); the template ships in `@semi/ui` (`brand/preview`), so `/semi-brand update` brings newer previews. `/semi-brand create` (and `update` for older kits) adds Next.js to the kit, `.preview/` to `.gitignore` and `.github/workflows/brand-pages.yml`, which builds and publishes the preview on GitHub Pages at every push; `brand.mjs pages` turns Pages on. `semi-brand storybook` keeps the Semi Storybook link (the old `preview`).

## [0.7.0] - 2026-11-01

### Added
- **Brand kits:** Semi is now a multi-brand kit: Semi core → a brand kit per brand (its own repo) → products. `brand.json` holds the few choices (primary, optional secondary, neutrals tinted from the primary or a style preset, allowed styles, fonts); `@semi/ui/brand` (`generateBrand`, OKLCH, no dependencies) derives the 50–900 scales, the accent / on-accent / accent-fg shades of both themes and the neutrals of every allowed style, choosing the first shades that reach WCAG AA. `semi-brand build | check | preview` (new bin) writes `dist/brand.css`, `dist/brand.json`, `BRAND.md` and `AGENTS.brand.md`.
- **`/semi-brand`:** creates a kit (`create`), changes its choices (`set`, with the change level), `/semi-brand update` regenerates it for a newer `@semi/ui`, `bump` versions it. Products: `/semi-init --brand <spec>`, `/semi-fix foundation --brand`, `/semi-audit` checks the kit is installed and wired (`brand`), its styles and fonts; `/semi-update` updates the kit first (asks before a major one, `--accept-major`) and keeps `@semi/ui` inside the kit's `"semi"` range; `/semi-style` offers only the brand's styles. `semi-lint` `brand-override` (hard, apps with a brand) blocks local `--color-primary-*`, `--semi-*` and font tokens in CSS.
- **Storybook "Brand preview":** pick the choices and see the brand on every page (also from the `#brand=` link `semi-brand preview` prints), with the contrast report, `brand.json` and the create command to copy. Playwright covers it in both themes.
- **`docs/BRANDS.md`:** the step-by-step guide (3D Noobs → its Manager app) and which command to use when.
- **Palettes:** every style has three colour variants of its neutrals (both themes), set with `data-palette` next to `data-style` and `"palette"` in `semi-lint.json` (the first is the default, written as no palette): Flat = Graphite · Slate · Olive, Soft = Sand · Blush · Sage, Sharp = Ink · Paper · Mono. **Sharp's default is now Ink** (off-black / off-white, softer lines); the old pure black and white is the Mono palette. `/semi-init` / `/semi-fix foundation` / `/semi-style` take `--palette`; `/semi-style --palette <id>` recolours the current style; `/semi-audit` checks the palette against the layout. Storybook has a palette switch; Playwright runs contrast for every style × palette × theme.
- **Styles go beyond shape:** a style now also sets the neutral colours of both themes (`semantic` in `tokens/styles/<id>.json`), the fonts (`font-sans`, `font-display`, plus the `fonts` an app loads with `next/font`), the card border (`border-card`, used by `CARD` / `HERO` / `SHELL_ASIDE`) and control sizes (`h-control` 34px, `h-field` 36px in Flat). Flat is unchanged; **Soft** = warm neutrals, Plus Jakarta Sans, borderless lifted cards, 40 / 44px controls; **Sharp** = pure black / white, Space Grotesk, 2px borders, 36 / 40px controls. `/semi-init` writes the style's fonts; `/semi-audit` reports fonts the layout does not load (`style-fonts`); `/semi-fix` and `/semi-style` print the `next/font` lines. The codemod maps `h-[34px]` / `w-[34px]` → `h-control` / `w-control`. Playwright runs contrast and phone layout for every style in both themes; the Storybook loads every style's fonts.
- **Sharp style:** square corners (chip 2px, everything else 0) and a hard 4px offset shadow under cards (theme's strong line colour), for bold editorial screens.
- **Styles:** the shape of the UI is now a style an app picks once (`<html data-style>` + `"style"` in `semi-lint.json`): **Flat** (default, unchanged look) and **Soft** (radii 6 · 12 · 20 · 24px, soft resting card shadow). Style tokens `rounded-chip` · `rounded-control` · `rounded-card` · `rounded-panel` and `shadow-card` (in `CARD`, `HERO`, `SHELL_ASIDE`); sources `tokens/styles/<id>.json`, generated list `tokens/styles.json` (`@semi/ui/styles.json`, also in `components.json`), guide `docs/STYLES.md`. Storybook has a Flat / Soft switch; Playwright checks Soft before paint and its contrast in both themes.
- **`/semi-style`:** shows or switches an app's style. `/semi-init --style`, `/semi-fix foundation --style` (asked with the other decisions); `/semi-audit` reports a missing or unapplied style in phase 1; `/semi-update` warns when the app's style left the release.
- **`radius-token` (ratchet):** `rounded`, `rounded-sm/md/lg/xl/2xl`, `rounded-[Npx]` do not follow the style; the token codemod maps them (`lg` → `control`, `xl` → `card`, `2xl` → `panel`, `sm` / `md` / bare → `chip`) and `shadow-sm/md` → `shadow-card` (it used to drop them).
- **Docs ↔ code checks (`check:manifest`):** fails when a usage snippet in `app/usage.ts` imports a name `@semi/ui` does not export, when a Storybook section and its usage entry do not match, or when a component / hook is not named in `docs/DESIGN_SYSTEM.md`.
- **Maintainer guide:** "Change checklist" in `AGENTS.md` (what to update with each kind of change); `CLAUDE.md` loads it for Claude Code.
- **`/semi-fix`:** fixes what `/semi-audit` found, phase by phase from `semi-audit.md`: **foundation** (`fix.mjs foundation`: installs `@semi/ui` keeping Next / Tailwind, `transpilePackages`, Semi CSS, `semi-lint.json` + baseline, `AGENTS.md`; prints the layout providers with a `defaultTheme` matching the app's current theme; screenshots before / after), **tokens** (`fix.mjs tokens [--only dir]`), **hand fixes**, **structure** (asked up front: fix, or keep in `semi-lint.json` `"keep"`). `--verify` re-audits, runs the app's own `semi-lint` / `tsc` and deletes `semi-audit.md` once clean.
- **Release migrations:** `migrations/<version>-<id>.mjs` (shipped in the package, contract in `migrations/README.md`, helpers `renameExport` / `renameProp`); `/semi-update` runs the ones between the app's old and new version.
- **`audit.mjs --ci`:** summary only, exit 1 while issues are left (a periodic check in an app's CI).

### Changed
- **Every component and class constant** uses the style tokens instead of `rounded-lg/xl/2xl` (pixel-identical in Flat, checked on every Storybook page, both themes, desktop and phone).
- **Migration:** the `rounded-md` HARD rule is now part of `radius-token` (ratchet). App code keeps working; run `/semi-audit` → `/semi-fix` (token phase) so its own radii follow the style.
- **Commands, one job each:** `/semi-init` only creates a new app (an existing folder is refused, nothing changed); an existing app, with or without `@semi/ui`, adopts Semi with `/semi-audit` → `/semi-fix`; `/semi-update` installs the latest tag, prints the CHANGELOG of the skipped releases, runs their migrations and `tsc` (no audit, no refactor).
- **`/semi-audit`:** short Vietnamese summary (one table with each app's phase, the next command, issues grouped at the bottom) and every issue with `file:line` in `semi-audit.md`, by phase (foundation → tokens → hand fixes → structure). It changes no source file, reads the app's `semi-lint.json` (`scan`, `skip`, `disable`, new `keep`) and deletes an old report when nothing is found.
- **Fewer false issues:** `AppHeader` counts as a Semi frame; only list pages (rendering a `.map`) need a `SubpageToolbar`; a local component counts as a duplicate only when it defines its own component without building on `@semi/ui`.
- **Plugin scripts** run the app's own `semi-lint` / `tsc` (`node_modules/.bin`), never a same-named package fetched by `npx`. Setup steps live in `semi-init/scripts/setup.mjs`, shared by init, fix and update; `wireNextConfig` also handles `export default {…}` and `module.exports = {…}`.
- **`semi-lint` `scan()`** also returns every ratchet hit (`hits`), so the audit lists each line.

### Fixed
- `/semi-init` replaces create-next-app's sample `globals.css` (body Arial, `--font-sans`, `--background`), which overrode Semi's fonts and surfaces in every new app.
- `DESIGN_SYSTEM.md` now describes `Spinner`, `useField`, `useDialog` / `useFocusTrap` / `useScrollLock` and `useAnchoredPosition`.
- CI runs on Node 24 (the manifest script imports `app/usage.ts` with Node's type stripping).

## [0.6.0] - 2026-10-31

### Added
- **AI chat (`Chat.tsx`, extracted from 3D Noobs Studio and rebuilt on tokens):** `AIChat` (ready-made), `ChatPanel` (side panel, `workspace` / `screen` placement, resizable, iOS keyboard inset), `ChatView`, `ChatList` (stick-to-bottom while at the bottom, "jump to latest", one announcement per finished answer), `ChatComposer` (auto-grow, Enter / Shift+Enter, IME-safe, stop, `toolbar` slot), `UserMessage`, `AssistantMessage`, `ChatAnswer`, `ChatError` (retry), `ChatThinking`, `ChatIntro`, `ChatSuggestion(s)`, `ChatAvatar`, `ChatCopyButton`, `ChatModelPicker` (provider → model → effort chips, as in Studio), `CHAT_ROW`, `CHAT_CHIP`, `CHAT_PICK_CHIP`, `ChatItem`. Locale strings `chat*`, `copy`, `copied`.
- **Storybook for agents:** `llms.txt` at the Storybook root (every page and section with when-to-use + copy-ready code), `llms-full.txt` (+ all docs), and `components.json`, `QUICK_REF.md`, `DESIGN_SYSTEM.md`, `ICONS.md`, `agent-rules.md`, `tokens.css` served as files; linked from every page's `<head>` and the sidebar. Each page has its own title / description; every section shows its usage code. One source (`app/usage.ts`) for the pages and `llms.txt`, generated by `build-manifest` and checked by `npm run check`.
- **Storybook:** "AI Chat" page (live demo with fake streaming, panel over a Modal, every part). Playwright: contrast + axe in both themes, IME Enter, scroll position while streaming, dialog over modal, phone layout.

### Changed
- **DESIGN_SYSTEM §14b:** AI conversations use the shared chat parts (replaces "chat parts kept in each app").
- **Phones:** `Badge` / `STATUS_PILL` never wrap; table cells stay on one line so a `Table` scrolls sideways on a phone instead of squeezing columns (`TD wrap` for a long-text column); an empty chat starts at the top so the intro shows first.
- **Storybook on phones:** the page column no longer grows to its widest demo (an auto-margin flex item sized to content), section headers stack under 640px, shorter tab-bar labels. Playwright checks that every page fits a 375px screen.

## [0.5.0] - 2026-10-31

### Added
- **Tokens:** type scale `text-caption` 11 · `text-label` 12 · `text-ui` 13 · `text-ui-lg` 14 · `text-title` 15 · `text-title-lg` 16 · `text-kpi` 18 · `text-heading-sm` 20 · `text-heading` 22 · `text-heading-lg` 24 · `text-display` 26; layers `z-sticky` 30 · `z-drawer` 40 · `z-modal` 50 · `z-dialog` 60 · `z-keypad` 70 · `z-popover` 80 · `z-toast` 90 · `z-tooltip` 95; `bg-overlay`; `shadow-overlay`, `shadow-float`; status `bg/border-{danger,success,warning,info}-{bg,border}`, `bg-*-solid`, `text-on-solid`; `ease-out-soft` / `ease-in-soft`; pinned `radius-lg/xl/2xl`.
- **Components:** `Button` + `Spinner`, `Field` + `Input` + `Textarea` (+ `useField`), `Checkbox`, `Switch`, `RadioGroup`, `Tabs`, `Tooltip`, `Menu`, `toast()` / `dismissToast()` + `ToastHost`, `Alert`, `Progress`, `Avatar`, `EmptyState`, `Table` (`THead`, `TBody`, `TR`, `TH`, `TD`), `Drawer`, `SemiLocaleProvider` / `useSemiLocale` (`vi`, `en`), `useDialog` / `useFocusTrap` / `useScrollLock`, `useAnchoredPosition`.
- **Styles:** `BTN_GHOST`, `BTN_SM`, `EMPTY_STATIC`, `cn()`, `FOCUS_RING`, `OVERLAY`. Icon `more`.
- **Tooling:** `lint/classes.mjs` (class-token analysis) and `lint/codemod.mjs` (token codemod) with `node --test` fixtures (`npm test`); `/semi-init --dry-run` writes `semi-codemod-report.md`; `/semi-audit --inventory` writes `semi-migration.json` (per-module debt + coverage %); `components.json` manifest + generated component inventory in `QUICK_REF.md` (`npm run build:manifest`, checked by `npm run check`); Playwright browser checks (`npm run test:ui`) in CI.
- **Storybook:** "Primitives & Forms" and "Layout Patterns" pages; every exported component is shown.

### Changed
- **Library uses the new tokens everywhere:** px text sizes → type scale, `z-[9000]/[10000]/[10001]` → `z-dialog/keypad/popover`, `bg-black/70` → `bg-overlay`, `shadow-2xl` → `shadow-overlay`, status dots and danger buttons → status tokens.
- **Accessibility:** `Modal`, `confirmDialog`, `NumPadPopup` trap focus, lock page scroll and return focus; `Modal` gets `aria-labelledby`, optional `description`, `closeOnBackdrop`; `CustomCombobox` is a WAI-ARIA combobox (↑/↓/Enter/Escape, `aria-activedescendant`); `Pills` sets `aria-pressed`; all shared control classes (`BTN_*`, `ICON_BTN*`, `MODAL_CLOSE`, `CHIP_BASE`, header / viewport controls) show a `focus-visible` ring.
- **UI strings** of every component come from the locale (props still override).
- **`semi-lint`:** colour rules read class tokens from every string literal (and `@apply` in CSS) instead of regex over lines; scans `.js/.jsx/.mjs/.css` too; reports hit lines. New ratchet rules `no-fixed-tone-text`, `literal-colour-value`, `arbitrary-text-size`; `hex-colour-class` covers every colour prefix and `rgb()/hsl()/oklch()`; `legacy-ui-wrapper` points to the new components.
- **`/semi-init` codemod:** token-level, string literals only; collapses light/dark pairs; dark-first mapping; type scale; reports unresolved tokens instead of guessing. Starter layout includes `ToastHost`.
- **`/semi-init`, `/semi-audit`, `/semi-update` skills:** inventory → plan (Foundation / Patterns, one module per PR) → Definition of Done (0 findings per module, both themes checked) → final zero scan.

### Migration
- Existing apps: run `/semi-update`. The new ratchet rules start at 0 for every file; preview fixes with `init.mjs --dry-run`, apply, resolve the reported tokens, then shrink the baseline. Add `<ToastHost />` next to `<ConfirmHost />` if you use `toast()`.

## [0.4.0] - 2026-10-31

### Changed (visible)
- **Light/dark contrast (WCAG AA in both themes):** `BTN_PRIMARY`, `MODAL_BTN_PRIMARY`, `headerPrimary` now use `bg-accent hover:bg-accent-hover text-on-accent` — dark theme: brand green with near-black text (6.6:1, was white at 2.94:1); light theme: `primary-700` with white (6.1:1). Danger buttons, KPI deltas, selected options, active tab, pagination, links, icon tones and `TONAL_SURFACE` use the new themed text tokens instead of fixed `-300/-400` shades.
- **`text-muted`:** `#8b919a` in dark (5.5:1 on panel, was 3.64:1), `#5b6779` in light (5.2:1 on field, was 4.34:1).
- **Focus ring default:** `--default-ring-color` follows `primary-500` instead of Tailwind blue.

### Added
- **Themed semantic tokens:** `bg-accent`, `bg-accent-hover`, `text-on-accent`, `text-accent-fg`, `text-danger-fg`, `text-success-fg`, `text-warning-fg`, `text-info-fg`, `text-tone-<hue>` (purple, violet, indigo, blue, sky, cyan, teal, emerald, amber, orange, rose, pink).
- **`<ThemeScript />` / `themeScript()`:** inline `<head>` script that applies the stored theme before the first paint (no flash of the dark theme for light-mode users). Use with `<html suppressHydrationWarning>` and the same options as `ThemeProvider`. `/semi-init` starter layout includes it.
- **`data-theme="system"`:** follows `prefers-color-scheme` in pure CSS.
- **`<ThemeSwitcher />`:** three-way Sáng · Tối · Hệ thống picker (`showLabels`, `fullWidth`, `labels` for i18n; `radiogroup` semantics). `useTheme()` now also returns `mounted`; `ThemeSwitcher` and `ThemeToggle` show no selection until it is true, so the SSR default never flashes as selected.
- **`monitor` icon** (system theme / desktop) with catalog metadata.
- **Storybook:** theme switcher in the sidebar footer (toggle when collapsed), a "0. Theme" showcase with fixed `data-theme="light"` / `"dark"` previews side by side, live package version and icon count.
- **`<Card>`** (`interactive`, `active`): component form of `CARD` / `CARD_HOVER` / `CARD_ACTIVE`.
- **Maintainer tooling:** `npm run sync:vendor` / `check:vendor` (plugin copies of `semi-lint` + tokens), `npm run bump <version>` / `check:version` (all five manifests incl. `package-lock.json`), both part of `npm run check`; `.github/workflows/check.yml` runs check + build on PRs.

### Fixed
- **ThemeProvider** no longer resets `<html>` to `defaultTheme` on mount before reading the stored theme, and follows OS changes while in `system` mode.
- **Token CSS:** semantic tokens no longer self-reference (`--color-canvas: var(--color-canvas)`); values live in `--semi-*` and utilities read them via `@theme inline`. `--color-*` runtime variables are still defined in every theme scope; `text-text-contrast`-style duplicate utilities are gone.
- **`/semi-audit` used a stale vendored `semi-lint`** (missing Issue #3/#4 rules); it is re-synced, guarded by `check:vendor`, and the audit's literal-palette pattern now comes from `semi-lint` itself.
- **`card-class-override`** now targets the real `<Card>` and catches any `bg-*` / `shadow-*`, including variants (`hover:shadow-lg`).
- **Codemod / audit tonal text:** `/semi-init` maps `text-<hue>-600…900` to `text-tone-<hue>`; `/semi-audit` suggests the same.
- `package-lock.json` version was stuck at 0.2.5.
- **`<Loading>` (all skeleton wrappers)** was not positioned, so its absolute `sr-only` label escaped `AppShell`'s scroll container and made the whole window scroll past the shell; it is now `relative`.

### Migration
- Apps: add `<ThemeScript />` to `<head>` and `suppressHydrationWarning` to `<html>` (see README §3). Apps that override `primary-*` with a dark brand colour should also set `--semi-on-accent: #fff` for the dark theme.

## [0.3.7] - 2026-10-31

### Fixed
- **Gradient Stop Palette Guard Rails (`semi-lint`, Issue #4):**
  - Expanded `no-literal-palette` in `lint/semi-lint.mjs` to detect gradient stop utilities (`from-`, `via-`, `to-`) using physical color literals (`from-white`, `to-slate-900`, etc.).
  - Added warning that Semi Design System enforces Flat UI (no gradients), but if transitional fade masks are kept during migration, stops must use semantic tokens (`from-panel`, `to-transparent`).
- **Semantic Codemod for Fade Overlays (`semi-init`, `init.mjs`):**
  - Added mappings in `runSemanticCodemod` to adapt `(from|via|to)-white` $\rightarrow$ `(from|via|to)-panel`, `(from|via|to)-slate-50` $\rightarrow$ `(from|via|to)-field`, and `(from|via|to)-slate-900` $\rightarrow$ `(from|via|to)-canvas`.
- **Synchronized Palette Audit (`semi-audit`, `audit.mjs`):**
  - Updated `PHYSICAL_RX` and `SEMANTIC_RX` to cover `from-`, `via-`, and `to-` prefixes.

## [0.3.6] - 2026-10-31

### Added
- **Universal Tonal Architecture Across All Components (`@semi/ui`, `@semi/ui/styles`):**
  - Added `TONAL_CONTAINER` and `TONAL_HOVER` to `@semi/ui/styles` (`surfaces.ts`) for consistent styling of chromatic cards, alert banners, callouts, stat widgets, table rows, and interactive buttons.
  - Multi-state theme-matching tokens:
    - Static container: `bg-<color>-500/10 border-<color>-500/20 text-<color>-700 dark:text-<color>-300`
    - Hover state: `hover:bg-<color>-500/15 hover:border-<color>-500/30`
    - Active state: `active:bg-<color>-500/20`
    - Dividers & rings: `divide-<color>-500/20 ring-<color>-500/20`
- **Universal Component Tonal Analysis in `/semi-audit` (`audit.mjs`):**
  - Scans across all component types (cards, banners, callouts, table rows, buttons, badges, chips) and all prefixes (`hover:`, `active:`, `border-`, `divide-`, `ring-`, `text-`).
  - Reports cluster breakdown with both container and hover dual-theme adaptations.
- **Universal Multi-State Tonal Codemod in `/semi-init` (`init.mjs`):**
  - Full automated migration for any component type across static background, hover background, active background, static border, hover border, dividers, rings, and dual-theme high-contrast text.
- **Air-Tight Pastel Surfaces Lint Rule (`semi-lint`):**
  - Expanded `no-solid-pastel-surfaces` in `lint/semi-lint.mjs` to detect all 16 Tailwind chromatic hues across `bg`, `hover:bg`, `active:bg`, `border`, `hover:border`, `divide`, and `ring`.

## [0.3.5] - 2026-10-31

### Added
- **Theme-Matching Tonal Architecture (`@semi/ui`, `@semi/ui/styles`):**
  - Added `SemanticTone` type and `TONAL_SURFACE` constants across 16 chromatic hues (`purple`, `violet`, `indigo`, `blue`, `sky`, `cyan`, `teal`, `emerald`, `green`, `amber`, `yellow`, `orange`, `rose`, `red`, `pink`, `gray`).
  - Added first-class `<Badge tone="..." icon="..." dot>` component in `@semi/ui` for category tags, status pills, and plan labels.
  - Enhanced `<Chip tone="...">` to support theme-matching active chromatic tones.
- **Chromatic Tonal Component Analysis in `/semi-audit` (`audit.mjs`):**
  - Automatically scans and reports chromatic tonal classes (e.g. `bg-purple-50 text-purple-700`, `bg-sky-100 text-sky-800`), grouping by color family with recommended Dual-Theme tone adaptations.
  - Added interactive multiple-choice question for automated tonal adaptation.
- **Theme-Matching Tonal Codemod in `/semi-init` (`init.mjs`):**
  - Automatically adapts legacy solid pastel classes to Semi Dual-Theme matching tones:
    - `bg-<color>-50/100` $\rightarrow$ `bg-<color>-500/10`
    - `border-<color>-100/200/300` $\rightarrow$ `border-<color>-500/20`
    - `text-<color>-600/700/800/900` $\rightarrow$ `text-<color>-700 dark:text-<color>-300`
  - Preserves chromatic color identity (purple stays purple, amber stays amber) while eliminating dark-mode glare and ensuring optimal contrast in both themes.

## [0.3.4] - 2026-10-31

### Added
- **Solid Pastel Surfaces Lint Rule (`semi-lint`):** Added rule `no-solid-pastel-surfaces` (RATCHET) in `lint/semi-lint.mjs` to flag solid chromatic pastel backgrounds and borders (`bg-*-50/100`, `border-*-200`), resolving Issue #3. In Dark Mode (`data-theme="dark"`), solid pastels turn into glaring white/neon rectangular slabs.
- **Tinted Cards & Callouts Guidelines (`docs/DESIGN_SYSTEM.md`, `docs/QUICK_REF.md`):** Documented canonical Semi Bento pattern for tinted cards (neutral `bg-panel border-line` with `<IconTile tone="...">`) and callouts using alpha transparency (`bg-<color>-500/10 border-<color>-500/20`), which automatically blend seamlessly in both dark and light modes.

### Fixed
- **Divider Palette Checks & Codemod (`semi-lint`, `semi-init`):** Expanded `no-literal-palette` to include `divide-` prefix (`divide-slate-100`, `divide-gray-100`, etc.), and added `divide-*` mappings to `runSemanticCodemod` (`divide-divider` and `divide-line`), resolving Issue #2.

## [0.3.3] - 2026-10-31

### Fixed
- **Semantic Codemod in `/semi-init` (`init.mjs`):** Expanded `runSemanticCodemod` to map `border-(?:slate|gray|zinc|neutral|stone)-50` to `border-divider`, resolving Issue #1. In legacy tables and list views, step-50 borders previously went unmigrated and appeared as stark white lines in dark mode. Also generalized all background, text, and border mapping regexes across `slate`, `gray`, `zinc`, `neutral`, and `stone`.

## [0.3.2] - 2026-10-31

### Fixed
- **`/semi-triage` audit (`triage.mjs`):** glow `shadow-[0_0_…]` was never detected; gradient check flagged prose (`up-to-date`, `from-scratch`); dual-theme check matched any word containing "light"/"dark". The audit now scans only the *proposed solution* sections, so legacy code quoted under "Current Workaround" no longer fails a valid proposal. Added hex-class, inline `<path>`, `text-xs/sm`, `uppercase` and missing-template checks, plus `--audit-file` for offline drafts.
- **`/semi-update` (`update.mjs`):** now refreshes the whole managed `semi-design-system` block in consumer `AGENTS.md` from the plugin template (previously only the version stamp changed, so new rules never reached existing projects).

### Changed
- **`/semi-propose`:** must verify the gap first (outdated `@semi/ui` → `/semi-update`; already in docs/exports; app-specific → `UI_EXTENSIONS.md`), search for duplicates (`--search`), self-audit the draft, and get user approval before filing. Scanner reports installed vs latest version and workarounds (inline SVG, native controls) and skips `node_modules`. Fallback writes to the OS temp dir (not the consumer repo) and handles over-long prefilled URLs; labels are dropped and retried if the author cannot set them. `--dry-run` added.
- **`/semi-triage`:** issue content is treated as untrusted input; 5-question analysis (real need, already solvable, generic, compliant minimal API, cost); `NEEDS INFO` verdict; user approval before posting/labelling/closing; close-the-loop step after release. `--ensure-labels`, `--label` filter, `--remove-labels`, closing comment.
- **Always-on rules (`plugin/rules/AGENTS.md`, `semi-ui.md`):** new rule 4 "Gaps go upstream": consumer agents use `/semi-propose` instead of inventing local primitives, mark workarounds `TODO(semi#<issue>)`.
- Repo labels created: `ecosystem-proposal`, `component`, `tokens`, `icons`, `lint`, `triage:accepted|generalized|extension|rejected`, `needs-info`.

## [0.3.1] - 2026-10-31

### Added
- **Ecosystem Collaboration Skills (`/semi-propose` & `/semi-triage`):**
  - **`/semi-propose` (`plugin/skills/semi-propose/`):** Allows AI agents in consumer projects (Auton Platform, IoT, BMCU, 3D Noobs Studio, etc.) to scan project gaps, detect local wrapper components or missing primitives, format standardized feature requests, and publish issues directly to GitHub repo `hoanghuynh296/semi-nextjs-codebase` using GitHub API or prefilled issue URLs.
  - **`/semi-triage` (`plugin/skills/semi-triage/`):** Allows core maintainer agents to list, fetch, and audit proposed issues against Semi Design System constraints (Flat surfaces, Semantic Tokens, Typography, Radii, Bento structures), formulate generalized solutions, assign verdicts (`ACCEPT`, `GENERALIZE`, `WORKAROUND / EXTENSION`, `REJECT`), and post architectural analysis back to GitHub issues.

## [0.3.0] - 2026-10-31

### Added
- **Two-Tier Semantic Tokens Architecture (`tokens/tokens.json`, `tokens/tokens.css`):**
  - Replaced static surface color tokens with dynamic CSS-variable-backed Semantic Tokens:
    - `--color-canvas` (`bg-canvas`): `#0c0d0e` (Dark) / `#f1f5f9` (Light)
    - `--color-app` (`bg-app`): `#121316` (Dark) / `#ffffff` (Light)
    - `--color-panel` (`bg-panel`): `#18191c` (Dark) / `#ffffff` (Light)
    - `--color-field` (`bg-field`): `#1e1f23` (Dark) / `#f1f5f9` (Light)
    - `--color-raised` (`bg-raised`): `#26282e` (Dark) / `#e2e8f0` (Light)
    - `--color-text-contrast` (`text-contrast`): `#ffffff` (Dark) / `#0f172a` (Light)
    - `--color-text-body` (`text-body`): `#d1d5db` (Dark) / `#334155` (Light)
    - `--color-text-muted` (`text-muted`): `#6b7280` (Dark) / `#64748b` (Light)
    - `--color-line` (`border-line`): `rgba(255,255,255,0.08)` (Dark) / `rgba(0,0,0,0.08)` (Light)
    - `--color-line-hover` (`border-line-hover`): `rgba(255,255,255,0.16)` (Dark) / `rgba(0,0,0,0.16)` (Light)
    - `--color-divider` (`border-divider`): `rgba(255,255,255,0.05)` (Dark) / `rgba(0,0,0,0.05)` (Light)
  - Generated compiled CSS utilities and Tailwind 4 `@theme` mappings via updated `scripts/build-tokens.mjs`.
  - Added support for theme switching via `[data-theme="dark"]`, `[data-theme="light"]`, and `.dark` / `.light` class fallbacks.
- **Theme Provider & Switcher Components (`@semi/ui`):**
  - Added `ThemeProvider`, `useTheme()`, and `ThemeToggle` to `@semi/ui`.
  - Added `sun` and `moon` icons to `src/Icon.tsx` and `src/iconCatalog.ts`, bringing total standardized icons to 168.
- **Linter Upgrades (`lint/semi-lint.mjs`):**
  - Added `no-literal-palette` (Ratchet): Banning direct physical classes (`bg-white`, `text-slate-900`, `border-slate-200`, `bg-slate-50`, `bg-gray-800/900`, etc.) in favor of semantic tokens.
  - Added `card-class-override` (Hard): Preventing direct background and shadow overrides on `<Card>`.
  - Retired `input-bg-field` rule as `bg-field` is now the formal semantic token for form fields.
- **Plugin Skill Enhancements (`semi-audit` & `semi-init`):**
  - `/semi-audit`: Added automated scanning for physical Tailwind color classes and calculated `semanticAdoptionRate` with dual-theme health indicators.
  - `/semi-init`: Added automated codemod (`runSemanticCodemod`) mapping legacy classes (`bg-white` -> `bg-panel`, `bg-slate-50` -> `bg-field`, `text-slate-900` -> `text-contrast`, `text-slate-500` -> `text-muted`, `border-slate-200` -> `border-line`, removing drop shadows).
  - `/semi-init`: Eliminated destructive blanket skips (`skip: { ...: ["src/app"] }`) in `semi-lint.json`, recording legacy debt via `--update-baseline` in `semi-lint-baseline.json`.
- **Ecosystem Collaboration Skills (`/semi-propose` & `/semi-triage`):**
  - Added `/semi-propose`: Enables agents in downstream projects to scan unmet requirements, structure standardized GitHub issues, and publish them directly to `hoanghuynh296/semi-nextjs-codebase` via GitHub API or prefilled issue URLs.
  - Added `/semi-triage`: Enables core maintainer agents to list, view, audit rule compliance, and formulate generalized solutions for ecosystem proposals without violating Semi Design System constraints.
- **Documentation:**
  - Added "Dual-Theme & Semantic Tokenization" section in `docs/DESIGN_SYSTEM.md`, updated `docs/QUICK_REF.md`, `docs/DECISIONS.md`, and maintainer guides.

## [0.2.9] - 2026-10-31

### Changed
- **Universal Icon Metadata & Semantic Generalization (`src/iconCatalog.ts`, `docs/ICONS.md`):**
  - Refactored metadata across 76+ icons previously described with narrow, single-domain terminology (such as 3D printing or slicer specifics) into universal, multi-domain definitions suitable for Web, SaaS, Mobile, E-commerce, Dev tools, Cloud/IoT, Media, and 3D applications.
  - Examples:
    - `merge`: Generalized from *"gộp các chi tiết trong viewport 3D"* to *"Hợp nhất các đối tượng, gộp nhánh mã nguồn hoặc liên kết dữ liệu (Merge)"* with multi-purpose examples (Git merge, mesh boolean union, combining datasets).
    - `settings` / `sliders`: Clarified distinction between system configuration vs parameter tuning across web apps, SaaS settings, and IoT devices.
    - `send`: Universalized for message submission, chat dispatch, email sending, or command triggers.
    - `box`: Universalized for inventory boxes, postal parcels, UI bounding boxes, and 3D containers.
    - `code`, `terminal`, `server`, `cpu`, `activity`: Expanded to cover general backend infrastructure, DevOps CI/CD, web development, and system monitoring.
    - `scissors`, `crop`, `resize`, `move`, `rotateCw`, `rotateCcw`, `ruler`, `pipette`, `shapes`: Refactored to represent universal graphic, document, spatial, and UI manipulation tools.
    - `file*` & `folder*` family: Generalized across office documents, spreadsheets, source files, archives, and cloud drives.
  - Maintained 3D and hardware capabilities as valid secondary use cases without restricting primary semantics.
  - Synchronized documentation tables in `docs/ICONS.md` (§2.2–§2.10 and §3 Aliases) with the updated agnostic taxonomy.
- **Storybook Shell:** Updated version badge to `Semi UI v0.2.9` (166 Icons).

## [0.2.8] - 2026-10-31

### Added
- **Media, Documents & Playback Comprehensive Expansion (`@semi/ui`):** Added 22 new Lucide-standard 24×24 stroke icons expanding the system to 166 icons total (Media & Files now contains 31 icons):
  - **Documents & File Management:** `fileText` (documents / README / PDF), `fileCode` (source code / G-code / macro script), `fileArchive` (ZIP / TAR / 7Z archive / project package), `fileCheck` (validated file / integrity checksum pass), `filePlus` (create file / new preset), `fileSpreadsheet` (Excel / CSV export / inventory sheet), `folderPlus` (new directory / project folder), `folderOpen` (open folder / active directory), `paperclip` (file attachments / inquiry attachment).
  - **Audio & Sound:** `volume2` (speaker audio / buzzer level), `volumeX` (mute / silent mode / buzzer off), `headphones` (headphones / audio output), `mic` (microphone / voice control / audio notes).
  - **Video & Timelapse:** `video` (live webcam stream RTSP / timelapse video), `videoOff` (disable camera / privacy mode), `film` (timelapse reel / animation series).
  - **Playback & Editing:** `skipBack` (previous frame / previous layer), `skipForward` (next frame / next layer), `repeat` (loop video / repeat print cycle), `fastForward` (speed up simulation 2x/4x), `rewind` (rewind simulation timeline), `crop` (crop thumbnail / photo frame).
- **Aliases & AI Retrieval:** Added 50+ canonical aliases to `ICON_ALIASES` and `semi-lint` HARD rules (`document`, `doc`, `pdf`, `gcode`, `zip`, `archive`, `excel`, `csv`, `attach`, `sound`, `speaker`, `volume`, `mute`, `silent`, `webcam`, `timelapse`, `movie`, `loop`, `crop_image`, etc.).
- **Storybook Shell:** Updated to `166 Icons` dynamic count across Foundations & Component showcases.

## [0.2.7] - 2026-10-31

### Added
- **3D Slicing, CAD & Hardware Comprehensive Expansion (`@semi/ui`):** Added 21 new Lucide-standard 24×24 stroke icons expanding the system to 144 icons total:
  - **3D Slicing & CAD Tools:** `move` (XYZ coordinates / model translation / jog motor), `rotateCw` (90° clockwise rotation / plate rotate), `rotateCcw` (counter-clockwise rotation), `crosshair` (homing G28 / probe point / auto bed leveling), `ruler` (measurement / dimension / distance tool), `magnet` (lay on face / snap to bed / magnetic PEI plate), `pipette` (filament color picker / AMS slot color), `shapes` (primitive shapes / modifiers / negative volume / support blocker), `focus` (center on object / zoom to fit / camera focus), `orbit` (3D camera orbit / viewport free rotation).
  - **Hardware, Devices & Maintenance:** `thermometer` (nozzle / bed / chamber temp °C), `wrench` (mechanical maintenance / nozzle change / belt tensioning), `hammer` (hardware workshop / fabrication / DIY tools), `circuitBoard` (mainboard / MCU / toolhead CAN bus PCB), `usb` (USB drive / serial UART printing), `bluetooth` (Bluetooth BLE printer pairing / sensors), `hardDrive` (SD / MicroSD / eMMC storage for G-codes), `cable` (stepper motor wires / FPC cable / CAN bus harness), `battery` (UPS power backup / portable device battery), `scanLine` (Micro Lidar scan / first layer inspection / 3D scan), `shieldAlert` (safety enclosure door sensor / thermal runaway protection).
- **Aliases & AI Retrieval:** Added 40+ canonical aliases to `ICON_ALIASES` and `semi-lint` HARD rules (`temp`, `temperature`, `spanner`, `maintenance`, `jog`, `rotate`, `homing`, `origin`, `abl`, `measure`, `snap`, `lay_on_face`, `eyedropper`, `color_picker`, `primitives`, `zoom_to_fit`, `orbit_camera`, `sd_card`, `motherboard`, `pcb`, `wire`, `lidar`, `safety_alert`, etc.).
- **Storybook Shell:** Updated to `144 Icons` dynamic count across Foundations & Component showcases.

## [0.2.6] - 2026-10-31

### Added
- **E-Commerce Comprehensive Icon Expansion (`@semi/ui`):** Added 19 new Lucide-standard 24×24 stroke icons expanding the E-Commerce domain to 31 icons and total system icons to 123:
  - **Orders & Logistics:** `package` (order parcel / package), `packageOpen` (unboxing / packing / returns), `packageX` (cancelled order / failed delivery), `packagePlus` (new order / restock), `clipboardList` (order list / manifest / inventory), `mapPin` (shipping address / pickup location).
  - **Payments & Trust:** `banknote` (cash on delivery / COD / paper money), `landmark` (bank transfer / bank account), `qrCode` (VietQR / QR payment), `barcode` (SKU barcode / barcode scanner), `badgeCheck` (verified mall / official shop / trust badge).
  - **Marketing, Engagement & Loyalty:** `gift` (gift / present / bonus reward), `heart` (wishlist / favorite / like), `star` (ratings / reviews / stars), `badgePercent` (flash sale / deep discount / hot deal), `flame` (best seller / hot trending), `megaphone` (marketing campaigns / promotional broadcasts), `award` (loyalty program / membership tier / VIP), `calculator` (cost calculator / filament print pricing).
- **Interactive Storybook App (`app/`):**
  - Updated icon counts dynamically across Foundations & Icon Catalogue (`123 Icons chuẩn hóa`).
  - Added new e-commerce aliases to `ICON_ALIASES` and `semi-lint` HARD rules (`wishlist`, `like`, `rating`, `review`, `qr`, `vietqr`, `cod`, `cash`, `bank`, `unboxing`, `cancel_order`, `deal`, `hot`, `loyalty`, `calc`, etc.).

## [0.2.5] - 2026-10-30

### Added
- **Multi-Domain Icon Pack (`@semi/ui`):** Added 22 new Lucide-standard 24×24 stroke icons expanding the system to 104 icons total:
  - **E-Commerce & Retail:** `bag` (checkout / shopping bag), `creditCard` (card payments / Stripe / VNPay), `receipt` (invoices / VAT receipts), `truck` (delivery / logistics), `packageCheck` (delivered / received package), `percent` (discounts / coupons), `store` (shops / storefronts), `wallet` (wallet balance / prepaid).
  - **Developer & DevOps:** `database` (SQL / SQLite / Postgres), `server` (backend host / Klipper / node), `cpu` (processor / MCU / load), `bug` (debug / bug report), `gitCommit` (commit hash / firmware version), `gitPullRequest` (pull request / preset contribution), `shield` (SSL / security / firewall), `key` (API keys / auth tokens), `webhook` (webhook integrations / bot notification).
  - **Analytics & Metrics:** `activity` (heartbeat / telemetry), `trendingUp` (growth / positive KPI), `trendingDown` (reduction / negative KPI), `pieChart` (pie chart / allocation), `gauge` (speed / meter / pressure).
- **Schema & AI Retrieval Engine (`src/iconCatalog.ts`, `docs/ICONS.md`):**
  - Upgraded `IconMeta` with `domain` (`core`, `ecommerce`, `developer`, `analytics`, `hardware_3d`, `media`), `intents`, and `lucideEquivalent`.
  - Upgraded `suggestIcon` with fuzzy matching, token normalization, intent search, and Lucide alias lookup.
  - Expanded `semi-lint` HARD rule `icon-alias` regex covering 80+ alias and Lucide variants.

## [0.2.4] - 2026-10-30

### Added
- **AppShell Section Headers (`@semi/ui`):** Added visible section header rendering with `icon?: IconName` and `hideLabel?: boolean` in `ShellNavSection`, allowing sidebar items to be grouped by category or folder with clean headers. Empty non-loading sections are cleanly omitted.

## [0.2.3] - 2026-10-30

### Added
- **Pin Icon (`@semi/ui`):** Added standard 24×24 stroke path for `pin` (thumbtack / pushpin) into `ICONS` and registered in `iconCatalog.ts` and `docs/ICONS.md`.
- **AppShell NavItem Right Slot (`@semi/ui`):** Added `right?: React.ReactNode` to `ShellNavItem` in `AppShell` allowing custom actions (e.g. pin button, badges) positioned at the right end of a tab item with hover reveal capability.

## [0.2.2] - 2026-10-30

### Added
- **Semantic Icon Registry & Guide (`docs/ICONS.md`, `src/iconCatalog.ts`):** Complete catalog with metadata, purpose, do's & don'ts, and keywords for all 67 icons in `@semi/ui`. Added action mapping table for CRUD, navigation, hardware, IoT, status, and commerce.
- **Core Entity Icons (`@semi/ui`):** Added standard 24×24 stroke paths for `user` (profile / customer), `users` (team / multi-user), `filter` (funnel data filters), `bell` (notifications), and `tag` (categories / badges) to `ICONS`.
- **Icon Linter Rule (`lint/semi-lint.mjs`):** Added `icon-alias` HARD rule catching common misnamed icon calls (`delete`, `remove`, `cancel`, `gear`, `funnel`, `profile`, `notification`, etc.) and directing to canonical `IconName`.
- **AppShell Shimmer (`@semi/ui`):** Added `loading?: boolean` and `loadingCount?: number` to `ShellNavSection` in `AppShell` so side menu sections can render shimmering placeholder items while data is loading.

## [0.2.1] - 2026-10-30

### Added
- **Icons (`@semi/ui`):** Added Lucide 24×24 stroke paths for `terminal` (`>_` prompt), `folder` (directory / Finder), `file` (document), `smartphone` (mobile device), and `branch` (git branch) into `ICONS`.

## [0.2.0] - 2026-10-30

### Added
- **Structural Layout & Page Components (`@semi/ui`):**
  - `AppShell` + `MobileTabBar` (`TAB_BAR_PAD`): 2-panel floating Bento frame on `bg-canvas` (`md:p-2 md:gap-2`), collapsible `w-52` ↔ `w-14` `rounded-2xl` sidebar with grouped `sections`, primary CTA slot, and mobile bottom navigation bar (plus "Menu" bottom sheet when an app has >5 routes).
  - `PageTitle` & `PageTabsTitle`: text-only `font-display` page heading (`22px–26px`) and underline group tabs (`h-[2.5px] bg-primary`).
  - `SubpageToolbar`: unified `STICKY_TOOLBAR` with `left` filters and `right` icon-only `BTN_PRIMARY BTN_ICON` + `SearchInput` + `RefreshButton`.
  - `KpiCard`: metric card with `18px–22px` `tabular-nums` value, flat coloured icon in label, and shimmer `loading` state.
  - `Modal`: shared portal dialog with `MODAL_BACKDROP`, `MODAL_PANEL`, `MODAL_HEAD`, `MODAL_CLOSE`, and `MODAL_FOOT`.
- **Form & Shell Style Constants (`@semi/ui/styles`):** `FIELD_LABEL`, `FIELD_INPUT`, `FIELD_TEXTAREA` (`bg-white/[0.05]` so inputs contrast inside `bg-field` modals), and `SHELL_OUTER`, `SHELL_ASIDE`, `SHELL_MAIN`, `SHELL_CONTAINER`.
- **Structural Linter Rules (`lint/semi-lint.mjs`):**
  - `legacy-shell-aside`: bans edge-to-edge `border-r` sidebars and `-translate-x-full` mobile hamburger drawers in favour of `AppShell` + `MobileTabBar`.
  - `legacy-ui-wrapper`: bans local `ui.tsx` wrapper barrels (`PageHeader`, `Select`, `Modal`, `Input`, `Textarea`, `Button`, `EmptyState`) that shadow `@semi/ui`.
  - `input-bg-field`: bans `bg-field` on inputs/textareas (invisible inside `bg-field` modals; enforces `FIELD_INPUT` / `FIELD_TEXTAREA`).
- **Monorepo & Structural Audit (`audit.mjs` & `init.mjs`):** Automatically discovers all frontend apps in a monorepo (`frontend/dashboard`, `frontend/store`, `web/`, `apps/*`) and audits structural alignment with 3D Noobs Studio.

## [0.1.0] - 2026-10-30

### Added
- **Design Tokens (`tokens/tokens.json` → `tokens/tokens.css`):** Dark surface scale (`canvas`, `app`, `panel`, `field`, `raised`, `line`, `line-hover`, `divider`), brand `primary-*` (`#00AE42`), semantic `emerald-*` / `amber-*` / `rose-*` / neutral `gray-*` palettes, and typography tokens (`--font-sans`, `--font-display`, `--font-mono`).
- **Base CSS (`styles/base.css`):** Shimmer skeleton keyframe, hidden scrollbar utility, focus-visible ring, and touch target resets.
- **Style Constants (`@semi/ui/styles`):**
  - `surfaces.ts`: `CARD`, `CARD_HOVER`, `CARD_ACTIVE`, `HERO`, `TILE`, `SECTION_*`, `COUNT_PILL`, `EMPTY`, `ICON_BTN*`, `STATUS_PILL`, `STATUS_DOT`, `STICKY_TOOLBAR`, `MODAL_*`.
  - `buttons.ts`: `BTN_PRIMARY`, `BTN_SECONDARY`, `BTN_DANGER`, `BTN_ICON`, `MODAL_BTN_*`.
  - `appChrome.ts`: `HEADER_ICON_*`, `headerPrimary`, `HEADER_PILL`, `VIEWPORT_*`.
- **Shared React Components (`@semi/ui`):** `Icon`, `IconTile`, `AppHeader`, `PageActions`, `Chip`, `Pills`, `CustomSelect`, `CustomCombobox`, `NumberInput`, `NumPadPopup`, `DatePicker`, `SearchInput`, `Pagination`, `SidePanel`, `RefreshButton`, `Skeleton` (`SkeletonCard`, `SkeletonGrid`, `SkeletonRows`, `PageSkeleton`), `confirmDialog` + `ConfirmHost`, `ExternalLink`, `Markdown`.
- **Linter (`lint/semi-lint.mjs`):** Zero-dependency CLI (`npx semi-lint`) with 15 hard rules, 7 ratchet rules, JSON output mode (`--json`), and per-project `semi-lint.json` configuration.
- **Agent Plugin (`plugin/`):** `semi-design` bundle for Antigravity and Claude Code including `rules/AGENTS.md`, `PostToolUse` auto-lint hook, and skills `semi-ui`, `/semi-init`, `/semi-audit`, and `/semi-update`.

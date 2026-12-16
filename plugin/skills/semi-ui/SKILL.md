---
name: semi-ui
description: Build or change UI in an app that uses the Semi Design System (@semi/ui) - a page, a form, a table, a dashboard, an AI chat or agent view, its texts in the brand's voice, or the app's density, type scale and text size. Finds the right Semi component or page block for each need (semi MCP tools or `npx semi search / docs / example / add`), starts from its example, composes it without local primitives, then checks with semi-lint. Use automatically for any UI work in a project with semi-lint.json or @semi/ui in package.json; the user does not need to type a command (/semi-ui also works).
---

# Build UI with Semi

This skill runs on its own whenever you build or change UI in a Semi app; users are not told to type `/semi-ui`.

The always-on rules (compose from `@semi/ui`, colour and the brand fill, type and spacing roles, screen states, words
and access, lint, what to run before finishing) are the Semi block in the app's `AGENTS.md` (no block: `/semi-check`).
This skill holds the rest: how to choose and build. Both apply.

The docs answer from the installed `@semi/ui`, so they match the version the app uses. Two equal ways in:

| Step | MCP tool (preferred) | Terminal |
|---|---|---|
| Which component fits a need | `semi_search { query }` | `npx semi search "<need in words>"` |
| Its page: when / instead / API / a11y | `semi_docs { name }` | `npx semi docs <id or Component>` |
| Code to start from | `semi_example { name, file? }` | `npx semi example <id> [file]` |
| Prop names of an export | `semi_props { name }` | `npx semi props <Component>` |
| Whole pages (dashboard, list, settings, agent) | `semi_block { id? }` | `npx semi blocks`, `npx semi add <id>` |

If neither works (`semi_status` answers, or `npx semi` is missing), the app has no `@semi/ui` 0.13+: new app →
`/semi-new-app`, existing app → `/semi-check`, older version → `/semi-sync`.

## Workflow

1. **Split the request into needs** in plain words ("filter orders by status", "pick a date range", "agent asks before
   sending"). Search each one; Vietnamese or English both work. Read `why` lines: they come from another component's
   "use something else when" table and usually name the right pick.
2. **Read the page of every component you will use** (`semi_docs`), at least *When to use*, *Use something else when*
   and *Accessibility*. Pick by meaning, not by look.
3. **A whole page:** start from a block (`semi add dashboard` writes `app/dashboard/page.tsx`; `--out <path>` to
   choose, never `--force` over the user's file without asking). Replace the sample data with the app's data and
   types; keep the Semi components and their order. Decide the one block the user came for and make it the biggest
   (`KpiCard featured` for the main number); plain sections and white space next to cards (`DESIGN_SYSTEM.md` §19).
4. **A part:** copy the closest example and adapt it. Examples import from `@semi/ui` only and type-check, so keep
   their props and structure; change data, labels and handlers.
5. **AI and agents:** also `FileTree`, `Citation` and `ContextMeter`; the *Agent workspace* block shows them together. A
   chat or assistant panel is a floating window that never blocks the page (`AIChat`, default `placement`): the app's
   chat goes once in the shell and stays everywhere, a page's chat in that page (or `scope`) and leaves with it. **The
   app's chat takes `history={useChatHistory(`assistant:${user.id}`, { load, save, remove })}`** (`"local"`: this browser; `remove` gives the
   list its Delete with undo),
   never `messages` / `busy` / `onNewChat`: the list of conversations ("Lịch sử", each row's first message and the time of
   its last, a ⋯ to delete), "new conversation", ‹ back and where it reopens
   are built in, so build none of them and never save which conversation is open. In `onSend` call
   `send(userMessage, pendingAnswer)` first, then stream into `update(thatId, …)`. A chat
   between people (short messages back and forth) is `MessageThread` + `ThreadMessage` with `ChatComposer sticky` after
   it; give a message `status` / `onRetry` while it goes, and write no scroll code. Email, tickets written as documents
   and other long reading are not chats: the **Mail** recipe below.
6. **Check** as the AGENTS block says (`semi a11y` checks contrast, field edges, names, focus rings and target size in
   both themes), fix every hit, and report what you used and any gap you filed.

## Rules while you build

Full rules: `node_modules/@semi/ui/docs/DESIGN_SYSTEM.md` (§0 first).

- **Shell** (`DESIGN_SYSTEM.md` §4): a page sits in `AppShell` (a one-screen tool: `AppHeader`) with `PageTitle`, or
  the title on the toolbar row (`SubpageToolbar title`, `TextTabs` for 2–4 sub-pages); a detail page opens with
  `MinimalHeader`. `AppShell` renders once in a `layout.tsx`, items route by `href` (not `onSelect` + `router.push`),
  the session check runs once in that layout (best on the server) with `BootLoader` as the only centred spinner, and
  content loading is a `loading.tsx` with `PageSkeleton` inside the shell, never a skeleton gate around it. The nav's
  one main action is `mainAction`; the app-wide things (the account `header.account`, the assistant `header.floatAction`, search in `header.actions`, `tools` / `toolsMenu`) are drawn by the shell in one strip at the bottom of the nav (on the account area's pages, the `settingsId` item and all under it, the header also shows who is signed in from `header.account`; write no copy of your own) (avatar, then Settings and other system items as icon buttons, then the assistant, search and tools; 5 slots at most, the 5th a "more" menu), not in the route header; a notification panel is a `tools` entry with `count` that opens a `Drawer` of `Item`s (which keeps the title and the page's `actions`); the avatar menu is the account menu (only an app with no avatar menu puts `ThemeSwitcher` in its settings page); an app's own choice about how it looks or reads (language…) goes in `account.preferences`, never a row of its own in Settings: on every device the shell lists the theme and `preferences` as "Giao diện", an item of Settings (`?sub=appearance`), and the avatar menu keeps account things only (an app with no Settings keeps one "Giao diện" item in it that opens a dialog); phone navigation: the bottom tab bar (`mobileNav="tabs"`, `mobileTabIds`) when the product owner says phones are a main way of use ("half the time on our phones"); when they say nothing, 5 nav items or fewer: tabs, more than 5: the drawer (the default, the header's menu button); an explicit request from the owner wins. With tabs the shell shows no `mainAction` on phones: the page where that job starts carries it in its title row (`md:hidden`). With tabs a phone has no header bar (C-105): give pages a title row, set `homeId` to the dashboard (`false`: none) and `settingsId` (default `settings`); header actions (search…) open from that screen only; the app's one main header action (the AI assistant, "Soạn thư") goes in `header.floatAction: { label, icon, onClick, opensChat }` instead of `actions` (a header button from `md`, a float button on every phone screen, with tabs or the drawer; `opensChat: true` when it opens the app's chat, so a minimised chat shows no second button; never a float button or FAB of your own), the account menu is a row on Settings and theme / language (`account.preferences`) are its "Giao diện" item, drawn by the shell: build neither (not a screen: the profile is one `SubNav` item there, never also a second entry beside the row), the way back is the parent crumb (`useRecordCrumb`); never rebuild a phone header. Titles keep their normal size (no `largeTitle` unless the product's owner asks); a record covers the tab bar, so name a record route with `useRecordCrumb`, and give a create route's `FormActions` `create` + `onCancel` (it covers the bar too). Sub-views of one area are nav
  `children` (closed until the parent is chosen, optional grey icon, no colour; when
  `useAppShell().submenuVisible` is false, add a page picker). A detail page names its record with
  `useRecordCrumb(label)` (a record opened in a reader or an overlay, `?open=`, is never a crumb); never draw a breadcrumb of your own at the top. From `md` (tablet and desktop) a page with a parent has the parents as a small uppercase link in the header and its large title in the content (Semi draws both: pass `title`). A nav item or sub-item that asks for
  attention takes a mark of Semi's; never your own number or dot in `right`.
- **A file someone attached** (a mail, a message, a record): `Attachment` in an `ItemGroup`, never a row of your own.
- **A company's logo** (a bank, a merchant, an e-wallet, a tech product): look it up first (`semi_logo`, or
  `npx semi logos search <words>`), use `<Logo name>` from `@semi/ui/logos`, then `npx semi logos add <id…>` (`--banks`
  when the bank comes from data) and commit `public/logos`. Not in the set: the name as text or `Avatar`
  (`docs/LOGOS.md`).
- **Which button** (`DESIGN_SYSTEM.md` §9): `subtle` (default) for ordinary actions, `surface` for toolbar actions,
  `inverse` for a card's or a list title row's main action (`size="xs" shape="round"` for the pill), `outline` beside
  it, `ghost` for icon buttons, `primary` for the commit of a page or modal (brand opt-ins: `brand`, `secondary`), `danger` (solid red) for deleting a stored record (it asks first), `danger-subtle` for a destructive
  action that is not the main one; discarding a draft or anything with an undo ("Bỏ thư") is a quiet `subtle` button. Sizes: `md` by default, `lg` only for the one call to action of a page header, `sm`
  in dense rows, `pill` for a small pill CTA. Attention counts: `CountBadge` / Button `badge`; a new item: `NewTag`.
- **Which tabs** (`DESIGN_SYSTEM.md` §4h): `PillTabs` for 5+ sections or sections with icons,
  `SegmentedControl` for 2–5 filter values shown in full with counts (not the deprecated `Pills`), big `TextTabs` for
  2–4 top-level views of a discovery or reading page as its heading, `FilterChipRow` for filters, `Tabs` for sections of
  one record, `ToggleGroup` for a mode; `useTabParam` for `?tab=` URL state. `Menu` for actions, `NavigationMenu` for
  site links, `Menubar` for tool commands.
- **One button per job:** the shell's `mainAction` wins from `md`, so that page's title row does not repeat it; below
  `md` the page carries it there (`className="md:hidden"`). Another job stays in the title row as `inverse`.
- **Which layout** (`DESIGN_SYSTEM.md` §4a; `Page`, `SubNav`, `ListReaderLayout`, `ReaderHeader`): **work** for lists,
  tables, workspaces, settings and catalogues; **reading** for article pages only (the display title); **two-column** for an area with sub-pages (240px `SubNav`
  card beside the content, under the title every page has; below `md` the SubNav is the list screen, drawn like iOS Settings (give items an `icon`; no `tone` unless the product's owner asks for coloured icons; group them into `sections`, account via `header.account`), and an item opens its own screen titled ‹ + its name (one item's actions go on `SubNavItem.actions`, never in `Page actions`, a `section ===` test or `useSubScreen()`: from `md` `Page` draws one title row over the content, the item's name and these actions (and the sub view's own list search, written in the sub view), in a 672px column, so write no heading of the item's name and no width; `SubNavItem.wide` for a table or grid, `Page split` for a split layout of your own, nothing for a `ListReaderLayout`, unless it mounts only after loading: pass `split` from the start, or the title row flashes; give actions an `icon`, which stands alone where the label does not fit on a phone), so title the page after the area, and keep `activeId` in plain state: the Page owns `?sub=`, no `useTabParam` for it, and it closes the open record on a switch, so no `close()` in `onSelect`; a form's values live in the page component, not in the section); **list + reader** for mail, tickets and chat
  (`hideList` when people need the room of the list, 1.5.0+, never a hide button of your own; a `SubNav` collapses to a rail by itself). Rhythm
  24 / 28 / 32 / 16 / 8 (`PageSection`, `PageGrid`). One heading style per page: `PageSection` titles over stacked
  blocks, or every block a titled card (`ItemGroup showLabel="inside"` beside charts), never both. Every layout sits in one centred container (max 1440px) with
  the content left aligned, so titles line up; `Page` owns its width and margins. **A page never narrows itself**
  (no `max-w-*` on `Page`, its body or a box around it, no container of your own, no margin above the title): only a
  form column or a section inside it may (`max-w-2xl`, never `mx-auto`). Lint: `page-narrowed`. A work page's `PageTitle` is 22 / 500 on the row of its main action;
  `variant="reading"` (44 / 500 display) only on reading pages. `font-display` only for the hero, a reading page's
  title, big tabs, editorial heads.
- **Actions** (`DESIGN_SYSTEM.md` §9, G1–G12): other ways to start the main job go under it in a `SplitButton`
  ("Thêm khách hàng" | ▾ Nhập từ file); `ButtonGroup` only for toggles or steps of one control; a table row has one
  inline action + ⋯ (`<Menu inRow>`: no fill of its own, the row is one panel), a card `CardActions` (always with `label`), a bulk bar one primary + ⋯; at most two icon-only
  buttons in a row beside ⋯ (⋯ does not count), a third goes into ⋯; a round icon button is `<Button iconOnly shape="round">`; a clickable card is
  `<Card onClick>`. A record of a list opens in a `DetailOverlay` with `useDetailParam` (`?open=`,
  `npx semi example detail-overlay`), not a new page, its actions in `actions` (one primary, a status change included, + ⋯), facts in `side`. Phones need nothing extra: these, `ReaderHeader`'s and a form's `FormActions` actions move to the header's top right by themselves, with large titles (§4 "A phone's headers"): never your own phone header or footer buttons. The ⌘K box is one
  `CommandPalette` in the root layout (pages add items with `useRegisterCommands`).
- **Hover & press** (`DESIGN_SYSTEM.md` §4g): `PRESS` (0.98; `PRESS_ICON` for an icon-only control, `PRESS_ROW` for a wide row, never a literal `active:scale-*`) for a custom control, `PRESSABLE` for the app's own clickable tile
  or row on a link; rows, cards and tiles never shrink.
- **States** (`DESIGN_SYSTEM.md` §19b, §13c): `EmptyState` (`first-use`, `no-results`), `ErrorState`, `NotFound`,
  `Forbidden`, `PageSkeleton shape`; each route group gets `loading.tsx`, `error.tsx`, `not-found.tsx`
  (`npx semi example states`). A list, grid or table never swaps its rows for a `Spinner`.
- **Feedback** (`DESIGN_SYSTEM.md` §14c): one toast API (`toast.success|error|warning|info`, `toast.undo(title, restore)`,
  `toast.promise`), no toast library or local wrapper (a touch device's toast is an iOS-style blurred banner that Semi draws: never
  your own `backdrop-blur`, `own-blur`); confirm-or-just-undo is your judgment (§14c): `confirmDelete({ name })`
  names the object and is followed by `toast.undo`; cancelling something that stays on record is
  `confirmDialog` with the verb ("Huỷ đơn" / `cancelLabel: "Giữ đơn"`), never "Xoá"; a link that looks like a button is
  `<Button href>`; other dialogs are
  `Modal` / `Drawer` / `confirmDialog` (`npx semi example toast`).
  Back / the back swipe already closes all of these (and menu sheets, the full-screen chat, an app dialog on `useDialog`):
  write no `popstate` / `history` handling for it. A dialog with typed work: its `onClose` keeps the draft or asks.
- **Forms** (`DESIGN_SYSTEM.md` §9b): `FormActions` (Huỷ ghost, then Lưu / Tạo, destructive on the left, sticky on a
  page, `placement="modal"` in a Modal footer), `Field kind="email|tel|number|money|url|search|password"`,
  `useFormValidation` + `FormErrorSummary` (error on blur then change, never a toast), page forms `max-w-2xl`
  (`npx semi example form-actions`).
- **List pages** (`DESIGN_SYSTEM.md` §4d): a list people search and filter opens with `StickyContextBar` (`SearchPill`
  with `BarActions` in `actions`, `FilterChipRow` with `sort` and `selection` from `sm`; on phones filters, sort and
  views sit behind the one `config` button in the search field), no `ResultLine`, filter and sort state in the URL
  (`useFilterParams`), chips on one line, never wrapped rows; **search sits with what it searches**, decided from what
  the page holds, so write it in `Page toolbar` either way (on a `SubNav` page, in the sub view it belongs to): a list
  alone under `AppShell` has it from md as an icon at the header's right end (`/` opens it), a sub view's list beside a
  `SubNav` has that icon on the panel's title row (keep its query in the sub view); a list beside a reader or another content panel (`ListReaderLayout`, or your own
  list pane marked `data-list-panel`) has the whole bar at the top of its panel; a `SubNav` or a `DetailOverlay` is no
  such panel; several lists on one page each search inside their own card (never a page bar); name the `label` after
  what it searches. Never lay them out by hand; on a phone the stuck row stands alone (no title, no `BarActions`, `‹` added by Semi; `SubpageToolbar` scrolls away), and a mail-style `Page fixed` + `ListReaderLayout` + `toolbar` scrolls as one by itself; the filter bar is the one sticky layer (a
  table's `stickyHeader` and a tab bar's `sticky` only when nothing else holds the top). Checkboxes show by default, no
  "Select" button: bulk actions swap in place on the filter row as rows are ticked (`useListSelection`); on phones a long
  press on a row starts. One sort: `useFilterParams`' `sort` gives `sortDef` (row and `config`) and `sort` / `setSort`
  for `DataTable` (with `defaultSort`), so menu and headers show one state; never a second. Every view of the list,
  phones included, reaches every row, never a bare `slice`: `DataTable pageSize`, else `usePagedList` (rows in memory,
  or `load` a server page) with `Pagination {...list.pager}` after the rows. A touch device (the primary pointer is coarse, any width: a phone, an
  iPad) and a phone width then have no page numbers: chunks load at the end of the list and Back keeps the place; a
  fine pointer keeps the pager. A feed or search result sets `paging="chunks"`; an admin table that needs a total, a jump
  or an export sets `paging="pages"`; a list with a footer to reach sets `loadMore="button"`. Never build a load-more or
  infinite scroll of your own (`LoadMore` for a cursor), never a touch test of your own (`useTouchDevice()`). A
  phone `Item` has one short thing in `meta` (amount or time; a status goes in `description`); a bulk action is a short
  verb with an `icon`; a row's name is a plain `<button>` / `Link`, never `Button`.
  **One filter with at most 10 options** ("All" not counted): show them all, `<FilterChipRow inline>`, on phones too
  (no `max-sm:hidden`; the sort goes to `config` + `OptionSheet`; the selection bar replaces the choices on the same
  line), unless the labels do not fit one row.
- **Shape and size** (`DESIGN_SYSTEM.md` §4): heights by size tier, 34px regular (44 on touch); SegmentedControl, PillTabs, Slider, Switch and chips are always capsules, Button, Toggle and ToggleGroup only at touch size, and SearchPill and the banner search field are always capsules; ordinary fields and containers are rounded rectangles; an inner shape is the outer radius minus its inset (`rounded-in-card-2`); one focus outline (`FOCUS_RING`), never `ring-*`.
- **Density budgets** (`DESIGN_SYSTEM.md` §4c, measured by `semi density`): at most three frames inside each other, four
  text sizes and three colours (brand + status) in one box, text 12px from a box's sides and 8px from its top and
  bottom, a list row at least `h-control` tall, 8px or more between boxes, one line between two things (no `border-b` on
  a card's last row).

## Draft first

A new screen, a layout change or a multi-step flow starts as a **draft**: an unlinked route (`app/(draft)/<name>/page.tsx`,
not in the nav) built from Semi components with typed mock fixtures next to it (`fixtures.ts`), and `?state=` to switch
between its states (`?state=empty`, `loading`, `error`, `many`). Check it at 375px and 1280px in both themes (your own
verification), then review it **live**: run the draft on a dev server and keep it up while the owner reviews. If the
screen needs a login, give a fictional seeded account, never a real or production one. Build the real page only after
they approve. Then delete the draft route and its fixtures; nothing outside the draft imports them. Small changes to an
existing screen skip the draft, and the owner may skip it for a task: then build the real page directly.

## Page recipes

Each recipe names the components in order, then its phone form. Start from the block or example named; replace the
sample data. Every page has its loading (`loading.tsx` → `PageSkeleton` of its shape; it pulses, never a shimmer
sheen, also on a register / sign-up page), error (`error.tsx` →
`ErrorState`) and empty states. The page change animation is off until the person turns on "Hiệu ứng chuyển trang" (the shell adds that switch to the "Giao diện" item of Settings); then a nav item or `SubNav` switch fades the content in once, and the sidebar's and `SubNav`'s selected mark slides (off: it moves at once; the phone's bottom tab bar has no tab-change motion at all): write nothing for it, show a skeleton while a list loads so slow rows rise in; only when the product owner wants it on for everybody put `<PageEnter defaultOn>` (or `<PageEnter disabled>` for none) once around the layout's `{children}`.

| Page | Desktop (1280) | Phone (375) |
|---|---|---|
| **List** (`semi add list-page`) | `Page layout="work"` · `PageTitle` + `actions` (title, `RefreshButton`, the one main action: `inverse` or `primary`, rest in `•••`) · `StickyContextBar` (`SearchPill` with `BarActions` in `actions` for pinned actions (outside the pill) and `config` for phones, `FilterChipRow` with `SegmentedControl` views in `leading`, `sort` and zero-shift `selection` via `useListSelection`, `max-sm:hidden`, no `ResultLine`) · `DataTable` (`activeRowId`) or `Card` / `Item` rows · a record opens in `DetailOverlay` (`useDetailParam`) | title row wraps its actions when out of width · filters, sort and views behind `SearchPill config` (`FilterSheet`) · a long press selects · rows as `Item`s or the table scrolling sideways · `DetailOverlay` full screen |
| **Detail** | `MinimalHeader` (no `left` under `AppShell`: the route header has the breadcrumb; one action) or the overlay above · facts as label / value rows in a `Card` · one main action (`SplitButton` when it has variants) + ⋯ `Menu` · related lists below | one column · in the overlay, `actions` is a bar pinned at the bottom; on a detail page, the header's one action + ⋯ · `Menu` opens as a bottom sheet |
| **Dashboard** (`semi add dashboard`) | `Page layout="work"` · `PageTitle` · one `KpiCard featured` bigger than the rest · a chart · the latest records | KPIs stack, the featured one first · charts full width |
| **Settings** (`semi add settings-page`) | `Page layout="work"`, left aligned, sections `max-w-2xl` (with `PillTabs`), or `layout="two-column"` (title on top, a 240px `SubNav` card beside the content; saved values above the `Page`, each section form keeps its typed draft and its own `useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) })` ("Rời đi" always drops the draft, a phone keeps the form mounted): `npx semi example settings-page`, the `sections` file; there `Page` draws each item's title and column) · tabbed settings: sections with `PageSection` (`text-section` heads) · rows with `Switch` (applies at once) and links · one save action (`FormActions`) for a form · a danger zone last | `SubNav` is the list screen, a tap opens the item's screen with a back row · `FormActions` sticky at the bottom |
| **Form** (`npx semi example form-actions`) | `Field` + `Input` / `CustomSelect` / `CustomCombobox` / `MultiCombobox` (`freeEntry` for mail recipients / tags) / `OptionCards` / `DatePicker` … in `FORM_PAGE` (max-w-2xl) · `text-overline` section labels for groups · a picker's option takes its mark as `icon` (channel, bank); leave `CustomSelect`'s `sheet` alone · `FormActions` (Huỷ, then Lưu / Tạo) · `useUnsavedGuard`, `useFormValidation` | one column · fields 16px · `FormActions` sticky above the keyboard |
| **List + reader** | `ListReaderLayout` + sticky `ReaderHeader` in `Page fixed` under `AppShell page="fixed"` (a shared layout passes `page` per route) (list card + reader card, independent scrollers, `?open=` via `useDetailParam`, `useRecordCrumb`; nothing preselected, `empty` until a pick) · a chat's reply box is `ChatComposer sticky` (send inside; `emptyAction` for "draft for me", `triggers` for / snippets; `npx semi example list-reader`) · `ReaderHeader`: wrapping title left, `[•••]` and one main action (Trả lời) right · its search and filters in `Page toolbar` (`StickyContextBar` + `SearchPill`) above both panes, never inside one, never `SearchInput` | the list; opening a record swaps to the reader with a Back button; the page's title, search and filters leave with the list · a detail panel's title is whole at rest and one line once scrolled, both drawn by `ReaderHeader` / `DetailOverlay`: pass `action` as the object with an `icon` (a narrow panel shows the icon), never clamp or re-title it yourself |
| **Mail** (email, a ticket written as a document; inbox of `npx semi example list-reader`) | the list + reader above · large title = subject, sender and time under it, then recipients, text, `Attachment`s; opens at the top; several mails are blocks, never bubbles · header: back, ⋯ (reply all, forward), **Trả lời** · reply / forward / new mail open the composer form (`Modal` or page, `MultiCombobox freeEntry`, `FormActions` "Gửi"), no box under the text · send = close + `toast.undo("Đã gửi thư", reopen, { onCommit: send })` | the record is a full screen: the same, top to bottom |
| **Article page** | `Page layout="reading"` (`titleVariant="reading"` → `font-display text-title-xl font-medium`) · `Prose` / `Markdown` · `PageSection` (`text-section` heads) | one column, the title at its phone size |
| **Empty state** | `EmptyState` `first-use` (one sentence, the action that fills the page; hide the title row's main action while it shows) or `no-results` (with "Xoá lọc") · `GuidedEmptyState` when the first use needs steps | compact, at most 40% of the screen |

**Boring defaults** (do these without being asked): a status is a `<Badge tone>` from one status → tone mapping for the
whole app (never a tone picked per screen), and every record header (`DetailOverlay`, `ReaderHeader`, a detail page's
`PageTitle` / `Page`) takes it as `state={{ tone, label }}` (the icon beside the title; the Badge stays in the body); numbers, money and dates formatted in one app helper (`Intl` with the product's locale, default `vi-VN`);
create and edit in a `Modal` for a few fields, a page for a long form; copy in the brand's voice and the product's language (default Vietnamese).

**Final check** for every page you built: screenshot it at 375 and 1280, in dark and light. Is the first record visible
without scrolling? Is there one `h1`? Is there at most one filled main button? Does every colour mean something?

## Control size: one per region

A dense region (a toolbar or filter bar over a table, an inspector) takes `controlSize="small"` (`DataTable`,
`FilterChipRow`, `Drawer`, `SegmentedControl`, `PillTabs`) or `data-control-size="small"` on its wrapper: 28px controls,
36px rows, 44px on touch. Do not mix `size="sm"` buttons with regular fields in one bar. A whole product default goes on
`<html data-control-size>` and as `"controlSize"` in `semi-lint.json` (compact density already defaults to small).

## The app's look: density, type scale and text size

Since 1.0 Semi has one look for every brand (no Flat / Soft / Sharp styles; a leftover `data-style` does nothing). What
a product still chooses: density, type scale and text size (the product's, not the brand's: one brand has a dense dashboard and a roomy store).
"Gọn hơn", "thoáng hơn", "chữ tiêu đề to hơn": `node "<path-to-this-skill>/../semi-new-app/scripts/look.mjs" --cwd "<dir>"` with `--density compact|regular|airy` and / or
`--type-scale even|contrast`; it sets `"density"` / `"typeScale"` in `semi-lint.json` and `data-density` /
`data-type-scale` on `<html>`. Never change paddings or text sizes by hand for this.

**Text size** (`@semi/ui` 1.5.0+; `docs/TOKENS.md` "Text size"): from 1.6.0 an app that sets nothing is `dense`. "chữ to
hơn" for the whole product ("chữ trên điện thoại nhỏ quá") is the same script with `--text-size standard`; "giữ cỡ chữ cũ"
(the v1.4.0 sizes) is `--text-size legacy`; back to the default: `--text-size dense`. It sets `"textSize"` and
`data-text-size` on `<html>` (the opt-out works only there, in the server-rendered tag; set after mount the app shows dense
first). Take `dense` unless the user wants larger content or the product is read on a phone (a store, a landing page):
`standard`. Never change an existing app's text size unasked; on 1.5.x nothing set is still the v1.4.0 sizes.
Under a text size fields are 17px and controls 44px on touch, labels take a second line, and Semi's rows grow: check
every page at 390, 820 (touch) and 1440. The type, icon and `truncate` rules of the AGENTS block are what make the app's
own code follow it (`docs/TOKENS.md` "Text size", "Icon sizes"; the `truncate` pair passes the lint from 1.5.1, in one
class string, not in `@apply`; `text-control` is 1.5.0+, older: `text-chrome`; a hand size that was not its role's:
`icon-unset-<n>` keeps it under `legacy`). An app's own `text-control` / `--color-control` must be renamed first.

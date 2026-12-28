# Shell, navigation, page layout, settings

Full rules: `DESIGN_SYSTEM.md` §4, §4a.

## The shell

- A page sits in `AppShell` (a one-screen tool: `AppHeader`) with `PageTitle`, or the title on the toolbar row
  (`SubpageToolbar title`, `TextTabs` for 2–4 sub-pages); a detail page opens with `MinimalHeader`.
- `AppShell` renders once in a `layout.tsx`; items route by `href` (not `onSelect` + `router.push`).
- The session check runs once in that layout (best on the server) with `BootLoader` as the only centred spinner; content
  loading is a `loading.tsx` with `PageSkeleton` inside the shell, never a skeleton gate around it.
- The nav's one main action is `mainAction`.
- The shell draws the app-wide things in one strip at the bottom of the nav, not in the route header: avatar, then Settings
  and other system items as icon buttons, then the assistant, search and tools; 5 slots at most, the 5th a "more" menu. You
  pass them: the account `header.account`, the assistant `header.floatAction`, search in `header.actions`, `tools` /
  `toolsMenu`. On the account area's pages (the `settingsId` item and all under it) the header also shows who is signed in
  from `header.account`; write no copy of your own.
- A notification panel is a `tools` entry with `count` that opens a `Drawer` of `Item`s (which keeps the title and the
  page's `actions`).
- The avatar menu is the account menu (only an app with no avatar menu puts `ThemeSwitcher` in its settings page).
- An app's own choice about how it looks or reads (language…) goes in `account.preferences`, never a row of its own in
  Settings: on every device the shell lists the theme and `preferences` as "Giao diện", an item of Settings
  (`?sub=appearance`), and the avatar menu keeps account things only (an app with no Settings keeps one "Giao diện" item in
  it that opens a dialog).
- Sub-views of one area are nav `children` (closed until the parent is chosen, optional grey icon, no colour; when
  `useAppShell().submenuVisible` is false, add a page picker).
- A nav item or sub-item that asks for attention takes a mark of Semi's: a `dot`; `count` only if the user asks. Never your
  own number or dot in `right`.

## Where am I

- A detail page names its record with `useRecordCrumb(label)` (a record opened in a reader or an overlay, `?open=`, is never
  a crumb); never draw a breadcrumb of your own at the top.
- From `md` (tablet and desktop) a page with a parent has the parents as a small uppercase link in the header and its
  large title in the content (Semi draws both: pass `title`).

## Phone navigation

- The bottom tab bar (`mobileNav="tabs"`, `mobileTabIds`) when the product owner says phones are a main way of use ("half
  the time on our phones"). When they say nothing: 5 nav items or fewer: tabs; more than 5: the drawer (the default, the
  header's menu button). An explicit request from the owner wins.
- With tabs the shell shows no `mainAction` on phones: the page where that job starts carries it in its title row
  (`md:hidden`).
- With tabs a phone has no header bar (C-105): give pages a title row, set `homeId` to the dashboard (`false`: none) and
  `settingsId` (default `settings`); header actions (search…) open from that screen only.
- The app's one main header action (the AI assistant, "Soạn thư") goes in
  `header.floatAction: { label, icon, onClick, opensChat }` instead of `actions`: a header button from `md`, a float button on
  every phone screen, with tabs or the drawer. `opensChat: true` when it opens the app's chat, so a minimised chat shows no
  second button. Never a float button or FAB of your own.
- The account menu is a row on Settings, and theme / language (`account.preferences`) are its "Giao diện" item, drawn by the
  shell: build neither (not a screen: the profile is one `SubNav` item there, never also a second entry beside the row).
- The way back is the parent crumb (`useRecordCrumb`); never rebuild a phone header.
- Titles keep their normal size (no `largeTitle` unless the product's owner asks). A record covers the tab bar, so name a
  record route with `useRecordCrumb`, and give a create route's `FormActions` `create` + `onCancel` (it covers the bar too).

## Which layout

`Page`, `SubNav`, `ListReaderLayout`, `ReaderHeader`:

| Layout | For |
|---|---|
| **work** | lists, tables, workspaces, settings, catalogues |
| **reading** | article pages only (the display title) |
| **two-column** | an area with sub-pages: a 240px `SubNav` card beside the content, under the title every page has |
| **list + reader** | mail, tickets, chat ([records.md](records.md)) |

- Rhythm 24 / 28 / 32 / 16 / 8 (`PageSection`, `PageGrid`).
- Every layout sits in one centred container (max 1440px) with the content left aligned, so titles line up; `Page` owns its
  width and margins. **A page never narrows itself** (no `max-w-*` on `Page`, its body or a box around it, no container of
  your own, no margin above the title): only a form column or a section inside it may (`max-w-2xl`, never `mx-auto`). Lint:
  `page-narrowed`.
- A work page's `PageTitle` is 22 / 500 on the row of its main action; `variant="reading"` (44 / 500 display) only on
  reading pages. `font-display` only for the hero, a reading page's title, big tabs, editorial heads.

### Two-column (`SubNav`)

- Below `md` the `SubNav` is the list screen, drawn like iOS Settings: give items an `icon` (no `tone` unless the product's
  owner asks for coloured icons), group them into `sections`, account via `header.account`. An item opens its own screen
  titled ‹ + its name.
- One item's actions go on `SubNavItem.actions`, never in `Page actions`, a `section ===` test or `useSubScreen()`. Give
  actions an `icon`, which stands alone where the label does not fit on a phone.
- From `md` `Page` draws one title row over the content: the item's name and these actions (and the sub view's own list
  search, written in the sub view), in a 672px column. So write no heading of the item's name and no width.
- `SubNavItem.wide` for a table or grid; `Page split` for a split layout of your own; nothing for a `ListReaderLayout`,
  unless it mounts only after loading: pass `split` from the start, or the title row flashes.
- Title the page after the area. Keep `activeId` in plain state: the Page owns `?sub=`, no `useTabParam` for it, and it
  closes the open record on a switch, so no `close()` in `onSelect`.
- A form's values live in the page component, not in the section.
- A `SubNav` collapses to a rail by itself.

## Recipe: Settings (`semi add settings-page`)

- **Desktop:** `Page layout="work"`, left aligned, sections `max-w-2xl` (with `PillTabs`), or `layout="two-column"` (title on
  top, a 240px `SubNav` card beside the content). There `Page` draws each item's title and column.
- Saved values live above the `Page`; each section form keeps its typed draft and its own
  `useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) })` ("Rời đi" always drops the draft, a phone keeps the form
  mounted): `npx semi example settings-page`, the `sections` file.
- Tabbed settings: sections with `PageSection` (`text-section` heads). Rows with `Switch` (applies at once) and links; one
  save action (`FormActions`) for a form; a danger zone last.
- **Phone:** `SubNav` is the list screen, a tap opens the item's screen with a back row; `FormActions` sticky at the bottom.

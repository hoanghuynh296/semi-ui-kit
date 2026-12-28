# Lists, tables, search, filters

Full rules: `DESIGN_SYSTEM.md` §4d (list pages), §4c (density).

## Recipe: List page (`semi add list-page`)

- **Desktop (1280):** `Page layout="work"` · `PageTitle` + `actions` (title, `RefreshButton`, the one main action: `inverse` or
  `primary`, rest in `•••`) · `StickyContextBar` (`SearchPill` with `BarActions` in `actions` for pinned actions, outside the
  pill, and `config` for phones; `FilterChipRow` with `SegmentedControl` views in `leading`, `sort` and zero-shift `selection`
  via `useListSelection`, `max-sm:hidden`; no `ResultLine`) · `DataTable` (`activeRowId`) or `Card` / `Item` rows · a record
  opens in `DetailOverlay` (`useDetailParam`, [records.md](records.md)).
- **Phone (375):** the title row wraps its actions when out of width · filters, sort and views behind `SearchPill config`
  (`FilterSheet`) · a long press selects · rows as `Item`s or the table scrolling sideways · `DetailOverlay` full screen.

## Search and filters

- A list people search and filter opens with `StickyContextBar` (`SearchPill` with `BarActions` in `actions`,
  `FilterChipRow` with `sort` and `selection` from `sm`). On phones filters, sort and views sit behind the one `config`
  button in the search field. No `ResultLine`. Filter and sort state is in the URL (`useFilterParams`). Chips on one line,
  never wrapped rows.
- **Search sits with what it searches**, decided from what the page holds, so write it in `Page toolbar` either way (on a
  `SubNav` page, in the sub view it belongs to):

  | The page holds | Where the search shows |
  |---|---|
  | A list alone under `AppShell` | from `md` an icon at the header's right end (`/` opens it) |
  | A sub view's list beside a `SubNav` | that icon on the panel's title row (keep its query in the sub view) |
  | A list beside a reader or another content panel (`ListReaderLayout`, or your own list pane marked `data-list-panel`) | the whole bar at the top of its panel; a `SubNav` or a `DetailOverlay` is no such panel |
  | Several lists | each inside its own card, never a page bar |

  Name the `label` after what it searches. Never lay these out by hand.
- On a phone the stuck row stands alone (no title, no `BarActions`, `‹` added by Semi; `SubpageToolbar` scrolls away), and a
  mail-style `Page fixed` + `ListReaderLayout` + `toolbar` scrolls as one by itself.
- The filter bar is the one sticky layer (a table's `stickyHeader` and a tab bar's `sticky` only when nothing else holds the
  top).
- **One filter with at most 10 options** ("All" not counted): show them all, `<FilterChipRow inline>`, on phones too (no
  `max-sm:hidden`; the sort goes to `config` + `OptionSheet`; the selection bar replaces the choices on the same line), unless
  the labels do not fit one row.
- One sort: `useFilterParams`' `sort` gives `sortDef` (row and `config`) and `sort` / `setSort` for `DataTable` (with
  `defaultSort`), so menu and headers show one state; never a second.

## Rows and columns

- A column is what people find, compare or act on. Two facts about one thing share a cell (name over meta). Short values
  stay on one line at 1280; `priority` on columns folds the rest on narrow screens.
- A table row has one inline action + ⋯ (`<Menu inRow>`). A row's name is a plain `<button>` / `Link`, never `Button`.
- A phone `Item` has one short thing in `meta` (amount or time; a status goes in `description`).
- A list, grid or table never swaps its rows for a `Spinner`.

## Choosing many

- Checkboxes show by default, no "Select" button: bulk actions swap in place on the filter row as rows are ticked
  (`useListSelection`); on phones a long press on a row starts.
- A bulk action is a short verb with an `icon`; a bulk bar has one primary + ⋯.

## Reaching every row

- Every view of the list, phones included, reaches every row, never a bare `slice`: `DataTable pageSize`, else
  `usePagedList` (rows in memory, or `load` a server page) with `Pagination {...list.pager}` after the rows.
- A touch device (the primary pointer is coarse, any width: a phone, an iPad) and a phone width then have no page numbers:
  chunks load at the end of the list and Back keeps the place; a fine pointer keeps the pager.
- A feed or search result sets `paging="chunks"`; an admin table that needs a total, a jump or an export sets
  `paging="pages"`; a list with a footer to reach sets `loadMore="button"`.
- Never build a load-more or infinite scroll of your own (`LoadMore` for a cursor), never a touch test of your own
  (`useTouchDevice()`).

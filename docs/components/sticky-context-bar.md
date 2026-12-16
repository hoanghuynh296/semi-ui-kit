# Sticky context bar

The top of a list page that sticks while the rows scroll under it (native `position: sticky`: Semi never moves the page, there is no snap or pin on search focus) and shows the page actions (BarActions, outside the pill at its right) while stuck. An upward scroll unsticks it at once. On a fixed page (a mail or ticket screen: the card stays, a list pane scrolls) it is stuck while that pane is scrolled, at every width; nothing to write.

## When to use

- A list, grid or table page with a search and filters people change while they scroll (customers, suppliers, products).
- In place of a SubpageToolbar when the page needs the wide search and the chip row.

## Use something else when

| Need | Use |
|---|---|
| A page with one or two filters and a few actions | SubpageToolbar |
| The page's create action and refresh | PageTitle actions, above this bar |
| Actions of one record | MinimalHeader or PageActions |

## Import

```tsx
import { StickyContextBar, BarActions } from "@semi/ui";
```

## Examples

### Suppliers list

```tsx
"use client";

import { useMemo, useState } from "react";
import {
  BarActions,
  Button,
  FilterChipRow,
  FilterPanel,
  Item,
  PageTitle,
  SearchPill,
  StickyContextBar,
  ViewSwitch,
  toast,
  type FilterDef,
  type ViewMode,
} from "@semi/ui";

const SUPPLIERS = [
  { name: "Hợp tác xã Tiêu Chư Sê", region: "highlands", item: "pepper", certified: true },
  { name: "Công ty Quế Văn Yên", region: "north", item: "cinnamon", certified: true },
  { name: "Hồi Lạng Sơn Xanh", region: "north", item: "anise", certified: false },
  { name: "Nông trại Tiêu Phú Quốc", region: "south", item: "pepper", certified: false },
  { name: "Gia vị Bình Phước", region: "south", item: "pepper", certified: true },
  { name: "Quế Trà My", region: "central", item: "cinnamon", certified: false },
];
const SPECS: Omit<FilterDef, "selected">[] = [
  { key: "item", label: "Mặt hàng", icon: "box", options: [{ value: "pepper", label: "Tiêu" }, { value: "cinnamon", label: "Quế" }, { value: "anise", label: "Hồi" }] },
  { key: "region", label: "Vùng", icon: "mapPin", options: [{ value: "north", label: "Miền Bắc" }, { value: "central", label: "Miền Trung" }, { value: "highlands", label: "Tây Nguyên" }, { value: "south", label: "Miền Nam" }] },
  { key: "certified", label: "Có chứng nhận", icon: "badgeCheck", kind: "switch" },
];
const SORTS = [
  { value: "name", label: "Tên A–Z" },
  { value: "recent", label: "Mới thêm" },
];

export default function StickyContextBarListPage() {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [sort, setSort] = useState("name");
  const [view, setView] = useState<ViewMode>("list");
  const [panel, setPanel] = useState(false);
  const filters: FilterDef[] = SPECS.map((s) => ({ ...s, selected: sel[s.key] ?? [] }));
  const onChange = (key: string, selected: string[]) => setSel({ ...sel, [key]: selected });
  const rows = useMemo(() => {
    const r = SUPPLIERS.filter(
      (s) =>
        s.name.toLocaleLowerCase("vi").includes(q.toLocaleLowerCase("vi")) &&
        (!sel.item?.length || sel.item.includes(s.item)) &&
        (!sel.region?.length || sel.region.includes(s.region)) &&
        (!sel.certified?.length || s.certified),
    );
    return sort === "name" ? [...r].sort((a, b) => a.name.localeCompare(b.name, "vi")) : r;
  }, [q, sel, sort]);
  const sortDef = { value: sort, onChange: setSort, options: SORTS };
  // the badge of the pill's config button: filter groups with a selection, plus 1 when the sort is not the default
  const active = filters.filter((f) => f.selected.length > 0).length + (sort !== SORTS[0].value ? 1 : 0);
  return (
    // the scrolling content panel of the page: STICKY_TOOLBAR bleeds into its side padding (px-4 sm:px-6, as AppShell's)
    <div className="w-full min-w-0 h-96 overflow-y-auto overscroll-contain rounded-card bg-panel px-4 sm:px-6 pt-2.5 pb-4">
      {/* the title row scrolls away with the page's action; the bar under it stays */}
      <PageTitle
        title="Nhà cung cấp"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Thêm nhà cung cấp" })}>
            Thêm nhà cung cấp
          </Button>
        }
      />
      <StickyContextBar label="Tìm và lọc nhà cung cấp">
        <SearchPill
          value={q}
          onChange={setQ}
          label="Tìm nhà cung cấp"
          placeholder="Tìm tên nhà cung cấp…"
          focusKey="/"
          config={{ onClick: () => setPanel(true), badge: active, open: panel }}
          actions={<BarActions actions={[{ key: "add", label: "Thêm nhà cung cấp", icon: "plus", primary: true, onSelect: () => toast({ title: "Thêm nhà cung cấp" }) }]} />}
        />
        <FilterChipRow
          className="max-sm:hidden"
          filters={filters}
          onChange={onChange}
          onClear={() => setSel({})}
          sort={sortDef}
          trailing={<ViewSwitch view={view} onViewChange={setView} />}
        />
      </StickyContextBar>
      <ul className={view === "grid" ? "grid grid-cols-2 gap-group" : "flex flex-col"}>
        {rows.map((s) => (
          <li key={s.name}>
            <Item title={s.name} description={`${SPECS[0].options?.find((o) => o.value === s.item)?.label} · ${SPECS[1].options?.find((o) => o.value === s.region)?.label}`} />
          </li>
        ))}
      </ul>
      <FilterPanel open={panel} onClose={() => setPanel(false)} filters={filters} onChange={onChange} onClear={() => setSel({})} sort={sortDef} resultCount={rows.length} />
    </div>
  );
}
```

## API

### StickyContextBar

The search and filter bar of a list page, pinned to the top of the scrolling content while the rows scroll under it.
The page writes it once (a `Page` `toolbar`); **where it is drawn follows what the page holds** (from 768px):
- **One list, table or grid and no other content panel:** the bar stays over it with the filter and sort rows, and its
  `SearchPill` is an icon at the right end of AppShell's route header. In a sub view of a two-column page with one
  content panel, that icon is on the panel's title row instead, beside the sub view's actions.
- **A list that shares the page with another panel** (`ListReaderLayout`, or your own pane marked `data-list-panel`): the
  whole bar is drawn at the top of that list's panel, the panel's width, search first. It sticks there. A scroll down
  takes the search away and a scroll up brings it back (a transform; never at the top, while focused, holding a query, or
  when the list is too short); a hidden panel takes the bar with it. Decided by structure, not by the width: an empty
  reader counts, a navigation panel (`SubNav`) or a detail over the list (`DetailOverlay`, a drawer) does not.
- Several lists on one page (a dashboard): no page bar; each card has its own `SearchPill`.
- Below 768px the bar is over the list as before, the search its first row.

Sticky behaviour (#150, round 114b B2): native, nothing else.
- `position: sticky` in the scroller it is drawn in: the browser sticks and scrolls it on every input. Semi never writes
  the scroll position, never snaps the page (no pin on focus, no hold after new results, no page-height floor) and has no
  wheel listener. A reader beside a list scrolls on its own and never changes the sticky state.
- `data-stuck` on the bar while it is held at the top (the shadow, the compact `BarActions`), read from its position.
- On a `Page fixed` (the card stays, a pane scrolls: a mail or ticket screen) the bar is stuck while that pane (the list of a
  `ListReaderLayout`) is scrolled, at every width from 664px; nothing to write.
- Filter, sort and search changes touch nothing: the page keeps its scroll position (the browser's), and a result list
  shorter than the view just ends sooner.
- From 1024px, a bar over the page without a header search: the filter slot sits beside the search while all of it shows
  (#380, #429), else under it.
- Exposes `data-stuck` (and `data-stuck-pane` on a fixed page), `data-searching` (the search field has focus),
  `data-list-search` (drawn in a list panel) and `data-search-hidden` on the bar, `data-sticky-host` on the scroller and
  `--semi-sticky-head` (the bar's height, where a `DataTable` header sticks) on it, clearing them on unmount.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` * | `React.ReactNode` |  | The search (SearchPill), then the filters slot: FilterChipRow, or for a page with one filter of few options its choices inline (SegmentedControl, a chip row, #385), or a select. From 1024px (lg) the two share one row while everything in a 16rem search and the FilterChipRow is fully visible; when something would be cut the filters drop to their own row and the search fills the first. The row keeps one width filtered, idle or selecting (see FilterChipRow), so these never change the number of rows. Any other slot sits beside the search when it has 16rem. Below 1024px they stack (the pill has `config`, the filters slot is `max-sm:hidden`, except a `FilterChipRow inline`). The list sits 16px under the bar. |
| `label` | `string` |  | Accessible name of the region ("Tìm và lọc khách hàng"); leave it out when the bar holds only a search. |
| `pin` | `boolean` | `true` | Enable the sticky position and its `data-stuck` / `data-searching` state (default `true`). |
| `className` | `string` |  |  |

### BarActions

Page actions shown **outside** the pill, at its right, while `StickyContextBar` is pinned (`data-stuck`): pass it to
`SearchPill`'s `actions`. They hide while the search field has focus (`data-searching`, 150ms fade, out of the
accessibility tree and taking zero layout space when hidden), so the pill takes the whole row then.

One action (and no `menu`) is its own round button; more than one are all in a single round `•••` menu button
(filled dots), the `primary` first, then the others in order, then `menu`. Buttons are 44px, as high as the pill.

| Prop | Type | Default | Description |
|---|---|---|---|
| `actions` * | `BarAction[]` |  | Primary and secondary page actions. |
| `menu` | `BarAction[]` |  | Extra overflow items, always inside the `•••` menu (after `actions`). |
| `moreLabel` | `string` |  | Accessible name and tooltip of the `•••` button (default locale `moreActions`). |
| `className` | `string` |  |  |

## Accessibility

- With label it is a search landmark (role=search) named for the page, so screen-reader users jump to it.
- BarActions hides its buttons out of flow and out of the accessibility tree while the bar is in its place or while the search field has focus.

## Notes

- **Search sits with what it searches (round 114d, F1; from 768px, nothing to write).** Write the bar in `Page toolbar` (a sub view of a `SubNav` page writes its own in its content: its search icon is then on the panel's title row, not in the header). **A list alone** (table, grid, rows): the bar stays over it with the filter and sort rows, and under `AppShell`'s route header its `SearchPill` is an icon at the header's right end (see Search pill); `BarActions` is not drawn there, and a bar that holds only the search is not drawn. **A list beside another content panel** (`ListReaderLayout`, or your own list pane marked `data-list-panel`): the whole bar is drawn at the top of that panel, search first, filters under it, pinned; only the search leaves on a scroll down (24px) and returns on a scroll up (16px), by a transform (never at the list's top, on a list too short to scroll that far, while the field has focus or holds a query; `/` brings it back). A hidden list takes its bar with it. Decided by structure, not by width. **Several lists** (a dashboard): no page bar; each card has its own search. The search of the bar is the child marked `data-bar-search` (a `SearchPill` marks itself).
- On a fixed page (`AppShell page="fixed"` + `Page fixed` + `ListReaderLayout`, a mail or ticket screen) the card does not scroll: the bar is stuck (`data-stuck`, shadow, compact look) while the list pane is scrolled, at every width, with no work by the product; the page's actions stay on its title row, so `BarActions` do not show there. Do not add a scroll listener of your own, and never write `scrollTop`.
- **Native sticky only (round 114b, B2).** The bar is `position: sticky`; Semi reads its state (`data-stuck`, `data-searching`) and never moves the page: focusing the search does not scroll to it, new results (filter, sort, search) do not hold or reset the scroll position (the browser keeps it, and clamps it when the list gets shorter), and the page has no minimum height for it. A product that wants the results back at the top scrolls there itself, on purpose.
- On a phone (below `md`) the stuck bar stands alone: no title bar or route header above it, no `BarActions` beside it, and Semi puts a back button at its start where the screen has a parent. Draw no title, back or action of your own in it.
- **Same row where the search stays in a bar over the page (#380, #429; product-agnostic).** From 1024px (`lg`) the filter slot sits beside the search, which is then 16rem, exactly while everything on both is fully visible; as soon as something would be cut the slot takes its own row and the search fills the first. A `FilterChipRow` needs the same width filtered, idle and selecting, so none of these changes the number of rows: every control hugs its content (a `multi` or `single` chip up to 160px, a longer value ends in "…", in full in its `title`) and reserved room is free space of the row, never a widened control; "Xoá lọc" is an icon button; the bulk action shows its `icon` alone (name and `title` kept; give it one, without it the action keeps its text) and the selection bar lies over the end of the row, adding no width. Options that load late change no width. What the app puts on the row counts as it is: `leading` views, `switch` and `action` chip labels, and every choice of an `inline` filter (its row count settles when those options arrive). On its own row and still too narrow, the chips scroll. Any other slot (a select, a `SegmentedControl`) sits beside the search when it has 16rem. CSS only: nothing is measured, nothing jumps on load. `StickyContextBar` does it for its children (the search first, then one filters slot: `FilterChipRow`, a select, or the inline choices of a one-filter page, #385); the stuck bar keeps the same layout, and the pinned actions share the search's 16rem, so the filters do not move. Below 1024px they stack; below 640px the pill has `config` (one round filters-and-sort button), the filter slot is `max-sm:hidden` (except a `FilterChipRow` with `inline` in effect, which stays, §4d). A search alone stays full width. Test: `tests/same-row.spec.ts`.
- One per page, right under the page heading: PageTitle with `actions` (the page's one `inverse` or `primary` action + `•••` / RefreshButton) or TextTabs. Pass `<BarActions actions={…} menu={…} />` in SearchPill's `actions` prop so the page actions appear at the right of the pill, outside it, when the title row scrolls out of view: one action is a round button, several are one round `•••` menu (primary first). On phones give SearchPill `config` (one round filters-and-sort button in the pill that opens FilterSheet, badge = filter groups with a selection + 1 when the sort is not the default) instead of a PhoneFilterBar row.
- 1.0 list pages have no result-count row: the list sits 16px under the filter row, and `sort` + `selection` (managed with `useListSelection`) live on FilterChipRow. Lists show checkboxes by default, no "Select" button; on a touch device (phone, iPad) selection starts with a long press.
- Desktop and iPad show FilterChipRow (max-sm:hidden), phones SearchPill `config` + FilterSheet: same filters, same state. With FilterChipRow `inline` (one short filter) the row stays on phones too (no max-sm:hidden). Views and selection change nothing: views are a row of the sheet, the selection bar lies over the search.
- The page's views (Đang mở · Đã đóng · Tất cả) are `SegmentedControl` in FilterChipRow `leading` from sm and `config.views` on phones: same state, usually a plain param (?view=) written with useFilterParams().setParams. The default view may be other than “all”; leave it out of the URL.
- Phone chrome: with SearchPill `config` the bar is one row.
- Under a sticky RouteHeader in the document scroller, the frame sets `--semi-bar-top` (the header's height: 56px, 60 from lg, so `style={{ "--semi-bar-top": "var(--bar)" }}` with `className="[--bar:3.5rem] lg:[--bar:3.75rem]"`) in its style attribute, and the bar sticks under the header (1.5.0+). Nothing set: at the top. Not needed in AppShell.
- **One filter with at most 10 options (#385):** show them all in the filter slot with `<FilterChipRow inline>` (segmented or chips) and keep that row on phones; see Filter chip row.

<!-- GENERATED by scripts/build-docs.mjs from examples/sticky-context-bar/ and the types in src/ -->

# Filter chip row

A list page's filters as one line of chips (icon, label, chevron; solid with the value or count when on). Each chip opens a small multi-select popover, a single-choice chip a radio menu (“Hộp thư: Tất cả”), a switch chip toggles; a `searchable` filter gets a search field over its options (a single one then opens a combobox + listbox); the page's views (SegmentedControl) can lead the row; the row scrolls sideways with ‹ › when it overflows, shows “Xoá lọc” while a filter is on and ends with `sort`, zero-shift `selection` (bulk actions while rows are ticked, via `useListSelection`) and `ViewSwitch`. `inline` shows every option of a page's one filter (at most 10) on the row instead. State in the URL with useFilterParams or the filterParams helpers.

## When to use

- The filters of a list, grid or table page on desktop and iPad (md+), and on a phone too with `inline`, with its SearchPill in a StickyContextBar.
- Facets with a few to a few hundred values each (status, channel, owner, country), more than one value at a time; turn on `searchable` for the long ones.
- A single-choice facet (mailbox, folder, warehouse, workspace) with a default option: FilterSpec kind "single" with clearValue.
- A list page with exactly one filter of at most 10 options: `inline` shows them all on the row, one tap each.

## Use something else when

| Need | Use |
|---|---|
| Filters on a phone | SearchPill config + FilterSheet (below 640px), also with views and selection; one short filter: `inline` |
| One choice among 2–5 views of the same list | SegmentedControl in FilterChipRow leading (`config.views` on phones), or TextTabs as the heading |
| Picking a value in a form field, not filtering a list | MultiCombobox (single for one value) |

## Import

```tsx
import { FilterChipRow, FilterChip, FilterOptions, useFilterParams, readFilters, writeFilters, clearFilters, replaceFilters, writeSearch, readSort, writeSort } from "@semi/ui";
```

## Examples

### State in the URL, with ViewSwitch

```tsx
"use client";

import { FilterChipRow, ViewSwitch, useFilterParams, type ViewMode } from "@semi/ui";

const ORDERS = [
  { id: "1024", status: "new", channel: "shopee", paid: true },
  { id: "1025", status: "packing", channel: "web", paid: true },
  { id: "1026", status: "new", channel: "web", paid: false },
  { id: "1027", status: "shipped", channel: "shopee", paid: true },
  { id: "1028", status: "packing", channel: "store", paid: false },
];

export default function FilterChipRowUrlState() {
  // state lives in the URL (?o.status=new&o.paid=1): reload, share a link, Back / Forward all keep it
  const f = useFilterParams(
    [
      { key: "status", label: "Trạng thái", icon: "activity", options: [
        { value: "new", label: "Mới", count: 2 },
        { value: "packing", label: "Đang đóng gói", count: 2 },
        { value: "shipped", label: "Đã giao", count: 1 },
      ] },
      { key: "channel", label: "Kênh bán", icon: "store", options: [
        { value: "shopee", label: "Shopee" },
        { value: "web", label: "Website" },
        { value: "store", label: "Cửa hàng" },
      ] },
      { key: "paid", label: "Đã thanh toán", icon: "check", kind: "switch" },
    ],
    { prefix: "o." },
  );
  const view: ViewMode = f.params.get("view") === "grid" ? "grid" : "list";
  const rows = ORDERS.filter(
    (o) =>
      (!f.values.status.length || f.values.status.includes(o.status)) &&
      (!f.values.channel.length || f.values.channel.includes(o.channel)) &&
      (!f.values.paid.length || o.paid),
  );
  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      <FilterChipRow
        filters={f.filters}
        onChange={f.onChange}
        onClear={f.onClear}
        trailing={<ViewSwitch view={view} onViewChange={(v) => f.setParams({ view: v === "list" ? null : v }, "replace")} />}
      />
      <p className="text-ui text-muted">{rows.map((o) => `#${o.id}`).join(" · ") || "—"}</p>
    </div>
  );
}
```

### Views and single-choice filters

```tsx
"use client";

import { useState } from "react";
import { FilterChipRow, SegmentedControl, type FilterDef } from "@semi/ui";

const MAIL = [
  { id: "Báo giá tiêu đen", box: "sales", folder: "inbox", open: true },
  { id: "Đơn đặt hàng quế", box: "sales", folder: "inbox", open: false },
  { id: "Hoá đơn tháng 10", box: "billing", folder: "archive", open: false },
  { id: "Hỏi giá hồi", box: "support", folder: "inbox", open: true },
];
const VIEWS = [
  { key: "open", label: "Chưa xử lý" },
  { key: "all", label: "Tất cả" },
];

export default function FilterChipRowViews() {
  // the default view is "Chưa xử lý", not "all"
  const [view, setView] = useState("open");
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const filters: FilterDef[] = [
    {
      key: "box",
      label: "Hộp thư",
      icon: "inbox",
      kind: "single",
      clearValue: "all",
      options: [
        { value: "all", label: "Tất cả" },
        { value: "sales", label: "Bán hàng", count: 2 },
        { value: "billing", label: "Kế toán", count: 1 },
        { value: "support", label: "Hỗ trợ", count: 1 },
      ],
      selected: sel.box ?? [],
    },
    {
      key: "folder",
      label: "Thư mục",
      icon: "folder",
      kind: "single",
      options: [
        { value: "inbox", label: "Hộp thư đến" },
        { value: "archive", label: "Lưu trữ" },
      ],
      selected: sel.folder ?? [],
    },
  ];
  const box = sel.box?.[0] ?? "all";
  const rows = MAIL.filter((m) => (view === "all" || m.open) && (box === "all" || m.box === box) && (!sel.folder?.length || sel.folder.includes(m.folder)));
  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      <FilterChipRow
        leading={<SegmentedControl label="Trạng thái thư" value={view} onChange={setView} options={VIEWS} />}
        filters={filters}
        onChange={(key, selected) => setSel({ ...sel, [key]: selected })}
        onClear={() => setSel({})}
      />
      <p className="text-ui text-muted">{rows.map((m) => m.id).join(" · ") || "—"}</p>
    </div>
  );
}
```

### More chips than fit

```tsx
"use client";

import { useState } from "react";
import { FilterChipRow, type FilterDef } from "@semi/ui";

const SPECS: Omit<FilterDef, "selected">[] = [
  { key: "status", label: "Trạng thái", icon: "activity", options: [{ value: "new", label: "Mới" }, { value: "quoting", label: "Đang báo giá" }, { value: "won", label: "Đã chốt" }] },
  { key: "country", label: "Quốc gia", icon: "mapPin", options: [{ value: "DE", label: "Đức" }, { value: "AE", label: "UAE" }, { value: "IN", label: "Ấn Độ" }] },
  { key: "owner", label: "Phụ trách", icon: "user", options: [{ value: "ha", label: "Trần Thu Hà" }, { value: "nam", label: "Lê Hoàng Nam" }] },
  { key: "source", label: "Nguồn", icon: "database", options: [{ value: "fair", label: "Gulfood 2026" }, { value: "web", label: "Website" }] },
  { key: "mail", label: "Thư", icon: "mail", options: [{ value: "sent", label: "Đã gửi" }, { value: "replied", label: "Đã trả lời" }] },
  { key: "product", label: "Mặt hàng", icon: "box", options: [{ value: "pepper", label: "Tiêu đen" }, { value: "cinnamon", label: "Quế" }] },
  { key: "big", label: "Từ 100 tấn/năm", icon: "gauge", kind: "switch" },
];

export default function FilterChipRowMany() {
  // local state; the row scrolls sideways with ‹ › when the chips do not fit
  const [sel, setSel] = useState<Record<string, string[]>>({ country: ["DE", "AE"] });
  const filters: FilterDef[] = SPECS.map((s) => ({ ...s, selected: sel[s.key] ?? [] }));
  return (
    <div className="w-full min-w-0 max-w-xl">
      <FilterChipRow filters={filters} onChange={(key, selected) => setSel({ ...sel, [key]: selected })} onClear={() => setSel({})} />
    </div>
  );
}
```

### Search in long lists (searchable)

```tsx
"use client";

import { useEffect, useState } from "react";
import { FilterChipRow, type FilterDef, type FilterOption } from "@semi/ui";

const ISO =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");

// about 250 countries, named by the browser (after mount, so the server render and hydration agree)
function useCountries(): FilterOption[] | undefined {
  const [list, setList] = useState<FilterOption[]>();
  useEffect(() => {
    const names = new Intl.DisplayNames(["vi"], { type: "region" });
    setList(ISO.map((c, i) => ({ value: c, label: names.of(c) ?? c, count: (i * 13) % 29 })).sort((a, b) => a.label.localeCompare(b.label, "vi")));
  }, []);
  return list;
}

// 1300 made-up goods codes; some labels are long and wrap
const GOODS = ["Cà phê", "Hồ tiêu", "Hạt điều", "Gạo", "Chè", "Quế", "Hoa hồi", "Cao su", "Gỗ dán", "Sợi bông", "Giày thể thao", "Áo len", "Gốm sứ", "Thép cuộn", "Dây cáp điện", "Máy bơm", "Linh kiện nhựa", "Bao bì giấy", "Nước mắm", "Tôm đông lạnh", "Cá tra phi lê", "Thanh long", "Xoài sấy", "Dừa nạo", "Mật ong", "Đồ nội thất"];
const FORMS = ["nguyên hạt", "đã xay", "đã rang", "đông lạnh", "sấy khô", "đóng hộp", "dạng rời", "chưa gia công", "đã gia công", "loại khác"];
const CODES: FilterOption[] = [
  { value: "all", label: "Tất cả" },
  ...Array.from({ length: 1300 }, (_, i) => {
    const code = `${String(Math.floor(i / 20) + 1).padStart(2, "0")}${String((i % 20) + 1).padStart(2, "0")}`;
    const tail = i % 17 === 3 ? ", kể cả mảnh vụn và phụ phẩm, đã hoặc chưa đóng gói để bán lẻ" : "";
    return { value: code, label: `${code} · ${GOODS[i % GOODS.length]} ${FORMS[(i + Math.floor(i / 26)) % FORMS.length]}${tail}`, count: (i * 7) % 43 };
  }),
];

export default function FilterChipRowSearchable() {
  const countries = useCountries();
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const filters: FilterDef[] = [
    // turn search on for long lists only
    { key: "country", label: "Quốc gia", icon: "mapPin", options: countries, searchable: (countries?.length ?? 0) > 10, selected: sel.country ?? [] },
    { key: "code", label: "Mã hàng", icon: "package", kind: "single", clearValue: "all", options: CODES, searchable: true, selected: sel.code ?? [] },
    { key: "status", label: "Trạng thái", icon: "activity", options: [{ value: "new", label: "Mới" }, { value: "won", label: "Đã chốt" }], selected: sel.status ?? [] },
  ];
  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      <FilterChipRow filters={filters} onChange={(key, selected) => setSel({ ...sel, [key]: selected })} onClear={() => setSel({})} />
      <p className="text-ui text-muted tabular-nums">
        {Object.entries(sel).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(", ")}`).join(" · ") || "Chưa lọc"}
      </p>
    </div>
  );
}
```

### One filter shown in full: segmented

```tsx
"use client";

import { useState } from "react";
import { FilterChipRow, OptionSheet, SearchPill, StickyContextBar, useFilterParams } from "@semi/ui";

const ORDERS = [
  { id: "1024", customer: "Nguyễn An", status: "new", total: 320 },
  { id: "1025", customer: "Trần Bình", status: "packing", total: 180 },
  { id: "1026", customer: "Lê Chi", status: "new", total: 540 },
  { id: "1027", customer: "Phạm Dũng", status: "shipped", total: 260 },
];

export default function FilterChipRowInline() {
  // one filter, one of 3 options + "Tất cả": a segmented control on the row, its value in the URL (?i.status=new)
  const f = useFilterParams(
    [
      {
        key: "status",
        label: "Trạng thái",
        kind: "single",
        clearValue: "all",
        options: [
          { value: "all", label: "Tất cả" },
          { value: "new", label: "Mới" },
          { value: "packing", label: "Đang đóng gói" },
          { value: "shipped", label: "Đã giao" },
        ],
      },
    ],
    { prefix: "i.", sort: { defaultSort: { key: "id", dir: "asc" }, options: [{ value: "id.asc", label: "Mã đơn" }, { value: "total.desc", label: "Giá trị cao" }] } },
  );
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const rows = ORDERS.filter((o) => (!f.values.status.length || f.values.status.includes(o.status)) && o.customer.toLocaleLowerCase("vi").includes(q.toLocaleLowerCase("vi")));
  if (f.sort?.key === "total") rows.sort((a, b) => b.total - a.total);
  return (
    <div className="flex flex-col w-full min-w-0">
      <StickyContextBar pin={false} label="Tìm và lọc đơn hàng">
        {/* phones: the choices stay on the row; the sort moves to the pill's config button */}
        <SearchPill value={q} onChange={setQ} label="Tìm đơn hàng" config={{ onClick: () => setOpen(true), badge: f.sort?.key === "total" ? 1 : 0, open, label: "Sắp xếp" }} />
        <FilterChipRow inline filters={f.filters} onChange={f.onChange} onClear={f.onClear} sort={f.sortDef} />
      </StickyContextBar>
      <p className="text-ui text-muted">{rows.map((o) => `#${o.id}`).join(" · ") || "—"}</p>
      {/* the sort alone: a FilterSheet would add "Đặt lại", which clears the filter on the row */}
      <OptionSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Sắp xếp"
        options={f.sortDef!.options}
        selected={[f.sortDef!.value]}
        single
        clearable={false}
        onChange={([v]) => v && f.sortDef!.onChange(v)}
      />
    </div>
  );
}
```

### One filter shown in full: chips

```tsx
"use client";

import { FilterChipRow, useFilterParams } from "@semi/ui";

const CHANNELS = [
  { value: "web", label: "Website" },
  { value: "shopee", label: "Shopee" },
  { value: "lazada", label: "Lazada" },
  { value: "tiktok", label: "TikTok" },
  { value: "store", label: "Cửa hàng" },
  { value: "phone", label: "Điện thoại" },
];
const DAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];

export default function FilterChipRowInlineChips() {
  // multi-select: one toggle chip per option (?c.channel=web&c.channel=shopee); "Xoá lọc" is the "all" state
  const channel = useFilterParams([{ key: "channel", label: "Kênh bán", options: CHANNELS }], { prefix: "c." });
  // one of 6 to 10: a single-select chip row with the "Tất cả" chip first
  const day = useFilterParams(
    [{ key: "day", label: "Ngày giao", kind: "single", clearValue: "all", options: [{ value: "all", label: "Tất cả" }, ...DAYS.map((label, i) => ({ value: String(i + 2), label }))] }],
    { prefix: "d." },
  );
  return (
    <div className="flex flex-col gap-4 w-full min-w-0">
      <FilterChipRow inline filters={channel.filters} onChange={channel.onChange} onClear={channel.onClear} />
      <FilterChipRow inline filters={day.filters} onChange={day.onChange} onClear={day.onClear} />
    </div>
  );
}
```

### Too many options to show in full

```tsx
"use client";

import { FilterChipRow, useFilterParams } from "@semi/ui";

const PROVINCES = ["Hà Nội", "Hải Phòng", "Quảng Ninh", "Thanh Hoá", "Nghệ An", "Huế", "Đà Nẵng", "Khánh Hoà", "Gia Lai", "Lâm Đồng", "Đồng Nai", "Cần Thơ"];

export default function FilterChipRowInlineOver() {
  // 12 options are too many to show: `inline` leaves the usual chip with its (searchable) popover
  const f = useFilterParams(
    [{ key: "province", label: "Tỉnh thành", icon: "mapPin", searchable: true, options: PROVINCES.map((label, i) => ({ value: `p${i + 1}`, label })) }],
    { prefix: "p." },
  );
  return <FilterChipRow inline className="w-full" filters={f.filters} onChange={f.onChange} onClear={f.onClear} />;
}
```

## API

### FilterChipRow

The filter chips of a list page on one line. When they overflow, the row scrolls sideways and ‹ › buttons appear
(hidden from screen readers and the tab order: every chip is reachable by Tab, which scrolls it into view).
"Xoá lọc" shows while a filter is on; `leading` (the page's views as SegmentedControl) sits before the chips; `sort`,
`selection` (while rows are ticked, `"n đã chọn"` + bulk actions in place, at the same height) and `trailing` (`ViewSwitch`) sit
at the right end.

In a `StickyContextBar`, from lg, the row needs the same width filtered, idle or selecting, so the bar never changes its
number of rows. Every control hugs its content (a chip and the sort up to a cap); what they could still grow by, and
"Xoá lọc" (an icon button there), is free space the row holds. The bulk action shows its icon alone (without an `icon`
it keeps its text) and the selection bar lies over the end of the row, adding no width. There `className` cannot set
the row's width from lg.

On phones (below 640px) a list page hides this row (`max-sm:hidden`) behind `SearchPill config`; while rows are ticked
its selection bar lies over the search.

| Prop | Type | Default | Description |
|---|---|---|---|
| `filters` * | `FilterDef[]` |  |  |
| `onChange` * | `(key: string, selected: string[]) => void` |  |  |
| `onClear` | `() => void` |  | Clears every filter; the "Xoá lọc" button shows while one is on. |
| `leading` | `React.ReactNode` |  | Before the chips: the page's views (`<SegmentedControl>`: Đang mở · Đã đóng · Tất cả), on phones `SearchPill config.views`; twin of PhoneFilterBar's `typeItems`. A view is not a filter: "Xoá lọc" leaves it alone. Keep it short (2–5 views); it does not scroll. |
| `trailing` | `React.ReactNode` |  | Extra tools at the end of the row (e.g. `ViewSwitch`). Replaced in place while `selection` is active; in a `StickyContextBar` they stay mounted meanwhile (hidden and inert, like the sort), so their state and effects live on. |
| `sort` | `SortDef` |  | Sort menu at the right end of the filter row. |
| `selection` | `ListSelection` |  | Bulk actions replacing the right side at the same height while rows are ticked (zero list shift). |
| `label` | `string` |  | Accessible name of the chip group (default "Bộ lọc"; with `inline` in effect, the filter's label). |
| `inline` | `boolean` | `false` | Show every option of the page's one filter on the row, one tap each, instead of a chip with a popover. It takes effect when `filters` holds exactly one `multi` or `single` filter with at most 10 options and there is no `leading`: a single filter with a `clearValue` option and up to 5 others is a SegmentedControl, else one toggle chip per option. The `clearValue` option is not counted, also when it is a default view rather than "All" (up to 6 segments or 11 chips then). With more options, more filters, another kind or `leading` views the row is as without it; while the options are still empty (loading) the row holds its height and shows none; there is no loading or error state, so when a load failed or came back empty, pass `inline={false}` (the usual chip, disabled for a single filter) or leave the row out, else its place stays blank. Leave it off where the labels are too long for one row. While in effect, keep the row on phones (no `max-sm:hidden`, no PhoneFilterBar): it scrolls sideways; below 640px `sort` and `trailing` are hidden (the sort goes to SearchPill `config`), and so is "Xoá lọc" beside a SegmentedControl ("All" does it). A `selection` is then entered by ticking a row (keep the rows' checkboxes shown), and its bar takes the place of the choices on the same line. |
| `controlSize` | `'small' \| 'regular' \| 'large'` |  | Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). |
| `className` | `string` |  |  |

### FilterChip

One filter facet as a chip. A `multi` filter opens a popover of checkboxes (aria-expanded on the chip); a `switch`
filter toggles on click (aria-pressed); a `single` filter opens a menu of radio items (`menuitemradio`) and always
reads "Hộp thư: Tất cả". Active (a value other than `clearValue`), it turns solid (`bg-inverted`) and shows the one
value or the count. In a `StickyContextBar`, from lg, a `multi` or `single` chip is 160px wide and a longer text ends
in "…", in full in its `title`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `def` * | `FilterDef` |  |  |
| `onChange` * | `(selected: string[]) => void` |  |  |

### FilterOptions

The checkbox list of one multi filter (FilterChip's popover, FilterPanel's accordion). With `def.searchable` a search
field sits above it: ↑/↓ walk the field and the boxes; Escape clears the query first (the next one closes).

| Prop | Type | Default | Description |
|---|---|---|---|
| `def` * | `FilterDef` |  |  |
| `onChange` * | `(selected: string[]) => void` |  |  |
| `className` | `string` |  |  |

## Accessibility

- Every chip is a button: a multi chip has aria-haspopup=dialog and aria-expanded (its popover traps nothing, Escape returns focus to the chip); a switch chip has aria-pressed.
- A single chip has aria-haspopup=menu; its options are menuitemradio with aria-checked, the menu opens on the checked one (↑/↓, Enter / Space pick, Escape returns to the chip). Its visible name is the filter and its value (“Hộp thư: Tất cả”).
- An active chip's name says the filter and its value (“Quốc gia: Đức”, or “Quốc gia · 2”); the options are named checkboxes in a group named after the filter.
- The ‹ › buttons are for the pointer only (aria-hidden, out of the tab order): Tab reaches every chip and scrolls it into view.
- A searchable filter's field is named “Tìm kiếm <filter>”. In a multi popover the field gets focus (on a device with a physical keyboard; on touch the popover holds it until the field is tapped), ↑/↓ walk the field and the checkboxes. A searchable single chip has aria-haspopup=dialog: its field is a combobox (aria-controls, aria-activedescendant) over a listbox of options (aria-selected on the chosen one), it opens on the chosen option, ↑/↓ Home End move, Enter picks the active option, closes and returns to the chip (with an empty query the chosen option is active; with none, Enter closes with no change). Escape clears the query first, the next one closes. Keys of an input method (Telex) never pick or close.
- With `inline`: up to 5 options with “All” are a radiogroup named after the filter (arrows and Home / End move, Enter / Space pick, one history entry per pick); else one toggle button per option (aria-pressed; Tab, Space / Enter) in a group named after the filter.

## Notes

- **Same row on wide screens (#380, #429; product-agnostic).** From 1024px (`lg`) the filter slot sits beside the search, which is then 16rem, exactly while everything on both is fully visible; as soon as something would be cut the slot takes its own row and the search fills the first. A `FilterChipRow` needs the same width filtered, idle and selecting, so none of these changes the number of rows: every control hugs its content (a `multi` or `single` chip up to 160px, a longer value ends in "…", in full in its `title`) and reserved room is free space of the row, never a widened control; "Xoá lọc" is an icon button; the bulk action shows its `icon` alone (name and `title` kept; give it one, without it the action keeps its text) and the selection bar lies over the end of the row, adding no width. Options that load late change no width. What the app puts on the row counts as it is: `leading` views, `switch` and `action` chip labels, and every choice of an `inline` filter (its row count settles when those options arrive). On its own row and still too narrow, the chips scroll. Any other slot (a select, a `SegmentedControl`) sits beside the search when it has 16rem. CSS only: nothing is measured, nothing jumps on load. `StickyContextBar` does it for its children (the search first, then one filters slot: `FilterChipRow`, a select, or the inline choices of a one-filter page, #385); the stuck bar keeps the same layout, and the pinned actions share the search's 16rem, so the filters do not move. Below 1024px they stack; below 640px the pill has `config` (one round filters-and-sort button), the filter slot is `max-sm:hidden` (except a `FilterChipRow` with `inline` in effect, which stays, §4d). A search alone stays full width. Test: `tests/same-row.spec.ts`.
- **One filter, few options (#385).** A screen with a search and exactly one filter with at most 10 options (the “All” state not counted) shows them all on the row: `inline`. One of up to 5 (a `single` filter with `clearValue`) is a SegmentedControl, one of 6 to 10 a single-select chip row, a `multi` filter toggle chips; URL state, “Xoá lọc” and the same-row layout stay as for any filter. A count is the trigger but fit has the last word: wide screens must show the set in one row (it never wraps); on phones the row scrolls sideways with its edge fade, and below 640px `sort`, `trailing` and the “Xoá lọc” beside a segmented control are hidden. The phone page renders that one row (no PhoneFilterBar): the sort in SearchPill `config` (a sort-only OptionSheet); a `selection` starts with a long press on a row and its bar takes the choices’ place on the same line. Labels too long for that, more than 10 options, two or more filters, or page views beside the filter: leave `inline` off (a chip with its popover; on phones the config button's sheet).
- One line, never wrapping rows of chips (C-032 L3); more than one row → this row.
- A single filter has one value in the URL (?f.box=sales) and none while its clearValue is in effect: selected is [] then (not an active filter, “Xoá lọc” resets it), so read it as selected[0] ?? clearValue. Without clearValue nothing is checked until a value is picked.
- `leading` holds the page's views (`SegmentedControl`), on phones `SearchPill config.views`. A view is not a filter: “Xoá lọc” leaves it, and it does not scroll with the chips.
- Pass `sort` (from `useFilterParams(..., { sort })`) and `selection` (`useListSelection`) on FilterChipRow so sorting and in-place bulk selection share the filter row with zero vertical shift on the list.
- URL format: one repeated param per filter (?f.status=new&f.status=won&f.big=1); unknown values from an old link are dropped. useFilterParams reads the URL after hydration (prerender-safe, no useSearchParams), writes with history.pushState(null, …) so Next's useSearchParams and router.refresh() keep the filters, pushes one history entry per change (Back undoes a filter) and follows Back / Forward, other hooks on the page and (with the Navigation API, or on the next render) a Link or router.push to the same route.
- With Next's router of your own: readFilters(useSearchParams(), specs) in, router.push(`?${writeFilters(params, { status: [...] }, specs)}`) out.
- Without the Navigation API (Firefox, Safari before 26) the hook re-reads the URL on Back / Forward, on its own writes and whenever its component renders. A hook in a component that stays mounted and does not re-render (a layout) can then miss a Link or router.push to the same route: there, read the filters with useSearchParams + readFilters (inside Suspense) and write them with writeFilters + router.push instead.
- `searchable` (FilterSpec, default off): matching ignores case and Vietnamese marks (normalizeSearch) on the label and the value; what is typed is never written to the URL and is dropped when the popover closes. Checked options stay listed while they match. Turn it on where a list is long (`searchable: options.length > 10`); short lists stay as they are. Searchable popovers are 320px wide (at most the screen less 16px); long labels wrap, as they do in a single chip's menu (at most 360px).

<!-- GENERATED by scripts/build-docs.mjs from examples/filter-chip-row/ and the types in src/ -->

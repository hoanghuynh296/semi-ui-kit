# Filter panel

Filters on phones. Behind the SearchPill `config` button: FilterSheet, a bottom sheet (also with views and selection). On a page without a SearchPill: PhoneFilterBar, one segmented pill (the page's views · Bộ lọc with the count · sort and view settings) that opens a full-screen FilterPanel: sort first, booleans as switches, one accordion per filter (a radio group for a single-choice one, with a search field over it when `searchable`), “Xem N kết quả” at the bottom. From sm the panel is a side sheet, also the “Bộ lọc” panel of a page with more filters than its chip row shows.

## When to use

- A phone list page whose SearchPill `config` button opens FilterSheet (same filters and state as the desktop FilterChipRow; not needed for one `inline` filter).
- A phone filter row on a page without a SearchPill: PhoneFilterBar + FilterPanel.
- A desktop page whose filters do not fit in chips (many facets, a date range): a Bộ lọc button opens the panel as a side sheet.

## Use something else when

| Need | Use |
|---|---|
| Filters on desktop and iPad | FilterChipRow |
| A form in a sheet (edit a record) | Drawer |

## Import

```tsx
import { PhoneFilterBar, FilterPanel, FilterSheet } from "@semi/ui";
```

## Examples

### Phone bar and panel

```tsx
"use client";

import { useState } from "react";
import { FilterPanel, PhoneFilterBar, activeFilterCount, type FilterDef } from "@semi/ui";

const SPECS: Omit<FilterDef, "selected">[] = [
  { key: "status", label: "Trạng thái", icon: "activity", options: [{ value: "new", label: "Mới", count: 12 }, { value: "quoting", label: "Đang báo giá", count: 5 }, { value: "won", label: "Đã chốt", count: 31 }] },
  { key: "country", label: "Quốc gia", icon: "mapPin", options: [{ value: "DE", label: "Đức" }, { value: "AE", label: "UAE" }, { value: "IN", label: "Ấn Độ" }] },
  { key: "owner", label: "Phụ trách", icon: "user", options: [{ value: "ha", label: "Trần Thu Hà" }, { value: "nam", label: "Lê Hoàng Nam" }] },
  { key: "big", label: "Từ 100 tấn/năm", icon: "gauge", kind: "switch" },
];
const VIEWS = { all: "Tất cả", pending: "Chờ duyệt", mine: "Của tôi" } as const;

export default function FilterPanelPhone() {
  const [sel, setSel] = useState<Record<string, string[]>>({ status: ["new"] });
  const [view, setView] = useState<keyof typeof VIEWS>("all");
  const [sort, setSort] = useState("recent");
  const [open, setOpen] = useState(false);
  const filters: FilterDef[] = SPECS.map((s) => ({ ...s, selected: sel[s.key] ?? [] }));
  return (
    <div className="w-full max-w-sm">
      <PhoneFilterBar
        typeLabel={VIEWS[view]}
        typeItems={(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => ({ label: VIEWS[k], icon: k === view ? "check" : undefined, onSelect: () => setView(k) }))}
        activeCount={activeFilterCount(filters)}
        onOpenFilters={() => setOpen(true)}
        filtersOpen={open}
        onOpenSettings={() => setOpen(true)}
      />
      <FilterPanel
        open={open}
        onClose={() => setOpen(false)}
        filters={filters}
        onChange={(key, selected) => setSel({ ...sel, [key]: selected })}
        onClear={() => setSel({})}
        sort={{ value: sort, onChange: setSort, options: [{ value: "recent", label: "Mới thêm" }, { value: "volume", label: "Sản lượng năm" }] }}
        resultCount={sel.status?.length ? 12 : 48}
      />
    </div>
  );
}
```

### Search in long lists (searchable)

```tsx
"use client";

import { useEffect, useState } from "react";
import { FilterPanel, PhoneFilterBar, activeFilterCount, type FilterDef, type FilterOption } from "@semi/ui";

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

export default function FilterPanelSearchable() {
  const countries = useCountries();
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState(false);
  const filters: FilterDef[] = [
    { key: "country", label: "Quốc gia", icon: "mapPin", options: countries, searchable: true, selected: sel.country ?? [] },
    { key: "code", label: "Mã hàng", icon: "package", kind: "single", clearValue: "all", options: CODES, searchable: true, selected: sel.code ?? [] },
  ];
  return (
    <div className="w-full max-w-sm">
      <PhoneFilterBar activeCount={activeFilterCount(filters)} onOpenFilters={() => setOpen(true)} filtersOpen={open} />
      <FilterPanel
        open={open}
        onClose={() => setOpen(false)}
        filters={filters}
        onChange={(key, selected) => setSel((s) => ({ ...s, [key]: selected }))}
        onClear={() => setSel({})}
        resultCount={sel.country?.length || sel.code?.length ? 7 : 48}
      />
    </div>
  );
}
```

### Bottom sheet (FilterSheet)

The phone config panel behind SearchPill config: one iOS sheet with inset rounded groups; a row pushes that group's options inside the same sheet.

```tsx
"use client";

import { useState } from "react";
import { Button, FilterSheet, activeFilterCount, type FilterDef } from "@semi/ui";

const SPECS: Omit<FilterDef, "selected">[] = [
  { key: "status", label: "Trạng thái", options: [{ value: "new", label: "Mới", count: 12 }, { value: "quoting", label: "Đang báo giá", count: 5 }, { value: "won", label: "Đã chốt", count: 31 }] },
  { key: "owner", label: "Phụ trách", kind: "single", clearValue: "all", options: [{ value: "all", label: "Tất cả" }, { value: "ha", label: "Trần Thu Hà" }, { value: "nam", label: "Lê Hoàng Nam" }] },
  { key: "country", label: "Quốc gia", options: ["Việt Nam", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Singapore", "Đức", "Pháp"].map((label) => ({ value: label, label, suggested: label === "Việt Nam" || label === "Nhật Bản" })) },
  { key: "big", label: "Từ 100 tấn/năm", kind: "switch" },
];

/** One iOS sheet: "Đặt lại" · title · "Xong" in the head, inset rounded groups; a row (the value + a chevron) pushes its options inside the same sheet (check rows, a search and "Gợi ý" above 5 options); the count is a footnote. */
export default function FilterSheetExample() {
  const [sel, setSel] = useState<Record<string, string[]>>({ status: ["new"] });
  const [sort, setSort] = useState("recent");
  const [open, setOpen] = useState(false);
  const filters: FilterDef[] = SPECS.map((s) => ({ ...s, selected: sel[s.key] ?? [] }));
  return (
    <>
      <Button icon="sliders" badge={activeFilterCount(filters)} onClick={() => setOpen(true)} aria-haspopup="dialog">
        Bộ lọc và sắp xếp
      </Button>
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        filters={filters}
        onChange={(key, selected) => setSel({ ...sel, [key]: selected })}
        onClear={() => setSel({})}
        sort={{ value: sort, onChange: setSort, options: [{ value: "recent", label: "Mới thêm" }, { value: "volume", label: "Sản lượng năm" }] }}
        resultCount={sel.status?.length ? 12 : 48}
      />
    </>
  );
}
```

## API

### PhoneFilterBar

Phone filter controls in one row, for a page without a `SearchPill` (with one, `SearchPill config` holds them): an optional type menu (the page's views), "Bộ lọc" with the
active count (opens FilterPanel), optional `sort` menu, optional `selection` (while rows are ticked, `"n đã chọn"`,
•••, one bulk button and `"Xong"` replace the row at the same height, `h-11` or the taller row a two-line label makes
on touch under a text size), and optional settings. Show below `md` in place
of `FilterChipRow` (`md:hidden` / `max-md:hidden`).

| Prop | Type | Default | Description |
|---|---|---|---|
| `typeLabel` | `string` |  | The current view's name ("Tất cả"); shown with `typeItems`. |
| `typeItems` | `MenuItem[]` |  | The views to switch between (a Menu). |
| `activeCount` * | `number` |  | How many filters are on (activeFilterCount); shown on the button. |
| `onOpenFilters` * | `() => void` |  |  |
| `filtersOpen` | `boolean` |  | Whether the panel is open (aria-expanded on the button). |
| `sort` | `SortDef` |  | Sort menu right on the phone filter row (radio items). |
| `selection` | `ListSelection` |  | Bulk actions replacing the row at the same height while rows are ticked (zero list shift). |
| `onOpenSettings` | `() => void` |  | Opens the sort and view settings; the button shows when given. |
| `className` | `string` |  |  |

### FilterPanel

The full filter set in a modal panel: full screen on phones, a right side sheet from `sm` (also the "Bộ lọc" panel
of a desktop page with more filters than its chip row shows). Changes apply at once (the list behind updates);
"Xem N kết quả" closes. Focus moves in, is trapped, and returns to the opener; Escape closes.

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `filters` * | `FilterDef[]` |  |  |
| `onChange` * | `(key: string, selected: string[], mode?: "push" \| "replace") => void` |  |  |
| `onClear` * | `() => void` |  |  |
| `sort` | `SortDef` |  | Sort choices, shown first as a row of chips. |
| `resultCount` | `number` |  | Rows matching now, on the bottom button ("Xem 12 kết quả"); without it the button says "Đóng". |
| `title` | `string` |  | Heading (default "Bộ lọc"). |
| `search` | `React.ReactNode` |  | Pinned under the heading, above the filters (the page's search field; 1.13.0+). Its own Escape handling stays with it. |
| `history` | `boolean` | `false` | The panel owns one history entry while open: the back swipe closes it, filters changed meanwhile stay in the URL (Drawer `history`). |
| `children` | `React.ReactNode` |  | More settings under the filters (a ViewSwitch, a date range). |

### FilterSheet

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `filters` * | `FilterDef[]` |  |  |
| `onChange` * | `(key: string, selected: string[], mode?: "push" \| "replace") => void` |  |  |
| `onClear` * | `() => void` |  | "Đặt lại" at the leading side of the head (disabled while no filter is set). |
| `sort` | `SortDef` |  | Sort choices: a row that pushes its single-choice options. |
| `views` | `ViewDef` |  | The page's views (not a filter: "Đặt lại" leaves them): the first row; the first option is the default. |
| `resultCount` | `number` |  | Rows matching now: a footnote under the last group ("12 kết quả"). |
| `title` | `string` |  | Heading of the list (default "Bộ lọc"). |
| `children` | `React.ReactNode` |  | More settings under the filters (a ViewSwitch, a date range). |

## Accessibility

- The panel is a modal dialog named “Bộ lọc”: focus moves in, Tab stays inside, Escape closes and focus returns to the button that opened it.
- The Bộ lọc button's name is its text and the count (“Bộ lọc 2”); it has aria-haspopup=dialog and aria-expanded (filtersOpen).
- Each accordion is a heading with a button (aria-expanded, aria-controls); the sort is a group of toggle buttons (aria-pressed). A single-choice filter's accordion holds a radio group; its heading shows the current value.
- A searchable filter's accordion starts with a field named “Tìm kiếm <filter>”, pinned to the top while its list scrolls; it does not take focus when the accordion opens (no keyboard pops up). Escape in it clears the query first; the panel stays open.

## Notes

- Changes apply at once (the list behind updates); “Xem N kết quả” only closes. Keep the open state in the URL (?filters=1) when Back should close it.
- The accordions of filters that are on start open (at most two).
- A page with a SearchPill has no PhoneFilterBar: the pill's `config` button holds filters, sort and views.
- The type menu (typeItems) lists the page's views: give its items radio: true and checked, so they are menuitemradio and the menu opens on the current one.
- FilterSheet (1.13.0+) is the bottom-sheet form of the same panel and takes the same props, in iOS's inset grouped look: "Đặt lại" (disabled while no filter is set) · the title · "Xong" in the head, no footer; the views and the sort in one rounded group, the filters in the next (every row of a group has an icon or none does, a switch row too); the number of results is a footnote under the last group. A row pushes its options inside the same sheet (check rows; a search and "Gợi ý" above 5 options; a single pick returns to the list; a multi page ends with "Bỏ chọn"). A group's kind (single or multi) decides it. The sheet owns one history entry and a pushed page one more: the back swipe returns to the list, then closes the sheet; the filters stay in the URL. Use it behind SearchPill config on phones; FilterPanel stays for a full-screen panel and the side sheet from sm.
- FilterPanel `search` pins a node (the page's search field) under the heading; `history` makes the back swipe close it (1.13.0+).

<!-- GENERATED by scripts/build-docs.mjs from examples/filter-panel/ and the types in src/ -->

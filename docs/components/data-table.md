# Data table

A table that sorts, filters, selects and pages rows on the client, built on Table: give it rows and columns, it keeps the state (or you control it).

## When to use

- Admin lists: orders, customers, inventory, logs — sort by a column, search, act on several rows.
- A row whose figures are not there yet (running, failed, offline): one message over those columns (`colSpan`).
- Many columns on a tablet or beside a rail: give the less important ones a `priority`, they fold into the first column instead of being cut.
- A cell with a main value and a quieter second line (name + e-mail domain, product + SKU): `CellStack`.

## Use something else when

| Need | Use |
|---|---|
| A static table with no interaction | Table |
| Entities with images and states | a grid of Card |
| Server-side paging and sorting | control sort, pass usePagedList's rows and put its pager after the table |

## Import

```tsx
import { DataTable, CellStack, type DataTableColumn, type DataTableSort } from "@semi/ui";
```

## Examples

### Orders: search, sort, select, page

```tsx
"use client";

import { useState } from "react";
import { Badge, Button, DataTable, SearchInput, toast, type DataTableColumn } from "@semi/ui";

type Order = { id: string; customer: string; status: "paid" | "pending" | "refunded"; total: number; date: string };
const STATUS = { paid: ["emerald", "Đã thanh toán"], pending: ["amber", "Chờ xử lý"], refunded: ["rose", "Hoàn tiền"] } as const;
const ORDERS: Order[] = Array.from({ length: 23 }, (_, i) => ({
  id: `SO-${1040 + i}`,
  customer: ["Nguyễn An", "Trần Bình", "Lê Chi", "Phạm Dũng", "Hoàng Hà"][i % 5],
  status: (["paid", "pending", "refunded"] as const)[i % 3],
  total: 180_000 + ((i * 97_000) % 2_400_000),
  date: `2026-10-${String(1 + (i % 28)).padStart(2, "0")}`,
}));

const COLUMNS: DataTableColumn<Order>[] = [
  { key: "id", header: "Mã đơn", sortable: true, cell: (o) => <span className="font-medium text-strong">{o.id}</span> },
  { key: "customer", header: "Khách hàng", sortable: true },
  { key: "status", header: "Trạng thái", value: (o) => STATUS[o.status][1], cell: (o) => <Badge tone={STATUS[o.status][0]}>{STATUS[o.status][1]}</Badge> },
  { key: "date", header: "Ngày", sortable: true },
  { key: "total", header: "Tổng", sortable: true, numeric: true, cell: (o) => `${o.total.toLocaleString("vi-VN")} ₫` },
];

export default function DataTableOrders() {
  const [q, setQ] = useState("");
  return (
    <div className="space-y-3">
      <SearchInput value={q} onChange={setQ} placeholder="Tìm mã đơn, khách hàng…" className="w-64" />
      <DataTable
        label="Đơn hàng"
        rows={ORDERS}
        columns={COLUMNS}
        getRowId={(o) => o.id}
        search={q}
        defaultSort={{ key: "date", dir: "desc" }}
        selectable
        bulkActions={(ids) => (
          <Button size="sm" variant="danger" icon="trash" onClick={() => toast({ title: `Đã huỷ ${ids.length} đơn`, tone: "danger" })}>
            Huỷ đơn
          </Button>
        )}
        pageSize={8}
      />
    </div>
  );
}
```

### Two-line cells: CellStack

```tsx
"use client";

import { Badge, CellStack, DataTable, type DataTableColumn } from "@semi/ui";

type Product = { sku: string; name: string; stock: number };
const PRODUCTS: Product[] = [
  { sku: "SKU-0142", name: "Cuộn nhựa PLA trắng", stock: 24 },
  { sku: "SKU-0187", name: "Đầu in 0,4 mm", stock: 0 },
  { sku: "SKU-0203", name: "Tấm bàn in PEI", stock: 6 },
];

// One cell, two lines: the value people scan, and a quieter detail under it.
const COLUMNS: DataTableColumn<Product>[] = [
  { key: "name", header: "Sản phẩm", sortable: true, cell: (p) => <CellStack title={p.name} secondary={p.sku} /> },
  { key: "state", header: "Tình trạng", value: (p) => (p.stock ? "Còn hàng" : "Hết hàng"), cell: (p) => <Badge tone={p.stock ? "emerald" : "rose"}>{p.stock ? "Còn hàng" : "Hết hàng"}</Badge> },
  { key: "stock", header: "Tồn kho", sortable: true, numeric: true },
];

export default function DataTableCells() {
  return <DataTable label="Sản phẩm" rows={PRODUCTS} columns={COLUMNS} getRowId={(p) => p.sku} />;
}
```

### Many columns: priority folds, sticky first column

Switch the width: at Máy tính bảng the priority 3 columns fold under the name; at Hẹp the priority 2 ones too, and the columns without a priority scroll sideways with the name kept in place and a strong line on the edge that has more columns.

```tsx
"use client";

import { useState } from "react";
import { Badge, CellStack, DataTable, ToggleGroup, type DataTableColumn } from "@semi/ui";

type Customer = { id: string; name: string; phone: string; city: string; source: string; owner: string; lastContact: string; orders: number; spent: number };
const CUSTOMERS: Customer[] = Array.from({ length: 6 }, (_, i) => ({
  id: `KH-${2031 + i}`,
  name: ["Cửa hàng Minh An", "Nhà sách Phú Lợi", "Quán Bếp Nhà", "Tiệm bánh Hồng Phúc", "Văn phòng phẩm Sao Mai", "Siêu thị mini Thảo Điền"][i],
  phone: `090 ${String(1234567 + i * 1111).replace(/(\d{3})(\d{4})/, "$1 $2")}`,
  city: ["TP.HCM", "Hà Nội", "Đà Nẵng", "Cần Thơ", "Huế", "TP.HCM"][i],
  source: ["Facebook", "Giới thiệu", "Zalo", "Website", "Facebook", "Hội chợ"][i],
  owner: ["Lan", "Minh", "Lan", "Tú", "Minh", "Tú"][i],
  lastContact: `2026-11-${String(20 - i * 3).padStart(2, "0")}`,
  orders: 3 + ((i * 7) % 19),
  spent: 2_400_000 + ((i * 3_150_000) % 18_000_000),
}));

// priority 3 folds first, then 2, then 1; the first column and columns without a priority always stay
const COLUMNS: DataTableColumn<Customer>[] = [
  { key: "name", header: "Khách hàng", sortable: true, cell: (c) => <CellStack title={c.name} secondary={c.id} /> },
  { key: "phone", header: "Điện thoại", icon: "smartphone", priority: 2 },
  { key: "city", header: "Tỉnh / thành", sortable: true },
  { key: "source", header: "Nguồn", icon: "megaphone", priority: 3, cell: (c) => <Badge size="sm">{c.source}</Badge> },
  { key: "owner", header: "Người phụ trách", icon: "user", priority: 3 },
  { key: "lastContact", header: "Liên lạc", icon: "calendar", sortable: true, priority: 2 },
  { key: "orders", header: "Đơn", sortable: true, numeric: true },
  { key: "spent", header: "Doanh số", sortable: true, numeric: true, cell: (c) => `${c.spent.toLocaleString("vi-VN")} ₫` },
];

const WIDTHS = { full: "", tablet: "max-w-[700px]", narrow: "max-w-[400px]" } as const;

export default function DataTableColumns() {
  const [width, setWidth] = useState<(keyof typeof WIDTHS)[]>(["tablet"]);
  return (
    <div className="space-y-3">
      <ToggleGroup
        label="Độ rộng bảng"
        value={width}
        onChange={setWidth}
        options={[
          { key: "full", label: "Đầy đủ" },
          { key: "tablet", label: "Máy tính bảng" },
          { key: "narrow", label: "Hẹp" },
        ]}
      />
      <div className={WIDTHS[width[0]]}>
        <DataTable label="Khách hàng" rows={CUSTOMERS} columns={COLUMNS} getRowId={(c) => c.id} defaultSort={{ key: "spent", dir: "desc" }} stickyFirstColumn />
      </div>
    </div>
  );
}
```

### One cell over several columns

A row with no figures yet shows one message over three columns (colSpan); narrow the window and it stays on those of them still shown.

```tsx
"use client";

import { Badge, DataTable, type DataTableColumn } from "@semi/ui";

type Job = { id: string; file: string; state: "done" | "running" | "failed"; rows: number; errors: number; seconds: number; finished: string };
const JOBS: Job[] = [
  { id: "N-31", file: "khach-hang-t11.csv", state: "done", rows: 1240, errors: 3, seconds: 48, finished: "2026-11-28 09:12" },
  { id: "N-32", file: "ton-kho-kho-2.csv", state: "running", rows: 0, errors: 0, seconds: 0, finished: "" },
  { id: "N-33", file: "don-hang-cu.csv", state: "failed", rows: 0, errors: 0, seconds: 0, finished: "2026-11-28 10:40" },
];

const COLUMNS: DataTableColumn<Job>[] = [
  { key: "file", header: "Tệp", sortable: true, cell: (j) => <span className="font-medium text-strong">{j.file}</span> },
  {
    key: "rows",
    header: "Dòng",
    numeric: true,
    sortable: true,
    // a job that has no figures yet: one message over Dòng, Lỗi and Thời gian
    colSpan: (j) => (j.state === "done" ? 1 : 3),
    cell: (j) => (j.state === "done" ? j.rows.toLocaleString("vi-VN") : j.state === "running" ? "Đang nhập dữ liệu…" : <Badge tone="rose">Sai định dạng tệp</Badge>),
  },
  { key: "errors", header: "Lỗi", numeric: true, priority: 3 },
  { key: "seconds", header: "Thời gian", numeric: true, priority: 2, cell: (j) => `${j.seconds} giây` },
  { key: "finished", header: "Xong lúc", priority: 1 },
];

export default function DataTableSpan() {
  return <DataTable label="Lần nhập dữ liệu" rows={JOBS} columns={COLUMNS} getRowId={(j) => j.id} />;
}
```

### Loading and empty

```tsx
"use client";

import { useState } from "react";
import { Button, DataTable } from "@semi/ui";

export default function DataTableStates() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="space-y-3">
      <Button size="sm" onClick={() => setLoading((v) => !v)}>
        {loading ? "Xem trạng thái rỗng" : "Xem đang tải"}
      </Button>
      <DataTable
        label="Máy in"
        rows={[] as { id: string; name: string }[]}
        columns={[{ key: "name", header: "Tên máy" }]}
        getRowId={(r) => r.id}
        loading={loading}
        pageSize={4}
      />
    </div>
  );
}
```

### A dense table: controlSize="small"

Small region: 28px controls and 36px rows with a mouse, 44px on a phone. Give the region one size instead of size="sm" on a button here and there.

```tsx
"use client";

import { Button, DataTable, type DataTableColumn } from "@semi/ui";

type Printer = { id: string; name: string; hours: number };
const ROWS: Printer[] = [
  { id: "1", name: "Máy 01", hours: 128 },
  { id: "2", name: "Máy 02", hours: 74 },
];
const COLUMNS: DataTableColumn<Printer>[] = [
  { key: "name", header: "Tên máy", sortable: true },
  { key: "hours", header: "Giờ in", numeric: true, sortable: true },
  { key: "actions", header: "Thao tác", cell: (r) => <Button size="sm" iconOnly icon="edit" aria-label={`Sửa ${r.name}`} /> },
];

export default function DataTableControlSize() {
  return <DataTable label="Máy in" rows={ROWS} columns={COLUMNS} getRowId={(r) => r.id} controlSize="small" />;
}
```

## API

### DataTable

Sort by a column header (click again to reverse; aria-sort on the header), filter with `search` (every searchable
column, case and Vietnamese marks ignored), select rows with a checkbox column (select-all on the page, bulk
actions bar), page with Pagination (on a touch device and below md: the next `pageSize` rows as the end is reached, `LoadMore`, and
Back to the list shows what was loaded at the same place; `paging` / `loadMore` change that). Shows skeleton rows while `loading` and an EmptyState when nothing
is left.
When the columns do not fit its own box, columns with a `priority` fold into the first column's second line; what
still does not fit scrolls sideways, with a strong line (outline-line) on each edge that has columns past it and the table
focusable to scroll by keyboard. The sorted column never folds. Folding is measured after hydration, so a table
with priorities may shift once on first load at a narrow width.
The order it shows is `sortRows(searchRows(rows, columns, search), columns, sort)` (for DetailOverlay ‹ ›).

| Prop | Type | Default | Description |
|---|---|---|---|
| `rows` * | `T[]` |  |  |
| `columns` * | `DataTableColumn<T>[]` |  |  |
| `getRowId` * | `(row: T) => string` |  |  |
| `label` * | `string` |  | Accessible name of the table (a visually hidden caption). |
| `search` | `string` | `""` | Filter text, usually from the toolbar's SearchInput. |
| `sort` | `null \| DataTableSort` |  |  |
| `defaultSort` | `DataTableSort` |  |  |
| `onSortChange` | `(sort: DataTableSort \| null) => void` |  |  |
| `onResultsChange` | `(rows: T[]) => void` |  | Called with the searched + sorted rows (all pages) whenever the result order changes, so a DetailOverlay's ‹ › walks the table's exact order. |
| `selectable` | `boolean` |  | The checkbox column. Default: shown when the app takes the selection (`selected`, `onSelectedChange` or `bulkActions`); `false` hides it. On a touch device (every phone and iPad) it is hidden until a row is long-pressed (as `Item`). |
| `selected` | `string[]` |  |  |
| `onSelectedChange` | `(ids: string[]) => void` |  |  |
| `activeRowId` | `null \| string` |  | ID of the currently open record (`useDetailParam().openId`): paints that row `bg-item-selected` (`aria-current="true"`), distinct from checked rows (`bg-item-checked`). |
| `bulkActions` | `(ids: string[]) => ReactNode` |  | Shown above the table while rows are selected: buttons that act on the selection. On 1.0 list pages (#149), prefer the filter row's `selection` (`FilterChipRow`) instead so checking a row never pushes the list down. |
| `pageSize` | `number` | `0` | Rows per page (per chunk where the table loads in chunks); 0 shows all rows. A new search, sort or page size starts at page 1; when the rows no longer reach the current page, the table shows the last page that has some. |
| `paging` | `'auto' \| 'pages' \| 'chunks'` |  | `"auto"` (default): a table loads in chunks as the end is reached on a touch device (the primary pointer is coarse, any width) and below `md`, and has the numbered pager with a fine pointer. `"pages"`: numbered pages on a touch device too, from `md` up; choose it for an admin table that needs its total, a jump to a page, a selection per page or an export. `"chunks"`: chunks on every device (a feed-like table). |
| `loadMore` | `'scroll' \| 'button'` |  | What loads the next chunk: `"scroll"` (default) as the end is reached, `"button"` when "Tải thêm" is pressed (a footer stays reachable). |
| `loading` | `boolean` | `false` |  |
| `empty` | `React.ReactNode` |  | Shown when there are no rows (or none match the search). |
| `onRowClick` | `(row: T) => void` |  | Make rows clickable (open the record). Keep a link or button in the row for keyboard users: the record's name as a plain `<button type="button">` or `Link` with `FOCUS_RING` (never `Button`: its own padding and border push the name off the column's edge). |
| `stickyFirstColumn` | `boolean` | `false` | Keep the first column (and the checkbox column) in place while the table scrolls sideways, so every row stays named. The table then sits on `bg-card`. |
| `stickyHeader` | `boolean` | `false` | Keep the header in view while the page scrolls (below a `StickyContextBar` when there is one). Off by default: it takes height from the rows. Turn it on only for a page with little above the table, or when the user asks for it. No effect while the table scrolls sideways. |
| `controlSize` | `'small' \| 'regular' \| 'large'` |  | Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). |
| `className` | `string` |  |  |

### CellStack

A two-line cell: a title and one secondary line (12px, muted).

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `React.ReactNode` |  |  |
| `secondary` | `React.ReactNode` |  |  |

## Accessibility

- Sortable headers are buttons with aria-sort on the header cell; the caption names the table; row checkboxes and select-all are labelled; aria-busy while loading.
- A folded value shows its column's icon (or name) with the value; the column name is always there for screen readers. When the table still scrolls sideways its scroll box is a named, focusable region, so the arrow keys scroll it.
- A cell over several columns is one td with a native colspan, read under each of their headers; the header row is unchanged and every row adds up to it. A folded covered column is not read for that row.

## Notes

- The checkbox column shows by default once the app takes the selection (`selected`, `onSelectedChange` or `bulkActions`), with no "Select" button; bulk actions follow the ticks. On a touch device (every phone and iPad, any width) the boxes are hidden until a row is long-pressed (500ms, moving more than 10px cancels; the press is invisible, so add a hint: a first-use tip or a "Chọn" button): that ticks it, then a tap ticks, and unticking the last one leaves.
- Folding is measured on the table's own box (not the viewport), from each column's one-line width: a table in a split view or next to the rail folds as soon as it is too narrow. Folding happens after hydration: the server HTML shows every column, so a table with priorities may shift once on first load at tablet width.
- The order the table shows is `sortRows(searchRows(rows, columns, search), columns, sort)` (or read it from `onResultsChange`): use it to step through the results in a DetailOverlay (‹ ›, “n / N”), see the detail-overlay docs.
- A new `search`, sort or `pageSize` starts at page 1. When rows go away and no longer reach the current page (deleted, filtered by the app), the table shows the last page that has some; a list emptied for a moment (a reload) keeps its page.
- `colSpan` counts the columns as you pass them: an app that hides or reorders columns returns the count for those. The cell covers the same columns whatever is folded: it sits on those still shown, and is on the folded line (with its own column's header) when none is. It can widen its columns, so it counts in what folds; `wrap` lets it wrap instead. With `stickyFirstColumn`, a first cell over several columns wraps and never widens its columns (give it text, not a node that cannot wrap); while the table scrolls it stays in the pinned column, as wide as its header, and an empty cell covers the others.
- Pass `activeRowId` to highlight the open record's row (`bg-item-selected`, `aria-current="true"`); checked rows use `bg-item-checked`.
- A table wider than its box draws a 2px strong line (outline-line) on each edge that has columns past it (in every table; with `stickyFirstColumn` the left line is the pinned column's edge) and keeps the first column (and the checkbox column) in place with `stickyFirstColumn`; the table then sits on `bg-card`. The sorted column never folds: its header is the only sort control.
- On a touch device (the primary pointer is coarse, any width: a phone, an iPad) and below md `pageSize` is the size of a chunk, not of a page: no numbered pager, the next rows come as the end is reached, with the count and an end mark, and Back shows the table as it was left (LoadMore). With a fine pointer from md the numbered pager stays. Nothing to write for that default; choose `paging` for the table: "pages" keeps the pager on a touch device from md up (an admin table that needs its total, a jump to a page, a selection per page or an export), "chunks" loads in chunks on every device (a feed-like table); `loadMore="button"` loads a chunk when "Tải thêm" is pressed, so a footer after the table stays reachable. A server-paged table passes `usePagedList`'s `rows` without `pageSize` and puts `<Pagination {...list.pager} />` after it.

<!-- GENERATED by scripts/build-docs.mjs from examples/data-table/ and the types in src/ -->

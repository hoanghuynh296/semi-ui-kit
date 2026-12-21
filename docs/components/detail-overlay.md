# Detail overlay

An item of a list opens over the list instead of on its own page: its own URL (?open=<id> with useDetailParam, Next App Router safe), ‹ › and ← → through the current results with “n / N”, close / Esc / Back return to the list at the same scroll position. `actions` (the main button and ⋯) top the side column, become a bar pinned at the bottom below 1024px and on a phone sit in the header at the top right, `side` holds the facts; on a phone the title and subtitle are large on top of the body and ‹ › are a floating pill at the bottom; existing detail routes stay as deep-link targets.

## When to use

- Open a record from a list, grid or table and step through the results without losing the list (suppliers, orders, leads).
- A shared link to a record that should land over its list.

## Use something else when

| Need | Use |
|---|---|
| Edit a few fields of a row | SidePanel or Modal |
| A long workflow with its own sub-pages | a detail route |
| A mail or chat reader beside the list | a list + reader layout |

## Import

```tsx
import { DetailOverlay, useDetailParam, openDetail, type DetailParamState, searchRows, sortRows } from "@semi/ui";
```

## Examples

### List with ?item= in the URL

Open a row, step with ← →, press Back: the list is where you left it.

```tsx
"use client";

import { Badge, DetailOverlay, Item, ItemGroup, Menu, SplitButton, toast, useDetailParam, type RecordState } from "@semi/ui";

const ORDERS = Array.from({ length: 12 }, (_, i) => ({
  id: `DH-${1040 + i}`,
  customer: ["Cửa hàng Minh An", "Nhà sách Phú Lợi", "Quán Bếp Nhà"][i % 3],
  total: (i + 3) * 185000,
  paid: i % 4 !== 0,
  // a long title: cut to one line (3 in a narrow dialog), the chevron beside it shows it in full
  note:
    i === 6
      ? "giao gấp trước Tết cho chuỗi 12 cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn VAT, biên bản bàn giao từng điểm và ảnh chụp kiện hàng khi nhận"
      : null,
}));
const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
// the record's state: the header's mark and the body's Badge are the same one
const PAID: RecordState = { tone: "emerald", label: "Đã trả" };
const UNPAID: RecordState = { tone: "amber", label: "Chưa trả" };

// Click a row: the order opens over the list with ?item= in the URL. ‹ › (or ← →) go through the list, Back or Esc
// closes it and the list is where it was. Reload with ?item=DH-1045 to open it from a link.
export default function DetailOverlayList() {
  const { openId, open, show, close } = useDetailParam("item");
  const index = ORDERS.findIndex((o) => o.id === openId);
  const order = index >= 0 ? ORDERS[index] : null;
  const state = order?.paid ? PAID : UNPAID;
  return (
    <>
      <ItemGroup label="Đơn hàng">
        {ORDERS.map((o) => (
          <Item key={o.id} title={o.customer} description={o.id} meta={vnd(o.total)} onClick={() => open(o.id)} />
        ))}
      </ItemGroup>
      <DetailOverlay
        open={order !== null}
        onClose={close}
        title={order ? `Đơn ${order.id}${order.note ? ` — ${order.note}` : ""}` : ""}
        state={order ? state : undefined}
        subtitle={order?.customer}
        index={index}
        total={ORDERS.length}
        onPrev={index > 0 ? () => show(ORDERS[index - 1].id) : undefined}
        onNext={index >= 0 && index < ORDERS.length - 1 ? () => show(ORDERS[index + 1].id) : undefined}
        onCopyLink={() => (navigator.clipboard?.writeText(window.location.href), toast({ title: "Đã sao chép liên kết" }))}
        actions={
          order && (
            <>
              <SplitButton
                label="Giao hàng"
                icon="truck"
                onClick={() => toast({ title: `Giao ${order.id}` })}
                menuLabel="Cách giao khác"
                collapseOnPhone={false}
                items={[
                  { label: "Hẹn ngày giao", icon: "calendar", onSelect: () => toast({ title: "Hẹn ngày" }) },
                  { label: "Khách tự lấy", icon: "store", onSelect: () => toast({ title: "Khách tự lấy" }) },
                ]}
              />
              {/* every other action in one ⋯: on a phone it sits left of the main one, in the header */}
              <Menu
                label={`Thao tác khác với ${order.id}`}
                items={[
                  { label: "Sửa đơn", icon: "edit", onSelect: () => undefined },
                  { label: "In đơn", icon: "printer", onSelect: () => undefined },
                  { label: "Nhân bản", icon: "copy", onSelect: () => undefined },
                  { label: "Huỷ đơn", icon: "close", danger: true, onSelect: () => toast({ title: "Đã huỷ", tone: "danger" }) },
                ]}
              />
            </>
          )
        }
        side={
          order && (
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-ui text-muted">Tổng tiền</dt>
                <dd className="text-ui text-strong tabular-nums">{vnd(order.total)}</dd>
              </div>
              <div>
                <dt className="text-ui text-muted">Thanh toán</dt>
                <dd>
                  <Badge tone={state.tone} size="sm">
                    {state.label}
                  </Badge>
                </dd>
              </div>
            </dl>
          )
        }
      >
        {order && (
          <section className="flex flex-col gap-2">
            <h3 className="text-ui font-medium text-strong">Sản phẩm</h3>
            <p className="text-ui text-body">3 mặt hàng · giao trong 2 ngày.</p>
          </section>
        )}
      </DetailOverlay>
    </>
  );
}
```

### A sorted DataTable: ‹ › follow its order

Sort by a column or search, open a row: ‹ › and “n / N” walk the rows in the order the table shows them (sortRows / searchRows, all pages).

```tsx
"use client";

import { useState } from "react";
import { Button, DataTable, DetailOverlay, SearchInput, openDetail, searchRows, sortRows, useDetailParam, type DataTableColumn, type DataTableSort } from "@semi/ui";

type Order = { id: string; customer: string; total: number };
const ORDERS: Order[] = Array.from({ length: 12 }, (_, i) => ({
  id: `DH-${1040 + i}`,
  customer: ["Cửa hàng Minh An", "Nhà sách Phú Lợi", "Quán Bếp Nhà"][i % 3],
  total: 185_000 + ((i * 410_000) % 2_300_000),
}));
const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const COLUMNS: DataTableColumn<Order>[] = [
  {
    key: "id",
    header: "Mã đơn",
    sortable: true,
    // the row opens on click; the button is the keyboard way in (and where focus returns on close)
    cell: (o) => (
      <Button size="sm" variant="ghost" onClick={(e) => (e.stopPropagation(), openDetail(o.id, "order"))}>
        {o.id}
      </Button>
    ),
  },
  { key: "customer", header: "Khách hàng", sortable: true },
  { key: "total", header: "Tổng", sortable: true, numeric: true, cell: (o) => vnd(o.total) },
];

// The overlay steps through the rows in the order the table shows them: the same search and sort, through the
// table's own helpers (sortRows / searchRows), all pages. Sort by Tổng, open a row, press → .
export default function DetailOverlayTable() {
  const { openId, open, show, close } = useDetailParam("order");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<DataTableSort | null>({ key: "total", dir: "desc" });
  const results = sortRows(searchRows(ORDERS, COLUMNS, q), COLUMNS, sort);
  const index = results.findIndex((o) => o.id === openId);
  const order = index >= 0 ? results[index] : (ORDERS.find((o) => o.id === openId) ?? null);
  return (
    <div className="space-y-3">
      <SearchInput value={q} onChange={setQ} placeholder="Tìm mã đơn, khách hàng…" className="w-64" />
      <DataTable label="Đơn hàng" rows={ORDERS} columns={COLUMNS} getRowId={(o) => o.id} search={q} sort={sort} onSortChange={setSort} onRowClick={(o) => open(o.id)} pageSize={6} />
      <DetailOverlay
        open={order !== null}
        onClose={close}
        title={order ? `Đơn ${order.id}` : ""}
        subtitle={order?.customer}
        index={index >= 0 ? index : undefined}
        total={index >= 0 ? results.length : undefined}
        onPrev={index > 0 ? () => show(results[index - 1].id) : undefined}
        onNext={index >= 0 && index < results.length - 1 ? () => show(results[index + 1].id) : undefined}
      >
        {order && <p className="text-ui text-body tabular-nums">Tổng tiền {vnd(order.total)}</p>}
      </DetailOverlay>
    </div>
  );
}
```

### A record on a phone, a title with a Badge

Below md, with nothing to turn on: the whole title and subtitle sit on top of the content, and the header shows them on one line each once scrolled away. `barTitle` is the header's text for a title with a Badge.

```tsx
"use client";

import { useMemo } from "react";
import { Badge, DetailOverlay, Item, ItemGroup, useDetailParam } from "@semi/ui";

const LEADS = [
  { id: "kh-201", name: "Chuỗi cửa hàng Minh An cần báo giá 12 điểm tại Thủ Đức và Bình Thạnh trước Tết", area: "TP. Hồ Chí Minh", hot: true },
  { id: "kh-202", name: "Nhà sách Phú Lợi", area: "Bình Dương", hot: false },
  { id: "kh-203", name: "Quán Bếp Nhà", area: "Đà Nẵng", hot: false },
];

// On a phone (below md) every record looks like this, nothing to turn on: the title and subtitle large on top of the
// content, one line each in the header once scrolled away. `barTitle` is the header's text for a title with a Badge.
export default function DetailOverlayLarge() {
  const { openId, open, show, close } = useDetailParam("lead");
  const index = LEADS.findIndex((l) => l.id === openId);
  const lead = index >= 0 ? LEADS[index] : null;
  // memoised: a new node on a render would scroll the content to its top
  const title = useMemo(
    () =>
      lead && (
        <>
          {lead.name} {lead.hot && <Badge tone="amber">Gấp</Badge>}
        </>
      ),
    [lead],
  );
  return (
    <>
      <ItemGroup label="Khách tiềm năng">
        {LEADS.map((l) => (
          <Item key={l.id} title={l.name} description={l.area} onClick={() => open(l.id)} />
        ))}
      </ItemGroup>
      <DetailOverlay
        open={lead !== null}
        onClose={close}
        title={title}
        label={lead?.name}
        barTitle={lead?.name}
        subtitle={lead?.area}
        index={index}
        total={LEADS.length}
        onPrev={index > 0 ? () => show(LEADS[index - 1].id) : undefined}
        onNext={index >= 0 && index < LEADS.length - 1 ? () => show(LEADS[index + 1].id) : undefined}
      >
        {lead && (
          <ItemGroup label="Lịch sử trao đổi">
            {Array.from({ length: 24 }, (_, i) => (
              <Item key={i} title={`Cuộc gọi ${24 - i}`} description="Hỏi giá sỉ và lịch giao" />
            ))}
          </ItemGroup>
        )}
      </DetailOverlay>
    </>
  );
}
```

## API

### DetailOverlay

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  | Drive it from the URL: `open={openId !== null}` with useDetailParam. |
| `onClose` * | `() => void` |  | Close button, Escape and a click on the backdrop. With useDetailParam pass its `close`. Below md the dialog is a full screen over AppShell's tab bar and the button is ‹. |
| `title` * | `React.ReactNode` |  | The record's title, whole at rest however long: from md on the header's row (further lines go down into the body), below md large on top of the body. Once the content scrolls, one line in the header. |
| `state` | `RecordState` |  | The record's state: its icon beside the title, also in the header once scrolled past. Pass it for every record that has one, and give the state row in the body (a `Badge`) the same tone, icon and word. |
| `subtitle` | `React.ReactNode` |  | The sub line under the title: who and when (the buyer, the sender and the time), the region, the category. Whole under the title at rest; once scrolled, one line under the header's copy. |
| `index` | `number` |  | Place of the item in the current result set (0-based) and its size: shows "n / N". |
| `total` | `number` |  |  |
| `onPrev` | `() => void` |  | Previous / next item of the result set; leave out at the ends (the button is disabled). ← → do the same. |
| `onNext` | `() => void` |  |  |
| `onCopyLink` | `() => void` |  | Shows a "copy link" button (the URL already opens this item). |
| `label` | `string` |  | Accessible name of the dialog when `title` is not plain text. |
| `largeTitle` | `boolean` |  |  |
| `barTitle` | `string` |  | The text in the header once scrolled, when the title's own text is not it: a title with a `Badge`, or a short form (1.5.0+). |
| `children` * | `React.ReactNode` |  | The item itself. |
| `actions` | `React.ReactNode` |  | The record's actions: the main `Button` or `SplitButton` (reply, the status change) first, then one ⋯ `Menu` with the rest. From 1024px they top the side column, from md they are a bar pinned at the bottom of the dialog (the first one takes the room left), below md they are in the header at the top right, the main one last with ⋯ left of it (keep extra icon buttons in the menu: the header is one row). So the main action is on screen whatever the record's length. Never also in `side` or `children`: what is there is not moved to the header. |
| `side` | `React.ReactNode` |  | Facts beside the record. Right column from `lg`, below the content before. |
| `related` | `React.ReactNode` |  | Related items, under the main content. |

## Accessibility

- A modal dialog named by its title (an h2), focus trapped and returned to the row that opened it; Escape closes.
- ‹ › are labelled (Mục trước / Mục sau, with aria-keyshortcuts) and disabled at the ends, where focus moves to the other one; “n / N” is read as “Mục n trên N”; ← → do not fire inside inputs, menus or sliders.
- The h2 in the body (from md drawn on the header's row) stays the one heading and the dialog's name; the header's copy is aria-hidden and fades only (no fade under reduced motion).
- ‹ › are 44px from centre to centre; on touch from 640px each takes its own 44px, drawn 34px.

## Notes

- A record with a state (paid, waiting, closed…) passes `state` ({ tone, label, icon? }, type RecordState): its icon sits beside the title, also in a phone's header once scrolled away, with the word as its accessible name. Give the state row in the body a Badge with the same tone, icon and label: that row is where people learn the icon. ReaderHeader, PageTitle and Page take the same prop.
- The record's actions go in `actions`, never in `side` or `children`: on a phone a main action at the end of `side` is a long scroll away. `actions` is one main Button / SplitButton (reply, the status change), then one ⋯ Menu: on a phone they are the header, main one at the top right and ⋯ left of it, so no third button.
- Open a record from elsewhere on the same route (a CommandPalette item, a notification) with the hook's `open(id)` or `openDetail(id)`, not `router.push("?open=…")`: browsers without the Navigation API (Firefox, Safari < 26) do not tell the hook about Next's own same-route navigation, so the overlay would not open unless the list re-renders. To another route, navigate with the param in the URL; the hook reads it when the list mounts.
- Close goes back when the entry is one this page opened (also after Back then Forward where the Navigation API exists), else it removes the param, so the list never gets a second history entry. Without the Navigation API only the entry the mounted list opened last, at that exact address, counts as its own.
- Walk the results the list shows: for a DataTable build them with its own helpers, `sortRows(searchRows(rows, columns, search), columns, sort)` (all pages, the table's comparator), never a copy of the comparator. Keep filters and the query in the URL too (useFilterParams), so ‹ › and a shared link walk the same results.
- From md the header is one 56px row: at rest the whole title is on it, however long (further lines go down into the record), and once the record scrolls it shows one line with … (C-180); open DH-1046 to see it. Nothing to write.
- A phone (below md) needs nothing: the title and subtitle wrap on top of the body (a long word breaks), ⋯ and the main action are in the header, ‹ › are a floating pill at the bottom and the content scrolls clear of it. The header is the overlay's own bar: it does not drive the route header of the page behind. The title collapses with the overlay's own scroller: content that scrolls inside a scroller of its own leaves it at rest. Give a title with a `Badge` a `barTitle` (the header's one line at every width), or the header shows its whole text. Memoise a title that is a node (`useMemo`): a new node on a render scrolls the content to its top. An overlay whose `children` start with the same title drops that one. `largeTitle` has no effect.

<!-- GENERATED by scripts/build-docs.mjs from examples/detail-overlay/ and the types in src/ -->

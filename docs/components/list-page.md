# List page

A 1.0 records page on Page layout="work": 22/500 title row with an inverse action, StickyContextBar with SearchPill + FilterChipRow (on md and up the SearchPill is drawn in the route header by itself, 160px at the right end, the bar keeps the filters; sort and in-place selection on the filter row; on phones filters, sort and views behind SearchPill config, a long press selects; no result-count row), DataTable / Card grid / phone Item rows sharing the same selection model, and DetailOverlay (?open=). Copy it with `semi add list-page`.

## When to use

- Orders, customers, products, jobs: any page whose job is to find and act on records.

## Use something else when

| Need | Use |
|---|---|
| Entities people recognise by image and status | a grid of Card |
| A page with one or two filters and no search | PageTitle + SubpageToolbar |

## Examples

### Orders

```tsx
"use client";

import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  DetailOverlay,
  FilterChipRow,
  Item,
  ItemGroup,
  Page,
  PageGrid,
  Pagination,
  RefreshButton,
  SearchPill,
  SegmentedControl,
  StickyContextBar,
  ViewSwitch,
  toast,
  useDetailParam,
  useFilterParams,
  sortRows,
  useListSelection,
  usePagedList,
  cn,
  type DataTableColumn,
  type FilterSpec,
  type ListSelection,
} from "@semi/ui";
import { FOCUS_RING } from "@semi/ui/styles";

type Order = { id: string; customer: string; status: "pending" | "paid" | "refunded"; channel: "web" | "shopee" | "store"; branch: "hcm" | "hn"; total: number; date: string };
const STATUS = { paid: ["emerald", "Đã thanh toán"], pending: ["amber", "Chờ xử lý"], refunded: ["rose", "Hoàn tiền"] } as const;
const ORDERS: Order[] = Array.from({ length: 24 }, (_, i) => ({
  id: `SO-${1040 + i}`,
  customer: ["Nguyễn An", "Trần Bình", "Lê Chi", "Phạm Dũng", "Hoàng Hà", "Võ Lan"][i % 6],
  status: (["pending", "paid", "pending", "refunded"] as const)[i % 4],
  channel: (["web", "shopee", "store"] as const)[i % 3],
  branch: i % 5 < 3 ? "hcm" : "hn",
  total: 180_000 + ((i * 97_000) % 2_400_000),
  date: `2026-10-${String(1 + (i % 28)).padStart(2, "0")}`,
}));

// the page's views: the default is not "all" (it is left out of the URL)
type View = "open" | "done" | "all";
const VIEWS: { key: View; label: string }[] = [
  { key: "open", label: "Đang xử lý" },
  { key: "done", label: "Đã xong" },
  { key: "all", label: "Tất cả" },
];
const IN_VIEW: Record<View, (o: Order) => boolean> = {
  open: (o) => o.status === "pending",
  done: (o) => o.status !== "pending",
  all: () => true,
};

const SPECS: (FilterSpec & { key: "channel" | "branch" | "big" })[] = [
  { key: "channel", label: "Kênh bán", icon: "store", options: [{ value: "web", label: "Website" }, { value: "shopee", label: "Shopee" }, { value: "store", label: "Cửa hàng" }] },
  { key: "branch", label: "Chi nhánh", icon: "mapPin", kind: "single", clearValue: "all", options: [{ value: "all", label: "Tất cả" }, { value: "hcm", label: "Hồ Chí Minh" }, { value: "hn", label: "Hà Nội" }] },
  { key: "big", label: "Trên 1 triệu", icon: "banknote", kind: "switch" },
];

const COLUMNS: DataTableColumn<Order>[] = [
  // the way into a row by keyboard: a plain button (no padding, so it sits on the column's edge); the click reaches the row
  { key: "id", header: "Mã đơn", sortable: true, cell: (o) => <button type="button" className={cn("rounded-chip font-medium text-strong motion-safe:active:scale-[0.98] transition-hover", FOCUS_RING)}>{o.id}</button> },
  { key: "customer", header: "Khách hàng", sortable: true },
  { key: "status", header: "Trạng thái", priority: 2, value: (o) => STATUS[o.status][1], cell: (o) => <Badge tone={STATUS[o.status][0]}>{STATUS[o.status][1]}</Badge> },
  { key: "date", header: "Ngày", priority: 3, sortable: true },
  { key: "total", header: "Tổng", sortable: true, numeric: true, cell: (o) => `${o.total.toLocaleString("vi-VN")} ₫` },
];

const PAGE_SIZE = 10;
// one sort, in the URL: the filter row's menu, the phone sheet and the table's headers all read and write it
const SORT = {
  defaultSort: { key: "date", dir: "desc" } as const,
  options: [
    { value: "date.desc", label: "Mới nhất" },
    { value: "total.desc", label: "Giá trị cao" },
    { value: "customer.asc", label: "Tên khách" },
  ],
};

export default function ListPage() {
  const f = useFilterParams(SPECS, { sort: SORT });
  const detail = useDetailParam();
  const sel = useListSelection();
  const [mode, setMode] = useState<"list" | "grid">("list");
  const q = f.params.get("q") ?? "";
  const view = (VIEWS.find((v) => v.key === f.params.get("view"))?.key ?? "open") as View;
  const setView = (v: View) => f.setParams({ view: v === "open" ? null : v });

  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: {
      label: "Xuất CSV",
      icon: "download",
      onClick: (ids) => {
        toast.success(`Đã xuất ${ids.length} đơn`);
        sel.exit();
      },
    },
    moreActions: (ids) => [
      { label: "Đánh dấu đã xử lý", icon: "check", onSelect: () => toast({ title: `Cập nhật ${ids.length} đơn` }) },
      { label: "Xoá đã chọn", icon: "trash", danger: true, onSelect: () => toast({ title: `Xoá ${ids.length} đơn`, tone: "danger" }) },
    ],
  };

  const rows = useMemo(() => {
    const needle = q.toLocaleLowerCase("vi");
    const branch = f.values.branch[0] ?? "all";
    const list = ORDERS.filter(
      (o) =>
        IN_VIEW[view](o) &&
        (!needle || `${o.id} ${o.customer}`.toLocaleLowerCase("vi").includes(needle)) &&
        (!f.values.channel.length || f.values.channel.includes(o.channel)) &&
        (branch === "all" || o.branch === branch) &&
        (!f.values.big.length || o.total > 1_000_000),
    );
    return sortRows(list, COLUMNS, f.sort);
  }, [q, view, f.values, f.sort]);

  // Cards and phone rows page too (the table pages itself): pages from md, chunks loaded at the end below it. A new
  // result starts at the first one.
  const list = usePagedList({ rows, pageSize: PAGE_SIZE, resetKey: [q, view, f.values, f.sort] });
  const shown = list.rows;
  const pager = <Pagination {...list.pager} className="justify-end" />;

  const openIndex = detail.openId ? rows.findIndex((r) => r.id === detail.openId) : -1;
  const openOrder = openIndex >= 0 ? rows[openIndex] : null;

  return (
    <Page
      layout="work"
      title="Đơn hàng"
      actions={
        <>
          <RefreshButton onRefresh={() => new Promise((r) => setTimeout(r, 600))} />
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo đơn mới" })}>
            Tạo đơn
          </Button>
        </>
      }
      toolbar={
        <StickyContextBar label="Tìm và lọc đơn hàng">
          {/* md and up under AppShell: this search is drawn in the route header by itself (160px, 320px on focus); the bar keeps the filter row */}
          <SearchPill
            value={q}
            onChange={(v) => f.setParams({ q: v || null }, "replace")}
            label="Tìm đơn hàng"
            placeholder="Tìm mã đơn, khách hàng…"
            focusKey="/"
            config={{
              filters: f.filters,
              onChange: f.onChange,
              onClear: f.onClear,
              sort: f.sortDef,
              views: { label: "Trạng thái đơn", value: view, onChange: (v) => setView(v as View), options: VIEWS.map((v) => ({ value: v.key, label: v.label })) },
              resultCount: rows.length,
            }}
          />
          <FilterChipRow
            className="max-sm:hidden"
            leading={<SegmentedControl label="Trạng thái đơn" value={view} onChange={setView} options={VIEWS} />}
            filters={f.filters}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={f.sortDef}
            selection={selection}
            trailing={<ViewSwitch view={mode} onViewChange={setMode} />}
          />
        </StickyContextBar>
      }
    >
      {/* Desktop: table or card grid, sharing the same filter-row selection state with zero vertical shift */}
      <div className="max-md:hidden">
        {mode === "list" ? (
          <DataTable
            label="Đơn hàng"
            rows={rows}
            columns={COLUMNS}
            getRowId={(o) => o.id}
            selected={sel.selected}
            onSelectedChange={sel.setSelected}
            sort={f.sort}
            defaultSort={SORT.defaultSort}
            onSortChange={f.setSort}
            activeRowId={detail.openId}
            onRowClick={(o) => detail.open(o.id)}
            pageSize={PAGE_SIZE}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <PageGrid columns={3}>
              {shown.map((o) => (
                <Card
                  key={o.id}
                  selectable={sel.active}
                  checked={sel.isChecked(o.id)}
                  onCheckedChange={(on) => sel.toggle(o.id, on)}
                  selected={detail.openId === o.id}
                  label={`${o.id} · ${o.customer}`}
                  onClick={() => detail.open(o.id)}
                  className="flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lead font-medium text-strong">{o.id}</span>
                    <Badge tone={STATUS[o.status][0]}>{STATUS[o.status][1]}</Badge>
                  </div>
                  <span className="text-ui text-body">{o.customer}</span>
                  <span className="text-chrome text-muted tabular-nums">{o.total.toLocaleString("vi-VN")} ₫ · {o.date}</span>
                </Card>
              ))}
            </PageGrid>
            {pager}
          </div>
        )}
      </div>

      {/* Phones: Item rows sharing the exact same non-nested selection model */}
      <div className="md:hidden flex flex-col gap-3">
        <ItemGroup label="Danh sách đơn hàng">
          {shown.map((o) => (
            <Item
              key={o.id}
              title={o.id}
              description={
                <>
                  <Badge tone={STATUS[o.status][0]} size="sm">
                    {STATUS[o.status][1]}
                  </Badge>
                  {` · ${o.customer}`}
                </>
              }
              meta={`${o.total.toLocaleString("vi-VN")} ₫`}
              checked={sel.isChecked(o.id)}
              onCheckedChange={(on) => sel.toggle(o.id, on)}
              selected={detail.openId === o.id}
              onClick={() => detail.open(o.id)}
            />
          ))}
        </ItemGroup>
        {pager}
      </div>

      <DetailOverlay
        open={openOrder !== null}
        onClose={detail.close}
        title={openOrder ? `${openOrder.id} · ${openOrder.customer}` : ""}
        state={openOrder ? { tone: STATUS[openOrder.status][0], label: STATUS[openOrder.status][1] } : undefined}
        subtitle={openOrder?.date}
        index={openIndex >= 0 ? openIndex : undefined}
        total={rows.length}
        onPrev={openIndex > 0 ? () => detail.show(rows[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < rows.length - 1 ? () => detail.show(rows[openIndex + 1].id) : undefined}
      >
        {openOrder && (
          <>
            <Badge tone={STATUS[openOrder.status][0]}>{STATUS[openOrder.status][1]}</Badge>
            <p className="text-ui text-body tabular-nums">
              Tổng giá trị: <span className="font-medium text-strong">{openOrder.total.toLocaleString("vi-VN")} ₫</span>
            </p>
          </>
        )}
      </DetailOverlay>
    </Page>
  );
}
```

## API

## Accessibility

- The title row is the page h1 with its action; the search is the route header's on wide layouts (a field named for the page, 320px on focus or the / key) and the bar's on phones, the bar under the title is a search landmark named for the page; the table has a caption; bulk actions appear as a labelled region.
- Views are a radiogroup (SegmentedControl) from sm and a row of the config sheet on phones; a single-choice filter chip opens a menu of radio items.

<!-- GENERATED by scripts/build-docs.mjs from examples/list-page/ and the types in src/ -->

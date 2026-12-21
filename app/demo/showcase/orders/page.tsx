"use client";

import { useMemo } from "react";
import {
  Button,
  CellStack,
  DataTable,
  DetailOverlay,
  EmptyState,
  ErrorState,
  FilterChipRow,
  Item,
  ItemGroup,
  Page,
  Pagination,
  RefreshButton,
  SearchPill,
  SegmentedControl,
  SkeletonList,
  SkeletonTable,
  StickyContextBar,
  cn,
  normalizeSearch,
  sortRows,
  toast,
  useDetailParam,
  useFilterParams,
  useListSelection,
  usePagedList,
  type DataTableColumn,
  type FilterSpec,
  type ListSelection,
} from "@semi/ui";
import { FOCUS_RING, PRESS } from "@semi/ui/styles";
import { ChannelMark } from "../_components/ChannelMark";
import { OrderActions, OrderBadge, OrderDetail, OrderFacts } from "../_components/OrderDetail";
import { SelectHint } from "../_components/SelectHint";
import { BASE, CHANNEL, NEXT, STATUS, TODAY, dayLabel, money, stamp, summary, total, type Order, type Status } from "../_lib/data";
import { useDemoState, useStore } from "../_lib/store";

type View = "all" | "new" | "packing" | "shipping" | "closed";
const VIEW_LABEL: Record<View, string> = { all: "Tất cả", new: "Chờ xác nhận", packing: "Đóng gói", shipping: "Đang giao", closed: "Đã xong" };
const IN_VIEW: Record<View, (o: Order) => boolean> = {
  all: () => true,
  new: (o) => o.status === "new",
  packing: (o) => o.status === "packing",
  shipping: (o) => o.status === "shipping",
  closed: (o) => o.status === "done" || o.status === "cancelled",
};

const SPECS: (FilterSpec & { key: "channel" | "period" | "unpaid" })[] = [
  { key: "channel", label: "Kênh", icon: "store", options: Object.entries(CHANNEL).map(([value, label]) => ({ value, label })) },
  {
    key: "period",
    label: "Ngày",
    icon: "calendar",
    kind: "single",
    clearValue: "all",
    options: [
      { value: "all", label: "Tất cả" },
      { value: "2026-12-14", label: "Hôm nay" },
      { value: "2026-12-08", label: "7 ngày qua" },
    ],
  },
  { key: "unpaid", label: "Chưa thu tiền", icon: "banknote", kind: "switch" },
];

const COLUMNS: DataTableColumn<Order>[] = [
  { key: "id", header: "Đơn", sortable: true, cell: (o) => <button type="button" className={cn("rounded-chip font-medium text-strong tabular-nums transition-hover", PRESS, FOCUS_RING)}>{o.id}</button> },
  // the products are the customer's second line, not a column: on an iPad in portrait a folded column would wrap under the order's narrow code
  { key: "customer", header: "Khách", sortable: true, value: (o) => o.customer.name, cell: (o) => <CellStack title={o.customer.name} secondary={summary(o)} /> },
  { key: "status", header: "Trạng thái", value: (o) => STATUS[o.status].label, cell: (o) => <OrderBadge status={o.status} /> },
  { key: "channel", header: "Kênh", priority: 2, value: (o) => CHANNEL[o.channel], cell: (o) => <ChannelMark source={o.channel} /> },
  { key: "date", header: "Đặt lúc", sortable: true, priority: 3, value: (o) => `${o.date} ${o.time}`, cell: (o) => stamp(o.date, o.time) },
  { key: "total", header: "Tổng", sortable: true, numeric: true, value: (o) => total(o), cell: (o) => money(total(o)) },
];

const PAGE_SIZE = 12;
const SORT = {
  defaultSort: { key: "date", dir: "desc" } as const,
  options: [
    { value: "date.desc", label: "Mới nhất" },
    { value: "date.asc", label: "Cũ nhất" },
    { value: "total.desc", label: "Giá trị cao" },
    { value: "customer.asc", label: "Tên khách" },
  ],
};

export default function OrdersPage() {
  const { orders, move, cancel } = useStore();
  const [demo, leaveDemo] = useDemoState();
  const f = useFilterParams(SPECS, { sort: SORT });
  const detail = useDetailParam();
  const sel = useListSelection();
  const q = f.params.get("q") ?? "";
  const view = ((f.params.get("view") ?? "all") in VIEW_LABEL ? (f.params.get("view") ?? "all") : "all") as View;
  const setView = (v: View) => {
    sel.exit();
    f.setParams({ view: v === "all" ? null : v });
  };
  const views = (Object.keys(VIEW_LABEL) as View[]).map((key) => ({ key, label: VIEW_LABEL[key], count: key === "all" || key === "closed" ? undefined : orders.filter(IN_VIEW[key]).length }));

  const data = demo === "empty" ? [] : orders;
  const rows = useMemo(() => {
    const needle = normalizeSearch(q);
    const digits = q.replace(/\D/g, "");
    const since = f.values.period[0] ?? "all";
    const list = data.filter(
      (o) =>
        IN_VIEW[view](o) &&
        (!needle ||
          normalizeSearch(`${o.id} ${o.customer.name} ${summary(o)}`).includes(needle) ||
          (digits.length >= 3 && o.customer.phone.replace(/\D/g, "").includes(digits))) &&
        (!f.values.channel.length || f.values.channel.includes(o.channel)) &&
        (since === "all" || o.date >= since) &&
        (!f.values.unpaid.length || (!o.paid && o.status !== "cancelled")),
    );
    return sortRows(list, COLUMNS, f.sort);
  }, [data, q, view, f.values, f.sort]);

  // the phone's rows: the next chunk loads at the end of the list. The table keeps numbered pages on a touch tablet too: orders are selected, printed and exported, and the count is wanted
  const paged = usePagedList({ rows, pageSize: PAGE_SIZE, resetKey: JSON.stringify([q, view, f.values, f.sort]), id: "orders-rows" });

  const openOrder = detail.openId ? orders.find((o) => o.id === detail.openId) ?? null : null;
  const openIndex = openOrder ? rows.findIndex((r) => r.id === openOrder.id) : -1;

  /* Bulk actions: the view decides the step the chosen orders take next. */
  const eligible = (ids: string[], status: Status) => orders.filter((o) => ids.includes(o.id) && o.status === status).map((o) => o.id);
  const step = view === "new" || view === "packing" || view === "shipping" ? view : null;
  const advance = (ids: string[], status: Status) => {
    const next = NEXT[status]!;
    const these = eligible(ids, status);
    if (!these.length) return toast.info(`Không có đơn ${STATUS[status].label.toLocaleLowerCase("vi")} trong số đã chọn`);
    move(these, next.to);
    sel.exit();
  };
  const print = (ids: string[]) => {
    toast.success(`Đã gửi ${ids.length} phiếu tới máy in`);
    sel.exit();
  };
  const exportCsv = (ids: string[]) => {
    const csv = ["Đơn,Khách,Trạng thái,Tổng", ...orders.filter((o) => ids.includes(o.id)).map((o) => `${o.id},${o.customer.name},${STATUS[o.status].label},${total(o)}`)].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv" }));
    a.download = "don-hang.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success(`Đã xuất ${ids.length} đơn`);
    sel.exit();
  };

  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: step
      ? { label: step === "new" ? "Xác nhận" : step === "packing" ? "Giao đi" : "Đã giao", icon: NEXT[step]!.icon, onClick: (ids) => void advance(ids, step) }
      : { label: "In phiếu", icon: "printer", onClick: print },
    moreActions: (ids) => [
      ...(step
        ? [{ label: "In phiếu", icon: "printer" as const, onSelect: () => print(ids) }]
        : [{ label: "Xác nhận đơn", icon: "check" as const, onSelect: () => void advance(ids, "new") }]),
      { label: "Xuất CSV", icon: "download", onSelect: () => exportCsv(ids) },
      {
        label: "Huỷ đơn",
        icon: "close",
        danger: true,
        onSelect: () => {
          const these = orders.filter((o) => ids.includes(o.id) && (o.status === "new" || o.status === "packing")).map((o) => o.id);
          if (!these.length) return void toast.info("Đơn đã giao đi thì không huỷ được");
          void cancel(these).then((ok) => ok && sel.exit());
        },
      },
    ],
  };

  const clear = () => {
    f.onClear();
    f.setParams({ q: null, view: null });
  };
  const nothing = demo === "empty" ? (
    <EmptyState
      icon="bag"
      title="Chưa có đơn nào"
      action={
        <Button href={`${BASE}orders/new/`} variant="primary" icon="plus">
          Tạo đơn đầu tiên
        </Button>
      }
    />
  ) : (
    <EmptyState variant="no-results" onClearFilters={clear} />
  );

  return (
    <Page
      layout="work"
      title="Đơn hàng"
      actions={
        demo === "empty" ? undefined : (
          <>
            <RefreshButton onRefresh={() => new Promise((r) => setTimeout(r, 600))} />
            <Button href={`${BASE}orders/new/`} variant="primary" icon="plus" className="md:hidden">
              Tạo đơn
            </Button>
          </>
        )
      }
      toolbar={
        <StickyContextBar label="Tìm và lọc đơn hàng">
          <SearchPill
            value={q}
            onChange={(v) => f.setParams({ q: v || null }, "replace")}
            label="Tìm đơn hàng"
            placeholder="Mã đơn, tên, số điện thoại…"
            config={{
              filters: f.filters,
              onChange: f.onChange,
              onClear: f.onClear,
              sort: f.sortDef,
              views: { label: "Trạng thái", value: view, onChange: (v) => setView(v as View), options: views.map((v) => ({ value: v.key, label: v.label })) },
              resultCount: rows.length,
            }}
          />
          <FilterChipRow
            className="max-sm:hidden"
            leading={<SegmentedControl label="Trạng thái" value={view} onChange={setView} options={views} />}
            filters={f.filters}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={f.sortDef}
            selection={selection}
          />
        </StickyContextBar>
      }
    >
      {demo === "loading" ? (
        <>
          <div className="max-md:hidden">
            <SkeletonTable rows={8} columns={5} />
          </div>
          <div className="md:hidden">
            <SkeletonList rows={6} />
          </div>
        </>
      ) : demo === "error" ? (
        <ErrorState message="Không tải được đơn hàng." onRetry={leaveDemo} />
      ) : (
        <>
          <div className="max-md:hidden">
            {rows.length === 0 ? (
              nothing
            ) : (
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
                paging="pages"
              />
            )}
          </div>

          <div className="flex flex-col gap-stack md:hidden">
            {rows.length === 0 ? (
              nothing
            ) : (
              <ItemGroup label="Danh sách đơn hàng">
                {paged.rows.map((o) => (
                  <Item
                    key={o.id}
                    title={o.customer.name}
                    description={
                      <>
                        <OrderBadge status={o.status} size="sm" />
                        {` · ${o.date === TODAY ? o.time : dayLabel(o.date)}`}
                      </>
                    }
                    meta={<span className="tabular-nums">{money(total(o))}</span>}
                    checked={sel.isChecked(o.id)}
                    onCheckedChange={(on) => sel.toggle(o.id, on)}
                    selected={detail.openId === o.id}
                    onClick={() => detail.open(o.id)}
                  />
                ))}
              </ItemGroup>
            )}
            <Pagination {...paged.pager} className="justify-end" />
          </div>
        </>
      )}

      <SelectHint />
      <DetailOverlay
        open={openOrder !== null}
        onClose={detail.close}
        title={openOrder ? `Đơn ${openOrder.id}` : ""}
        state={openOrder ? STATUS[openOrder.status] : undefined}
        subtitle={openOrder ? `${openOrder.customer.name} · ${stamp(openOrder.date, openOrder.time)}` : undefined}
        index={openIndex >= 0 ? openIndex : undefined}
        total={openIndex >= 0 ? rows.length : undefined}
        onPrev={openIndex > 0 ? () => detail.show(rows[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < rows.length - 1 ? () => detail.show(rows[openIndex + 1].id) : undefined}
        actions={openOrder && <OrderActions order={openOrder} />}
        side={openOrder && <OrderFacts order={openOrder} />}
      >
        {openOrder && <OrderDetail order={openOrder} />}
      </DetailOverlay>
    </Page>
  );
}

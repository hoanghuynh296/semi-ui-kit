"use client";

import { useMemo, useState } from "react";
import {
  AIChat,
  type ChatItem,
  Badge,
  Button,
  confirmDelete,
  DataTable,
  DescriptionItem,
  DescriptionList,
  DetailOverlay,
  EmptyState,
  FilterChipRow,
  Item,
  ItemGroup,
  Menu,
  Page,
  SearchPill,
  SegmentedControl,
  StickyContextBar,
  toast,
  useDetailParam,
  useFilterParams,
  useListSelection,
  type DataTableColumn,
  type FilterSpec,
  type ListSelection,
  type SortDef,
} from "@semi/ui";
import { ChatOpening, useModelPicker } from "../chat";
import { useShowcase } from "../context";
import { CHANNEL, day, money, STATUS, type Order } from "../data";
import { Region } from "../Region";

type View = "open" | "done" | "all";
/** What can still be shipped: not one that is on its way or refunded. */
const canShip = (o: Order) => o.status === "pending" || o.status === "paid";
const IN_VIEW: Record<View, (o: Order) => boolean> = {
  open: (o) => o.status === "pending",
  done: (o) => o.status !== "pending",
  all: () => true,
};
const SPECS: (FilterSpec & { key: "channel" | "big" })[] = [
  { key: "channel", label: "Kênh bán", icon: "store", options: Object.entries(CHANNEL).map(([value, label]) => ({ value, label })) },
  { key: "big", label: "Trên 1 triệu", icon: "banknote", kind: "switch" },
];
const SORTS = [
  { value: "newest", label: "Mới nhất" },
  { value: "total", label: "Giá trị cao" },
  { value: "customer", label: "Tên khách" },
];

const ASK = [
  { icon: "truck", text: "Còn bao nhiêu đơn chờ giao?" },
  { icon: "banknote", text: "Tổng tiền các đơn chờ giao" },
  { icon: "chart", text: "Đơn chờ giao lớn nhất" },
] as const;

const badge = (o: Order) => <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>;
const COLUMNS: DataTableColumn<Order>[] = [
  { key: "id", header: "Mã đơn", cell: (o) => <span className="font-medium text-strong">{o.id}</span> },
  { key: "customer", header: "Khách hàng" },
  { key: "status", header: "Trạng thái", priority: 2, value: (o) => STATUS[o.status].label, cell: badge },
  { key: "date", header: "Ngày", priority: 3, cell: (o) => day(o.date) },
  { key: "total", header: "Tổng", numeric: true, cell: (o) => money(o.total) },
];

export default function ShowcaseOrders() {
  const { orders, setOrders } = useShowcase();
  const f = useFilterParams(SPECS);
  const detail = useDetailParam();
  const sel = useListSelection();
  const q = f.params.get("q") ?? "";
  const view: View = (["done", "all"] as const).find((v) => v === f.params.get("view")) ?? "open";
  const setView = (v: View) => f.setParams({ view: v === "open" ? null : v });
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState<ChatItem[]>([]);
  const modelPicker = useModelPicker();
  const [sortBy, setSortBy] = useState("newest");
  const [more, setMore] = useState({ key: "", count: 10 });
  const sortDef: SortDef = { value: sortBy, onChange: setSortBy, options: SORTS };

  const rows = useMemo(() => {
    const needle = q.toLocaleLowerCase("vi");
    const list = orders.filter(
      (o) =>
        IN_VIEW[view](o) &&
        (!needle || `${o.id} ${o.customer}`.toLocaleLowerCase("vi").includes(needle)) &&
        (!f.values.channel.length || f.values.channel.includes(o.channel)) &&
        (!f.values.big.length || o.total > 1_000_000),
    );
    return [...list].sort((a, b) => (sortBy === "total" ? b.total - a.total : sortBy === "customer" ? a.customer.localeCompare(b.customer, "vi") : b.id.localeCompare(a.id)));
  }, [orders, q, view, f.values, sortBy]);
  // the phone list grows by ten; a new search, view, filter or sort starts from ten again
  const listKey = JSON.stringify([q, view, f.values, sortBy]);
  const shown = more.key === listKey ? more.count : 10;
  const views: { key: View; label: string }[] = [
    { key: "open", label: "Chờ xử lý" },
    { key: "done", label: "Đã xử lý" },
    { key: "all", label: "Tất cả" },
  ];

  const ask = (text: string) => {
    const open = orders.filter(canShip);
    const top = [...open].sort((a, b) => b.total - a.total)[0];
    const answer =
      text === ASK[1].text
        ? `${open.length} đơn chờ giao, tổng ${money(open.reduce((n, o) => n + o.total, 0))}.`
        : text === ASK[2].text && top
          ? `Lớn nhất là ${top.id} của ${top.customer}: ${money(top.total)}.`
          : `Đang có ${open.length} đơn chờ giao.`;
    setAsked((list) => [...list, { id: list.length, role: "user", content: text }, { id: list.length + 1, role: "assistant", content: answer }]);
  };

  const openIndex = detail.openId ? rows.findIndex((r) => r.id === detail.openId) : -1;
  // a record linked from elsewhere (overview, palette) opens even when the current view hides it
  const openOrder = orders.find((o) => o.id === detail.openId) ?? null;

  /** Not dangerous (no data or money lost): runs at once and offers undo (§14c). Only a pending or paid order can be shipped. */
  const complete = (ids: string[]) => {
    const picked = new Map(orders.filter((o) => ids.includes(o.id) && canShip(o)).map((o) => [o.id, o.status]));
    sel.exit();
    if (!picked.size) {
      toast.info("Không có đơn nào giao được");
      return;
    }
    setOrders((list) => list.map((o) => (picked.has(o.id) ? { ...o, status: "shipped" } : o)));
    // undo touches only these orders, each back to its own status: what changed in between stays
    toast.undo(`Đã chuyển ${picked.size} đơn sang giao hàng`, () => setOrders((list) => list.map((o) => ({ ...o, status: picked.get(o.id) ?? o.status }))));
  };
  /** Dangerous (money): asks first, and still offers undo. */
  const remove = async (ids: string[]) => {
    if (!(await confirmDelete({ name: ids.length === 1 ? ids[0] : `${ids.length} đơn` }))) return;
    const removed = orders.filter((o) => ids.includes(o.id));
    setOrders((list) => list.filter((o) => !ids.includes(o.id)));
    if (detail.openId && ids.includes(detail.openId)) detail.close();
    toast.undo(`Đã xoá ${ids.length === 1 ? `đơn ${ids[0]}` : `${ids.length} đơn`}`, () =>
      setOrders((list) => [...list, ...removed.filter((r) => !list.some((o) => o.id === r.id))].sort((a, b) => b.id.localeCompare(a.id))),
    );
    sel.exit();
  };

  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: { label: "Giao hàng", icon: "truck", onClick: complete },
    moreActions: (ids) => [{ label: "Xoá đã chọn", icon: "trash", danger: true, onSelect: () => void remove(ids) }],
  };
  const noResults = (
    <EmptyState
      variant="no-results"
      title="Không có đơn nào khớp"
      onClearFilters={() => {
        f.onClear();
        f.setParams({ q: null, view: "all" });
      }}
    />
  );

  return (
    <Page
      title="Đơn hàng"
      actions={
        <Button variant="ghost" icon="sparkles" onClick={() => setAsking(true)}>
          Hỏi về đơn
        </Button>
      }
      toolbar={
        <StickyContextBar label="Tìm và lọc đơn hàng">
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
              sort: sortDef,
              views: { label: "Trạng thái đơn", value: view, onChange: (v) => setView(v as View), options: views.map((v) => ({ value: v.key, label: v.label })) },
              resultCount: rows.length,
            }}
          />
          <FilterChipRow
            className="max-sm:hidden"
            leading={<SegmentedControl label="Trạng thái đơn" value={view} onChange={setView} options={views} />}
            filters={f.filters}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={sortDef}
            selection={selection}
          />
        </StickyContextBar>
      }
    >
      <Region n={4}>
        {rows.length === 0 ? (
          noResults
        ) : (
          <>
            <div className="max-md:hidden">
              <DataTable
                label="Đơn hàng"
                rows={rows}
                columns={COLUMNS}
                getRowId={(o) => o.id}
                selected={sel.selected}
                onSelectedChange={sel.setSelected}
                activeRowId={detail.openId}
                onRowClick={(o) => detail.open(o.id)}
                pageSize={10}
              />
            </div>
            <ItemGroup label="Danh sách đơn hàng" className="md:hidden">
              {rows.slice(0, shown).map((o) => (
                <Item
                  key={o.id}
                  title={o.id}
                  description={o.customer}
                  meta={money(o.total)}
                  actions={<Badge tone={STATUS[o.status].tone} size="sm">{STATUS[o.status].label}</Badge>}
                    checked={sel.isChecked(o.id)}
                  onCheckedChange={(on) => sel.toggle(o.id, on)}
                  selected={detail.openId === o.id}
                  onClick={() => detail.open(o.id)}
                />
              ))}
            </ItemGroup>
            {rows.length > shown && (
              <Button variant="ghost" className="mt-2 w-full md:hidden" onClick={() => setMore({ key: listKey, count: shown + 10 })}>
                Xem thêm ({rows.length - shown})
              </Button>
            )}
          </>
        )}
      </Region>

      {/* this page's own assistant: it closes on leaving the orders pages */}
      {asking && (
        <AIChat
          title="Hỏi về đơn hàng"
          scope="/demo/showcase/orders/"
          widthKey={null}
          messages={asked}
          busy={false}
          toolbar={modelPicker}
          empty={
            <ChatOpening title="Hỏi gì về đơn hàng?" suggestions={[...ASK]} onPick={ask}>
              Tôi đọc danh sách đơn đang mở trên trang này.
            </ChatOpening>
          }
          onSend={ask}
          onNewChat={() => setAsked([])}
          onClose={() => setAsking(false)}
        />
      )}

      <DetailOverlay
        open={openOrder !== null}
        onClose={detail.close}
        title={openOrder ? `${openOrder.id} · ${openOrder.customer}` : ""}
        index={openIndex >= 0 ? openIndex : undefined}
        total={openIndex >= 0 ? rows.length : undefined}
        onPrev={openIndex > 0 ? () => detail.show(rows[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < rows.length - 1 ? () => detail.show(rows[openIndex + 1].id) : undefined}
        // one main action and ⋯ (DESIGN_SYSTEM G12)
        side={
          openOrder && (
            <div className="flex items-center gap-2">
              {canShip(openOrder) && (
                <Button variant="primary" icon="truck" onClick={() => complete([openOrder.id])}>
                  Giao hàng
                </Button>
              )}
              <Menu label={`Thao tác khác với ${openOrder.id}`} items={[{ label: "Xoá đơn", icon: "trash", danger: true, onSelect: () => void remove([openOrder.id]) }]} />
            </div>
          )
        }
      >
        {openOrder && (
          <div className="flex flex-col gap-group">
            <DescriptionList label="Chi tiết đơn" card={false}>
              <DescriptionItem term="Trạng thái">{badge(openOrder)}</DescriptionItem>
              <DescriptionItem term="Ngày đặt">{day(openOrder.date)}</DescriptionItem>
              <DescriptionItem term="Kênh bán">{CHANNEL[openOrder.channel]}</DescriptionItem>
              {openOrder.delivery && <DescriptionItem term="Ngày giao">{day(openOrder.delivery)}</DescriptionItem>}
              <DescriptionItem term="Điện thoại" numeric>
                {openOrder.phone || "Chưa có"}
              </DescriptionItem>
              <DescriptionItem term="Số kiện" numeric>
                {openOrder.items}
              </DescriptionItem>
              {openOrder.note && <DescriptionItem term="Ghi chú">{openOrder.note}</DescriptionItem>}
              <DescriptionItem term="Tổng" numeric>
                {money(openOrder.total)}
              </DescriptionItem>
            </DescriptionList>
          </div>
        )}
      </DetailOverlay>
    </Page>
  );
}

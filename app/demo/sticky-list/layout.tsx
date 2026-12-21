"use client";

import React, { useMemo, useState } from "react";
import {
  AppShell,
  Badge,
  BarActions,
  Button,
  DataTable,
  FilterChipRow,
  FilterPanel,
  FilterSheet,
  Item,
  ItemGroup,
  Menu,
  Modal,
  Page,
  SearchPill,
  StickyContextBar,
  ViewSwitch,
  useDetailParam,
  useFilterParams,
  useListSelection,
  type BarAction,
  type DataTableColumn,
  type FilterSpec,
  type ListSelection,
} from "../../../src";
import { useSearchPlace } from "../searchPlace";

type Row = { id: string; customer: string; status: "open" | "done"; box: "sales" | "billing"; total: number };
const ALL_ROWS: Row[] = Array.from({ length: 40 }, (_, i) => ({
  id: `SO-${1001 + i}`,
  customer: ["Nguyễn An", "Trần Bình", "Lê Chi", "Phạm Dũng", "Hoàng Em"][i % 5] + ` #${i + 1}`,
  status: i % 2 === 0 ? "open" : "done",
  box: i % 3 === 0 ? "billing" : "sales",
  total: 250_000 + i * 75_000,
}));

const SPECS = [
  {
    key: "status",
    label: "Trạng thái",
    options: [
      { value: "open", label: "Đang xử lý" },
      { value: "done", label: "Đã xong" },
    ],
  },
  {
    key: "box",
    label: "Hộp thư",
    kind: "single" as const,
    clearValue: "all",
    options: [
      { value: "all", label: "Tất cả" },
      { value: "sales", label: "Bán hàng" },
      { value: "billing", label: "Kế toán" },
    ],
  },
  // a menu of commands, shown with ?action=1 (tests/sticky-bar.spec.ts)
  { key: "add", label: "Thêm bộ lọc", kind: "action" as const, options: [{ value: "owner", label: "Người phụ trách" }] },
] as const satisfies readonly FilterSpec[];

/** SPECS with a state-dependent command: the log keeps every pick. */
const withPick = (log: string, set: (v: string) => void) =>
  SPECS.map((s) => (s.key === "add" ? { ...s, onPick: (v: string) => set(`${log}picked ${v};`) } : s));

const SORT_OPTIONS = [
  { value: "id.asc", label: "Mã tăng dần" },
  { value: "total.desc", label: "Giá trị cao" },
  { value: "customer.asc", label: "Khách A-Z" },
];

const COLUMNS: DataTableColumn<Row>[] = [
  { key: "id", header: "Mã đơn", sortable: true, cell: (r) => <span className="font-medium text-strong">{r.id}</span> },
  { key: "customer", header: "Khách hàng", sortable: true },
  {
    key: "status",
    header: "Trạng thái",
    priority: 2,
    cell: (r) => <Badge tone={r.status === "open" ? "amber" : "emerald"}>{r.status === "open" ? "Đang xử lý" : "Đã xong"}</Badge>,
  },
  { key: "total", header: "Tổng", sortable: true, numeric: true, cell: (r) => `${r.total.toLocaleString("vi-VN")} ₫` },
];

export default function StickyListDemoLayout({ children }: { children: React.ReactNode }) {
  const [actionLog, setActionLog] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const f = useFilterParams(withPick(actionLog, setActionLog), {
    sort: {
      defaultSort: { key: "id", dir: "asc" },
      options: SORT_OPTIONS,
      allowedKeys: ["id", "customer", "total"],
    },
  });
  const sel = useListSelection();
  const detail = useDetailParam();
  const [panel, setPanel] = useState(false);
  const [view, setView] = useState<"list" | "grid">("list");
  const [mountBar, setMountBar] = useState(true);
  const q = f.params.get("q") ?? "";
  const isShort = f.params.get("short") === "1";

  const baseRows = useMemo(() => (isShort ? ALL_ROWS.slice(0, 2) : ALL_ROWS), [isShort]);
  const filtered = useMemo(
    () =>
      baseRows.filter(
        (r) =>
          (!f.values.status.length || f.values.status.includes(r.status)) &&
          (!f.values.box.length || f.values.box.includes(r.box)),
      ),
    [baseRows, f.values.status, f.values.box],
  );

  // ?bar=one: a lone main action (one round button); ?bar=label: the same with its label kept (showLabel)
  const place = useSearchPlace();
  const barMode = f.params.get("bar");
  const barActions: BarAction[] = barMode
    ? [{ key: "create", label: "Tạo đơn", icon: "plus", primary: true, showLabel: barMode === "label", onSelect: () => setActionLog("create") }]
    : [
    { key: "refresh", label: "Làm mới", icon: "refresh", onSelect: () => setActionLog("refresh") },
    { key: "export", label: "Xuất CSV", icon: "download", onSelect: () => setActionLog("export") },
    { key: "create", label: "Tạo đơn", icon: "plus", primary: true, onSelect: () => setActionLog("create") },
      ];

  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: {
      label: "Xuất CSV",
      icon: "download",
      onClick: (ids) => setActionLog(`bulk:${ids.join(",")}`),
    },
    moreActions: (ids) => [{ label: "Xoá đã chọn", icon: "trash", danger: true, onSelect: () => setActionLog(`del:${ids.join(",")}`) }],
  };

  return (
    <AppShell
      flush
      page="scroll"
      productName="Semi Sticky"
      sections={[
        {
          label: "Workspace",
          items: [
            { id: "list", label: "Đơn hàng", icon: "bag", href: "/demo/sticky-list" },
            { id: "reader", label: "Hộp thư", icon: "inbox", href: "/demo/sticky-reader" },
          ],
        },
      ]}
      activeId="list"
      header={{ account: { name: "Hoang Huynh", detail: "Owner" } }}
    >
      <Page
        layout="work"
        title="Đơn hàng"
        actions={
          <div className="flex items-center gap-2">
            {/* ?actions=many: a page with a wide group of actions, so the header has to fold them and then the search (E3) */}
            {f.params.get("actions") === "many" && ["Xuất báo cáo", "In danh sách", "Nhập từ tệp"].map((x) => <Button key={x} variant="surface" size="sm">{x}</Button>)}
            {/* ?actions=menu: an action that is a Menu and one that opens a Modal; behind the header's ⋯ both must survive the click */}
            {f.params.get("actions") === "menu" && (
              <>
                <Menu label="Báo cáo" items={[{ label: "Xuất báo cáo", onSelect: () => setActionLog("exported") }]} />
                <Button variant="surface" size="sm" onClick={() => setAskOpen(true)}>Hỏi lại</Button>
              </>
            )}
            <Button variant="ghost" size="sm" data-testid="toggle-bar" onClick={() => setMountBar((v) => !v)}>
              {mountBar ? "Ẩn thanh" : "Hiện thanh"}
            </Button>
            <Button variant="inverse" icon="plus" onClick={() => setActionLog("create")}>
              Tạo đơn
            </Button>
          </div>
        }
        toolbar={
          mountBar ? (
            <StickyContextBar label="Tìm và lọc đơn hàng">
              <SearchPill
                value={q}
                onChange={(v) => f.setParams({ q: v || null }, "replace")}
                label="Tìm đơn hàng"
                place={place}
                focusKey="/"
                debounce={0}
                config={{ onClick: () => setPanel(true), badge: f.activeCount + (f.sort && (f.sort.key !== "id" || f.sort.dir !== "asc") ? 1 : 0), open: panel }}
                actions={<BarActions actions={barActions} />}
              />
              <FilterChipRow
                className="max-sm:hidden"
                filters={f.filters.filter((x) => x.kind !== "action" || f.params.get("action") === "1")}
                onChange={f.onChange}
                onClear={f.onClear}
                sort={f.sortDef}
                selection={selection}
                trailing={<ViewSwitch view={view} onViewChange={setView} />}
              />
            </StickyContextBar>
          ) : null
        }
      >
        <Modal open={askOpen} onClose={() => setAskOpen(false)} title="Hỏi lại">
          <p>Chắc chưa?</p>
        </Modal>
        <output data-testid="action-log" className="sr-only">
          {actionLog}
        </output>
        <div className="max-md:hidden" data-testid="desktop-list">
          <DataTable
            label="Đơn hàng"
            stickyHeader={f.params.get("head") === "1"}
            rows={filtered}
            columns={COLUMNS}
            getRowId={(r) => r.id}
            search={q}
            sort={f.sort}
            onSortChange={f.setSort}
            selectable
            selected={sel.selected}
            onSelectedChange={sel.setSelected}
            activeRowId={detail.openId}
            onRowClick={(r) => detail.open(r.id)}
          />
        </div>
        <ItemGroup label="Danh sách đơn hàng" className="md:hidden">
          {filtered.map((r) => (
            <Item
              key={r.id}
              title={r.id}
              description={r.customer}
              meta={`${r.total.toLocaleString("vi-VN")} ₫`}
              selectable={sel.active}
              checked={sel.isChecked(r.id)}
              onCheckedChange={(on) => sel.toggle(r.id, on)}
              selected={detail.openId === r.id}
              onClick={() => detail.open(r.id)}
            />
          ))}
        </ItemGroup>
        {/* ?panel=sheet: the bottom sheet of the config button (FilterSheet), else the full-screen FilterPanel */}
        {f.params.get("panel") === "sheet" ? (
          <FilterSheet
            open={panel}
            onClose={() => setPanel(false)}
            filters={f.filters.filter((x) => x.kind !== "action")}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={f.sortDef}
            resultCount={filtered.length}
          />
        ) : (
          <FilterPanel
            open={panel}
            onClose={() => setPanel(false)}
            filters={f.filters}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={f.sortDef}
            resultCount={filtered.length}
          />
        )}
      </Page>
      {children}
    </AppShell>
  );
}

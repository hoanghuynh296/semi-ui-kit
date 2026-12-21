"use client";

// ds#429: FilterChipRows in a StickyContextBar for the exact-fit sweep (tests/same-row.spec.ts): page views, only "Chọn"
// on the right, a bulk action without an icon, `inline`, options that load late,
// a row with its own `w-full`, the English locale and counts past 1000.
import React, { useState } from "react";
import { Button } from "../../../../src/Button";
import { FilterChipRow, useListSelection, type ListSelection } from "../../../../src/FilterChipRow";
import { en, SemiLocaleProvider } from "../../../../src/locale";
import { SearchPill, StickyContextBar } from "../../../../src/SearchPill";
import { SegmentedControl } from "../../../../src/SegmentedControl";
import { ViewSwitch } from "../../../../src/ViewSwitch";
import type { FilterDef } from "../../../../src/filterParams";
import "../text-size/text-size.css";

const LONG = "Đang xử lý, chờ khách xác nhận lại địa chỉ giao hàng";
const STATUS = [
  { value: "open", label: LONG },
  { value: "done", label: "Đã xong" },
];
const BOX = [
  { value: "all", label: "Tất cả" },
  { value: "sales", label: "Bán hàng và chăm sóc khách hàng khu vực miền Nam" },
];
const SORTS = [
  { value: "new", label: "Mới nhất" },
  { value: "total", label: "Giá trị đơn hàng từ cao đến thấp" },
];

function Bar({ id, views, sort, view, icon, late, inline, className }: { className?: string; id: string; views?: boolean; sort?: boolean; view?: boolean; icon?: boolean; late?: boolean; inline?: boolean }) {
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [by, setBy] = useState("new");
  const [tab, setTab] = useState("open");
  const [loaded, setLoaded] = useState(!late);
  const sel = useListSelection([], { checkboxes: false }); // the "Chọn" button path (C-087, C-171): same-row.spec guards its width
  const filters: FilterDef[] = inline
    ? [{ key: "status", label: "Trạng thái", options: STATUS, selected: chosen.status ?? [] }]
    : [
        { key: "status", label: "Trạng thái", icon: "box", options: loaded ? STATUS : [], selected: chosen.status ?? [] },
        { key: "box", label: "Hộp thư", kind: "single", clearValue: "all", options: loaded ? BOX : [], selected: chosen.box ?? [] },
        { key: "paid", label: "Đã trả tiền", kind: "switch", selected: chosen.paid ?? [] },
      ];
  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    enterButton: sel.enterButton,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: { label: "Đánh dấu đã gửi", icon: icon ? "check" : undefined, onClick: () => {} },
    moreActions: (ids) => (ids.length ? [{ label: "Xoá đã chọn", icon: "trash", onSelect: () => {} }] : []),
  };
  return (
    <section data-testid={id} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setChosen({ status: ["open"], box: ["sales"], paid: ["1"] })}>Lọc</Button>
        <Button size="sm" onClick={() => setBy("total")}>Đổi thứ tự</Button>
        <Button size="sm" onClick={() => sel.toggle("1")}>Đánh dấu dòng</Button>
        <Button size="sm" onClick={() => sel.setSelected(Array.from({ length: 12345 }, (_, i) => String(i)))}>Đánh dấu nhiều</Button>
        <Button size="sm" onClick={() => setLoaded(true)}>Tải lựa chọn</Button>
      </div>
      <StickyContextBar label={`Tìm ${id}`} pin={false}>
        <SearchPill value="" onChange={() => {}} label={`Tìm ${id}`} />
        <FilterChipRow
          className={className}
          filters={filters}
          inline={inline}
          onChange={(key, v) => setChosen({ ...chosen, [key]: v })}
          onClear={() => setChosen({})}
          leading={views ? <SegmentedControl label="Xem" value={tab} onChange={setTab} options={[{ key: "open", label: "Chưa xử lý" }, { key: "all", label: "Tất cả" }]} /> : undefined}
          sort={sort ? { value: by, onChange: setBy, options: SORTS } : undefined}
          selection={selection}
          trailing={view ? <ViewSwitch view="list" onViewChange={() => {}} /> : undefined}
        />
      </StickyContextBar>
    </section>
  );
}

export default function ExactFit() {
  return (
    <main className="flex flex-col gap-6 px-6 py-4">
      <Bar id="full" views sort view icon />
      <Bar id="plain" sort view icon />
      <Bar id="select-only" icon />
      <Bar id="no-icon" sort />
      <Bar id="inline" sort view icon inline />
      <Bar id="late" sort view icon late />
      <Bar id="w-full" sort view icon className="w-full" />
      <SemiLocaleProvider locale={en}>
        <Bar id="english" sort view icon />
      </SemiLocaleProvider>
    </main>
  );
}

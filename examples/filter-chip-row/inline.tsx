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

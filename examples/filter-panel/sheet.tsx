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

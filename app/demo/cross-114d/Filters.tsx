"use client";

import { useState } from "react";
import { FilterChipRow, SearchPill, StickyContextBar } from "../../../src";

/** The page's search and filter rows, written once: where they are drawn follows what the page holds. */
export function Filters({ q, onQuery, label }: { q: string; onQuery: (v: string) => void; label: string }) {
  const [box, setBox] = useState<string[]>([]);
  return (
    <StickyContextBar label={label}>
      <SearchPill value={q} onChange={onQuery} label={label} debounce={0} />
      <FilterChipRow
        filters={[{ key: "box", label: "Hộp", options: [{ value: "open", label: "Đang mở" }, { value: "closed", label: "Đã đóng" }], selected: box }]}
        onChange={(_, v) => setBox(v)}
        onClear={() => setBox([])}
      />
    </StickyContextBar>
  );
}

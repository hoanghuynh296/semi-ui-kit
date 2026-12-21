"use client";

// `FilterChipRow inline` (#385) as an app mounts it: URL state, outside Suspense, one StickyContextBar per case.
import { useState } from "react";
import "../text-size/text-size.css";
import { Checkbox } from "../../../../src/Choice";
import { FilterChipRow, useFilterParams, useListSelection } from "../../../../src/FilterChipRow";
import type { FilterSpec } from "../../../../src/filterParams";
import { SearchPill, StickyContextBar } from "../../../../src/SearchPill";

const list = (n: number, label: string) => Array.from({ length: n }, (_, i) => ({ value: `v${i + 1}`, label: `${label} ${i + 1}` }));
const ALL = { value: "all", label: "Tất cả" };

const CASES: { id: string; spec: FilterSpec; sort?: boolean; select?: boolean; enter?: boolean }[] = [
  { id: "seg", sort: true, select: true, spec: { key: "seg", label: "Trạng thái", kind: "single", clearValue: "all", options: [ALL, { value: "new", label: "Mới" }, { value: "packing", label: "Đóng gói" }, { value: "done", label: "Đã giao" }] } },
  // a list that hides its checkboxes until "Chọn" (useListSelection checkboxes: false): the only one with that button
  { id: "enter", sort: true, select: true, enter: true, spec: { key: "enter", label: "Trạng thái", kind: "single", clearValue: "all", options: [ALL, { value: "new", label: "Mới" }, { value: "packing", label: "Đóng gói" }, { value: "done", label: "Đã giao" }] } },
  { id: "one", spec: { key: "one", label: "Kho", kind: "single", clearValue: "all", options: [ALL, ...list(8, "Kho")] } },
  { id: "multi", select: true, spec: { key: "multi", label: "Kênh", options: list(6, "Kênh") } },
  { id: "ten", spec: { key: "ten", label: "Ca", options: list(10, "Ca") } },
  { id: "over", spec: { key: "over", label: "Vùng", options: list(11, "Vùng") } },
];

// without `inline`: switch chips that overflow a phone, one of them on at the far end
const SWITCHES: FilterSpec[] = list(6, "Chỉ đơn").map((o) => ({ key: o.value, label: o.label, kind: "switch" }));

function Plain() {
  const f = useFilterParams(SWITCHES, { prefix: "plain." });
  // mounted on demand, so the row first renders with the URL's chip already pressed
  const [shown, setShown] = useState(false);
  return (
    <section data-testid="plain" className="min-w-0">
      {shown && <FilterChipRow filters={f.filters} onChange={f.onChange} />}
      <button type="button" onClick={() => setShown(true)}>
        Hiện
      </button>
    </section>
  );
}

// options that arrive later: the row keeps its height and never shows the popover chip first
function Loading() {
  const [options, setOptions] = useState<{ value: string; label: string }[]>([ALL]);
  const f = useFilterParams([{ key: "late", label: "Muộn", kind: "single", clearValue: "all", options }], { prefix: "late." });
  return (
    <section data-testid="late" className="min-w-0">
      <FilterChipRow inline filters={f.filters} onChange={f.onChange} />
      <button type="button" onClick={() => setOptions([ALL, ...list(3, "Muộn")])}>
        Tải
      </button>
    </section>
  );
}

// an option more arrives while the chips are on screen
function Growing() {
  const [count, setCount] = useState(8);
  const f = useFilterParams([{ key: "grow", label: "Thêm", options: list(count, "Mục") }], { prefix: "grow." });
  return (
    <section data-testid="grow" className="min-w-0">
      <FilterChipRow inline filters={f.filters} onChange={f.onChange} />
      <button type="button" onClick={() => setCount(9)}>
        Nhiều hơn
      </button>
    </section>
  );
}

function Case({ id, spec, sort, select, enter }: (typeof CASES)[number]) {
  const f = useFilterParams([spec], { prefix: `${id}.`, sort: sort ? { param: `${id}-sort`, defaultSort: { key: "id", dir: "asc" }, options: [{ value: "id.asc", label: "Mã đơn" }, { value: "total.desc", label: "Giá trị cao" }] } : undefined });
  const sel = useListSelection([], { checkboxes: !enter });
  const [q, setQ] = useState("");
  return (
    <section data-testid={id} className="min-w-0">
      <StickyContextBar pin={false} label={`Lọc ${id}`}>
        <SearchPill value={q} onChange={setQ} label={`Tìm ${id}`} />
        <FilterChipRow
          inline
          filters={f.filters}
          onChange={f.onChange}
          onClear={f.onClear}
          sort={sort ? f.sortDef : undefined}
          selection={select ? { active: sel.active, enterButton: sel.enterButton, selected: sel.selected, onEnter: sel.enter, onExit: sel.exit, primaryAction: { label: "Đóng gói", onClick: () => {} }, moreActions: [{ label: "Xuất", onSelect: () => {} }] } : undefined}
        />
      </StickyContextBar>
      {/* the rows' checkboxes: on a phone this is how selection starts */}
      {select && !enter && <Checkbox checked={sel.isChecked("1")} onChange={(c) => sel.toggle("1", c)} label={`Đơn 1 (${id})`} />}
    </section>
  );
}

export default function InlineFilterPage() {
  return (
    <main className="flex flex-col gap-6 px-4 sm:px-6 py-4">
      {CASES.map((c) => (
        <Case key={c.id} {...c} />
      ))}
      <Plain />
      <Loading />
      <Growing />
    </main>
  );
}

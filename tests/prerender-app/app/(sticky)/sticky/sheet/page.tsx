"use client";

// The phone config sheet (FilterSheet), its option sheets (OptionSheet) and a form select on a phone (ds#379).
import React, { useEffect, useState } from "react";
import { Button } from "../../../../../../src/Button";
import { CustomSelect } from "../../../../../../src/CustomSelect";
import { useFilterParams } from "../../../../../../src/FilterChipRow";
import { FilterSheet } from "../../../../../../src/FilterSheet";
import { OptionSheet } from "../../../../../../src/OptionSheet";
import { Page } from "../../../../../../src/Page";
import type { FilterSpec } from "../../../../../../src/filterParams";

const COUNTRIES = ["Việt Nam", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Singapore", "Đức", "Pháp", "Ý", "Tây Ban Nha"];

const SPECS = [
  { key: "status", label: "Trạng thái", options: [{ value: "open", label: "Đang xử lý" }, { value: "done", label: "Đã xong" }] },
  { key: "box", label: "Hộp thư", kind: "single" as const, clearValue: "all", options: [{ value: "all", label: "Tất cả" }, { value: "sales", label: "Bán hàng" }, { value: "billing", label: "Kế toán" }] },
  { key: "country", label: "Quốc gia", options: COUNTRIES.map((c, i) => ({ value: `c${i}`, label: c, count: i + 1, suggested: i < 2 })) },
  { key: "city", label: "Thành phố", kind: "single" as const, clearValue: "", options: Array.from({ length: 30 }, (_, i) => ({ value: `t${i}`, label: `Thành phố ${i + 1}` })) },
  { key: "five", label: "Năm lựa chọn", options: Array.from({ length: 5 }, (_, i) => ({ value: `f${i}`, label: `Năm ${i + 1}` })) },
  { key: "six", label: "Sáu lựa chọn", options: Array.from({ length: 6 }, (_, i) => ({ value: `s${i}`, label: `Sáu ${i + 1}` })) },
  { key: "tag", label: "Nhãn dài", searchable: false, options: Array.from({ length: 20 }, (_, i) => ({ value: `g${i}`, label: `Nhãn ${i + 1}` })) },
] as const satisfies readonly FilterSpec[];

export default function SheetPage() {
  const f = useFilterParams(SPECS, { sort: { defaultSort: { key: "id", dir: "asc" }, options: [{ value: "id.asc", label: "Mã tăng dần" }, { value: "total.desc", label: "Giá trị cao" }], allowedKeys: ["id", "total"] } });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState("");
  const [pushOpen, setPushOpen] = useState(false);
  // a sheet whose options keep arriving after it opened (6, then 14 on the window event "grow")
  const [growOpen, setGrowOpen] = useState(false);
  const [grown, setGrown] = useState(6);
  useEffect(() => {
    if (!growOpen) return setGrown(6);
    const grow = () => setGrown(14);
    window.addEventListener("grow", grow);
    return () => window.removeEventListener("grow", grow);
  }, [growOpen]);
  const status = f.filters.find((x) => x.key === "status")!;
  return (
    <Page title="Sheet">
      <Button data-testid="open-config" aria-haspopup="dialog" onClick={() => setOpen(true)}>Cấu hình</Button>
      <Button data-testid="open-push" aria-haspopup="dialog" onClick={() => setPushOpen(true)}>Đẩy</Button>
      <Button data-testid="open-grow" aria-haspopup="dialog" onClick={() => setGrowOpen(true)}>Tải dần</Button>
      <output data-testid="form-value">{form}</output>
      <output data-testid="url-state">{f.params.toString()}</output>
      <CustomSelect aria-label="Quốc gia nhận" variant="field" value={form} onChange={setForm} options={COUNTRIES.map((c, i) => ({ value: `c${i}`, label: c }))} />
      <CustomSelect aria-label="Lọc quốc gia" value={form} onChange={setForm} options={COUNTRIES.map((c, i) => ({ value: `c${i}`, label: c }))} />
      {/* a sheet whose app writes filters with push (the default of useFilterParams().onChange) */}
      <OptionSheet open={pushOpen} onClose={() => setPushOpen(false)} title="Đẩy" options={status.options ?? []} selected={status.selected} onChange={(s) => f.onChange("status", s)} />
      <OptionSheet open={growOpen} onClose={() => setGrowOpen(false)} title="Tải dần" options={Array.from({ length: grown }, (_, i) => ({ value: `m${i}`, label: `Mục ${i + 1}` }))} selected={[]} onChange={() => {}} />
      <FilterSheet open={open} onClose={() => setOpen(false)} filters={f.filters} onChange={f.onChange} onClear={f.onClear} sort={f.sortDef} resultCount={12} />
    </Page>
  );
}

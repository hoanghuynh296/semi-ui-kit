"use client";

import { useState } from "react";
import { Field, MultiCombobox, type MultiComboboxOption } from "@semi/ui";

const CONTACTS: MultiComboboxOption[] = [
  { value: "lan.nguyen@lamson.vn", label: "Nguyễn Thị Lan" },
  { value: "minh.tran@minhchau.vn", label: "Trần Văn Minh" },
  { value: "ketoan@lamson.vn", label: "Kế toán Lam Sơn" },
];

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function MultiComboboxFreeEntry() {
  const [to, setTo] = useState<string[]>(["lan.nguyen@lamson.vn"]);
  const [cc, setCc] = useState<string[]>([]);
  const bad = (list: string[]) => (list.some((v) => !isEmail(v)) ? "Có địa chỉ không hợp lệ: sửa hoặc bỏ trước khi gửi." : undefined);
  return (
    <div className="max-w-lg flex flex-col gap-4">
      <Field label="Đến" error={bad(to)}>
        <MultiCombobox freeEntry validate={isEmail} value={to} onChange={setTo} options={CONTACTS} placeholder="Nhập địa chỉ email" />
      </Field>
      <Field label="Cc" error={bad(cc)}>
        <MultiCombobox freeEntry validate={isEmail} value={cc} onChange={setCc} options={CONTACTS} />
      </Field>
    </div>
  );
}

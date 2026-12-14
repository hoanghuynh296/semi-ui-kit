"use client";

import { useState } from "react";
import { CustomCombobox, CustomSelect, Field, MultiCombobox, OptionCards, Textarea } from "@semi/ui";
import { Logo } from "@semi/ui/logos";

const CUSTOMERS = ["Phạm Ngọc Mai", "Đỗ Minh Khang", "Hoàng Bích Ngọc", "Trần Quốc Bảo", "Vũ Thu Hà", "Lý Gia Hân"];
const CHANNELS = [
  { value: "facebook", label: "Facebook", icon: <Logo name="facebook" size="sm" /> },
  { value: "zalo", label: "Zalo", icon: <Logo name="zalo" size="sm" /> },
  { value: "shopee", label: "Shopee", icon: <Logo name="shopee" size="sm" /> },
];

/** The pickers of a create form. On a phone each list stands beside its field, inside what the keyboard leaves visible,
 *  and never over it; a chosen channel shows its mark, a chosen payment card carries a check. */
export default function SelectForm() {
  const [customer, setCustomer] = useState("");
  const [buyer, setBuyer] = useState<string[]>([]);
  const [channel, setChannel] = useState("zalo");
  const [payment, setPayment] = useState("cod");
  const [note, setNote] = useState("");

  return (
    <div className="flex w-full max-w-md flex-col gap-stack p-card">
      <Field label="Tên khách">
        <CustomCombobox value={customer} onChange={setCustomer} options={CUSTOMERS} placeholder="Gõ tên khách" />
      </Field>
      <Field label="Người nhận">
        <MultiCombobox single value={buyer} onChange={setBuyer} options={CUSTOMERS.map((c) => ({ value: c, label: c }))} placeholder="Chọn khách…" />
      </Field>
      <Field label="Kênh">
        <CustomSelect variant="field" value={channel} onChange={setChannel} options={CHANNELS} iconsInList />
      </Field>
      <Field label="Thanh toán">
        <OptionCards
          value={payment}
          onChange={setPayment}
          columns={3}
          options={[
            { value: "cod", label: "Khi nhận hàng" },
            { value: "bank", label: "Chuyển khoản" },
            { value: "momo", label: "Ví MoMo" },
          ]}
        />
      </Field>
      <Field label="Ghi chú">
        <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </div>
  );
}

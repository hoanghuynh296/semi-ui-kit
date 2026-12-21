# Select

CustomSelect: pick one value from a list, in a field, in a toolbar, inline in a row or bare. Never the native <select>. A form field's list is anchored under the field at every width; a toolbar or filter select opens as a bottom sheet below 640px (`sheet` forces either).

## When to use

- One value from a short or medium list (printers, regions).
- A compact sort / group control in a toolbar (variant="toolbar").

## Use something else when

| Need | Use |
|---|---|
| A long or grouped list that needs search | CustomCombobox |
| Pick multiple values with search and removable chips | MultiCombobox |
| 2–5 visible options | SegmentedControl, RadioGroup or OptionCards |

## Import

```tsx
import { CustomSelect } from "@semi/ui";
```

## Examples

### In a form

```tsx
"use client";

import { useState } from "react";
import { CustomSelect, Field } from "@semi/ui";

export default function SelectField() {
  const [printer, setPrinter] = useState("x1c");
  return (
    <Field label="Máy in">
      <CustomSelect
        variant="field"
        value={printer}
        onChange={setPrinter}
        options={[
          { value: "x1c", label: "Bambu Lab X1-Carbon" },
          { value: "p1s", label: "Bambu Lab P1S" },
          { value: "a1", label: "Bambu Lab A1 Mini" },
        ]}
      />
    </Field>
  );
}
```

### In a toolbar

```tsx
"use client";

import { useState } from "react";
import { CustomSelect } from "@semi/ui";

export default function SelectToolbar() {
  const [sort, setSort] = useState("recent");
  return (
    <CustomSelect
      variant="toolbar"
      aria-label="Sắp xếp"
      value={sort}
      onChange={setSort}
      options={[
        { value: "recent", label: "Mới nhất" },
        { value: "name", label: "Tên A–Z" },
        { value: "status", label: "Trạng thái" },
      ]}
    />
  );
}
```

### Pickers in a create form

Combobox, single MultiCombobox, a channel select with marks and payment cards with a check on phones.

```tsx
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
```

## API

### CustomSelect

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` * | `string` |  |  |
| `onChange` * | `(val: string) => void` |  |  |
| `options` * | `CustomSelectOption[]` |  |  |
| `placeholder` | `string` |  |  |
| `className` | `string` | `""` |  |
| `align` | `'left' \| 'right'` | `"left"` | Which edge the option list lines up with (use "right" for a select at the right edge of the screen). |
| `iconsInList` | `boolean` | `false` | Show each option's icon in the list too (default: only on the button). |
| `iconOnly` | `boolean` | `false` | The button shows only the selected option's icon (its label becomes the tooltip), e.g. the AI profile logo. |
| `variant` | `'toolbar' \| 'field' \| 'inline' \| 'bare'` | `"toolbar"` | toolbar = h-control toolbar control (34px) · field = full-width form field · inline = bare text inside a row · bare = no trigger styling (the caller passes it in buttonClassName, e.g. the automation code chips) |
| `disabled` | `boolean` | `false` |  |
| `buttonClassName` | `string` | `""` | Extra classes on the button (e.g. a "modified value" colour). |
| `id` | `string` |  |  |
| `aria-label` | `string` |  | What the select chooses (e.g. "Sắp xếp") when no visible label names it. The button is announced as this name followed by the value it shows, so speech users can say what they see. |
| `title` | `string` |  |  |
| `sheet` | `boolean` | `false for a form field, else true` | Below 640px the list is a bottom sheet (OptionSheet: check rows in an inset rounded group, a search above 5 options, "Xong" in the head; its heading is `aria-label`, else the placeholder), for filters and toolbar selects. A form field (`variant="field"`, or inside a `Field`) is the anchored list under the field at every width: on a phone it stays inside what the keyboard leaves visible, scrolling the field up when needed, never over it. A long list that needs a search is a `MultiCombobox single`. `true` forces the sheet, `false` the list. |

## Accessibility

- A listbox button: Enter / Space / arrows open it, type-ahead jumps, Escape closes and returns focus.
- Without a visible label (toolbar, inline) pass aria-label naming what it chooses; the button is announced as that label followed by the value it shows, so speech users can say what they see.
- On a phone a field's list never covers its field: it keeps to what the on-screen keyboard leaves visible and scrolls the field up when needed.

## Notes

- Pass each option's mark as `icon` (a channel, a bank): the chosen one shows in the field; `iconsInList` shows them in the list.

<!-- GENERATED by scripts/build-docs.mjs from examples/select/ and the types in src/ -->

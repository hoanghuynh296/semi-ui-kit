# Split button

The main action and a ▾ that opens a Menu of the other ways to do the same job (Thêm khách hàng | ▾ Nhập từ file). One filled button in total; below sm one button opens the whole list, the main action first.

## When to use

- Two or more ways to start one job (type it in, import a file, copy from another system): G1.
- A detail header or side panel action with variants (Gửi | ▾ Gửi từ mẫu, Gọi điện).

## Use something else when

| Need | Use |
|---|---|
| Unrelated secondary actions (export, settings, print) | Menu (⋯) |
| A toggle or the steps of one control (view mode, ‹ Hôm nay ›) | ButtonGroup |
| One action with no alternatives | Button |

## Import

```tsx
import { SplitButton } from "@semi/ui";
```

## Examples

### In a toolbar

Narrow the window below sm: one button opens Thêm khách hàng and its alternatives.

```tsx
"use client";

import { Button, SearchInput, SplitButton, TOUCH_ROW, toast } from "@semi/ui";

// G1: one way to start one job. The other ways to add a customer live under the ▾, not as toolbar buttons.
export default function SplitButtonToolbar() {
  return (
    <div className={`flex items-center gap-2 flex-wrap ${TOUCH_ROW}`}>
      <SearchInput value="" onChange={() => undefined} placeholder="Tìm khách hàng" className="flex-1 min-w-48" />
      <Button iconOnly icon="download" aria-label="Xuất Excel" />
      <SplitButton
        label="Thêm khách hàng"
        icon="plus"
        onClick={() => toast({ title: "Mở biểu mẫu thêm khách hàng" })}
        menuLabel="Cách thêm khác"
        items={[
          { label: "Nhập từ file", icon: "upload", description: "Excel hoặc CSV", onSelect: () => toast({ title: "Chọn file" }) },
          { label: "Tìm trong Data Hub", icon: "search", onSelect: () => toast({ title: "Mở Data Hub" }) },
        ]}
      />
    </div>
  );
}
```

### Subtle, loading

```tsx
"use client";

import { useState } from "react";
import { SplitButton, toast } from "@semi/ui";

// A secondary SplitButton (a detail header that already has its primary), with a running main action.
export default function SplitButtonSecondary() {
  const [busy, setBusy] = useState(false);
  return (
    <SplitButton
      variant="subtle"
      label="Mở trong IDE"
      icon="code"
      loading={busy}
      onClick={() => {
        setBusy(true);
        setTimeout(() => setBusy(false), 1200);
      }}
      menuLabel="Mở bằng cách khác"
      items={[
        { label: "Mở Terminal", icon: "terminal", onSelect: () => toast({ title: "Mở Terminal" }) },
        { label: "Mở trong Finder", icon: "folder", onSelect: () => toast({ title: "Mở Finder" }) },
      ]}
    />
  );
}
```

### Full width (workspace action bar)

`fullWidth` stretches the primary button across its container (e.g. WorkspaceLayout's pinned action bar) and keeps the split trigger on phones.

```tsx
"use client";

import { SplitButton, toast } from "@semi/ui";

export default function SplitButtonFullWidth() {
  return (
    <div className="max-w-sm">
      <SplitButton
        fullWidth
        label="Gửi hỏi giá"
        icon="send"
        onClick={() => toast.success("Đã gửi hỏi giá")}
        menuLabel="Cách gửi khác"
        items={[
          { label: "Gửi từ mẫu", icon: "fileText", onSelect: () => toast.info("Chọn mẫu") },
          { label: "Lưu nháp", icon: "check", onSelect: () => toast.info("Đã lưu nháp") },
        ]}
      />
    </div>
  );
}
```

## API

### SplitButton

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  | The main action ("Thêm khách hàng"). |
| `icon` | `IconName` |  |  |
| `onClick` * | `() => void` |  |  |
| `items` * | `MenuItem[]` |  | The other ways to do the same job (manual, import, copy from another system). Danger items go last. |
| `menuLabel` | `string` |  | Accessible name of the ▾ button and of its menu (default "Thao tác khác"). |
| `variant` | `'subtle' \| 'surface' \| 'inverse' \| 'primary' \| 'brand' \| 'secondary'` | `"primary"` | `primary` for the view's one main action (G7; neutral unless the product opts into the brand), `brand` for the product's signature action, `inverse` for the main action of a card or a list title row, `subtle` elsewhere; `secondary` is the brand secondary. |
| `size` | `'sm' \| 'md'` | `"md"` |  |
| `loading` | `boolean` | `false` | The main action is running: spinner and no clicks on the main half; the ▾ stays usable. |
| `disabled` | `boolean` | `false` | Disables both halves. |
| `fullWidth` | `boolean` | `false` | Stretch to fill its container (e.g. a `WorkspaceLayout` pinned action): the main half takes `flex-1` while the ▾ keeps its width, and `collapseOnPhone` defaults to `false` so phones keep the full-width split button. |
| `collapseOnPhone` | `boolean` |  | Below `sm`, show one button (the icon, or the label with ▾) that opens a menu with the main action first. Defaults to `false` when `fullWidth` is set, otherwise `true`. |
| `className` | `string` |  |  |

## Accessibility

- A group named by the main label; the ▾ is a menu button (aria-haspopup=menu, aria-expanded) with its own name (menuLabel); the menu follows Menu's keyboard.

<!-- GENERATED by scripts/build-docs.mjs from examples/split-button/ and the types in src/ -->

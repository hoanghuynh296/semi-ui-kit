# Menu

The action menu behind a trigger: a ⋯ (or your own Button) with items that have an icon, a description line, a shortcut or hint, a check, a spinner, a link, a reason when disabled, and group headings. Danger items always go last after a divider; hidden items (and empty groups) leave the list; below sm it opens as a bottom sheet.

## When to use

- Secondary actions of a row, card or page (Đổi tên, Nhân bản, Xoá): G2, G4. A row's own ⋯ is `inRow` (no fill, the row is one panel: G4a).
- The ⋯ overflow of a toolbar, a bulk bar or a detail header (G2, G9, G12).
- A trigger in a vertical icon rail (AppShell's nav strip): `placement="right"` opens the list beside the trigger instead of below or above it; `align="left"`.

## Use something else when

| Need | Use |
|---|---|
| One or two visible actions | Button |
| Other ways to start the main action (manual, import) | SplitButton |
| Actions on a card in a grid | CardActions |
| Pick a value | CustomSelect |

## Import

```tsx
import { Menu, type MenuItem } from "@semi/ui";
```

## Examples

### Row actions

```tsx
"use client";

import { Menu, toast } from "@semi/ui";

export default function MenuRowActions() {
  return (
    <Menu
      label="Thao tác máy in"
      items={[
        { label: "Đổi tên", icon: "edit", onSelect: () => toast({ title: "Đổi tên" }) },
        { label: "Nhân bản", icon: "copy", onSelect: () => toast({ title: "Đã nhân bản", tone: "success" }) },
        { label: "Tạm dừng", icon: "pause", onSelect: () => undefined, disabled: true },
        { label: "Xoá", icon: "trash", danger: true, separator: true, onSelect: () => toast({ title: "Không xoá được", description: "Máy đang in.", tone: "danger" }) },
      ]}
    />
  );
}
```

### The ⋯ of a row

`inRow`: no fill of its own, the row's hover and focus fill covers it; shown on hover or focus on a pointer device, always on touch (Y2).

```tsx
"use client";

import { Item, ItemGroup, Menu, toast } from "@semi/ui";

export default function MenuInRow() {
  return (
    <ItemGroup label="Máy in">
      {["Ender 3 V3", "Bambu P1S", "Prusa MK4"].map((name) => (
        <Item
          key={name}
          icon="printer"
          title={name}
          description="Sẵn sàng"
          onClick={() => toast({ title: name })}
          actions={
            // the row is the one panel: `inRow` leaves the ⋯ with no fill, shown on hover or focus (always on touch)
            <Menu
              inRow
              label={`Thao tác ${name}`}
              items={[
                { label: "Đổi tên", icon: "edit", onSelect: () => toast({ title: "Đổi tên" }) },
                { label: "Xoá", icon: "trash", danger: true, onSelect: () => toast({ title: "Đã xoá", tone: "danger" }) },
              ]}
            />
          }
        />
      ))}
    </ItemGroup>
  );
}
```

### Groups, states and danger last

Xoá is first in the code and shows last; the hidden item is not listed; Gửi qua Zalo says why it is off.

```tsx
"use client";

import { useState } from "react";
import { Button, Menu, toast } from "@semi/ui";

export default function MenuGrouped() {
  const [compact, setCompact] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportFile = () => {
    setExporting(true);
    setTimeout(() => (setExporting(false), toast({ title: "Đã xuất 128 dòng", tone: "success" })), 1200);
  };
  return (
    <Menu
      label="Thao tác với danh sách khách hàng"
      trigger={<Button icon="more">Thao tác</Button>}
      items={[
        // danger is listed first here on purpose: Menu always shows it last, after a divider (G5)
        { label: "Xoá danh sách", icon: "trash", danger: true, onSelect: () => toast({ title: "Đã xoá", tone: "danger" }) },
        { label: "Xuất Excel", icon: "download", group: "Xuất", description: "128 dòng đang lọc", loading: exporting, onSelect: exportFile },
        { label: "In danh sách", icon: "printer", group: "Xuất", shortcut: "⌘P", onSelect: () => window.print() },
        { label: "Gửi qua Zalo", icon: "send", group: "Xuất", disabled: "Chưa kết nối Zalo OA", onSelect: () => undefined },
        { label: "Chỉ quản trị viên", icon: "lock", group: "Xuất", hidden: true, onSelect: () => undefined },
        { label: "Hiển thị gọn", group: "Xem", checked: compact, onSelect: () => setCompact((v) => !v) },
        { label: "Mở trang cài đặt", icon: "settings", group: "Xem", href: "#settings" },
      ]}
    />
  );
}
```

### A mark, a count and the chosen one

`leading` (a logo or icon node) before the label and `meta` (a count or short text) at the end; a menu with a `leading` item draws its checks at the end of the row, so the mark stays. The SubNav's dropdown in the route header is this menu.

```tsx
"use client";

import { Icon, Logo, Menu } from "@semi/ui";
import { useState } from "react";

// `leading` is a mark before the label (a logo, an avatar); `meta` a quiet count; the check of the chosen one is at the end of its row.
export default function MenuLeadingMeta() {
  const [box, setBox] = useState("inbox");
  const pick = (id: string) => () => setBox(id);
  return (
    <Menu
      label="Hộp thư"
      align="left"
      trigger={
        <button type="button" className="h-control px-3 rounded-control bg-tint text-strong text-control font-medium flex items-center gap-2 cursor-pointer">
          Hộp thư <Icon name="chevronDown" size="sm" className="text-muted" />
        </button>
      }
      items={[
        { label: "Hộp thư đến", leading: <Icon name="inbox" size="md" className="icon-unset-3.5" />, meta: 12, group: "Thư mục", checked: box === "inbox", radio: true, onSelect: pick("inbox") },
        { label: "Đã gửi", leading: <Icon name="send" size="md" className="icon-unset-3.5" />, group: "Thư mục", checked: box === "sent", radio: true, onSelect: pick("sent") },
        { label: "Zalo OA", leading: <Logo name="zalo" size="sm" />, meta: "Mới", group: "Nguồn", checked: box === "zalo", radio: true, onSelect: pick("zalo") },
      ]}
    />
  );
}
```

## API

### Menu

Action menu behind a trigger button (row / card overflow actions). ↑/↓ move, Enter / Space pick, Escape closes and
returns focus. Default trigger: icon-only "more" button; pass `trigger` (an element) to use your own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `items` * | `MenuItem[]` |  | The actions. Danger items are listed last, hidden ones left out (see MenuItem). |
| `header` | `React.ReactNode` |  | Text above the items that is not an item (an account menu's name and role). It sits outside the `role="menu"` list, so arrows and type-ahead skip it. |
| `label` | `string` |  | Accessible name of the default trigger. |
| `align` | `'left' \| 'right'` | `"right"` |  |
| `trigger` | `ReactElement<unknown, string \| JSXElementConstructor<any>>` |  |  |
| `sheet` | `boolean` | `true` | Below `sm` the list opens as a bottom sheet over a backdrop (P6, since 0.39). `false` keeps the anchored dropdown on phones too. |
| `inRow` | `boolean` | `false` | The ⋯ at the end of a row (an `Item`'s `actions`, a list row of your own): the trigger has no background of its own, the row is the one panel (its hover, selected and focus fill covers the ⋯ too). On a pointer device the ⋯ shows while the row is hovered, holds focus or its menu is open; on touch it is always there, with a 44px hit. The row needs the class `group/row` (`Item` has it; `ROW_PANEL` from `@semi/ui/styles` is a row of your own). Ignored with a custom `trigger`. |
| `placement` | `'right' \| 'below'` | `"below"` | Where the list opens: `below` (default; above when there is no room below) or `right` of the trigger, for a trigger in a vertical rail (AppShell's nav strip). A phone's bottom sheet ignores it. |

## Accessibility

- WAI-ARIA menu button: Enter / Space / ↓ open on the first item, ↑ on the last; arrows, Home, End move; a letter jumps to the next item starting with it; Escape closes and returns focus to the trigger; Tab closes.
- A check makes the item menuitemcheckbox with aria-checked (with radio: menuitemradio, and the menu opens on the checked item); a disabled item with a reason stays reachable (aria-disabled) and its reason is its description; a group is role=group named by its heading.
- `leading` is decorative (aria-hidden): the label names the item; `meta` is part of the item's name.

<!-- GENERATED by scripts/build-docs.mjs from examples/menu/ and the types in src/ -->

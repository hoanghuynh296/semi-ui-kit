# Item

A list row — leading icon / avatar / image, title and description, meta on the right, actions — and ItemGroup, which stacks rows in a card with dividers.

## When to use

- Settings lists, files, members, notifications, linked records.
- A locked row (a lesson, a plan feature): aria-disabled with disabledReason, so it can still be reached and says why.

## Use something else when

| Need | Use |
|---|---|
| Rows compared column by column | Table or DataTable |
| Entities with images and status in a grid | Card |

## Import

```tsx
import { Item, ItemGroup } from "@semi/ui";
```

## Examples

### Settings list

```tsx
import { Badge, IconTile, Item, ItemGroup, Switch } from "@semi/ui";

export default function ItemSettings() {
  return (
    <ItemGroup label="Cài đặt máy in" showLabel className="max-w-lg">
      <Item media={<IconTile name="printer" tone="green" size="sm" />} title="X1 Carbon 03" description="Xưởng A · Online" meta={<Badge tone="emerald" size="sm">Online</Badge>} href="#printer" />
      <Item icon="bell" title="Thông báo" description="Khi in xong hoặc gặp lỗi" actions={<Switch checked onChange={() => undefined} label={<span className="sr-only">Thông báo</span>} />} />
      <Item icon="fileText" title="Nhật ký in" badge={<Badge tone="blue" size="sm">Mới</Badge>} description="Lưu 30 ngày" meta="2,4 GB" />
    </ItemGroup>
  );
}
```

### Selectable rows

onCheckedChange shows the checkboxes; on a touch device (every phone and iPad, both orientations) they stay hidden until a 500ms long press on a row, in an ItemGroup and for bare rows alike; a mouse or trackpad shows them. The long press is invisible: a product with selection adds a hint (a first-use tip or a "Chọn" button that ticks the first row). A NewTag badge follows the title's last word when the title wraps.

```tsx
"use client";

import { useState } from "react";
import { Item, ItemGroup, NewTag } from "@semi/ui";

const MESSAGES = [
  { id: "m1", from: "Công ty Nội thất Lam Sơn", subject: "Hỏi giá bàn gỗ sồi 1m6", time: "09:12", unread: true },
  { id: "m2", from: "Lò gốm Minh Châu", subject: "Xác nhận đơn hàng tháng 12", time: "Hôm qua", unread: true },
  { id: "m3", from: "Nguyễn Thị Lan", subject: "Đổi địa chỉ giao hàng", time: "12/12", unread: false },
];

export default function ItemSelection() {
  const [ticked, setTicked] = useState<string[]>([]);
  return (
    <ItemGroup label="Tin nhắn khách hàng" className="max-w-lg">
      {MESSAGES.map((m) => (
        <Item
          key={m.id}
          title={m.from}
          badge={m.unread ? <NewTag /> : undefined}
          description={m.subject}
          meta={m.time}
          onClick={() => undefined}
          checked={ticked.includes(m.id)}
          onCheckedChange={(on) => setTicked((t) => (on ? [...t, m.id] : t.filter((x) => x !== m.id)))}
        />
      ))}
    </ItemGroup>
  );
}
```

### Own name and locked rows

```tsx
"use client";

import { useState } from "react";
import { Badge, Item, ItemGroup } from "@semi/ui";

export default function ItemLocked() {
  const [opened, setOpened] = useState("");
  return (
    <div className="max-w-lg space-y-2">
      <ItemGroup label="Bài học" showLabel>
        <Item
          icon="check"
          title="Bài 1"
          description="Làm quen với màu sắc và tương phản"
          meta={<Badge size="sm">Đã học</Badge>}
          onClick={() => setOpened("Bài 1")}
        />
        <Item icon="block" title="Bài 2" description="Bố cục trang" aria-disabled disabledReason="Làm xong bài tập của Bài 1 để mở." onClick={() => setOpened("Bài 2")} />
        <Item
          icon="block"
          title="Bài 3"
          description="Chữ"
          meta={<Badge size="sm">Gói Pro</Badge>}
          aria-disabled
          disabledReason="Có trong gói Pro."
          href="#lesson-3"
        />
      </ItemGroup>
      <p role="status" className="text-ui text-muted">
        {opened ? `Đang mở: ${opened}` : "Chưa mở bài nào"}
      </p>
    </div>
  );
}
```

## API

### Item

| Prop | Type | Default | Description |
|---|---|---|---|
| `icon` | `IconName` |  | A leading icon (or pass `media` for an Avatar, IconTile or image). |
| `media` | `React.ReactNode` |  |  |
| `title` * | `React.ReactNode` |  |  |
| `badge` | `React.ReactNode` |  | One small mark right after the title's last word (`<NewTag />` for "Mới", `<CountBadge>` for a count): inline, so a wrapping title takes the row's full width and the mark follows its last line. Pass it here, never inside `title`. |
| `description` | `React.ReactNode` |  | The second line. A status here is a `<Badge size="sm">`, which keeps its filled icon, never bare text. |
| `meta` | `React.ReactNode` |  | Right-aligned detail: one short thing, a value, a time or a Badge. Not two: on a phone a row with an amount and a status keeps the amount here and says the status in `description`, or it grows to three lines. |
| `actions` | `React.ReactNode` |  | Buttons or a Menu at the end (stay clickable on a linked row). Where the text would get too narrow beside them they move to a line of their own under it, at the end. |
| `href` | `string` |  | Make the whole row a link (next/link). |
| `onClick` | `() => void` |  | Make the whole row a button. |
| `selectable` | `boolean` |  | Show a leading selection checkbox as a sibling control (never nested inside the row link / button). Default: shown when `onCheckedChange` is given; `false` hides it. On a touch device (every phone and iPad, any width) the boxes are hidden until a row is long-pressed (that ticks it; then a tap ticks, and unticking the last one leaves); they stay in the tab order and show when focused, the keyboard and screen-reader way in. The list is the rows' `ItemGroup`, or for rows outside one their shared parent: keep selectable rows siblings (a wrapper per row, such as an `li`, needs `data-item-list` on the list). |
| `checked` | `boolean` | `false` | Checked state in selection mode (`bg-item-checked`). |
| `onCheckedChange` | `(checked: boolean) => void` |  | Called when the selection checkbox changes. |
| `selectLabel` | `string` |  | Accessible name for the selection checkbox (defaults to `"Chọn <title>"` when `title` is text). |
| `selected` | `boolean` | `false` | Open / active record state (`bg-item-selected`, `aria-current="true"`). |
| `aria-label` | `string` |  | One clear name for the row's link / button, instead of its title, description and meta read in one go. |
| `aria-disabled` | `boolean \| 'true' \| 'false'` | `false` | A locked row (with `href` or `onClick`): it stays in the tab order and is announced as unavailable, but does not act, has no hover and no chevron, and its title is muted. `selectable` and `actions` keep working. |
| `disabledReason` | `React.ReactNode` |  | Why the row is locked; shows under the description (wraps) and is read with the row. Only with `aria-disabled`. |
| `truncate` | `boolean` | `true in a `ListReaderLayout`'s list` | The title and the description are one line each, cut with an ellipsis: for rows of what people wrote (a subject, the last message). Without it they wrap, long unbroken strings too. |
| `className` | `string` |  |  |

### ItemGroup

Rows in a card with dividers; `label` names the list for screen readers (and shows above or inside it when visible).

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  |  |
| `showLabel` | `boolean \| 'inside'` | `false` | `true`: a muted label above the card. `"inside"`: the card's own title (`h2`), for a list beside or under cards that title themselves (charts, a dashboard), so one page has one heading style. |
| `className` | `string` |  |  |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- A linked row is one link (the whole row is clickable through a stretched link); actions stay separate buttons; ItemGroup is a labelled section.
- aria-label gives the row's link or button one clear name instead of its title, description and meta read in one go; start it with the visible title.
- aria-disabled: the row stays in the tab order and is announced as unavailable; click, Enter and Space do nothing, and a link has no target. selectable and actions keep working.

## Notes

- A list shows checkboxes by default once `onCheckedChange` is given, with no "Select" button. On a touch device (every phone and iPad, any width) the boxes are hidden until a row is long-pressed: that ticks it, then a tap ticks, and unticking the last one leaves. This holds in an ItemGroup and for bare rows (their shared parent is the list); a wrapper per row (an li) needs data-item-list on the list.
- A mark beside the title ("Mới", a count) goes in `badge`, never inside `title`.
- A status in `description` is a `<Badge size="sm">` (filled icon + short text), never bare text: `description={<><Badge tone="amber" size="sm">Chờ xử lý</Badge> · Nguyễn An</>}`.

<!-- GENERATED by scripts/build-docs.mjs from examples/item/ and the types in src/ -->

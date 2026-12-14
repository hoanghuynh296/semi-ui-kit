# Icon

The semantic icon registry (24px grid), sized by role (1.5.0+): box and stroke follow the text beside the icon under a text size (nothing set is dense from 1.6.0); under data-text-size="legacy" a role draws its 1.x size at stroke 1.75. IconTile is the rounded tinted square that leads cards and dialogs.

## When to use

- Every icon in the UI: pick the semantic name (trash = delete, close = dismiss, refresh = reload). See docs/ICONS.md.
- Its size is its role (1.5.0+): size="xs" in a tag or a check, "sm" chevron, close, in-field and meta, "md" beside text-ui, "md-control" beside text-control, "lg" alone in a bar's button (a toolbar, a header) and in the tab bar, "xl" an empty state. An action in the content (a card's ⋯, a message's copy) stays md. See docs/TOKENS.md, Icon sizes.

## Use something else when

| Need | Use |
|---|---|
| A missing icon | add it to ICONS in @semi/ui (/semi-propose), never an inline <svg> |
| A size or stroke of your own | the role: a w-* / h-* / size-* class or strokeWidth wins over it, so the icon no longer follows the text (icon-size warns unless the app set "textSize": "legacy"). An icon that was not its role's size keeps it with icon-unset-<n> under legacy. |
| An icon-only button of a bar | Button iconOnly (its icon is lg, md-control at size sm, sm at xs / pill); in the content, CardActions (md) |

## Import

```tsx
import { Icon, IconTile, ICONS, suggestIcon } from "@semi/ui";
```

## Examples

### Icons and tiles

```tsx
import { Icon, IconTile } from "@semi/ui";

export default function IconBasic() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Icon name="printer" size="lg" className="text-body" />
      <Icon name="trash" size="lg" className="text-danger-fg" title="Xoá" />
      <Icon name="refresh" size="lg" className="text-strong" />
      <IconTile name="box" tone="green" />
      <IconTile name="camera" tone="sky" size="lg" />
      <IconTile name="mail" tone="blue" size="sm" title="Kênh: email" />
    </div>
  );
}
```

### Sizes by role

Pick the role by the place, never by the pixels.

```tsx
import { Badge, Button, Icon, type IconName, type IconSize } from "@semi/ui";

const ROLES: { size: IconSize; icon: IconName; use: string }[] = [
  { size: "xs", icon: "check", use: "Trong tag, badge, dấu chọn" },
  { size: "sm", icon: "chevron", use: "Mũi tên, nút đóng, trong ô nhập, meta, nút 24px" },
  { size: "md", icon: "printer", use: "Cạnh chữ text-ui: nav, nút, menu" },
  { size: "md-control", icon: "filter", use: "Cạnh chữ text-control: nút toolbar, tab" },
  { size: "lg", icon: "bell", use: "Nút chỉ có icon trên thanh, thanh tab" },
  { size: "xl", icon: "box", use: "Trạng thái rỗng" },
];

export default function IconRoles() {
  return (
    <div className="space-y-4 min-w-0">
      <ul className="space-y-2">
        {ROLES.map((r) => (
          <li key={r.size} className="flex items-center gap-3 text-ui text-body">
            <span className="w-8 flex justify-center shrink-0">
              <Icon name={r.icon} size={r.size} className="text-strong" />
            </span>
            <code className="w-24 shrink-0">{r.size}</code>
            <span className="min-w-0">{r.use}</span>
          </li>
        ))}
      </ul>
      {/* Semi's components carry the role already: Badge icon is xs, Button icon md, Button iconOnly (a bar) lg, CardActions md. */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="emerald" icon="check">
          Đã duyệt
        </Badge>
        <Button icon="plus">Thêm máy in</Button>
        <Button variant="ghost">
          Xem tất cả <Icon name="chevron" size="sm" />
        </Button>
        <Button variant="ghost" iconOnly icon="bell" aria-label="Thông báo" title="Thông báo" />
      </div>
    </div>
  );
}
```

## API

### Icon

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` * | `IconName` |  |  |
| `filled` | `boolean` | `false` | Draw the filled twin. Every name has one; which icon marks a state is the app's choice. |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' \| 'md-control'` |  | Its role: `xs` in a tag or a check · `sm` chevron, close, in-field, meta · `md` beside `text-ui` (nav, button, menu) · `md-control` beside `text-control` · `lg` icon-only bar button, tab bar · `xl` empty state. The size follows the text size of the app (12 / 14 / 16 / 16 / 20 / 24px without one). A `w-* h-*` or `size-*` class wins. Without `size` and `className` the icon is 16px. |
| `className` | `string` |  |  |
| `strokeWidth` | `number` |  | In the 24 box. Default: 1.75, or the role's own under a text size. |
| `title` | `string` |  | Accessible name, also the native tooltip: the icon becomes `role="img"`. Omit for a decorative icon beside text. |

### IconTile

Rounded square with an icon: the leading visual of cards, list rows and dialogs.

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` * | `IconName` |  |  |
| `tone` | `TileTone` |  |  |
| `size` | `'sm' \| 'md' \| 'lg'` | `"md"` |  |
| `title` | `string` |  | Accessible name when the tile alone says something the text beside it does not (a channel, a file type, a status in a row with no word for it): the tile becomes `role="img"` with this name and shows it as the native tooltip. Omit it when a title or label beside the tile already says it: the tile is then decorative (`aria-hidden`). |
| `className` | `string` | `""` |  |

## Accessibility

- Decorative by default (aria-hidden); pass title when the icon alone carries meaning.
- `IconTile` is decorative too (aria-hidden) unless it gets `title`: then it is `role="img"` named by the title, with a native tooltip (the channel of a message, a file type).

<!-- GENERATED by scripts/build-docs.mjs from examples/icon/ and the types in src/ -->

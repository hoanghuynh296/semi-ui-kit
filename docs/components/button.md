# Button

The action control, 1.0 variants: subtle (default) for ordinary actions, surface for toolbar actions, inverse for the main action of a card or a list title row, outline beside an inverse one, ghost for icon buttons, primary for the one main button of a page, a dialog or the nav (neutral; the brand fill only when the product opts in: data-buttons="brand" or brand.json buttons), brand (one signature action) and secondary (the brand secondary) as opt-in brand fills, danger (solid red) for destructive actions, danger-subtle (the danger tint) for a destructive action that is not the main one. Spinner shows work in progress inside the control that runs it.

## When to use

- Any action: save, create, refresh, delete, open a dialog.
- Icon-only toolbar actions (iconOnly + aria-label); an attention count on one with badge.
- Dialog footers (size="modal": 44px touch target on phones): commit primary, cancel subtle, a destructive confirm danger.
- The one call to action of a page header: size="lg" (40px; lint one-large-button warns on a second one in the same header). A small pill CTA: size="pill" (24px, fully rounded).
- Round icon buttons over media, in an overlay header or beside a carousel (iconOnly + shape="round"); the inverse pill of a list title row (size="xs" shape="round").
- A page's action that goes somewhere (the form of a new record, a download): `href` draws next/link with the button's look.

## Use something else when

| Need | Use |
|---|---|
| A link inside text, a row or a card | next/link (a button look only for a page or card action: Button href) |
| Link to another site | ExternalLink |
| Pick one of 2–5 filters | SegmentedControl |
| Turn a setting on / off | Switch |

## Import

```tsx
import { Button, Spinner } from "@semi/ui";
```

## Examples

### Variants

subtle (default) for ordinary actions, surface for toolbar actions, inverse for a card's or a list title row's main action, outline beside it, ghost for quiet and icon actions, primary for the one main button of the page or dialog (neutral unless opted into the brand), brand / secondary (opt-in brand fills), danger (solid red, white text) for destructive, danger-subtle (tint, line, danger text) for a quieter destructive action. The second row is disabled: neutral for every variant.

```tsx
import { Button } from "@semi/ui";

const VARIANTS = ["subtle", "surface", "inverse", "outline", "ghost", "primary", "brand", "secondary", "danger", "danger-subtle"] as const;
const LABEL = { subtle: "Làm mới", surface: "Mời", inverse: "Thêm", outline: "Chia sẻ", ghost: "Xem thêm", primary: "Lưu", brand: "In ngay", secondary: "Gửi", danger: "Xoá", "danger-subtle": "Gỡ khỏi nhóm" };

export default function ButtonVariants() {
  return (
    // A specimen shows both brand fills on purpose: data-density-skip keeps it out of the one-brand-button budget.
    <div data-density-skip className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {VARIANTS.map((v) => (
          <Button key={v} variant={v}>
            {LABEL[v]}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {VARIANTS.map((v) => (
          <Button key={v} variant={v} disabled>
            {LABEL[v]}
          </Button>
        ))}
      </div>
    </div>
  );
}
```

### Icon and icon-only

icon adds a leading icon; iconOnly needs an aria-label.

```tsx
import { Button, TOUCH_ROW } from "@semi/ui";

export default function ButtonIcons() {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${TOUCH_ROW}`}>
      <Button variant="primary" icon="plus">
        Thêm máy in
      </Button>
      <Button icon="refresh">Làm mới</Button>
      <Button variant="danger" icon="trash">
        Xoá
      </Button>
      <Button iconOnly icon="settings" aria-label="Cài đặt" title="Cài đặt" />
      <Button iconOnly icon="download" aria-label="Tải xuống" title="Tải xuống" />
    </div>
  );
}
```

### A link that looks like a button

href: next/link with the variant's look; target="_blank" adds rel="noopener noreferrer".

```tsx
"use client";

import { Button } from "@semi/ui";

// Going somewhere looks like a button when it is a page's action: `href` draws next/link with the button's look.
export default function ButtonLinkExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="inverse" icon="plus" href="/components/form-actions/">
        Tạo đơn
      </Button>
      <Button icon="external" href="https://example.com/huong-dan" target="_blank">
        Hướng dẫn
      </Button>
    </div>
  );
}
```

### Round

shape="round" makes an icon-only button a circle (media tiles, overlay headers, carousel arrows) and a labelled one a pill; the fill, focus and size stay the variant's.

```tsx
import { Button, TOUCH_ROW } from "@semi/ui";

// Round icon buttons: over media, in an overlay header, beside a carousel. shape="round" keeps the variant's fill,
// the focus ring, the title and the size; only the corner changes. TOUCH_ROW: 44px from
// centre to centre on a touch tablet.
export default function ButtonRound() {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${TOUCH_ROW}`}>
      <Button iconOnly shape="round" icon="close" aria-label="Đóng" />
      <Button iconOnly shape="round" icon="copy" aria-label="Sao chép liên kết" />
      <Button iconOnly shape="round" variant="ghost" icon="more" aria-label="Thao tác khác" />
      <Button iconOnly shape="round" variant="primary" icon="plus" aria-label="Tạo mới" />
    </div>
  );
}
```

### Loading

loading swaps the icon for a spinner and blocks clicks.

```tsx
"use client";

import { useState } from "react";
import { Button, Spinner } from "@semi/ui";

export default function ButtonLoading() {
  const [saving, setSaving] = useState(false);
  const save = () => {
    setSaving(true);
    setTimeout(() => setSaving(false), 1200);
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" icon="check" loading={saving} onClick={save}>
        {saving ? "Đang lưu" : "Lưu"}
      </Button>
      <Spinner label="Đang đồng bộ" />
    </div>
  );
}
```

### Sizes

lg (40px, 14px) for the one call to action of a page header, md (default, 34px, 14px text) for content, sm (28px, 12px text) for dense rows and toolbars, pill (24px, 12px, fully rounded) for a small pill CTA, xs (24px) for the inverse pill of a list title row, modal for dialog footers and a full-width commit; every size is at least 44px on a touch phone. The second row: danger at lg and md, danger-subtle as a pill. badge pins an attention count to an icon button.

```tsx
import { Button } from "@semi/ui";

export default function ButtonSizes() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" variant="inverse" icon="plus">
          Tạo đơn (lg)
        </Button>
        <Button icon="edit">Sửa (md)</Button>
        <Button size="sm" icon="edit">
          Sửa (sm)
        </Button>
        <Button size="pill" variant="inverse" icon="plus">
          Mời (pill)
        </Button>
        <Button size="xs" variant="inverse" shape="round" icon="plus">
          Thêm (xs)
        </Button>
        <Button variant="ghost" iconOnly icon="bell" aria-label="Thông báo, 12 chưa đọc" badge={12} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" variant="danger" icon="trash">
          Xoá dự án (lg)
        </Button>
        <Button variant="danger">Xoá (md)</Button>
        <Button size="pill" variant="danger-subtle">
          Gỡ (pill)
        </Button>
      </div>
      <div className="flex gap-2 max-w-sm">
        <Button size="modal" className="flex-1">
          Huỷ
        </Button>
        <Button size="modal" variant="primary" className="flex-1">
          Xác nhận
        </Button>
      </div>
    </div>
  );
}
```

### Hover and press

One hover timing (transition-hover, 150ms) and one press for every control: buttons, icon buttons, chips, toggles, checkboxes and switches shrink by about 2px while pressed, in three sizes by width (PRESS 98%, PRESS_ICON 95% for an icon-only control, PRESS_ROW 99% for a wide row; none under reduced motion). Rows, list items, cards and an app's own tiles (PRESSABLE) never shrink: they keep their hover fill while pressed. Hover shows on any device with a pointer that can hover (any-hover), an iPad with a trackpad too.

```tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Checkbox, Chip, Item, ItemGroup, PRESSABLE, Switch, Toggle } from "@semi/ui";

// Hover and press (#218): every control shares one hover timing (transition-hover, 150ms) and one press: buttons and
// controls shrink by about 2px while pressed (PRESS 98%, PRESS_ICON 95%, PRESS_ROW 99%; none under reduced motion); rows, list items, cards and tiles never
// shrink, they keep their hover fill while pressed (PRESSABLE for an app's own tile). Hover shows on any device with a
// pointer that can hover (any-hover), so an iPad with a trackpad gets it too.
export default function ButtonFeedback() {
  const [chip, setChip] = useState(false);
  const [bold, setBold] = useState(false);
  const [check, setCheck] = useState(true);
  const [on, setOn] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button>Làm mới</Button>
        <Button variant="outline">Chia sẻ</Button>
        <Button variant="ghost">Xem thêm</Button>
        <Button variant="inverse">Thêm</Button>
        <Button variant="ghost" iconOnly icon="more" aria-label="Thao tác khác" title="Thao tác khác" />
        <Chip active={chip} onClick={() => setChip(!chip)}>
          Đang in
        </Chip>
        <Toggle pressed={bold} onPressedChange={setBold} icon="star" aria-label="Đánh dấu" title="Đánh dấu" />
        <Checkbox checked={check} onChange={setCheck} label="Gửi email" />
        <Switch checked={on} onChange={setOn} label="Tự động" />
      </div>
      <ItemGroup label="Máy in" className="max-w-md">
        <Item icon="printer" title="X1 Carbon 03" description="Hàng: hover fill, không co lại" href="#x1" />
        <Item icon="printer" title="P1S 02" description="Nhấn giữ: cùng màu hover" href="#p1s" />
      </ItemGroup>
      <Link href="#tile" className={`${PRESSABLE} block rounded-card bg-card p-card text-ui text-strong max-w-md`}>
        Ô tuỳ chỉnh của ứng dụng (PRESSABLE)
      </Link>
    </div>
  );
}
```

## API

### Button

The action control (docs/DESIGN_SYSTEM.md §9): `subtle` by default, `primary` for the one main action (neutral unless opted into the brand), `danger` for a destructive one.

| Prop | Type | Default | Description |
|---|---|---|---|
| `rel` | `string` |  | With `href`. |
| `ref` | `React.Ref<HTMLButtonElement>` |  |  |
| `variant` | `ButtonVariant` | `"subtle"` | Look of the button. `subtle` ordinary action · `surface` toolbar action · `inverse` the main action of a card or a list title row · `outline` beside an inverse one · `ghost` icon buttons, the nav bottom row · `primary` the one main button of a page, a dialog (its commit) or the nav: the neutral inverse fill, or the brand primary when the whole product opts in (`data-buttons="brand"` on `<html>`, or `"buttons": "brand"` in `brand.json`) · `brand` the brand primary whatever the product's main buttons are: its one signature action · `secondary` the brand secondary (the primary when the brand has none), only when the app's owner asks · `danger` a destructive action: solid red with white text · `danger-subtle` a destructive action that is not the main one: the danger tint and line with danger text. Disabled is neutral for every variant. |
| `size` | `'pill' \| 'xs' \| 'sm' \| 'md' \| 'lg' \| 'modal'` | `"md"` | md = h-control (34px, 14px text) · lg = 40px, 14px text: the one call to action of a page header (lint `one-large-button`) · sm = 28px, text-control (12px) (dense rows, toolbars) · xs = 24px, text-control (12px) (the inverse pill of a list title row) · pill = 24px, text-control (12px), fully rounded (a small pill CTA) · modal = 44px and 15px text on phones, h-control from sm (dialog footers, a full-width commit). On a touch phone every size is at least 44 × 44px. |
| `badge` | `number` |  | Attention count (brand fill, "99+" cap): after the text of a button with text (neutral on a brand or danger fill); at the top-right corner of an icon button, and wherever the children are not plainly text (an `<Icon>`, a label in a component or hidden at some width): unread, waiting jobs. 0 hides it. The drawn badge is aria-hidden: with an `aria-label`, say the count in it ("Thông báo, 12 chưa đọc"); without one, Button adds the count as screen-reader text. |
| `icon` | `IconName` |  | Leading icon from the Semi registry. |
| `loading` | `boolean` | `false` | Shows a spinner in place of the icon and blocks clicks (aria-busy). |
| `fullWidth` | `boolean` | `false` |  |
| `shape` | `'default' \| 'round'` | `"default"` | `round`: fully round instead of the control radius: a circle with `iconOnly` (media tiles, overlay headers, carousel arrows), a pill otherwise (the inverse pill of a list title row, `size="xs"`). Lint `raw-pill-button` flags hand-made ones. |
| `href` | `string` |  | A link that looks like a button: draws `next/link` with the same look. For going somewhere (another page, a new record's form, a file), never for an action; an `onClick` still runs. While `disabled` or `loading` it is a disabled button (a link cannot be disabled). `ref` then holds the anchor. |
| `target` | `string` |  | With `href`: `"_blank"` opens a new tab (`rel` is then `noopener noreferrer` unless given). An `http(s)://` address always does: it is drawn with `ExternalLink`. |
| `download` | `string \| boolean` |  | With `href`: download instead of navigating. |
| `iconOnly` | `boolean` | `false` |  |
| `children` | `React.ReactNode` |  |  |
| `aria-label` | `string` |  | Defines a string value that labels the current element. |

### Spinner

Indeterminate activity mark for a button or field running its own action (§13b: no page spinners).

| Prop | Type | Default | Description |
|---|---|---|---|
| `className` | `string` | `"w-4 h-4"` |  |
| `label` | `string` |  |  |

## Accessibility

- Renders a real <button type="button"> (pass type="submit" in forms); with `href` a real link, announced and keyboard-operated as one (Enter, not Space).
- iconOnly requires aria-label (the types enforce it); keep a title for the tooltip. With badge, say the count in the aria-label ("Thông báo, 3 chưa đọc").
- loading sets aria-busy and blocks clicks. Keyboard focus is a 2px outline in the strong text colour on every variant; disabled is neutral for every variant.
- A 24px hit area at every size that grows to 44px on a touch screen (any-pointer-coarse), without a bigger drawn button.
- Icon-only buttons side by side: put TOUCH_ROW on the row (cn("flex gap-2", TOUCH_ROW)). With a coarse pointer from 640px they are 44px from centre to centre and each takes its own 44px; the drawn size and every other screen stay. A larger plain gap class (gap-4 up) stays. Hand-sized buttons count as 34px: use size sm or xs. Semi's own rows (page title, toolbar, route header, item actions) have it.

<!-- GENERATED by scripts/build-docs.mjs from examples/button/ and the types in src/ -->

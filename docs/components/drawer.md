# Drawer

A panel that slides in from the right, left, bottom or top (a sheet), with title and footer.

## When to use

- Filters of a list, details of a row, a secondary form that keeps the page visible.
- A sheet from the top (announcements, a global search) with side="top".
- On a phone, a bottom sheet that rests at half the screen and grows on demand: side="bottom" detents={["medium", "large"]} (1.5.0+). nonModalAtMedium when the page behind must stay usable (a map, a list whose rows change the sheet).

## Use something else when

| Need | Use |
|---|---|
| Filters on a phone | FilterSheet |
| A focused task | Modal |
| A persistent tool panel beside a canvas | SidePanel |

## Import

```tsx
import { Drawer } from "@semi/ui";
```

## Examples

### Filters

```tsx
"use client";

import { useState } from "react";
import { Button, Checkbox, Drawer, Field, Input } from "@semi/ui";

export default function DrawerFilters() {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(true);
  return (
    <>
      <Button icon="filter" onClick={() => setOpen(true)}>
        Bộ lọc
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Bộ lọc"
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Áp dụng
            </Button>
          </>
        }
      >
        <Field label="Từ khoá">
          <Input placeholder="Tên, mã đơn…" icon="search" />
        </Field>
        <Checkbox checked={online} onChange={setOnline} label="Chỉ máy đang online" />
      </Drawer>
    </>
  );
}
```

### Sides

side picks the edge: right (default), left, bottom (phone-style sheet) or top.

```tsx
"use client";

import { useState } from "react";
import { Button, Drawer } from "@semi/ui";

type Side = "right" | "left" | "bottom" | "top";

export default function DrawerSides() {
  const [side, setSide] = useState<Side | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {(["right", "left", "bottom", "top"] as const).map((s) => (
        <Button key={s} onClick={() => setSide(s)}>
          {s}
        </Button>
      ))}
      <Drawer open={side !== null} onClose={() => setSide(null)} side={side ?? "right"} title={`Sheet: ${side ?? ""}`}>
        <p className="text-ui text-body">Nội dung phụ, trang bên dưới vẫn giữ nguyên.</p>
      </Drawer>
    </div>
  );
}
```

### Long title and long body

The title wraps (3 lines, then a chevron); the body scrolls with a soft edge on the side where more content continues.

```tsx
"use client";

import { useState } from "react";
import { Button, Drawer } from "@semi/ui";

/** A long title wraps; a long body scrolls with a soft edge on the side where more content continues. */
export default function DrawerLongContent() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Lịch sử đơn hàng</Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Lịch sử đơn DH-2001 giao gấp cho chuỗi 12 cửa hàng tại Thủ Đức và Bình Thạnh, kèm hoá đơn VAT"
        footer={
          <Button size="modal" onClick={() => setOpen(false)}>
            Đóng
          </Button>
        }
      >
        {Array.from({ length: 40 }, (_, i) => (
          <p key={i} className="text-ui text-body">
            {String(8 + Math.floor(i / 4)).padStart(2, "0")}:{String((i % 4) * 15).padStart(2, "0")} · Cửa hàng {(i % 12) + 1} đã nhận kiện hàng.
          </p>
        ))}
      </Drawer>
    </>
  );
}
```

### Bottom sheet with detents

Phones: half the screen, then large by the grabber (drag, click or keys); drag down to close. From sm up a plain bottom sheet. 1.5.0+.

```tsx
"use client";

import { useState } from "react";
import { Button, Checkbox, Drawer, Field, Input } from "@semi/ui";

/** Below sm: half the screen, dragged or toggled by the grabber to nearly all of it. From sm up: a plain bottom sheet. */
export default function DrawerDetents() {
  const [open, setOpen] = useState(false);
  const [express, setExpress] = useState(true);
  return (
    <>
      <Button icon="filter" onClick={() => setOpen(true)}>
        Lọc đơn hàng
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="bottom"
        detents={["medium", "large"]}
        title="Lọc đơn hàng"
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Áp dụng
            </Button>
          </>
        }
      >
        <Checkbox checked={express} onChange={setExpress} label="Chỉ đơn giao nhanh" />
        <Field label="Người phụ trách">
          <Input placeholder="Tên nhân viên" />
        </Field>
        <Field label="Mã đơn">
          <Input placeholder="DH-2001" />
        </Field>
        <Field label="Ghi chú có chứa">
          <Input placeholder="Từ khoá" />
        </Field>
      </Drawer>
    </>
  );
}
```

### Page usable at medium

nonModalAtMedium: the list behind takes taps and scrolls at medium; at large, and from sm up, the sheet is modal. 1.5.0+.

```tsx
"use client";

import { useState } from "react";
import { Drawer, Item, ItemGroup, type DrawerDetent } from "@semi/ui";

const ORDERS = [
  { id: "DH-2041", name: "Trần Thị Nguyệt Hằng", note: "Giao trong ngày, gọi trước 30 phút." },
  { id: "DH-2042", name: "Nguyễn Đăng Quỳnh Như", note: "Đổi sang màu xanh rêu, kèm thiệp viết tay." },
  { id: "DH-2043", name: "Lê Phước Vĩnh Tường", note: "Giao thứ Bảy." },
];

/** At medium the list behind stays usable: another row changes the open sheet. At large (and from sm up) it is modal. */
export default function DrawerNonModal() {
  const [id, setId] = useState<string | null>(null);
  const [detent, setDetent] = useState<DrawerDetent>("medium");
  const order = ORDERS.find((o) => o.id === id) ?? ORDERS[0];
  return (
    // AppShell makes room for the sheet by itself; a page without it puts pb-(--semi-sheet-inset) on its scroller
    <>
      <ItemGroup label="Đơn hàng">
        {ORDERS.map((o) => (
          <Item
            key={o.id}
            title={o.name}
            description={o.id}
            selected={o.id === id}
            onClick={() => {
              if (!id) setDetent("medium");
              setId(o.id);
            }}
          />
        ))}
      </ItemGroup>
      <Drawer
        open={id !== null}
        onClose={() => setId(null)}
        side="bottom"
        detents={["medium", "large"]}
        detent={detent}
        onDetentChange={setDetent}
        nonModalAtMedium
        title={`${order.id}: ${order.name}`}
      >
        <p className="text-ui text-body">{order.note}</p>
      </Drawer>
    </>
  );
}
```

## API

### Drawer

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `title` * | `React.ReactNode` |  |  |
| `side` | `'left' \| 'right' \| 'bottom' \| 'top'` | `"right"` | right (default) / left: side sheet; bottom: phone-style sheet; top: a sheet from the top (announcements, search). |
| `footer` | `React.ReactNode` |  | Actions pinned to the bottom (MODAL_FOOT). |
| `autoFocusFirstField` | `boolean` | `true` | Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. |
| `controlSize` | `'small' \| 'regular' \| 'large'` |  | Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). |
| `className` | `string` |  | Width override for side drawers (e.g. "sm:max-w-lg"). |
| `detents` | `readonly DrawerDetent[]` |  | Resting heights of a bottom sheet below `sm` (`side="bottom"` only): `medium` is half the screen, `large` nearly all of it. Adds a grabber (a button that toggles the two) and dragging by the head; dragging down past the lowest closes. One of them alone is a fixed height. From `sm` up, and without it, the sheet is as tall as its content. |
| `detent` | `'large' \| 'medium'` |  | The current detent (controlled). Pair with `onDetentChange`. |
| `defaultDetent` | `'large' \| 'medium'` | `the lowest of `detents`` | The detent it opens at (uncontrolled). |
| `onDetentChange` | `(detent: DrawerDetent) => void` |  | A drag or the grabber chose another detent. Not called when the on-screen keyboard raises the sheet. |
| `nonModalAtMedium` | `boolean` | `false` | At `medium` the page behind stays usable: no backdrop, no focus trap, no `inert`, the page scrolls, Escape closes only from inside the sheet. At `large`, from `sm` up, and over another modal dialog, the sheet is modal. Meanwhile `--semi-sheet-inset` on the root element holds the covered height: AppShell makes room by it, another page pads its end. |
| `closeButton` | `boolean` | `true` | The X in the head. `false` for a sheet that has its own "Xong" (Escape, the scrim and a drag down still close it). |
| `history` | `boolean` | `unset: an entry while the sheet is modal` | The back swipe / Back button closes the sheet (calls `onClose`) instead of leaving the page: while it blocks the page it owns one history entry, and closing by hand pops it. Filters written to the URL meanwhile (`useFilterParams`) are kept, stacked sheets close one at a time, and a sheet whose open state is in the URL (`useDetailParam`) gets no second entry. `false`: no entry (the app handles Back itself). `true`: also while a `nonModalAtMedium` sheet is at medium. |
| `onBodyScroll` | `(scrollTop: number) => void` |  | The body (the scrolling part between the head and the footer) scrolled: `OptionSheet` grows a long list to large by it. |
| `headStart` | `React.ReactNode` |  | The leading side of the head (iOS style): "Đặt lại", a back button. With `headStart` or `headEnd` the title is centred between them and there is no X (`closeButton` is ignored). |
| `headEnd` | `React.ReactNode` |  | The trailing side of the head: "Xong". See `headStart`. |
| `grouped` | `boolean` | `false` | The inset grouped look of the phone sheets (`FilterSheet`, `OptionSheet`): the surface is `bg-canvas` and the head has no line under it, so the content's rounded `bg-panel` groups stand out. |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- A modal dialog: focus trap, Escape, focus returns to the opener; the title labels it.
- Autofocuses the first field on devices with a physical keyboard ((hover: hover) and (pointer: fine)) unless autoFocusFirstField={false}; touch phones keep the on-screen keyboard closed.
- A title longer than 3 lines gets an expand button (aria-expanded, aria-controls the title). The scroll edges are aria-hidden.
- The fade is painted in the panel colour (bg-panel). A Drawer given another background through className (bg-* on the panel) needs the same background behind its fade, or the fade shows as a band: keep bg-panel.
- An expanded title is capped at 40dvh and scrolls (focusable), so a very long title never pushes the footer off the screen.
- detents (1.5.0+): the grabber is a button of 96x44px named by the locale (expandSheet) with aria-expanded; Enter, Space or a click toggles, ArrowUp and ArrowDown raise and lower. Dragging is never the only way: the X and Escape close. Escape closes from any detent.
- detents: everything behind a modal sheet is inert, except ToastHost, visually hidden live regions, floating layers, the dialogs opened on top and nodes added to body after the sheet rendered (a widget of its content). Any other live region counts as content. nonModalAtMedium: no trap, no inert and no scroll lock at medium, Escape closes only while focus is inside (a press on the sheet puts it there), and closing never pulls focus out of the page. Over another modal dialog it stays modal.
- detents: the scrolling body is focusable (a group named by the title), so the keyboard scrolls it. Reduced motion: it fades and settles at once.

## Notes

- A node of the app on body that must stay usable over a modal sheet with detents takes data-semi-floating (a date picker's or a places list's container that was there before the sheet opened): it is not inert and focus may go into it, in every Semi dialog. It brings its own z-index (over z-modal, 50), Tab and Escape handling: an Escape it does not handle closes the sheet. Not for page content.
- detents apply below sm (640px) and only to side="bottom"; from sm up the sheet is as without them. Medium is half the screen (at least 20rem, on a very short screen 5rem less than large), large all of it but the safe area and 12px.
- Drag the grabber or the head: it follows the finger and settles on the nearest height; below the lowest it closes; a flick goes one step. The content only scrolls. If onClose keeps the sheet open (a question first), it comes back up.
- While a field of the sheet has the on-screen keyboard, the sheet takes the space left above it and goes back afterwards; onDetentChange is not called.
- Back / the back swipe closes it, as Escape does, while it is modal; a detent is never a Back step.
- With nonModalAtMedium, --semi-sheet-inset on the root element is the covered height while it is open. AppShell uses it by itself (1.5.0+); a page without AppShell gives its scroller pb-(--semi-sheet-inset) and scroll-pb-(--semi-sheet-inset).
- Limits of inert with detents: page or Suspense content mounted as a new child of body while a sheet is open stays usable; a new sibling inside a container the inert walk went into is not inert until the next walk; a library that saves and restores inert itself can leave a node inert.
- closeButton={false} (1.13.0+) hides the X for a sheet that has its own "Xong"; Back needs no code: the sheet owns one history entry while it blocks the page (filters written to the URL meanwhile stay, stacked sheets close one at a time, a sheet whose open state is in the URL gets no second one). history={false} only when the app handles Back itself.
- headStart / headEnd (1.13.0+) put actions at the two sides of the head, iOS style ("Đặt lại" or a back button, "Xong"): the title is centred between them and there is no X. grouped (1.13.0+) is the inset grouped look of the phone sheets (FilterSheet, OptionSheet): a bg-canvas surface and fades, no line under the head, content in rounded bg-panel groups.

<!-- GENERATED by scripts/build-docs.mjs from examples/drawer/ and the types in src/ -->

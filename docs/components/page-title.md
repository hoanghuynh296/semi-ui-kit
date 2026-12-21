# Page title

PageTitle is the 22 / 500 UI sans heading of a work page on the same row as the page's main action (`actions`), with `variant="reading"` (44 / 500 display face, text-title-xl) for one-column reading pages only.

## When to use

- The first line of a page (PageTitle), unless TextTabs is its heading.
- A list page's title row: the title and the page's action (one `inverse` or `primary` button, plus RefreshButton or ⋯ Menu) above a StickyContextBar (PageTitle actions).
- A title that is large on touch and collapses into the route header while the page scrolls (PageTitle / Page largeTitle, opt-in, 1.5.0+).

## Use something else when

| Need | Use |
|---|---|
| 2–4 top-level views as the page heading | TextTabs |
| 5+ sections of a page, or sections with icons | PillTabs |
| 2–5 filter values shown in full, with counts | SegmentedControl |
| Tabs inside a card or panel | Tabs |
| The top row of a detail or settings page (a Breadcrumb and one action) | MinimalHeader |

## Import

```tsx
import { PageTitle, LargeTitleScope } from "@semi/ui";
```

## Examples

### PageTitle

```tsx
import { PageTitle } from "@semi/ui";

export default function PageTitleBasic() {
  return <PageTitle title="Máy in" />;
}
```

### With the page's action

```tsx
"use client";

import { Button, PageTitle, RefreshButton, toast } from "@semi/ui";

export default function PageTitleActions() {
  // 1.0 work-page title row: 18/400 UI sans title on the same row as the page's inverse main action
  return (
    <PageTitle
      title="Yêu cầu mua"
      actions={
        <>
          <RefreshButton onRefresh={() => new Promise((r) => setTimeout(r, 600))} />
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo yêu cầu" })}>
            Tạo yêu cầu
          </Button>
        </>
      }
    />
  );
}
```

### A record's page: its state beside the title

```tsx
"use client";

import { Badge, Button, PageTitle, type RecordState } from "@semi/ui";

// one mapping for the state row in the body and the mark beside the title
const PAID: RecordState = { tone: "emerald", label: "Đã thanh toán" };

export default function PageTitleRecord() {
  return (
    <div>
      <PageTitle title="Đơn DH-1042" state={PAID} actions={<Button variant="inverse" icon="truck">Giao hàng</Button>} />
      <Badge tone={PAID.tone}>{PAID.label}</Badge>
    </div>
  );
}
```

### A long title: two lines, then the toggle

```tsx
import { PageTitle } from "@semi/ui";

export default function PageTitleLong() {
  // built from user data: two lines at most, then the toggle shows the rest (no prop)
  return (
    <div className="max-w-[358px]">
      <PageTitle title="Hợp đồng cung cấp vật liệu và bảo trì máy in quý bốn năm 2026 cho chuỗi cửa hàng Phú Lợi" />
    </div>
  );
}
```

### Large on touch, collapsing into the route header

```tsx
"use client";

import { AppShell, Badge, Button, Item, ItemGroup, Page, toast } from "@semi/ui";

export default function PageTitleLargeExample() {
  return (
    <AppShell
      productName="Xưởng in"
      sections={[{ items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }, { id: "stock", label: "Kho", icon: "box" }] }]}
      activeId="orders"
      header={{ crumbs: [{ label: "Bán hàng", href: "#ban-hang" }, { label: "Đơn hàng" }] }}
    >
      {/* under 1024px or with a coarse pointer: large at rest, in the route header once scrolled away */}
      <Page
        largeTitle
        barTitle="Đơn hàng"
        title={
          <>
            Đơn hàng <Badge tone="amber">12 chờ duyệt</Badge>
          </>
        }
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo đơn" })}>
            Tạo đơn
          </Button>
        }
      >
        <ItemGroup label="Đơn hàng">
          {Array.from({ length: 24 }, (_, i) => (
            <Item key={i} title={`Đơn DH-${2041 + i}`} description="Chờ duyệt" onClick={() => toast({ title: `Mở đơn DH-${2041 + i}` })} />
          ))}
        </ItemGroup>
      </Page>
    </AppShell>
  );
}
```

### Reading page (44 / 500 display)

```tsx
"use client";

import { PageTitle } from "@semi/ui";

export default function PageTitleReading() {
  return <PageTitle title="Khám phá mẫu in" variant="reading" />;
}
```

## API

### PageTitle

The page's heading (`h1`). By default (`variant="work"`) it is 18 / 400 in the UI sans on the same row as `actions`
(wrapping only when the row runs out of room). Under `AppShell` on a phone nothing stands above it: the home screen's
header actions share its row, before `actions`, and go under the title when they do not fit; the header banner, a
`PageActions` slot and a `MinimalHeader` written above it move under it. On a phone's screen with a back button (deeper
than a nav item) ‹ and `actions` are on top and the title is large under them; once it has scrolled away the header
holds ‹, one line of the title and the actions. A long title of plain text takes up to two lines; a longer one is
clamped, with a toggle beside it that shows it in full. Pass `variant="reading"` on a one-column reading page for the 44 / 500
display title (`text-title-xl`). Inside `<Page title={…}>`, `<Page>` owns the spacing below this row.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `React.ReactNode` |  | A work title that is plain text takes two lines at most: a string, a number, fragments of them, and `b`, `strong`, `em`, `i`, `mark`, `span`, `time` without a class or style around them. Any other title (a component such as `Badge`, an element with a class or style, a block, a picture, `br`) is cut on one line (two on touch under a text size). |
| `state` | `RecordState` |  | On a record's detail page: the record's state, its icon beside the title and in the header once scrolled away. Give the state row in the body (a `Badge`) the same tone, icon and word. |
| `actions` | `React.ReactNode` |  | The page's own action at the right end of the title row: one `<Button variant="inverse">` (or `primary` when it is the page's one commit action) with an icon and text, optionally a `RefreshButton` or `•••` `Menu` before it. Leave it out on a page whose `SubpageToolbar` carries the actions. |
| `variant` | `'work' \| 'reading'` | `"work"` | `"work"` (default): 22 / 500 UI sans (`text-page-title`), for lists, workspaces and two-column pages. `"reading"`: 44 / 500 display face (`text-title-xl`, lh 1.2, −0.01em), for one-column reading pages only. |
| `largeTitle` | `boolean` | `false` | Below 640px the title is large (`text-hero`) at rest, and the route header shows the same text on one line once it has scrolled away (1.5.0+). A large title is never cut or clamped: it wraps whole, however long (C-182). The header's copy is hidden from assistive technology: this `h1` stays the one heading. `variant="reading"` keeps its size and only collapses. Elsewhere nothing changes. Needs a `RouteHeader` in the same `AppShell` or `LargeTitleScope`. |
| `barTitle` | `string` |  | The text in the route header when the title's own text is not it: a title with a `Badge`, or a short form (1.5.0+). |
| `inHeader` | `boolean` | `false` |  |
| `className` | `string` | `""` |  |

### LargeTitleScope

Joins a `RouteHeader` and the page under it, so a `largeTitle` collapses into that bar. `AppShell` has one; only a
frame that composes its own column (a sticky `RouteHeader` over the document scroller) needs it. Adds no element.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` * | `React.ReactNode` |  | The bar and the page. |

## Accessibility

- PageTitle is the page h1; its actions follow it in the reading and tab order.
- The toggle of a clamped title is a button after the heading (aria-expanded, aria-controls the h1, 44px on touch): the heading's name is always the whole text.
- On touch from 640px two or more icon-only actions are 44px from centre to centre (TOUCH_ROW); a row with one, or only text buttons, keeps 8px.
- largeTitle: the h1 stays the one heading; the route header's copy is aria-hidden and only its opacity changes (none under reduced motion). Crumbs the copy covers stay in the accessibility tree and come back on keyboard focus.
- From md, on a page with a parent, the h1 is in the content and the route header's copy is aria-hidden; the parents there are links (an overline, uppercase by CSS, the text is as written).

## Notes

- On a phone, a screen with a back button has ‹ and `actions` on top and the title large under them; once scrolled away the bar holds ‹, the title on one line and the same actions. A form screen (FormActions) keeps one stuck row instead: ‹, title, ⋯, Submit. Main pages keep the title on top. Nothing to write; put the main action last in `actions`, ⋯ before it.
- No subtitle under the title. Title-row actions are one `inverse` button (or `primary` when it is the page's commit action) with icon and text, optionally a RefreshButton before it; more actions go in a ⋯ Menu. Filters never go on the title row: they belong in the StickyContextBar or SubpageToolbar under it.
- A long work title wraps to two lines (1.5.0); a longer one is clamped (a large title never is), with the toggle of Modal and Drawer titles beside it (rendered after mount, only while the title is cut). No prop turns it off: never truncate a page title yourself. The two lines are for plain text: a string, a number, fragments of them, and b / strong / em / i / mark / span / time without a class or style. Any other title (a component such as a Badge, an element with a className or style, a block, a picture, br) is cut on one line (two on touch under a text size), without a toggle: pass a long title as a string or plain text. A reading title shows every line.
- Actions stay on the same row as the title and wrap only when out of width.
- A page whose SubpageToolbar carries the actions leaves `actions` out.
- largeTitle (1.5.0+): under 1024px or with a coarse pointer (a narrow desktop window too) the title is text-hero 400, whole however long, its actions under it when it does not fit beside them; elsewhere nothing changes. Give barTitle when the title holds a Badge. AppShell needs nothing else; a frame of your own puts its sticky RouteHeader and the page inside LargeTitleScope and, with a StickyContextBar, sets style={{ "--semi-bar-top": "var(--bar)" }} and className="[--bar:3.5rem] lg:[--bar:3.75rem]" (the header is 56px, 60 from lg). Page fixed ignores it. One RouteHeader per scope: with two, both show the title and the last mounted one, also when it is hidden, decides when.
- A page with a parent, from md (tablet and desktop, E9): `Page` / `PageTitle` keep the title in the content, large (`text-hero` 400), and the route header draws the parents and, once the title is under it, a copy: no prop, no `largeTitle` needed (`largeTitle` stays the phone's opt-in).
- A record's detail page passes `state` (PageTitle / Page): the state's icon beside the title and in the header once scrolled away, no word; the body keeps the state row (a Badge with the same tone and label).

<!-- GENERATED by scripts/build-docs.mjs from examples/page-title/ and the types in src/ -->

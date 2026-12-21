# Page layouts

Shared 1.0 page anatomy and three layouts inside AppShell's content card: work, reading (article pages: the display title) and two-column (the title on top, then a 240px sub-nav card beside the content; on a phone the sub-nav is the page's list screen and an item opens its own screen). Every layout sits in one centred container (max 1440px; sides 16 / 24 / 64px, top 16 / 24px), content left aligned, so titles line up. Owns vertical rhythm (24 / 28 / 32 / 16 / 8).

## When to use

- Every page inside AppShell: lists, workspaces, settings and catalogues (work, left aligned), article pages only (reading), areas with sub-pages or mailbox folders (two-column).
- Shared page slots (title, actions, tabs, intro, toolbar, content, footer) so pages set no margins between blocks.

## Use something else when

| Need | Use |
|---|---|
| A tool with a 380px control panel and live result | WorkspaceLayout inside Page layout="work" |
| A list and open record side by side | ListReaderLayout inside Page fixed |

## Import

```tsx
import { Page, PageEnter, SubNav, useSubScreen, PageSection, PageGrid } from "@semi/ui";
```

## Examples

### Work layout

```tsx
"use client";

import { Button, Card, KpiCard, Page, PageGrid, PageSection, toast } from "@semi/ui";

export default function PageWorkExample() {
  return (
    <Page
      layout="work"
      title="Tổng quan xưởng in"
      actions={
        <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Tạo lệnh in" })}>
          Tạo lệnh in
        </Button>
      }
    >
      <PageSection title="Hôm nay">
        <PageGrid columns={3}>
          <KpiCard label="Đang in" value="8 máy" sub="2 máy sắp xong" featured />
          <KpiCard label="Hoàn thành" value="24 đơn" sub="+4 so với hôm qua" />
          <KpiCard label="Chờ duyệt" value="3 đơn" sub="Cần kiểm tra file" />
        </PageGrid>
      </PageSection>
      <PageSection title="Ghi chú vận hành">
        <Card>
          <p className="text-ui text-body">Ca chiều ưu tiên các đơn giao trong ngày trước 17:00.</p>
        </Card>
      </PageSection>
    </Page>
  );
}
```

### Reading layout (article, 44px title)

```tsx
"use client";

import { Page, Prose } from "@semi/ui";

export default function PageReadingExample() {
  return (
    <Page layout="reading" title="Chọn vật liệu cho bản in" titleVariant="reading" intro="Vật liệu đúng giúp bản in bền và ổn định kích thước ngay từ lần đầu.">
      <Prose>
        <h2>Nhựa PLA+</h2>
        <p>Dễ in, ít cong vênh: hợp với mô hình trưng bày.</p>
        <h2>Nhựa PETG</h2>
        <p>Chịu nhiệt tốt hơn PLA, hợp với vỏ thiết bị.</p>
        <h2>Nhựa ABS</h2>
        <p>Bền cơ học cao, cần buồng in kín.</p>
      </Prose>
    </Page>
  );
}
```

### Two-column layout (SubNav beside the content)

```tsx
"use client";

import { useState } from "react";
import { Button, Card, Page, SubNav, toast, type SubNavSection } from "@semi/ui";
import { Logo } from "@semi/ui/logos";

export default function PageTwoColumnExample() {
  const [active, setActive] = useState("inbox");
  const sections: SubNavSection[] = [
    {
      label: "Thư mục",
      items: [
        { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: 12 },
        { id: "sent", label: "Đã gửi", icon: "send" },
        { id: "archive", label: "Lưu trữ", icon: "folder" },
      ],
    },
    {
      label: "Nhóm thư",
      actions: [{ label: "Tạo nhóm thư", icon: "plus", onClick: () => toast({ title: "Tạo nhóm thư mới" }) }],
      items: [
        {
          id: "suppliers",
          label: "Nhà cung cấp",
          icon: "tag",
         
          meta: 4,
          // this item's own action: on the panel's title row, never in the page header (a phone: the item screen's row)
          actions: (
            <Button icon="plus" onClick={() => toast({ title: "Thêm nhà cung cấp" })}>
              Thêm nhà cung cấp
            </Button>
          ),
        },
        { id: "quotes", label: "Báo giá", icon: "fileText", meta: 7 },
      ],
    },
    {
      // a source inbox shows its brand: `leading` takes a Logo in place of the icon
      label: "Nguồn",
      items: [
        { id: "facebook", label: "Facebook", leading: <Logo name="facebook" size="sm" />, meta: 3 },
        { id: "zalo", label: "Zalo OA", leading: <Logo name="zalo" size="sm" />, meta: 5 },
      ],
    },
  ];
  const current = sections.flatMap((s) => s.items).find((i) => i.id === active);
  return (
    <Page
      layout="two-column"
      subNav={<SubNav sections={sections} activeId={active} onSelect={setActive} label="Thư mục hộp thư" />}
      // the area, not the active item: on a phone the title heads the list screen, the back row names the item
      title="Hộp thư"
      actions={
        <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Soạn thư mới" })}>
          Soạn thư
        </Button>
      }
    >
      {/* no heading here: the panel's title row already names the item */}
      <Card>
        <p className="text-ui text-body">Đang xem mục: {current?.label}.</p>
      </Card>
    </Page>
  );
}
```

### Settings (a phone opens on an iOS-style list)

SubNav groups with plain icons, values (meta) and the account card from header.account. Full screen at /demo/settings-list/.

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, Card, Field, Input, Page, SubNav, toast, type SubNavSection } from "@semi/ui";

/**
 * Settings: a `SubNav` page. On a phone its list screen looks like the list of iOS Settings: the account
 * card (`header.account`), one rounded group per section, each item's plain icon, `meta` as the
 * value and a chevron. Nothing is selected there; a tap opens the item's screen.
 */
export default function PageSettingsList() {
  const [active, setActive] = useState("general");
  const sections: SubNavSection[] = [
    {
      items: [
        { id: "general", label: "Chung", icon: "settings" },
        { id: "notifications", label: "Thông báo", icon: "bell", meta: "Bật" },
        { id: "security", label: "Bảo mật", icon: "shield" },
      ],
    },
    {
      items: [
        { id: "payments", label: "Thanh toán", icon: "bag", meta: "2 thẻ" },
        { id: "shipping", label: "Vận chuyển", icon: "send" },
        {
          id: "team",
          label: "Thành viên",
          icon: "user",
          meta: 5,
          // this item's own action: on the panel's title row, never in the page header
          actions: (
            <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Mời thành viên" })}>
              Mời thành viên
            </Button>
          ),
        },
      ],
    },
  ];
  return (
    <AppShell
      productName="Sales Hub"
      logoIcon="bag"
      activeId="settings"
      mobileNav="tabs"
      sections={[
        {
          items: [
            { id: "home", label: "Tổng quan", icon: "home", href: "/demo/settings-list/" },
            { id: "settings", label: "Cài đặt", icon: "settings", href: "/demo/settings-list/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị · hoang@cuahang.vn", items: [{ label: "Đăng xuất", icon: "close", onSelect: () => toast.info("Đăng xuất") }] } }}
    >
      <Page layout="two-column" title="Cài đặt" subNav={<SubNav sections={sections} activeId={active} onSelect={setActive} label="Mục cài đặt" />}>
        {/* no heading: the Page draws the item's name over its content (a phone: on the item screen's row) */}
        <Card>
          <Field label="Tên cửa hàng">
            <Input defaultValue="Tiệm Lá Xanh" />
          </Field>
        </Card>
      </Page>
    </AppShell>
  );
}
```

## API

### Page

Shared 1.0 page anatomy and layout inside `AppShell`'s content card (#149, #71):
Every layout sits in the shell container, the one a page without `Page` gets: centred, at most 1440px, sides 16px on
phones, 24px from `sm`, 64px from 1920px, top 16 / 24px. The content is left aligned, so the title is at the same place
on every page. A page never narrows itself; only a form column or a section inside it may (`max-w-2xl`).
- `layout="work"` (default): lists, tables, workspaces, settings, catalogues. With two or more panels in a row as the
  body's direct child (`data-panels`) the bottom padding is 16px, the gap between the panels.
- `layout="reading"`, article pages only: the same container; `titleVariant="reading"` gives the display title.
- `layout="two-column"`: the same container and the same header (title, actions, tabs, intro, toolbar) above both
  columns, so the title is where every page's is; under them a 240px (`md:w-60`) sub-nav card, 16px, the content.
  Below `md` a `SubNav` is the page's main screen: the list of its items; a tap opens the item's screen (one title
  row, ‹ + the item's name with the page's actions, over the content), in the URL (`?sub=`, or an `href` item's route). From `md`, beside a
  `ListReaderLayout` that needs the room, it is a trigger beside the title, in the route header, that opens its items as a dropdown list. A custom
  `subNav` stacks above the content instead. From `md` a content of one panel opens with its own title row (the
  active item's name, its `actions` at the right, then the search of a list its content writes) and is one column 672px wide, left aligned (`SubNavItem.wide`,
  `split`); the page header keeps only the page's `title` and `actions`.

On a narrow screen, while a `ListReaderLayout` that is a direct child of the body shows its open record in place of the
list, everything above the body (title and actions, sub-nav trigger, intro, toolbar) is hidden: the record has the
screen, edge to edge on a phone.

Owns the vertical rhythm from the card top (16 / 24px to the header block, 28px from title or tabs to intro / toolbar,
16px from filter toolbar to list, 32px between content blocks), so pages set no margins on those joins.

| Prop | Type | Default | Description |
|---|---|---|---|
| `layout` | `'work' \| 'reading' \| 'two-column'` | `"work"` | Page layout inside the content card: `"work"` (the shell container: centred max 1440px, content left aligned), `"reading"` (the same, for article pages), or `"two-column"` (the same, with a 240px sub-nav card beside the content under the header). |
| `fixed` | `boolean` | `false` | Fixed-height page: fills the content column without scrolling the card so inner panels (`ListReaderLayout`, a pinned list) scroll independently. A fixed screen is a pair: this prop and `page="fixed"` on the `AppShell` (a layout shared by routes that scroll differently passes `page` per route, read from the path); never `fixed` under `page="scroll"`. |
| `collapseHeader` | `boolean` | `false` |  |
| `enter` | `string \| boolean` | `true` | The page change animation (`PageEnter`), off until the person turns it on in the shell's settings: when on, a switch of a tab, a nav item or a SubNav item fades the page content in as one group after the title words (which move only when the title's text changed). Not the first open, Back / Forward, other links, a filter, search, sort or `?tab=` change. `false` is never, for this page, also under a layout-level `PageEnter` (an app that wants none anywhere: `<PageEnter disabled>` once in the layout). A string is a custom route key (what makes a page new). Adds no layout box. |
| `subNav` | `React.ReactNode` |  | Sub-navigation card for `layout="two-column"` (`<SubNav sections={…} activeId={…} />`). Below `md` it is the page's list screen and a tap opens the item's screen (C-102): its title row is ‹ + the item's name, the page's `actions` and the item's own (`SubNavItem.actions`) at its end (a labelled action with an icon keeps its label while the name still fits its line, else shows the icon alone). In the URL: `?sub=<id>` for an item without `href`, the item's route for one with it; title the page after the area, not the item. `?sub=` is the Page's: keep `activeId` in plain state and set it in `onSelect` (or the item's `onClick`); the Page writes the URL on every width to follow it and calls them for the `?sub=` it is opened with (a link to the page without one selects the first `activeId` again). No `useTabParam` or param of your own for the same choice. Choosing another item closes the open record (`useDetailParam`): the app writes nothing for that. `useSubScreen()` says whether a phone shows the list. From `md`, with a `ListReaderLayout` in the page, it turns into a trigger beside the title (in the route header) that opens a dropdown list of its items (groups, icon or `leading` mark, `meta`, a check on the active one; not the `header`, the sections' `actions` or the appearance row: a `header` that is the page's main action also goes in `actions`) while list + reader + SubNav do not fit (920 / 984 / 1032px of page content for `listWidth` sm / md / lg, #196). From `md` the card collapses to an icon rail (no icon: tap any empty area of it, or Alt / ⌥ + `[`; one visually hidden toggle button for the keyboard), remembered per page. |
| `hideSubNav` | `boolean \| PaneHideOptions` | `true` | Kept as an alias (since round 114b the `SubNav` of a two-column page always collapses to a rail while it sits beside the content: a tap on any empty area of its card, Alt / ⌥ + `[`, remembered per page): `hideSubNav` no longer adds the toggle. Pass options to start collapsed (`defaultHidden`), to name the remembered choice (`storageKey`, default: one per page), to turn the shortcut off or to be told of a change; `false` takes the toggle and the shortcut away (the card stays 240px). On a phone's screens or as a header trigger nothing changes. |
| `split` | `boolean` | `false` | The content beside the `SubNav` is a split layout of your own (more than one panel): no panel title row, no 672px column, and the active item's `actions` stay in the page's title row. Nothing to pass for a `ListReaderLayout` or a `WorkspaceLayout`, or for horizontal `ResizablePanels` that are a direct child of the page, unless it mounts only after loading (a spinner or skeleton first): the Page cannot see it until then, so pass `split` for that item from the start, or the title row and the 672px column show while it loads and then go. Only for one item: `split={active === "board"}`. |
| `title` | `React.ReactNode` |  | Page heading: a string / node rendered via `PageTitle` (18/400 UI sans by default), or leave out when `tabs` is big `TextTabs`. Under `AppShell` from `md` it is drawn in the route header (one line, an ellipsis when long; the header's trail then shows only the parents), not in the card; a phone keeps the title row. From `md`, desktop included, a page with a parent keeps its title in the card, large (the header has the parents as a small overline link and takes a copy of the title once it has scrolled away). |
| `state` | `RecordState` |  | A record's detail page: its state, marked beside the title (`PageTitle state`). Ignored with big `TextTabs`. |
| `titleVariant` | `'work' \| 'reading'` | `"work"` | On a `"reading"` page, `"reading"` opts into the 44 / 500 display title (`text-title-xl`). Ignored on other layouts. |
| `largeTitle` | `boolean` | `false` | On touch the title is large and collapses into the route header while the page scrolls (`PageTitle largeTitle`, 1.5.0+). Ignored on a `fixed` page: its title never scrolls. |
| `barTitle` | `string` |  | The text in the route header when the title's own text is not it (`PageTitle barTitle`, 1.5.0+). |
| `actions` | `React.ReactNode` |  | Actions at the right end of the title row (one `inverse` or `primary` action, optional `•••` `Menu` / `RefreshButton`). Under `AppShell` from `md` they are in the route header, before the app-wide tools, and fold into a ⋯ when they do not fit beside the title. Actions of one item of a two-column page's `SubNav` go on that item (`SubNavItem.actions`): here only what works for the whole area. |
| `tabs` | `React.ReactNode` |  | Optional tab bar (`PillTabs`, `Tabs`, `SegmentedControl`, `TextTabs`). Its `sticky` prop keeps it at the top while the page scrolls (it then sits outside the header, above the body); ignored with a `toolbar`, an `intro` or `fixed`. |
| `intro` | `React.ReactNode` |  | Optional lead intro under the title or tabs (28px below). |
| `toolbar` | `React.ReactNode` |  | Optional sticky toolbar / filter row (`StickyContextBar`, `SubpageToolbar`); content sits 16px below it. |
| `children` * | `React.ReactNode` |  | Page blocks (spaced 32px apart; in `fixed` mode, fills the remaining height). |
| `footer` | `React.ReactNode` |  | Optional page footer (`Pagination`, `FormActions`). |
| `className` | `string` |  | Placement and classes of the page. Never a width: a page does not narrow itself (narrow a form column inside it). |

### PageEnter

The page change animation, off until the person turns it on ("Hiệu ứng chuyển trang" in the shell's account menu and
its phone "Giao diện" screen, added by the shell once a `Page` or `WorkspaceLayout` is on screen: a product writes
nothing). When on, a switch of a tab (tab bar, Workspace tabs), a nav item or a SubNav item fades the page content in
as one group (450ms, 6px rise) after the title words, which rise only when the title's text changed. Not the first open of
the app, Back / Forward, other links, a filter, search, sort or `?tab=` change. `Page` and `WorkspaceLayout` already
wrap themselves; put one in the layout around `{children}` only to make it on by default (`<PageEnter defaultOn>`:
the person's own choice still wins) or to turn it off for the whole app (`<PageEnter disabled>`, once: no setting
is shown either). A `PageEnter` inside another does nothing. `prefers-reduced-motion: reduce` always turns it off.

| Prop | Type | Default | Description |
|---|---|---|---|
| `routeKey` | `string` |  | What makes a page new when it changes. Defaults to `usePathname()` (ignores the query string). |
| `disabled` | `boolean` | `false` | No page animation for everything inside (also for the `Page`s in it), and no setting offered. |
| `defaultOn` | `boolean` | `false` | The animation is on for a person who never chose (the setting stays theirs). Off by default: set it once, in the layout, only when the product owner asks. |
| `windowMs` | `number` | `1000` | Milliseconds the window stays open after the page has no loading skeleton. |
| `children` * | `React.ReactNode` |  |  |

### SubNav

The 240px sub-navigation card of a `two-column` page (`Page layout="two-column" subNav={<SubNav … />}`):
a `bg-card` card, padding 16 / 8, sections separated by a 1px `bg-raised` line, group labels in `text-nav-label` (10 / 500 uppercase
faint, row h32, optional 16px icon actions on the right), and items (h32, `rounded-control`, padding 4 / 16,
`text-control` 12 / 500, 16px icon, 2px apart; inactive `text-muted`, hover `bg-item-hover`, active
`bg-item-selected text-strong`).

From `md`, inside a `Page layout="two-column"`, the card collapses to a rail like the main nav (round 114b): icons only (an item
without an icon shows the initials of its label, like the main nav), the label as a tooltip on the right, `meta` as a quiet count
or dot, the group labels and `header` hidden. The card has no collapse icon (round 114c, E1): a tap or click on any empty area of it
toggles it, Alt / ⌥ + `[` too, and one visually hidden button (`aria-expanded`, `aria-controls`) is there for the keyboard and
screen readers. The choice is remembered per page and set before paint. Below `md` the card is the phone's list screen and is never a rail.

| Prop | Type | Default | Description |
|---|---|---|---|
| `sections` * | `SubNavSection[]` |  |  |
| `activeId` * | `string` |  |  |
| `onSelect` | `(id: string) => void` |  |  |
| `label` | `string` |  | Accessible name of the sub-nav landmark (default locale `subNav`). |
| `header` | `React.ReactNode` |  | Pinned at the top of the card, above the sections: the page's main action (e.g. a full-width compose `Button`). |
| `className` | `string` |  |  |

### useSubScreen

Which of a two-column page's two phone screens shows: `"list"` (the SubNav's items; the page's content is mounted but
hidden) or `"item"` (one item's content). `null` on a wide screen (both show), outside such a page, and before mount.
Read it inside the `Page`, e.g. to hold a hotkey or a "mark as read" back while the content is not on screen.

No props of its own.

### PageSection

One content section inside `<Page>`: a 20 / 500 heading (`text-section`) spaced 16px (`gap-4`) above its content,
with optional actions on the heading row. Multiple `PageSection`s inside `<Page>` sit 32px apart automatically.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` | `React.ReactNode` |  |  |
| `editorial` | `boolean` | `false` | Use `font-display` on the 20px section heading (discovery / editorial reading pages only). |
| `actions` | `React.ReactNode` |  | Optional quiet control or link on the right of the heading row. |
| `description` | `React.ReactNode` |  | Optional short muted line under the heading. |
| `headingLevel` | `2 \| 3` | `2` |  |
| `children` * | `React.ReactNode` |  |  |
| `className` | `string` |  |  |

### PageGrid

Compact 8px (`gap-2`) grid inside a `<PageSection>` or `<Card>`, sized by `@container` width (§4a rhythm).

| Prop | Type | Default | Description |
|---|---|---|---|
| `columns` | `2 \| 3 \| 4` | `3` |  |
| `children` * | `React.ReactNode` |  |  |
| `className` | `string` |  |  |

## Accessibility

- Page renders one h1 via PageTitle, groups its header in <header>, and SubNav is an <aside> landmark with <nav> lists and aria-current on the active item (none on a phone's list screen). From md a page with a parent has its h1 in the content and the route header's copy of it is aria-hidden: one visible h1 at any scroll position.
- SubNav icon actions carry aria-label, Tooltip, HIT_AREA and FOCUS_RING.
- The SubNav collapses to a rail like the main nav (round 114b, from `md`, beside the content): no collapse icon (round 114c, E1): a tap or click on any empty area of the card toggles it (pointer only; a tap on an item, a group label, the header or a menu does nothing extra; a double tap toggles once; the card's cursor is a pointer there), Alt / ⌥ + `[` always, and one visually hidden toggle button (`aria-expanded`, `aria-controls`, named "Thu gọn / Mở rộng menu phụ") for the keyboard and screen readers, which shows while it has the focus. The rail is a 64px column of the items' icons (an item without an icon shows the initials of its label, as the main nav's rail does), the label as a tooltip on the right, `meta` as a quiet count (a number) or dot; group labels and `header` are not drawn in it. Every item stays a named, focusable control, so collapsing from inside the card keeps the focus where it is. The choice is remembered per device and per page (the folder its route items share, else the route; `hideSubNav={{ storageKey }}` names it) and set before paint (an inline script, then a layout effect), so a hard load shows no shift. A phone's list screen and the header's dropdown are never a rail.
- SubNav group actions (20px) are 24px apart wherever their hit area is 44px (a touch screen, or a text size at a touch width), so no tap is shared.
- Phone screens (C-102): the item screen's heading is the item's name, and ‹ beside it is a button named "Về danh sách: <item>"; opening an item moves focus to it, returning to the list moves focus to the item's row; rows are links or buttons with aria-current, Enter opens them.

## Notes

- A phone's list screen (two-column + `SubNav`) looks like the iOS Settings list, from the data alone: `sections` are the rounded groups, every item has a plain `icon` (no `tone` unless the product's owner asks for coloured tiles), `meta` is the row's value, and Settings shows `header.account` as the account card on top (the settings-list example).
- Phones (below md, C-102): a <SubNav> is the page's main screen, its items as rows with ›; a tap opens the item's screen, titled ‹ + the item's name in one row in place of the page title, with the page's actions and the item's own (SubNavItem.actions: never on the list screen, no useSubScreen() for it) at its end (a labelled action keeps its label while the name fits its line, else shows its icon). In the URL: `?sub=<id>` for an item without `href` (Back returns to the list; a deep link selects it), an `href` item's own route, `?sub=` (empty) for the list at an item's own URL; a URL with `?open=` / `?tab=` is the item's screen. Set before paint, so no wrong screen on load. Title the page after the area, not the active item. The Page alone writes `?sub=`: keep `activeId` in useState and set it in onSelect (no useTabParam for it). The list screen has no selection; `useSubScreen()` inside the Page says which screen shows.
- Inside AppShell every route view is a Page: do not mix PageTitle / SubpageToolbar with plain divs (no Page, no card padding rules; /semi-check warns, check `page-wrapper`). With Next 16 cacheComponents / React Activity the previous route stays mounted with display: none; a hidden Page beside the visible view no longer changes the shell padding (1.10.1, #343), but keep one Page per route view.
- Inside AppShell, a direct-child Page automatically overrides the default 1440px container and switches two-column / fixed modes in CSS without remounting AppShell (also works inside a PageEnter).
- The page change animation is off until the person turns on "Hiệu ứng chuyển trang" (rule X5; the shell adds the switch to the "Giao diện" item of Settings by itself, reduced motion forces it off; it also governs whether the sidebar's and the SubNav's selected mark slides, and the phone's bottom tab bar has no tab-change motion at all). When on, only a Workspace tab, a nav item or a SubNav item plays it: the page content (the body) fades in as one group (450ms, 6px) after the title words, which rise only when the title's text changed, so a SubNav switch on a wide screen leaves the title still. Not the first open, Back / Forward, another link, filter, search, sort or ?tab=. The window starts when the skeleton is gone and rows that arrive after it rise (at most 8), so show a skeleton while a list loads. PageEnter renders display: contents so fixed-height chains and inner scrollers keep working. enter={false} is never for one page; <PageEnter defaultOn> once around the layout's children makes it on for everybody (only when the product owner says so); <PageEnter disabled> removes it and the setting.
- A page never narrows itself (no max-w-* on Page or its body): only a form column or a section inside it may (max-w-2xl).
- two-column with one content panel, from md: the Page draws the panel's title row (the active item's label, its SubNavItem.actions at the right) and sets the panel to one 672px column, left aligned, the same for every item (Giao diện included). Write no heading of the item's name and no width; put in Page actions only what works for the whole area. SubNavItem.wide for a data table or grid (whole width, same row). A list + reader (ListReaderLayout), a WorkspaceLayout, or horizontal ResizablePanels directly in the Page, has neither and keeps the item's actions in the header; Page split says the same for a split layout of your own.
- Vertical rhythm from the card top: 16px on phones / 24px from sm to the header block, 28px title/tabs to intro or toolbar, 16px toolbar to list, 32px between blocks, 16px heading to content (PageSection), 8px inside grids (PageGrid).
- two-column + ListReaderLayout (#196), from md: where list + reader + SubNav do not fit (page narrower than 920 / 984 / 1032px for listWidth sm / md / lg), the SubNav card hides and a trigger naming the active item opens its items as a dropdown list (`Menu`: groups, icon or `leading` mark, `meta`, a check on the active item, arrows, type-ahead, Escape returns the focus; not the `header`, the sections' `actions` or the appearance row: a `header` that is the page's main action also goes in `Page actions`), drawn in the route header after the title (the page's observer reads the card's container query; the title's ellipsis gives room first, and the header's ⋯ fold counts the trigger); at 1024 with the rail, list and reader then sit side by side. Without an AppShell route header the trigger stays above the content. Only a <SubNav> element collapses; pages without a ListReaderLayout keep the card.
- `hideSubNav` is an alias since round 114b: the rail is always there. Its options tune it: `defaultHidden` starts collapsed, `storageKey` names the remembered choice, `shortcut: false` and `onHiddenChange`; `hideSubNav={false}` takes the hidden toggle and Alt / ⌥ + [ away. The key follows the list's rules (by key position; ignored in fields, while composing, in popovers, menus and open selects, while a dialog elsewhere is open, and when the app took the key; with several layouts the one that holds the focus takes it) and only works while the SubNav sits beside the content.
- Where the title is (E9): from `md` under AppShell the title is in the route header, except for a page WITH a parent, on tablet and desktop alike (a page level of the breadcrumb above it: a top item with a sub-item, a child route such as `create`, a record route; a nav group's label is not one): the header has the parents as a small uppercase link, the large title (`text-hero`) is the first thing in the content, and once it has scrolled under the header the header shows it (18px) with the parents above it. The page does nothing: `title` and `actions` are the API at every width. Phones keep their title where it was. A page with no parent keeps its title in the header at every width.
- The breadcrumb above the title lists only levels of the navigation, once each (round 114c, E8): a sub-level that the page's own `SubNav` (active item) or `tabs` (active tab) already shows is left out of it, `Page` tells the header; a record opened in a `ListReaderLayout` or an overlay (`?open=`) is never a crumb.
- `largeTitle` / `barTitle` (1.5.0+, off by default): on touch the title is large and collapses into the route header (see Page title). A `fixed` page ignores it.
- SubNav items take `leading` in place of `icon` for a brand mark: a source inbox shows `<Logo name="zalo" size="sm" />` (`@semi/ui/logos`, 24px; the label names the item, so the logo is decorative); icons and marks then share a 24px column.

<!-- GENERATED by scripts/build-docs.mjs from examples/page/ and the types in src/ -->

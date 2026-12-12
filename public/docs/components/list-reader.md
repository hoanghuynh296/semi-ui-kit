# List + reader

A list card beside a reader card (`ListReaderLayout`) with a sticky one-row `ReaderHeader` (wrapping title left, [•••] then one main action right, top-aligned, identical button height). Each panel scrolls independently on `AppShell page="fixed"` / `Page fixed` with zero hand-tuned `calc()`. Open item lives in `?open=` (`useDetailParam`) and `RouteHeader` breadcrumbs (`useRecordCrumb`); when the layout is too narrow for the list and a 360px reader (its own width, not the viewport), the reader replaces the list with a Back button.

## When to use

- Mail inboxes, support tickets, chat queues, notification centres or log viewers where people scan a list and read items side by side.

## Use something else when

| Need | Use |
|---|---|
| A table or card grid where opening a record shows a modal overlay | DetailOverlay + useDetailParam |
| A tool with a 380px control panel and live result | WorkspaceLayout |

## Import

```tsx
import { ListReaderLayout, ReaderHeader, Page, SubNav } from "@semi/ui";
```

## Examples

### Mail inbox (list + reader)

```tsx
"use client";

import { useState } from "react";
import { Item, ListReaderLayout, ReaderHeader, toast, useDetailParam } from "@semi/ui";

type Thread = { id: string; subject: string; from: string; time: string; preview: string; paragraphs: string[] };

const THREADS: Thread[] = Array.from({ length: 12 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i} — xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  time: `${9 + (i % 9)}:${String((i * 13) % 60).padStart(2, "0")}`,
  preview: "Gửi anh chị bảng giá cập nhật theo lô 10 tấn và chứng từ kiểm định mới nhất.",
  paragraphs: Array.from(
    { length: 8 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng và chuẩn bị hồ sơ xuất xưởng.`,
  ),
}));

export default function ListReaderInboxExample() {
  const detail = useDetailParam("mail");
  const [fallbackId, setFallbackId] = useState<string | null>(THREADS[0].id);
  const openId = detail.openId ?? fallbackId;
  const active = THREADS.find((t) => t.id === openId) ?? null;

  return (
    <div className="h-[440px] flex flex-col min-h-0">
      <ListReaderLayout
        open={active !== null}
        openKey={active?.id}
        recordTitle={active?.subject}
        onClose={() => {
          setFallbackId(null);
          if (detail.openId) detail.close();
        }}
        listLabel="Danh sách thư"
        readerLabel="Nội dung thư"
        list={THREADS.map((item) => (
          <Item
            key={item.id}
            title={item.subject}
            description={`${item.from} · ${item.preview}`}
            meta={item.time}
            selected={active?.id === item.id}
            onClick={() => {
              setFallbackId(item.id);
              detail.open(item.id);
            }}
          />
        ))}
        reader={
          active && (
            <>
              <ReaderHeader
                title={active.subject}
                meta={`${active.from} · ${active.time}`}
                moreActions={[
                  { label: "Chuyển tiếp", icon: "send", onSelect: () => toast({ title: "Chuyển tiếp thư" }) },
                  { label: "Lưu trữ", icon: "folder", onSelect: () => toast({ title: "Đã lưu trữ" }) },
                  { label: "Xoá thư", icon: "trash", danger: true, onSelect: () => toast({ title: "Đã xoá", tone: "danger" }) },
                ]}
                action={{
                  label: "Trả lời",
                  icon: "send",
                  onClick: () => toast({ title: `Trả lời ${active.from}` }),
                }}
              />
              <div className="p-4 sm:p-5 flex flex-col gap-3">
                {active.paragraphs.map((text, idx) => (
                  <p key={idx} className="text-ui text-body">
                    {text}
                  </p>
                ))}
              </div>
            </>
          )
        }
      />
    </div>
  );
}
```

### In AppShell page="fixed"

Full-height list + reader inside AppShell page="fixed" and Page layout="two-column" fixed (zero calc()). Full screen at /demo/list-reader/.

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, Item, ListReaderLayout, Page, ReaderHeader, SubNav, toast, useDetailParam, type SubNavSection } from "@semi/ui";

type Thread = { id: string; subject: string; from: string; time: string; paragraphs: string[] };

const THREADS: Thread[] = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : i === 1
        ? // a subject longer than 3 lines: clamped, the chevron beside it shows it in full (#196)
          "Hợp đồng khung cung cấp quế và hồi sấy khô năm 2027: điều khoản giá theo quý, lịch giao container tại cảng Cát Lái, thanh toán L/C trả ngay cho lô đầu tiên, bảo hiểm hàng hoá trong suốt hành trình và kiểm định chất lượng tại kho"
        : `Trao đổi đơn hàng #${1040 + i} — xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  time: `${9 + (i % 9)}:${String((i * 13) % 60).padStart(2, "0")}`,
  paragraphs: Array.from(
    { length: 18 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng và chuẩn bị hồ sơ xuất xưởng.`,
  ),
}));

/** Full-height ListReaderLayout inside AppShell page="fixed" + Page layout="two-column" fixed (zero calc()). */
export default function ListReaderInShell() {
  const detail = useDetailParam("open");
  const [folder, setFolder] = useState("inbox");
  const [fallbackId, setFallbackId] = useState<string | null>(THREADS[0].id);
  const openId = detail.openId ?? fallbackId;
  const active = THREADS.find((t) => t.id === openId) ?? null;

  const sections: SubNavSection[] = [
    {
      label: "Thư mục",
      items: [
        { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: THREADS.length },
        { id: "sent", label: "Đã gửi", icon: "send" },
        { id: "archive", label: "Lưu trữ", icon: "folder" },
      ],
    },
  ];

  return (
    <AppShell
      page="fixed"
      productName="Sales Hub"
      logoIcon="mail"
      activeId="inbox"
      sections={[
        {
          items: [
            { id: "inbox", label: "Hộp thư", icon: "mail", href: "/demo/list-reader/" },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: "/demo/list-reader/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page
        layout="two-column"
        fixed
        collapseHeader
        subNav={<SubNav sections={sections} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
        title="Hộp thư"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast.info("Soạn thư mới")}>
            Soạn thư
          </Button>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          recordTitle={active?.subject}
          onClose={() => {
            setFallbackId(null);
            if (detail.openId) detail.close();
          }}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={THREADS.map((item) => (
            <Item
              key={item.id}
              title={item.subject}
              description={item.from}
              meta={item.time}
              selected={active?.id === item.id}
              onClick={() => {
                setFallbackId(item.id);
                detail.open(item.id);
              }}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  title={active.subject}
                  meta={`${active.from} · ${active.time}`}
                  moreActions={[
                    { label: "Chuyển tiếp", icon: "send", onSelect: () => toast.info("Chuyển tiếp") },
                    { label: "Lưu trữ", icon: "folder", onSelect: () => toast.info("Đã lưu trữ") },
                  ]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => toast.success("Mở khung trả lời") }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                </div>
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
```

### Hide the list and the sub-nav

hideList and hideSubNav (1.5.0+): a toggle in the pane that stays, Alt / ⌥ + \ and Alt / ⌥ + [.

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, Item, ListReaderLayout, Page, ReaderHeader, SubNav, Textarea, toast, type SubNavSection } from "@semi/ui";

const THREADS = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i}, xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  paragraphs: Array.from(
    { length: 9 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng.`,
  ),
}));

const SECTIONS: SubNavSection[] = [
  {
    label: "Thư mục",
    items: [
      { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: THREADS.length },
      { id: "sent", label: "Đã gửi", icon: "send" },
      { id: "archive", label: "Lưu trữ", icon: "folder" },
    ],
  },
];

/** A long mail gets the room: hideList and hideSubNav add a toggle each (Alt / ⌥ + \ and Alt / ⌥ + [). */
export default function ListReaderHidePanes() {
  const [openId, setOpenId] = useState<string | null>(THREADS[0].id);
  const [folder, setFolder] = useState("inbox");
  const active = THREADS.find((t) => t.id === openId) ?? null;

  return (
    <AppShell
      page="fixed"
      productName="Sales Hub"
      logoIcon="mail"
      activeId="inbox"
      sections={[
        {
          items: [
            { id: "inbox", label: "Hộp thư", icon: "mail", href: "/demo/list-reader/" },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: "/demo/list-reader/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page
        layout="two-column"
        fixed
        hideSubNav
        subNav={<SubNav sections={SECTIONS} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
        title="Hộp thư của bộ phận thu mua"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast.info("Soạn thư mới")}>
            Soạn thư
          </Button>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          onClose={() => setOpenId(null)}
          hideList
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={THREADS.map((item) => (
            <Item
              key={item.id}
              title={item.subject}
              description={item.from}
              selected={active?.id === item.id}
              onClick={() => setOpenId(item.id)}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  title={active.subject}
                  meta={active.from}
                  moreActions={[
                    { label: "Lưu trữ", icon: "folder", onSelect: () => toast.info("Đã lưu trữ") },
                    { label: "Đóng thư", icon: "close", onSelect: () => setOpenId(null) },
                  ]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => toast.success("Mở khung trả lời") }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3 max-w-3xl">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                  <Textarea aria-label="Trả lời nhanh" rows={2} />
                </div>
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
```

## API

### ListReaderLayout

List + reader layout (#149, #118): a list card on the left and a reader card on the right, each its own independent
scroll container (`overflow-y-auto overscroll-contain`), filling the remaining height of `AppShell page="fixed"` /
`Page fixed` with zero hand-tuned `calc()`. Drive `open` and `onClose` from `useDetailParam()` (`?open=`, Back
closes); pass `recordTitle` to add the open record to `RouteHeader` breadcrumbs via `useRecordCrumb`.
When the layout itself is narrower than the list + 16px + a 360px reader (a container query, not the viewport: a rail,
a sub-nav or a side panel all count), opening an item swaps the reader in place of the list (with `ReaderHeader`'s
Back button), so the reader never drops below 360px (#188).
Under a `StickyContextBar` (a scrolling page) the layout stays in the page's one scroller: the list flows in it and,
side by side, the reader sticks under the bar and scrolls on its own, so the bar sticks natively and is held at the pin on an upward scroll.

| Prop | Type | Default | Description |
|---|---|---|---|
| `list` * | `React.ReactNode` |  | List items (e.g. `Item` rows with `selected={openId === id}`). Scrolls inside the list card. |
| `reader` * | `React.ReactNode` |  | The open record (`<ReaderHeader … />` + body). Shown when `open` is true. |
| `open` * | `boolean` |  | True while an item is open (`openId !== null` from `useDetailParam()`). |
| `openKey` | `null \| string` |  | Identifier of the open item (resets reader scroll to top when switching items). |
| `onClose` | `() => void` |  | Close handler (`useDetailParam().close`, wired to `ReaderHeader`'s Back button while the reader replaces the list). |
| `recordTitle` | `null \| string` |  | Open record label pushed into `RouteHeader` breadcrumbs via `useRecordCrumb` while `open` is true. |
| `empty` | `React.ReactNode` |  | Empty state shown in the reader card, while list and reader sit side by side, when no item is open. |
| `listWidth` | `'sm' \| 'md' \| 'lg'` | `"md"` | Width of the list card side by side: `"sm"` 288px, `"md"` 352px (default), `"lg"` 400px. Side by side from 664 / 728 / 776px of layout width. |
| `hideList` | `boolean \| PaneHideOptions` | `false` | Lets people hide the list while it sits beside an open record (1.5.0+): a toggle at the start of the reader (in `ReaderHeader`, or in a row of its own without one) and Alt / ⌥ + `\`. The toggle brings the list back; with nothing open the list always shows, and the next opening hides it again. While the reader replaces the list (narrow) there is no toggle. Pass options to start hidden, to remember the choice or to turn the shortcut off. |
| `listLabel` | `string` |  | Accessible name of the list region (default locale `listLabel`). |
| `readerLabel` | `string` |  | Accessible name of the reader region (default locale `readerLabel`). |
| `className` | `string` |  | Classes of the outer element (`data-list-reader`, the container the split is measured on): size and placement. |
| `gridClassName` | `string` |  | Classes of the inner grid that holds the two panes (gap, columns). Before 1.1 `className` landed here. |

### ReaderHeader

Sticky one-row header of a reader pane (general pattern for mail, tickets, chat; owner decision 2026-11-23):
- Left: Back button while the reader replaces the list (wired automatically from `ListReaderLayout`'s `onClose`;
  below `lg` with your own `onBack`) + wrapping `title` (at least 70% of the row; clamped to 3 lines, the full text
  in the native tooltip when it is a string) and optional muted `meta` line underneath.
- Right: `[•••]` `Menu` (all secondary / overflow actions) then one main `action`, top-aligned (`items-start`),
  both buttons at identical `md` (`h-control`) height. In a narrow pane, where they do not fit beside a 70% title,
  they move to their own row under the title, on the right (#188).
- Stays sticky (`sticky top-0 z-sticky bg-app`) while the reader body scrolls underneath.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `React.ReactNode` |  | Subject or record title on the left; wraps, at most 3 lines (a string also shows in full as the native tooltip; a cut title gets a toggle that shows it whole, #196). |
| `meta` | `React.ReactNode` |  | Optional quiet meta line directly under the title (sender, timestamp, ticket id). |
| `action` | `ReaderMainAction \| React.ReactNode` |  | The one main action on the right (e.g. Trả lời / Reply), or a custom button element at `size="md"`. |
| `moreActions` | `MenuItem[]` |  | Every other reader action (Chuyển tiếp, Lưu trữ, Đóng ticket, Xoá…) goes into this `•••` Menu. |
| `moreLabel` | `string` |  | Accessible name of the `•••` menu (default locale `moreActions`). |
| `onBack` | `() => void` |  | Back handler (defaults to the enclosing `ListReaderLayout`'s `onClose`). Inside a `ListReaderLayout` the button shows while the reader replaces the list; outside one, below `lg`. |
| `backLabel` | `string` |  | Accessible name of the phone Back button (default locale `backToList`). |
| `headingLevel` | `1 \| 2 \| 3` | `2` | Heading level for the reader title (default 2: the page `h1` sits above). |
| `className` | `string` |  |  |

### Page

Shared 1.0 page anatomy and layout inside `AppShell`'s content card (#149, #71):
- `layout="work"` (default): flush, no centred max-width, card padding 16 / 24 (`px-4 sm:px-6`).
- `layout="reading"`: centred at max 1536px (`max-w-screen-2xl`) inside 16px card padding, 64px bottom padding.
- `layout="two-column"`: 240px (`md:w-60`) sub-nav card + 4px gap + main card (padding 24); stacks below `md`.

Owns the vertical rhythm from the card top (32px to the header block, 28px from title or tabs to intro / toolbar,
16px from filter toolbar to list, 32px between content blocks), so pages set no margins on those joins.

| Prop | Type | Default | Description |
|---|---|---|---|
| `layout` | `'work' \| 'reading' \| 'two-column'` | `"work"` | Page layout inside the content card: `"work"` (flush, 16 / 24), `"reading"` (centred max 1536px inside 16px card padding, 64px bottom), or `"two-column"` (240px sub-nav card + 4px gap + main card). |
| `fixed` | `boolean` | `false` | Fixed-height page: fills the content column without scrolling the card so inner panels (`ListReaderLayout`, a pinned list) scroll independently. Works inside `<AppShell page="fixed">` or a shared `<AppShell>`. |
| `collapseHeader` | `boolean` | `false` | Fixed pages only: a workspace of panels that scroll alone. Everything above the body (title row, sub-nav trigger, intro, toolbar) collapses as soon as any panel scrolls down and opens again when a panel that is at its top is scrolled up by a new gesture (wheel, touch, ↑ / PageUp / Home; momentum that just arrived at the top does not open it). The panels grow into the freed height. Without a scrolling panel nothing collapses. |
| `enter` | `string \| boolean` | `false` | Run `motion-enter` + `motion-stagger` on the page's top blocks and first ~10 rows / cards once per route (`PageEnter`). Pass `true` to key by pathname, or a string for a custom route key. Adds no layout box. |
| `subNav` | `React.ReactNode` |  | Sub-navigation card for `layout="two-column"` (`<SubNav sections={…} activeId={…} />`). With a `ListReaderLayout` in the page, it turns into a sheet trigger at the top of the main card while list + reader + SubNav do not fit (956 / 1020 / 1068px of page for `listWidth` sm / md / lg, #196). |
| `hideSubNav` | `boolean \| PaneHideOptions` | `false` | Lets people hide the `subNav` of a two-column page while it sits beside the main card (1.5.0+): a toggle before the title (in a row of its own without a title) and Alt / ⌥ + `[`. Where the sub-nav stacks or becomes a sheet trigger nothing changes. Pass options to start hidden, to remember the choice or to turn the shortcut off. |
| `title` | `React.ReactNode` |  | Page heading: a string / node rendered via `PageTitle` (18/400 UI sans by default), or leave out when `tabs` is big `TextTabs`. |
| `titleVariant` | `'work' \| 'reading'` | `"work"` | On a `"reading"` page, `"reading"` opts into the 44 / 500 display title (`text-title-xl`). Ignored on other layouts. |
| `largeTitle` | `boolean` | `false` | On touch the title is large and collapses into the route header while the page scrolls (`PageTitle largeTitle`, 1.5.0+). Ignored on a `fixed` page: its title never scrolls. |
| `barTitle` | `string` |  | The text in the route header when the title's own text is not it (`PageTitle barTitle`, 1.5.0+). |
| `actions` | `React.ReactNode` |  | Actions at the right end of the title row (one `inverse` or `primary` action, optional `•••` `Menu` / `RefreshButton`). |
| `tabs` | `React.ReactNode` |  | Optional tab bar (`PillTabs`, `Tabs`, `SegmentedControl`, `TextTabs`). Its `sticky` prop keeps it at the top while the page scrolls (it then sits outside the header, above the body); ignored with a `toolbar`, an `intro` or `fixed`. |
| `intro` | `React.ReactNode` |  | Optional lead intro under the title or tabs (28px below). |
| `toolbar` | `React.ReactNode` |  | Optional sticky toolbar / filter row (`StickyContextBar`, `SubpageToolbar`); content sits 16px below it. |
| `children` * | `React.ReactNode` |  | Page blocks (spaced 32px apart; in `fixed` mode, fills the remaining height). |
| `footer` | `React.ReactNode` |  | Optional page footer (`Pagination`, `FormActions`). |
| `className` | `string` |  |  |

### SubNav

The 240px sub-navigation card of a `two-column` page (`Page layout="two-column" subNav={<SubNav … />}`):
padding 20 / 10, sections separated by a 1px `bg-raised` line, group labels in `text-nav-label` (10 / 500 uppercase
faint, row h32, optional 16px icon actions on the right), and items (h32, `rounded-control`, padding 4 / 16,
`text-control` 12 / 500, 16px icon, 2px apart; inactive `text-muted`, hover `bg-item-hover`, active
`bg-item-selected text-strong`).

| Prop | Type | Default | Description |
|---|---|---|---|
| `sections` * | `SubNavSection[]` |  |  |
| `activeId` * | `string` |  |  |
| `onSelect` | `(id: string) => void` |  |  |
| `label` | `string` |  | Accessible name of the sub-nav landmark (default locale `subNav`). |
| `header` | `React.ReactNode` |  | Pinned at the top of the card, above the sections: the page's main action (e.g. a full-width compose `Button`). |
| `className` | `string` |  |  |

## Accessibility

- List and reader are named <section> landmarks; the open item marks aria-current="true" on its row; while the reader replaces the list (narrow layout) the Back button returns to the list and closes ?open=.
- ReaderHeader keeps [•••] and the main action top-aligned at identical height with every secondary action inside •••.
- `hideList` (1.5.0+): one toggle in the reader hides and brings back the list, so focus stays on it; its name says what it does now (Ẩn / Hiện danh sách). A hidden list is out of the tab order. Hidden by the shortcut from inside the list, focus moves to the toggle; closing the record shows the list and focuses its row.

## Notes

- General pattern for every list + reader (mail, tickets, chat): title on the left (wraps), [•••] plus one main action on the right of the same row; every other action goes into •••.
- Pass `recordTitle` to `ListReaderLayout` so the open record is appended to `RouteHeader` breadcrumbs via `useRecordCrumb`.
- A ReaderHeader title cut at 3 lines gets a chevron toggle (aria-expanded) that shows it whole: the native tooltip never shows on touch (#196). Inside Page two-column with a SubNav, the SubNav gives way first (a sheet trigger) before the reader replaces the list.
- `hideList` (1.5.0+, off by default) for long records: a toggle at the start of the reader and Alt / ⌥ + \ (by key position; ignored in fields, while composing, in popovers, menus and open selects, while a dialog elsewhere is open, and when the app took the key; with several layouts the one that holds the focus takes it). Only while list and reader sit side by side. Not remembered unless `storageKey` is set: the choice is read after mount, so a hard load then shifts once. With nothing open the list always shows; the next opening hides it again.
- Keep `ReaderHeader` rendered while a record loads: the toggle sits in it, and in a row of its own only without one.

<!-- GENERATED by scripts/build-docs.mjs from examples/list-reader/ and the types in src/ -->

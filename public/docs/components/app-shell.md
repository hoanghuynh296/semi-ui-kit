# App shell

The 1.0 frame of a multi-page app: a canvas frame with the nav panel (main action, groups, pinned, and a strip pinned at its bottom, 5 slots at most: the account avatar, the system items such as Settings, the assistant, search, the product's icon tools) and the content column (the RouteHeader with the breadcrumb, the page's title and actions, then the content card). The nav is the 72px rail first when width runs short (md–lg, where a tap on an empty area opens it as a layer; by default lg–1280, the user's toggle remembered), then the phone drawer. Any empty area of the nav toggles it. Alt + 1…9 opens a nav item. This docs site is an AppShell; the full example runs at /demo/app-shell/.

## When to use

- Every app with several pages (dashboards, admin, store back office).
- An area with its own sub-views that people switch between often (mailbox folders, saved views): sub-items under one nav item.
- An area with many destinations in a few groups (a catalogue): a nav item with mega (MegaMenu).

## Use something else when

| Need | Use |
|---|---|
| A single-screen tool or editor (3D, canvas) | AppHeader |
| 2–4 sibling views of one page that do not need a place in the menu | PageTabsTitle |
| Filters of a list (status, owner) | FilterChipRow, SegmentedControl or CustomSelect |

## Import

```tsx
import { AppShell, RouteHeader, AccountMenu, MobileTabBar } from "@semi/ui";
```

## Examples

### Main action, tools, header, account menu

The whole shell in one screen, opened full screen at /demo/app-shell/ of this site: main action menu, sub-items, a count and a dot on nav items, a mega menu, a pinned group, and the strip at the bottom of the nav: the account avatar menu, the assistant (floatAction: a float button on phones), a header action with its own state, and tools with a count and a ••• menu.

```tsx
"use client";

import { useState } from "react";
import {
  AIChat,
  AppShell,
  Button,
  Card,
  TextTabs,
  Tooltip,
  useChatHistory,
  type ShellNavItem,
  type ShellNavSection,
} from "@semi/ui";

// The whole 1.0 shell in one screen: main action, groups, sub-items, a mega menu, a pinned group, and the strip at the bottom of
// the nav: the account avatar menu, the assistant (floatAction), an action with its own state and the tools (a count, a ••• menu).
// The route header keeps the breadcrumb, the page's title and its actions. A real app renders AppShell in layout.tsx and gives page items an
// `href` (shell-nav-href); this demo keeps everything on one page with onSelect so it can run anywhere.
const SECTIONS: ShellNavSection[] = [
  {
    items: [
      // something is new, how much does not matter: a dot. `right` is for a control, never a number
      {
        id: "inbox",
        label: "Hộp thư",
        icon: "inbox",
        dot: true,
        right: <Button variant="ghost" size="sm" iconOnly icon="plus" aria-label="Soạn thư" />,
      },
      {
        id: "orders",
        label: "Đơn hàng",
        icon: "bag",
        href: "#orders",
        children: [
          // a `dot` is the default; this number is here because the shop's owner asked for it (the closed parent shows a dot)
          { id: "orders-open", label: "Đang xử lý", count: 5 },
          { id: "orders-done", label: "Đã giao" },
        ],
      },
      {
        id: "catalog",
        label: "Sản phẩm",
        icon: "box",
        mega: {
          columns: [
            {
              title: "Danh mục",
              items: [
                { id: "printers", label: "Máy in", icon: "printer", href: "#", hint: "Máy in 3D và phụ kiện" },
                { id: "filament", label: "Nhựa in", icon: "layers", href: "#", hint: "PLA, PETG, TPU" },
              ],
            },
            {
              title: "Bán hàng",
              items: [
                { id: "prices", label: "Bảng giá", icon: "tag", href: "#" },
                { id: "bundles", label: "Combo", icon: "package", href: "#", isNew: true },
              ],
            },
          ],
          seeAll: { href: "#" },
        },
      },
      { id: "suppliers", label: "Nhà cung cấp", icon: "truck" },
      { id: "customers", label: "Khách hàng", icon: "users" },
    ],
  },
];

const PINNED = {
  label: "Đã ghim",
  items: [
    { id: "pin-late", label: "Đơn trễ hạn", icon: "clock", dot: true },
    { id: "pin-vip", label: "Khách VIP", icon: "star" },
  ] satisfies ShellNavItem[],
};

const PRICE = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

const TABS = [
  { key: "open", label: "Đang xử lý" },
  { key: "done", label: "Đã giao" },
  { key: "all", label: "Tất cả" },
] as const;

/** A header action with its own state: a slot is rendered as a component, so it may hold state and call hooks. */
function StarAction() {
  const [on, setOn] = useState(false);
  return (
    <Tooltip content={on ? "Bỏ ghim trang" : "Ghim trang"}>
      <Button variant="ghost" iconOnly icon="star" aria-label="Ghim trang" aria-pressed={on} onClick={() => setOn(!on)} className="!w-control !h-control" />
    </Tooltip>
  );
}

export default function FullShell() {
  const [active, setActive] = useState("orders-open");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("open");
  const [chat, setChat] = useState({ open: false, minimized: false });
  // the app's own chat keeps its conversations: here in this browser, in an app usually `{ load, save }` on its API
  const chats = useChatHistory("docs:app-shell", "local");

  return (
    <>
      {/* more than 5 nav items and no word that phones are a main way of use: the phone drawer (the default), not mobileNav="tabs" */}
      <AppShell
        productName="Sales Hub"
        logoIcon="bag"
        sections={SECTIONS}
        activeId={active}
        onSelect={setActive}
        mainAction={{
          label: "Tạo mới",
          items: [
            // not available on this plan: shown, but disabled (the phone drawer focuses the first enabled row)
            { label: "Báo giá", icon: "fileText", disabled: true, onSelect: () => {} },
            { label: "Đơn hàng", icon: "bag", onSelect: () => setActive("orders-open") },
            { label: "Khách hàng", icon: "users", onSelect: () => setActive("customers") },
            { label: "Sản phẩm", icon: "box", onSelect: () => {} },
            { label: "Phiếu nhập", icon: "receipt", onSelect: () => {} },
          ],
        }}
        pinned={PINNED}
        tools={[
          { id: "notifications", label: "Thông báo", icon: "bell", count: 12, onClick: () => {} },
          { id: "help", label: "Trợ giúp", icon: "info", onClick: () => {} },
        ]}
        toolsMenu={[
          { label: "Cài đặt", icon: "settings", onSelect: () => {} },
          { label: "Phím tắt", icon: "layers", onSelect: () => {} },
        ]}
        header={{
          // the app's one main action: an icon button in the nav's strip from md, a float button on every phone screen
          floatAction: { label: "Trợ lý", icon: "sparkles", onClick: () => setChat({ open: true, minimized: false }), opensChat: true },
          actions: <StarAction />,
          account: {
            name: "Lan Phạm",
            detail: "Cửa hàng Quận 1",
            items: [{ label: "Tài khoản", icon: "user", onSelect: () => {} }],
            onSignOut: () => {},
          },
        }}
      >
        <TextTabs
          label="Đơn hàng"
          items={[...TABS]}
          value={tab}
          onChange={setTab}
          actions={
            <Button variant="inverse" icon="plus">
              Tạo đơn
            </Button>
          }
        >
          <div className="@container">
          <div className="grid gap-group @2xl:grid-cols-2 @5xl:grid-cols-3">
            {["DH-1042", "DH-1041", "DH-1039", "DH-1037", "DH-1036", "DH-1033"].map((id, i) => (
              <Card key={id} className="flex flex-col gap-stack">
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-ui font-medium text-strong truncate">{id}</span>
                  <span className="text-ui text-muted tabular-nums shrink-0">{PRICE.format((i + 2) * 450_000)}</span>
                </div>
                <p className="text-ui text-body truncate">{["Bambu Lab A1 mini", "PLA Basic 1kg × 4", "Combo AMS Lite", "PETG HF 1kg × 2", "Bàn in PEI", "TPU 95A 1kg"][i]}</p>
              </Card>
            ))}
          </div>
          </div>
        </TextTabs>
      </AppShell>
      {chat.open && (
        <AIChat
          title="Trợ lý"
          minimized={chat.minimized}
          onMinimizedChange={(minimized) => setChat((c) => ({ ...c, minimized }))}
          onClose={() => setChat({ open: false, minimized: false })}
          history={chats}
          onSend={(text) => chats.send({ id: Date.now(), role: "user", content: text })}
        />
      )}
    </>
  );
}
```

### Notification panel

The bell is a `tools` entry with `count`; its onClick opens a Drawer of Items grouped by day. Reading one lowers the count (the strip draws it).

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, Drawer, Item, ItemGroup, NewTag, type ShellNavSection } from "@semi/ui";

// A notification panel: the bell is a `tools` entry with `count` (a badge on its button in the nav's strip, in the drawer's list on
// phones) and its `onClick` opens a Drawer of Items, newest first, one group per day. Reading one lowers the count; the strip
// draws the new count itself. The header has no notification slot and a popover of your own is not the pattern.
const SECTIONS: ShellNavSection[] = [{ items: [{ id: "overview", label: "Tổng quan", icon: "grid", href: "#" }] }];

const FEED = [
  { id: "n1", day: "Hôm nay", title: "Đơn DH-1042 đã thanh toán", description: "Bambu Lab A1 mini · 4.050.000 ₫", meta: "09:12", icon: "bag" as const },
  { id: "n2", day: "Hôm nay", title: "Khách VIP nhắn tin", description: "Nguyễn An hỏi về lịch giao hàng", meta: "08:40", icon: "mail" as const },
  { id: "n3", day: "Hôm qua", title: "Tồn kho PLA Basic sắp hết", description: "Còn 6 cuộn", meta: "17:05", icon: "box" as const },
];

export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const unread = FEED.filter((n) => !read.includes(n.id));
  const days = [...new Set(FEED.map((n) => n.day))];

  return (
    <>
      <AppShell
        productName="Sales Hub"
        logoIcon="bag"
        sections={SECTIONS}
        activeId="overview"
        tools={[{ id: "notifications", label: "Thông báo", icon: "bell", count: unread.length, onClick: () => setOpen(true) }]}
        header={{ account: { name: "Lan Phạm", detail: "Cửa hàng Quận 1", onSignOut: () => {} } }}
      >
        <p className="text-ui text-body">Chuông ở cuối thanh điều hướng mở bảng thông báo.</p>
      </AppShell>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="right"
        title="Thông báo"
        footer={
          <Button variant="ghost" disabled={unread.length === 0} onClick={() => setRead(FEED.map((n) => n.id))}>
            Đánh dấu đã đọc
          </Button>
        }
      >
        {days.map((day) => (
          <ItemGroup key={day} label={day} showLabel>
            {FEED.filter((n) => n.day === day).map((n) => (
              <Item
                key={n.id}
                icon={n.icon}
                title={n.title}
                description={n.description}
                meta={n.meta}
                badge={read.includes(n.id) ? undefined : <NewTag />}
                onClick={() => setRead((r) => (r.includes(n.id) ? r : [...r, n.id]))}
              />
            ))}
          </ItemGroup>
        ))}
      </Drawer>
    </>
  );
}
```

### Root layout

AppShell fills the viewport, so it is shown as code: this very page is the live example. The layout is shared by a fixed mail route and scrolling routes, so it passes `page` per route.

```tsx
"use client";

import { usePathname } from "next/navigation";
import { AppShell, type ShellNavSection } from "@semi/ui";

const SECTIONS: ShellNavSection[] = [
  {
    label: "Quản lý",
    items: [
      { id: "overview", label: "Tổng quan", icon: "grid", href: "/" },
      { id: "printers", label: "Máy in", icon: "printer", href: "/printers" },
      { id: "orders", label: "Đơn hàng", icon: "bag", href: "/orders" },
      { id: "inbox", label: "Hộp thư", icon: "mail", href: "/inbox" },
    ],
  },
  // from md "settings" (settingsId) is an icon button in the strip at the bottom of the nav, after the avatar; phones list it here
  { label: "Hệ thống", items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/settings" }] },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active = SECTIONS.flatMap((s) => s.items).find((i) => i.href !== "/" && path.startsWith(i.href ?? ""))?.id ?? "overview";
  return (
    <AppShell
      // this layout is shared by routes that scroll differently: the mail screen is fixed (its page sets `Page fixed`, its list and reader scroll),
      // the others scroll as one. So `page` is passed per route, never one `page="fixed"` for the whole shell
      page={path.startsWith("/inbox") ? "fixed" : "scroll"}
      productName="3D Noobs Manager"
      logoIcon="printer"
      sections={SECTIONS}
      activeId={active}
      // the nav's one main action: a tile with the icon and the label after it
      mainAction={{ label: "Tạo mới", icon: "plus", href: "/orders/new" }}
      // phones use the drawer here. With mobileNav="tabs" there is no header bar on a phone: the account becomes a row on
      // top of the "settings" item (settingsId) and header.actions sit on the title row of the first item (homeId)
      tools={[{ id: "help", label: "Trợ giúp", icon: "info", href: "/help" }]}
      // the account avatar menu holds the theme (Light / Dark / System), the app's items and sign-out
      header={{ account: { name: "Minh Trần", detail: "minh@example.com", items: [{ label: "Tài khoản", icon: "user", href: "/account" }], onSignOut: () => {} } }}
    >
      {children}
    </AppShell>
  );
}
```

### Session gate in the layout

A client-only app checks the session once in the route-group layout and shows BootLoader until it knows whether to render the shell or go to login.

```tsx
"use client";

// app/(app)/layout.tsx of a client-only app: the session check runs once here, never per page.
// With a server session (proxy / async server layout) drop the gate: render AppShell straight away.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell, BootLoader, type ShellNavSection } from "@semi/ui";

const SECTIONS: ShellNavSection[] = [
  {
    label: "Dữ liệu",
    items: [
      { id: "search", label: "Tìm kiếm", icon: "search", href: "/search" },
      { id: "companies", label: "Doanh nghiệp", icon: "store", href: "/companies" },
      { id: "import", label: "Nhập file", icon: "upload", href: "/import" },
    ],
  },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fetch("/api/session")
      .then((r) => (r.ok ? setReady(true) : router.replace("/login")))
      .catch(() => router.replace("/login"));
  }, [router]);

  // Before the layout is known: a centred spinner, not a page skeleton that may never appear.
  if (!ready) return <BootLoader />;
  const active = SECTIONS[0].items.find((i) => path.startsWith(i.href ?? ""))?.id ?? "search";
  return (
    <AppShell productName="Data Hub" logoIcon="database" sections={SECTIONS} activeId={active}>
      {children}
    </AppShell>
  );
}
```

### Content loading

A route loading.tsx beside the layout: the shell stays mounted and only the content area pulses.

```tsx
// app/(app)/loading.tsx: Next.js shows it inside the layout, so the shell stays and only the content pulses.
import { PageSkeleton } from "@semi/ui";

export default function Loading() {
  return <PageSkeleton />;
}
```

### Sub-items

A mailbox with folders as sub-items, and the page's own folder picker when the sidebar cannot show them.

```tsx
"use client";

import { useState } from "react";
import { AppShell, CustomSelect, PageTitle, useAppShell, type ShellNavSection } from "@semi/ui";

const FOLDERS = [
  { id: "mail:inbox", label: "Hộp thư đến", icon: "inbox" as const },
  { id: "mail:starred", label: "Gắn sao", icon: "star" as const },
  { id: "mail:sent", label: "Đã gửi", icon: "send" as const },
  { id: "mail:failed", label: "Thất bại", icon: "alert" as const },
];

const SECTIONS: ShellNavSection[] = [
  {
    label: "Làm việc",
    hideLabel: true,
    items: [
      // Choosing "Hộp thư" opens its sub-items; choosing another item closes them.
      { id: "mail", label: "Hộp thư", icon: "mail", children: FOLDERS },
      { id: "customers", label: "Khách hàng", icon: "users" },
    ],
  },
  { label: "Hệ thống", hideLabel: true, items: [{ id: "settings", label: "Cấu hình", icon: "settings" }] },
];

function MailPage({ folder, onFolder }: { folder: string; onFolder: (id: string) => void }) {
  // In the rail and on phones the sidebar hides sub-items: the page offers the same choice itself.
  const { submenuVisible } = useAppShell();
  return (
    <div className="space-y-4">
      <PageTitle title="Hộp thư" />
      {!submenuVisible && (
        <CustomSelect
          aria-label="Thư mục"
          value={folder}
          onChange={onFolder}
          options={FOLDERS.map((f) => ({ value: f.id, label: f.label }))}
        />
      )}
      <p className="text-ui text-body">{FOLDERS.find((f) => f.id === folder)?.label}</p>
    </div>
  );
}

export default function AppShellSubmenu() {
  const [active, setActive] = useState("customers");
  // The parent alone opens its first sub-item.
  const select = (id: string) => setActive(id === "mail" ? "mail:inbox" : id);
  return (
    <AppShell productName="Sales Hub" logoIcon="chart" sections={SECTIONS} activeId={active} onSelect={select}>
      {active.startsWith("mail") ? <MailPage folder={active} onFolder={setActive} /> : <PageTitle title="Khách hàng" />}
    </AppShell>
  );
}
```

### The app's own theme in the account menu

An app that keeps its own theme (a cookie the server reads) and no ThemeProvider: theme: false, and its Light / Dark / System radios in the account items.

```tsx
"use client";

import { useState } from "react";
import { AppShell, type MenuItem, type ShellNavSection } from "@semi/ui";

// An app that owns its theme (a cookie the server reads, so the first HTML already has the right data-theme) and does
// not render Semi's ThemeProvider. `theme: false` keeps AccountMenu off Semi's theme, and the app puts its own
// Light / Dark / System radios in `items`. ThemeToggle, ThemeSwitcher and useThemeUtility still need ThemeProvider.
type Mode = "light" | "dark" | "system";

/** Stands in for the app's own theme hook (next-themes, a cookie, the host product's setting). */
function useAppTheme(initialMode: Mode) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const choose = (next: Mode) => {
    setMode(next);
    document.cookie = `theme=${next}; path=/; max-age=31536000`;
    const dark = next === "dark" || (next === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  };
  return { mode, choose };
}

const SECTIONS: ShellNavSection[] = [
  {
    items: [
      { id: "courses", label: "Khoá học", icon: "fileText", href: "/courses" },
      { id: "students", label: "Học viên", icon: "users", href: "/students" },
    ],
  },
];

// `initialMode` is the cookie value the server read (in a Server Component: `(await cookies()).get("theme")?.value`),
// so the right radio is checked on the first render and after a reload.
export default function OwnThemeShell({ initialMode = "system", children }: { initialMode?: Mode; children?: React.ReactNode }) {
  const { mode, choose } = useAppTheme(initialMode);
  const themeItems: MenuItem[] = [
    { label: "Sáng", icon: "sun", radio: true, checked: mode === "light", group: "Giao diện", onSelect: () => choose("light") },
    { label: "Tối", icon: "moon", radio: true, checked: mode === "dark", group: "Giao diện", onSelect: () => choose("dark") },
    { label: "Hệ thống", icon: "monitor", radio: true, checked: mode === "system", group: "Giao diện", onSelect: () => choose("system") },
  ];
  return (
    <AppShell
      productName="Lớp học"
      logoIcon="award"
      sections={SECTIONS}
      activeId="courses"
      header={{
        account: {
          name: "Minh Trần",
          detail: "Giáo viên",
          theme: false,
          items: [...themeItems, { label: "Tài khoản", icon: "user", href: "/account", separator: true }],
          onSignOut: () => {},
        },
      }}
    >
      {children}
    </AppShell>
  );
}
```

## API

### AppShell

| Prop | Type | Default | Description |
|---|---|---|---|
| `productName` * | `string` |  | Product title shown next to the logo (e.g. "3D Noobs Studio", "Auton"). |
| `logoIcon` | `IconName` | `"sparkles"` | Icon inside the default brand tile. |
| `logo` | `React.ReactNode` |  | Optional custom logo element replacing the default brand tile (32px tall). |
| `sections` * | `ShellNavSection[]` |  | Nav groups, separated by a 24px spacer with a line. |
| `activeId` * | `string` |  | Currently active item id (or route path). |
| `onSelect` | `(id: string) => void` |  | Called with the item id when an item is clicked. Items with `href` stay `next/link` links either way, so use it to react to a click (close a sheet, track), not to route: give page items an `href` (`shell-nav-href`). |
| `mainAction` | `ShellAction \| ShellSlot` |  | The nav's one main action: data (label + icon, a menu, a link or an action) drawn as a 32px tile with the icon on the main button's fill (the brand's with `brand`, the only brand-filled control in the nav) and the label as plain text after it, not a filled button; or your own slot. In the rail: the tile alone with a Tooltip. The phone drawer shows the data form as a row (unchanged); a slot keeps its one instance in the nav, so give phones its action elsewhere. |
| `primaryCta` | `{ label: string; icon: IconName; href?: string; external?: boolean; onClick?: () => void; }` |  | Optional quiet launcher under the main action (another app, a docs link). |
| `navSearch` | `React.ReactNode` |  | Optional quick-search field rendered above the nav sections in the expanded sidebar and phone drawer (hidden in the rail). |
| `navFooter` | `React.ReactNode` |  | Optional content pinned at the bottom of the nav bar (above the strip of `tools`) in the desktop sidebar and phone drawer. A tap on it does not toggle the nav. |
| `pinned` | `ShellPinned` |  | A group under the main nav (saved views, frequent records). |
| `systemIds` | `string[]` |  | Ids of nav items (of `sections`) that are the product's system items: on tablet and desktop they are not in the list but icon buttons in the strip at the bottom of the nav, right after the account avatar (the route link, the active fill, the `count` / `dot` mark and a tooltip with the label and shortcut; a `menu` item opens its menu). They stay normal items in the data: a section left with none of its own is not drawn, the shortcuts still number them, and phones are unchanged (the tab bar, its More sheet and the drawer keep them where `sections` puts them). The strip has at most 5 slots including the avatar; what does not fit is in its "more" menu with labels. Default: the item `settingsId` names. An item with `children` or `mega` stays in its section (the strip draws an icon and a link only). `[]`: none, every item stays in its section. |
| `tools` | `ShellTool[]` | `[]` | The product's own tools in the strip pinned at the bottom of the nav, after the account, the system items (Settings), the assistant and the header's actions: 32×32 ghost icon buttons (help, notifications; `count` is a badge in both layouts), a row in the expanded nav, one vertical column in the rail (tooltips to the right). The strip has 5 slots at most, the avatar included: with more, the 5th is a "more" menu (••• with `toolsMenu`) that lists the rest with labels; the measured width or height of a narrow nav is a safety on top. The phone drawer lists them at its bottom. |
| `toolsMenu` | `MenuItem[]` | `[]` | The rest of the strip, in a ••• Menu after the tools (the tools that do not fit come first). |
| `header` | `false \| ShellHeader` |  | The route header (crumbs, middle, the page's actions). Default: shown with the default crumbs; from `md` it also holds the page's title and `actions` (`Page`); the app-wide `floatAction`, `actions` and `account` are in the nav's strip. `false`: none. |
| `page` | `'scroll' \| 'fixed'` | `"scroll"` | `scroll` (default): the content card scrolls. `fixed`: the card fills the column and does not scroll; the page's panels scroll inside it (list + reader, a pinned bar). A fixed screen is a pair: this prop and `<Page fixed>` on the page (a hand-made page gives itself `h-full min-h-0 flex flex-col`). One AppShell in a layout shared by routes that scroll differently passes `page` per route, read from the path (`page={path.startsWith("/mail") ? "fixed" : "scroll"}`), and only the fixed route's page sets `Page fixed`. |
| `flush` | `boolean` | `false` | No centred max-width container and no padding around the page: the page layout decides (T7). |
| `railBelow` | `number` | `1280` | Below this width (px, at least 1024) the nav starts as the rail while the user has not chosen; from it, expanded. Between md and lg it is the rail; a tap on an empty area of it or its toggle opens it as a layer over the page (a scrim, closed by a tap outside, Escape or a navigation; the page does not move and nothing is stored). Default 1280. |
| `railWidth` | `number` | `72` | Width of the rail in px (default 72; the icons are one control wide (34px, 44px on touch), centred). |
| `shortcuts` | `boolean` | `true` | ⌥ / Alt + 1…9 opens the nth nav item (⌘ / Ctrl + digit in an installed app). Default true. |
| `mobileNav` | `'drawer' \| 'tabs'` |  | Phone navigation: `drawer` (a full-screen menu from the header's menu button) or `tabs` (MobileTabBar, the items in `mobileTabIds`). Default: `tabs` when `mobileTabIds` is set, else `drawer`. Choose `tabs` when the product owner says phones are a main way of use; when they say nothing, `tabs` for 5 nav items or fewer and the drawer above 5; an explicit request from the owner wins. With `tabs` there is no `mainAction` on phones: the page where that job starts carries it in its title row (`md:hidden`). With `tabs` a phone has no header bar: the way back (the parent crumb) is in the title row, the header's `actions` (or `right`; not `floatAction`, which floats on every screen) are in the title row of the home screen (`homeId`; before the page's `actions`, under the title when they do not fit: nothing is above a title on a phone, the header's `banner` neither), the account menu is a row on top of Settings (`settingsId`), the theme and `account.preferences` are "Giao diện", an item of Settings on every device with a screen of its own (the avatar menu keeps account things only), and a title that scrolls away collapses into a thin bar. `header.left` and `header.middle` are not shown there. From md, and with the drawer, the route header is as ever. |
| `mobileTabIds` | `string[]` |  | With `mobileNav="tabs"`: the ids of the items on the tab bar (up to 5; the rest go in its More sheet). |
| `homeId` | `string \| false` |  | With the tab bar, on phones: the nav item whose title row holds the header's actions (search…): they open from that screen only (the app's main one, such as the assistant, is `header.floatAction`). Default: the first nav item. `false`: the app has no dashboard, they go on the Settings screen. |
| `settingsId` | `string` | `"settings"` | With the tab bar, on phones: the nav item that is Settings; the account menu is a row on top of it (a menu, not a way to a screen: list the profile in the Settings `SubNav`; an `account.items` link into Settings is left out of the row). With no such item the account sits with the header's actions on the home screen. On every width it also names the account area: from md the header of that item's pages, and of all under it, shows who is signed in (C-185). |
| `storageKey` | `string` | `"semi-nav"` | localStorage key of the user's collapse choice ("rail" / "full"; one value from lg up; the layer at md is not stored). A 0.x value ("1" / "0", in this key or in the old default key `semi_sidebar_collapsed`) is upgraded once on load. |
| `children` * | `React.ReactNode` |  |  |
| `containerClassName` | `string` | `""` | Classes added to the page container inside the content card. |

### RouteHeader

The route header: h60 from `lg` (56 below), padding 0 16px (the content's inset, also on phones, #188), the column's
full width; below `sm` the trail shows only the current page. Three slot containers, always rendered (#192): left
(the trail and the page's title), centre (empty by default) and right (the page's actions; in a frame of your own also `actions` + `account`), so emptying one, e.g. closing a banner, never
moves another: the right group stays at the row's right edge. Crumbs enter with
`motion-crumb-in` and leave with `motion-crumb-out` (opacity only under reduced motion); the row itself never moves.

| Prop | Type | Default | Description |
|---|---|---|---|
| `crumbs` | `RouteCrumb[]` | `[]` | The trail: group (a link), page, a record that is a route of its own (never one opened in a reader or an overlay), without a level the page shows elsewhere or that repeats its neighbour (E8). Every crumb is muted; the trail never wraps and long crumbs truncate. Below `sm` only the last crumb (the current page) shows. |
| `left` | `React.ReactNode` |  | The left slot's content in place of the trail (`crumbs` is then unused). |
| `middle` | `React.ReactNode` |  | The centre slot (default empty): a `RouteHeaderBanner`, a search field on a search page. Hidden below `md`; at most 40% of the row, and it gives way first (a banner's text truncates before the trail or the right group shrink). In its own Suspense. |
| `right` | `React.ReactNode` |  | The right slot's content in place of `actions` + `account`. Inside AppShell it stays in the row (the strip does not take it). |
| `actions` | `React.ReactNode` |  | Action icon buttons (32×32, ghost or outline), in the row's right group. Inside AppShell, from md, they are drawn in the nav's strip instead. In its own Suspense. |
| `account` | `ShellAccount \| React.ReactNode` |  | The account avatar menu: the who-is-signed-in data, or your own element. Inside AppShell, from md, it is the avatar of the nav's strip instead. |
| `onMenu` | `() => void` |  | Phones: the menu button that opens the nav drawer (shown below `md` when set). |
| `menuExpanded` | `boolean` |  |  |
| `className` | `string` |  |  |

### AccountMenu

The account avatar menu of the route header: a one-letter avatar (32px) whose Menu has a header (name, role or email),
then the theme (Light / Dark / System), the app's items and sign-out.

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` * | `string` |  | The person's name: the avatar shows its first letter, the menu header shows it whole. |
| `detail` | `string` |  | One line under the name in the menu header: a role or an email. |
| `avatarSrc` | `string` |  | A photo in place of the letter. |
| `items` | `MenuItem[]` |  | The app's own items (Hồ sơ, Cài đặt…), before sign-out. On a phone with the tab bar the menu is the row on top of Settings: there an item whose `href` is in Settings is left out (the list under the row has it). |
| `onSignOut` | `() => void` |  | Adds the last item, "Đăng xuất" (locale `signOut`), after a divider. |
| `theme` | `boolean` |  | Light / Dark / System as radio items at the top (default true), from Semi's `ThemeProvider`. `false`: no theme choices and no theme read, so the menu also works without a ThemeProvider: an app that pins one theme, or owns its theme (a cookie the server reads, next-themes) and puts its own radio items (`radio`, `checked`) in `items`. `true` without a ThemeProvider shows no choices and warns in development. Inside `AppShell` the theme and `preferences` are not in the avatar menu or the account row on any device: they are "Giao diện" (locale `appearance`), an item of Settings with the screen of a sibling item (`?sub=appearance`; with no Settings nav item, one "Giao diện" menu item opens it in a dialog). |
| `preferences` | `AccountPreference[]` |  | The app's own choices on how it looks or reads (language…): radio groups on the "Giao diện" screen of Settings (inside `AppShell`); a standalone `AccountMenu` lists them after the theme in its menu. |

### MobileTabBar

The phone's bottom tab bar. A tap on the active tab goes back to that tab's first screen from a screen over it (a
deeper route with a `href`, a record in a `DetailOverlay`, a two-column Page's item screen, "Giao diện" among them), and on the
first screen scrolls the page to the top; `onSelect` still runs.

| Prop | Type | Default | Description |
|---|---|---|---|
| `tabs` * | `MobileTabItem[]` |  |  |
| `active` * | `string` |  |  |
| `onSelect` | `(id: string) => void` |  |  |
| `moreOpen` | `boolean` | `false` | When the app has more routes than fit on the bottom bar, show a final "Menu" tab that opens a sheet. |
| `onToggleMore` | `() => void` |  |  |
| `moreLabel` | `string` | `"Menu"` |  |
| `moreDot` | `boolean` | `false` | A route behind the "Menu" tab has something new: a dot on it. |

## Accessibility

- The nav is a complementary landmark named after the product with nav landmarks inside; the active item has aria-current; the collapse choice is one stored value (storageKey).
- In the rail every item keeps its name (the label is visually hidden, never removed) and shows it in a Tooltip on the right with its shortcut, on hover and focus.
- Phones with the tab bar: the way back is a link named "Quay lại: <parent>", the account row is a menu button named after the account, and the thin bar's copy of the title is hidden from assistive technology (the h1 stays the one heading).
- The route header's trail is a navigation named "Đường dẫn" with aria-current on the last crumb; the account avatar (in the nav's strip from md) is a named button opening a menu (a header that is not an item, account items, sign-out) by keyboard, beside the strip. From md a page with a parent has the parents there as a list of links (an overline) and a copy of the title that is aria-hidden: the page's h1 is in the content.
- An item with sub-items has aria-expanded; its sub-items are a list named after it. A mega item has aria-haspopup="dialog" and aria-expanded.
- The strip's buttons are named with their count ("Thông báo (12)"); the badge itself is hidden from assistive tech. The strip's buttons are in the tab order after the nav; a button that fell into the ••• (the strip has 5 slots at most, the avatar included) is a menu item with its label and count. A system item (Settings) is a link with aria-current on its page, a tooltip with its label and shortcut, and its dot or count in its name.
- Any empty area of the nav toggles it by pointer only; the two buttons (the logo tile in the rail, the sidebar icon when expanded: aria-expanded, aria-controls) stay for the keyboard and screen readers, and the nav stays a plain landmark (no role or tabindex of its own). At md the expanded nav is a layer over the page: Escape, a tap outside or a navigation closes it.
- Nav shortcuts (Alt + digit) click the link, so the router and an unsaved-changes guard run; ignored while composing (IME), in fields and editors, and when the app already took the key.
- The phone drawer is a modal dialog: focus moves in, Tab stays in, Escape goes back a level or closes, and focus returns to the menu button. Over a non-modal sheet it opens above it (1.5.0+).
- With a coarse pointer from 640px the rail's items and the strip's tools are 44px from centre to centre (12px apart, drawn 34px); what does not fit the row goes into the ••• menu.

## Notes

- Render it once in the root layout (or a route group layout); pages render only their content. It never remounts on a route change or a resize.
- With mobileNav="tabs" a phone has no header bar (C-105): header.actions (not floatAction) sit on the title row of the home screen (homeId, default the first item; false: Settings; before the page's action; what does not fit goes under the title, nothing is above it), the header.account menu is a row on top of the Settings item (settingsId; a menu, not a screen: list the profile in the Settings SubNav), theme and account.preferences (language…) are the "Giao diện" item of Settings on every device (the avatar menu keeps account things only; with no Settings item it has one "Giao diện" item that opens a dialog), with a screen of its own, the parent crumb is a ‹ in the title row, and header.left / header.middle are not shown.
- Page items take an href: they stay next/link links even when onSelect is set (onSelect then only reports the click). Never route with onSelect + router.push (shell-nav-href).
- header.floatAction: { label, icon, onClick | href, opensChat } is the app's one main action (the AI assistant): an icon button in the nav's strip from md (not in the header), on phones a round float button at the bottom right on every screen (tabs or drawer), hidden on records, create / edit screens, dialogs, sheets, menus, the open chat and with the on-screen keyboard up. opensChat: true when it opens the app-wide AIChat: then this one button stands for the chat (a chat left minimised gets no second one; pressing it brings it back). Do not repeat it in header.actions and never build a float button yourself.
- Never gate the shell behind a page skeleton (shell-gate): a route loading.tsx next to the layout pulses in the content area only, and the boot / session check before the layout is known renders BootLoader once in the layout. A page never renders AppShell or imports a component that does (app-shell-in-page).
- Top to bottom: logo + collapse, mainAction (the nav's one main action: a control-size tile with the icon on the neutral main-button fill, the brand fill with `brand: true`, and the label as plain text after it, the tile alone in the rail; label + icon, a Menu with items), primaryCta (an optional quiet launcher), sections, pinned, then the strip (pinned, never scrolls, 5 slots at most with the avatar): the header's account avatar, the system items (Settings: icon buttons with a route, active fill, mark and tooltip), floatAction, the header's actions, `tools` (control-size icon buttons with a count) and `toolsMenu` (•••). With more than 5 the 5th slot is a more menu (•••) that lists the rest with labels, the tools first; what still does not fit by measuring goes there too. A row in the expanded nav, one vertical column in the rail with tooltips on the right. The product passes the app-wide things as it did (header.account / actions / floatAction): Semi draws them in the strip; the bell is a `tool` with `count`, the header has no notification slot. A notification panel is that tool's `onClick` opening a Drawer of Items (the Notification panel example), never a popover of your own.
- header: crumbs (default from the active item; useRecordCrumb(label) in a page that is a route of its own adds its record; a record opened in a reader or an overlay never does; a level the page shows elsewhere, its SubNav's active item or the active tab, or that repeats its neighbour, is left out, E8), middle (search field; hidden below md), banner (a RouteHeaderBanner announcement: the header's centre from md, under the title in the content below md), actions (control-size ghost icon buttons: app-wide, drawn in the nav's strip from md, in the header's right group below it with the drawer) and account ({ name, detail, items, onSignOut }: the avatar of the strip; the theme is "Giao diện" in Settings; an app that owns its theme passes theme: false and its own radio items in items, and then needs no ThemeProvider); left replaces the trail; right replaces actions + account and stays in the header. The three slot containers are always rendered, so closing a banner never moves the right group. header={false} drops the row.
- Slots (mainAction, header.left / middle / actions / account / right) are an element or a function of { collapsed, rail } rendered as one stable component: it may call hooks and keeps its state across a collapse, a resize and a route change. rail is exact after mount only.
- railBelow (default 1280, at least 1024) sets where the nav starts expanded; between md and lg it is the rail, and its toggle opens it as a temporary layer over the page (nothing stored, the page does not move). railWidth (default 72) sets the rail width.
- While a non-modal sheet is open (Drawer nonModalAtMedium, phones, 1.5.0+) the card's end and scroll padding are the sheet's height (with page="fixed", and with flush without Page, the card is that much shorter): last rows and focus clear it, the bottom bars inside sit on it, MobileTabBar is under it and inert. No prop; nothing without such a sheet.
- page="fixed": the card does not scroll and its panels do. A fixed screen is a pair: the shell's page="fixed" and `<Page fixed>` on the page. One AppShell in a layout shared by routes that scroll differently (a mail screen next to Settings) passes page per route, read from the path (page={path.startsWith("/mail") ? "fixed" : "scroll"}), and only the fixed route's page sets Page fixed; never one page="fixed" for the whole shell, never Page fixed under page="scroll" (the Root layout example). flush: no centred max-width container or padding.
- 1.0 breaking: create → mainAction and utilities → tools (the 1.0.0-app-shell migration renames them); account / footer are gone from the nav (move the account to header.account); the stored collapse key is now semi-nav (a 0.x choice is upgraded once on load).
- Phones use the drawer (the header's menu button, the default) or, with mobileNav="tabs", MobileTabBar with the items in mobileTabIds. Tabs when the product owner says phones are a main way of use; when they say nothing, tabs for 5 nav items or fewer, the drawer above 5; an explicit request from the owner wins. With tabs the page where the main job starts carries mainAction in its title row on phones. In the drawer a parent with its own href is the first row of its level.
- Sub-items (children) open under their parent while the parent or one of them is the activeId. The rail and widths below lg never show them: read useAppShell().submenuVisible and give the page its own picker when it is false.
- Pinned items in the rail: give each a distinct icon, or none so the rail shows its initials (shortLabel to choose them).
- Shortcut hints in a CommandPalette: shortcut: useAppShell().shortcuts[id] inside the shell, or navShortcutKeys(n) outside it.
- The nav's stored choice is set on <html> (data-semi-nav) by an inline script before paint: give <html> suppressHydrationWarning, as ThemeScript already asks. A slot main action is not repeated in the phone drawer (one instance): give phones its action elsewhere, or pass the data form.
- Nav marks: `dot` for something new or waiting, else nothing; a number (`count`) only when the app's owner asks for one. Semi draws them in the nav, rail, tab bar and drawer and names them; never a number of your own in `right`. In tab-bar mode the shell draws no mainAction on phones: the page carries it as its title-row action.
- Two levels at most in the nav: an area and its sub-items (children have no children). What is deeper belongs to the page: a list page when people look for one of many records, a SubNav (Page layout="two-column") for a fixed set of places. One area has either sub-items or a SubNav, not both.
- A page with `largeTitle` (1.5.0+, touch) collapses into the route header: the title takes the current crumb's place; actions, your own `left` and the banner keep theirs (see Page title).
- Account area (C-185): from md the header of the pages of the `settingsId` item, and of all under it, shows who is signed in (avatar, name, detail of header.account) at its right end and opens the account menu; it drops the detail line, then the name, when the row is short. Write no copy of your own; no account, a slot account or header.right: nothing.
- System items (round 114c): from md the item `settingsId` names (default "settings") is an icon button in the strip at the bottom of the nav, right after the avatar (a link with the active fill, the dot or count and a tooltip), not in the list; there is no pinned group any more. `systemIds` names others (help, an account-level page), `systemIds={[]}` keeps all in their sections. A `mega` item cannot be one. Phones are unchanged, so keep the item in `sections`. Do not hand-draw a bottom item in `navFooter` (no active state, no link).
- From md the page's actions (`Page actions`) are in the route header at its right end, and the page's title: for a page with no parent, in the header (one line, ellipsis); a page WITH a parent (a top item with a sub-item, a child route, a record route; a nav group's label is not a parent), tablet and desktop alike, has the parents in the header as a small uppercase link and its large title in the content, which the header takes (18px, parents above it) once it has scrolled away (E9; the page does nothing). Actions that do not fit fold into a ⋯. The header holds nothing app-wide: the account, Settings, the assistant, search and tools are in the nav's strip (1.13.0+, Settings and 5 slots from round 114c). The card of a page with no parent has no title row.

<!-- GENERATED by scripts/build-docs.mjs from examples/app-shell/ and the types in src/ -->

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

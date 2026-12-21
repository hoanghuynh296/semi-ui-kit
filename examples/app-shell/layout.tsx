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

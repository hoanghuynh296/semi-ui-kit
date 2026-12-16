"use client";

import { usePathname } from "next/navigation";
import { AppShell, type ShellNavItem } from "@semi/ui";
import { Button } from "@semi/ui";

const filler: ShellNavItem[] = Array.from({ length: 14 }, (_, i) => ({ id: `f${i}`, label: `Filler ${i + 1}`, icon: "box" as const, href: `/hdr/plain?f=${i}` }));

export function HeaderShell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  // /mail: the nav's sub-item "Inbox" is current and the page's SubNav shows it too (E8); /order: a real route with a record crumb (E9)
  const activeId = path.endsWith("/parent") ? "open" : path.endsWith("/settings") ? "settings" : path.endsWith("/mail") ? "inbox" : path.endsWith("/order") ? "orders" : "home";
  return (
    <AppShell
      productName="Header"
      activeId={activeId}
      sections={[
        {
          items: [
            { id: "home", label: "Home", icon: "grid", href: "/hdr/plain" },
            { id: "orders", label: "Orders", icon: "bag", href: "/hdr/parent", children: [{ id: "open", label: "Open orders", href: "/hdr/parent" }] },
            { id: "mail", label: "Mail", icon: "mail", href: "/hdr/mail", children: [{ id: "inbox", label: "Inbox", href: "/hdr/mail" }] },
            ...filler,
          ],
        },
        { label: "Account", items: [{ id: "settings", label: "Settings", icon: "settings", href: "/hdr/settings", dot: true }] },
      ]}
      // the app-wide tools of the nav's strip (B1): the product's own tools, the assistant, the search and the account
      tools={[
        { id: "bell", label: "Notifications", icon: "bell", count: 3, onClick: () => {} },
        { id: "help", label: "Help", icon: "info", onClick: () => {} },
        { id: "apps", label: "Apps", icon: "grid", onClick: () => {} },
      ]}
      toolsMenu={[{ label: "Keyboard shortcuts", onSelect: () => {} }]}
      header={{
        floatAction: { label: "Assistant", icon: "sparkles", onClick: () => {} },
        actions: <Button variant="ghost" iconOnly icon="search" aria-label="Search" />,
        account: { name: "Ada Lovelace", detail: "Admin", onSignOut: () => {} },
      }}
    >
      {children}
    </AppShell>
  );
}

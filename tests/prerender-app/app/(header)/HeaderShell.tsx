"use client";

import { usePathname } from "next/navigation";
import { AppShell, type ShellNavItem } from "@semi/ui";
import { Button } from "@semi/ui";

const filler: ShellNavItem[] = Array.from({ length: 14 }, (_, i) => ({ id: `f${i}`, label: `Filler ${i + 1}`, icon: "box" as const, href: `/hdr/plain?f=${i}` }));

export function HeaderShell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  // variants of the strip (E5) and the main action (E6): the default has more than 5 slots, `lean` exactly 5, `bare` has no avatar, `brand` the signature action
  const variant = path.endsWith("/lean") ? "lean" : path.endsWith("/bare") ? "bare" : path.endsWith("/brand") ? "brand" : "default";
  // /state: a record with a state mark and a long title; /mail: the nav's sub-item "Inbox" is current and the page's SubNav shows it too (E8); /order: a real route with a record crumb (E9)
  const activeId = path.endsWith("/subset") ? "profile" : path.endsWith("/parent") ? "open" : path.endsWith("/settings") ? "settings" : path.endsWith("/mail") ? "inbox" : path.endsWith("/order") || path.endsWith("/state") ? "orders" : path.endsWith("/combo") ? "returns" : "home";
  return (
    <AppShell
      productName="Header"
      activeId={activeId}
      sections={[
        {
          items: [
            { id: "home", label: "Home", icon: "grid", href: "/hdr/plain" },
            { id: "orders", label: "Orders", icon: "bag", href: "/hdr/parent", children: [{ id: "open", label: "Open orders", href: "/hdr/parent" }, { id: "returns", label: "Returns", href: "/hdr/combo" }] },
            { id: "mail", label: "Mail", icon: "mail", href: "/hdr/mail", children: [{ id: "inbox", label: "Inbox", href: "/hdr/mail" }] },
            ...filler,
          ],
        },
        { label: "Account", items: [{ id: "settings", label: "Settings", icon: "settings", href: "/hdr/settings", dot: true, ...(path.endsWith("/subset") ? { children: [{ id: "profile", label: "Profile", href: "/hdr/subset" }] } : {}) }] },
      ]}
      mainAction={{ label: "Create", icon: "plus", href: "/hdr/plain", brand: variant === "brand" }}
      // Settings is a system item: an icon button in the strip after the avatar (E5); `bare` keeps it in its section
      systemIds={variant === "bare" ? [] : undefined}
      // the app-wide tools of the nav's strip (B1): the product's own tools, the assistant, the search and the account
      tools={
        variant === "bare"
          ? Array.from({ length: 5 }, (_, i) => ({ id: `t${i}`, label: `Tool ${i + 1}`, icon: "box" as const, onClick: () => {} }))
          : [
              { id: "bell", label: "Notifications", icon: "bell", count: 3, onClick: () => {} },
              ...(variant === "lean" ? [] : [{ id: "help", label: "Help", icon: "info" as const, onClick: () => {} }, { id: "apps", label: "Apps", icon: "grid" as const, onClick: () => {} }]),
            ]
      }
      toolsMenu={variant === "default" ? [{ label: "Keyboard shortcuts", onSelect: () => {} }] : []}
      header={
        variant === "bare"
          ? {}
          : {
              floatAction: { label: "Assistant", icon: "sparkles", onClick: () => {} },
              actions: <Button variant="ghost" iconOnly icon="search" aria-label="Search" />,
              account: { name: "Ada Lovelace", detail: "Admin", onSignOut: () => {} },
            }
      }
    >
      {children}
    </AppShell>
  );
}

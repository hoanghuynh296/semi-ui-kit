"use client";

import { usePathname } from "next/navigation";
import { AppShell, type ShellNavItem } from "@semi/ui";
import { Button } from "@semi/ui";

const filler: ShellNavItem[] = Array.from({ length: 14 }, (_, i) => ({ id: `f${i}`, label: `Filler ${i + 1}`, icon: "box" as const, href: `/hdr/plain?f=${i}` }));

export function HeaderShell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  const activeId = path.endsWith("/parent") ? "open" : path.endsWith("/settings") ? "settings" : "home";
  return (
    <AppShell
      productName="Header"
      activeId={activeId}
      sections={[
        {
          items: [
            { id: "home", label: "Home", icon: "grid", href: "/hdr/plain" },
            { id: "orders", label: "Orders", icon: "bag", href: "/hdr/parent", children: [{ id: "open", label: "Open orders", href: "/hdr/parent" }] },
            ...filler,
          ],
        },
        { label: "Account", items: [{ id: "settings", label: "Settings", icon: "settings", href: "/hdr/settings", dot: true }] },
      ]}
      header={{
        actions: <Button variant="ghost" iconOnly icon="search" aria-label="Search" />,
        account: { name: "Ada Lovelace", detail: "Admin", onSignOut: () => {} },
      }}
    >
      {children}
    </AppShell>
  );
}

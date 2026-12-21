"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@semi/ui";

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  return (
    <AppShell
      productName="Load more"
      mobileNav="tabs"
      activeId={path.endsWith("/table") ? "table" : "home"}
      header={{ account: { name: "Lan Anh", onSignOut: () => {} } }}
      sections={[
        {
          items: [
            { id: "home", label: "Đơn hàng", icon: "bag", href: "/load-more" },
            { id: "table", label: "Bảng", icon: "table", href: "/load-more/table" },
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}

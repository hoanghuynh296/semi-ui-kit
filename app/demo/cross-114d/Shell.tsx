"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "../../../src";

const BASE = "/demo/cross-114d";

export function Shell({ children }: { children: React.ReactNode }) {
  const page = usePathname().replace(/\/$/, "").split("/").pop() ?? "";
  return (
    <AppShell
      productName="Cross"
      activeId={page === "reader" ? "mail" : page === "table" ? "table" : page === "child" ? "buy" : "orders"}
      page={page === "reader" || page === "table" ? "fixed" : "scroll"}
      sections={[
        {
          items: [
            { id: "mail", label: "Thư khách", icon: "mail", href: `${BASE}/reader/` },
            { id: "table", label: "Bảng thư", icon: "inbox", href: `${BASE}/table/` },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: `${BASE}/orders/` },
            { id: "drive", label: "Ổ cứng Ấn Độ", icon: "box", href: `${BASE}/orders/`, children: [{ id: "buy", label: "Đơn hàng", href: `${BASE}/child/` }] },
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}

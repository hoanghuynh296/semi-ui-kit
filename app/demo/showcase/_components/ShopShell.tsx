"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell, Button, CommandPalette, Tooltip, openCommandPalette, openDetail, toast, type CommandItem, type ShellNavSection } from "@semi/ui";
import { BASE, STATUS, money, total } from "../_lib/data";
import { StoreProvider, useStore } from "../_lib/store";
import { Assistant } from "./Assistant";

export function ShopShell({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Frame>{children}</Frame>
    </StoreProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? BASE;
  const router = useRouter();
  const { orders, threads } = useStore();
  const [assistant, setAssistant] = useState(false);

  const waitingOrders = orders.filter((o) => o.status === "new").length;
  const unread = threads.filter((t) => t.unread && !t.archived).length;
  const area = ["orders", "mail", "settings"].find((a) => path.startsWith(`${BASE}${a}`)) ?? "today";

  const sections: ShellNavSection[] = [
    {
      items: [
        { id: "today", label: "Hôm nay", icon: "home", href: BASE },
        // how many wait decides whether to start on them now: counts
        { id: "orders", label: "Đơn hàng", icon: "bag", href: `${BASE}orders/`, count: waitingOrders },
        { id: "mail", label: "Thư khách", shortLabel: "Thư", icon: "mail", href: `${BASE}mail/`, count: unread },
        { id: "settings", label: "Cài đặt", icon: "settings", href: `${BASE}settings/` },
      ],
    },
  ];

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: "new-order", label: "Tạo đơn", group: "Tạo nhanh", icon: "plus", onSelect: () => router.push(`${BASE}orders/new/`) },
      { id: "ask", label: "Hỏi trợ lý", group: "Tạo nhanh", icon: "sparkles", onSelect: () => setAssistant(true) },
      { id: "go-today", label: "Hôm nay", group: "Trang", icon: "home", href: BASE, onSelect: () => router.push(BASE) },
      { id: "go-orders", label: "Đơn hàng", group: "Trang", icon: "bag", href: `${BASE}orders/`, onSelect: () => router.push(`${BASE}orders/`) },
      { id: "go-mail", label: "Thư khách", group: "Trang", icon: "mail", href: `${BASE}mail/`, onSelect: () => router.push(`${BASE}mail/`) },
      { id: "go-settings", label: "Cài đặt", group: "Trang", icon: "settings", href: `${BASE}settings/`, onSelect: () => router.push(`${BASE}settings/`) },
      ...orders.map((o) => ({
        id: o.id,
        label: `${o.id} · ${o.customer.name}`,
        hint: `${STATUS[o.status].label} · ${money(total(o))}`,
        group: "Đơn hàng",
        icon: "bag" as const,
        keywords: [o.customer.phone, o.customer.phone.replace(/\s/g, "")],
        href: `${BASE}orders/?open=${o.id}`,
        onSelect: () => (path === `${BASE}orders/` ? openDetail(o.id) : router.push(`${BASE}orders/?open=${o.id}`)),
      })),
    ],
    [orders, path, router],
  );

  return (
    <AppShell
      productName="Gốm Mộc"
      logoIcon="store"
      sections={sections}
      activeId={area}
      page={area === "mail" ? "fixed" : "scroll"}
      mobileNav="tabs"
      mobileTabIds={["today", "orders", "mail", "settings"]}
      mainAction={{ label: "Tạo đơn", icon: "plus", href: `${BASE}orders/new/` }}
      header={{
        actions: (
          <>
            <Tooltip content="Tìm (⌘K)">
              <Button variant="ghost" iconOnly icon="search" aria-label="Tìm đơn hoặc chuyển trang" onClick={() => openCommandPalette()} />
            </Tooltip>
            <Tooltip content="Trợ lý">
              <Button variant="ghost" iconOnly icon="sparkles" aria-label="Trợ lý" aria-pressed={assistant} onClick={() => setAssistant((v) => !v)} />
            </Tooltip>
          </>
        ),
        account: {
          name: "Nguyễn Hoài An",
          detail: "Chủ cửa hàng",
          items: [{ label: "Hồ sơ của tôi", icon: "user", href: `${BASE}settings/?section=profile` }],
          onSignOut: () => toast.info("Bản thử nghiệm: chưa có đăng nhập"),
        },
      }}
    >
      {children}
      <CommandPalette items={commands} placeholder="Tìm mã đơn, khách, số điện thoại…" />
      <Assistant open={assistant} onClose={() => setAssistant(false)} />
    </AppShell>
  );
}

"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell, Button, CommandPalette, Tooltip, openCommandPalette, openDetail, toast, type CommandItem, type ShellNavSection } from "@semi/ui";
import { BASE, STATUS, USER, money, total, waits } from "../_lib/data";
import { MailboxProvider, useMailbox } from "../_lib/mailbox";
import { StoreProvider, useStore } from "../_lib/store";
import { Assistant } from "./Assistant";
import { Composer } from "./Composer";
import { NoticeCenter, useNoticeCenter } from "./Notifications";

export function ShopShell({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <MailboxProvider>
        <NoticeCenter>
          <Frame>{children}</Frame>
        </NoticeCenter>
      </MailboxProvider>
    </StoreProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? BASE;
  const router = useRouter();
  const { orders, threads } = useStore();
  const { unreadInbox, compose } = useMailbox();
  const [assistant, setAssistant] = useState({ open: false, minimized: false });
  const notices = useNoticeCenter();
  // every way in also brings a minimised chat back
  const openAssistant = () => setAssistant({ open: true, minimized: false });

  const waitingOrders = orders.some((o) => o.status === "new");
  const unanswered = threads.some(waits);
  const area = ["orders", "mail", "email", "settings"].find((a) => path.startsWith(`${BASE}${a}`)) ?? "today";

  const sections: ShellNavSection[] = [
    {
      items: [
        { id: "today", label: "Hôm nay", icon: "home", href: BASE },
        { id: "orders", label: "Đơn hàng", icon: "bag", href: `${BASE}orders/`, dot: waitingOrders },
        { id: "mail", label: "Thư khách", shortLabel: "Thư", icon: "comment", href: `${BASE}mail/`, dot: unanswered },
        { id: "email", label: "Email", icon: "mail", href: `${BASE}email/`, dot: unreadInbox > 0 },
        { id: "settings", label: "Cài đặt", icon: "settings", href: `${BASE}settings/` },
      ],
    },
  ];

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: "new-order", label: "Tạo đơn", group: "Tạo nhanh", icon: "plus", onSelect: () => router.push(`${BASE}orders/new/`) },
      { id: "compose", label: "Soạn email", group: "Tạo nhanh", icon: "mail", onSelect: () => compose() },
      { id: "ask", label: "Hỏi trợ lý", group: "Tạo nhanh", icon: "sparkles", onSelect: openAssistant },
      { id: "go-today", label: "Hôm nay", group: "Trang", icon: "home", href: BASE, onSelect: () => router.push(BASE) },
      { id: "go-orders", label: "Đơn hàng", group: "Trang", icon: "bag", href: `${BASE}orders/`, onSelect: () => router.push(`${BASE}orders/`) },
      { id: "go-mail", label: "Thư khách", group: "Trang", icon: "comment", href: `${BASE}mail/`, onSelect: () => router.push(`${BASE}mail/`) },
      { id: "go-email", label: "Email", group: "Trang", icon: "mail", href: `${BASE}email/`, onSelect: () => router.push(`${BASE}email/`) },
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
    [orders, path, router, compose],
  );

  return (
    <AppShell
      productName="Gốm Mộc"
      logoIcon="store"
      sections={sections}
      activeId={area}
      // mail and email are fixed screens (their pages set `Page fixed`); the others scroll: one shell, `page` per route
      page={area === "mail" || area === "email" ? "fixed" : "scroll"}
      mobileNav="tabs"
      mobileTabIds={["today", "orders", "mail", "email", "settings"]}
      mainAction={{ label: "Tạo đơn", icon: "plus", href: `${BASE}orders/new/` }}
      // the bell: the count of what waits, the list in a sheet
      tools={[{ id: "notifications", label: "Thông báo", icon: "bell", count: notices.count, onClick: notices.show }]}
      header={{
        // needed on every screen: a header button from md, a float button on phones
        floatAction: { label: "Trợ lý", icon: "sparkles", onClick: openAssistant, opensChat: true },
        // named for its scope: a page's own search stands beside it (the orders list)
        actions: (
          <Tooltip content="Tìm trong toàn bộ cửa hàng (⌘K)">
            <Button variant="ghost" iconOnly icon="search" aria-label="Tìm trong toàn bộ cửa hàng" onClick={() => openCommandPalette()} />
          </Tooltip>
        ),
        account: {
          name: USER.name,
          detail: "Chủ cửa hàng",
          items: [{ label: "Hồ sơ của tôi", icon: "user", href: `${BASE}settings/?sub=profile` }],
          onSignOut: () => toast.info("Bản thử nghiệm: chưa có đăng nhập"),
        },
      }}
    >
      {children}
      <CommandPalette items={commands} placeholder="Tìm mã đơn, khách, số điện thoại…" />
      <Assistant
        open={assistant.open}
        minimized={assistant.minimized}
        onMinimizedChange={(minimized) => setAssistant((a) => ({ ...a, minimized }))}
        onClose={() => setAssistant({ open: false, minimized: false })}
      />
      <Composer />
    </AppShell>
  );
}

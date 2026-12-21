"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Drawer, EmptyState, Item, ItemGroup, openDetail, type IconName } from "@semi/ui";
import { BASE, STATUS, money, short, total, waits } from "../_lib/data";
import { IN_VIEW, counterpart, nameOf } from "../_lib/email";
import { useMailbox } from "../_lib/mailbox";
import { useStore } from "../_lib/store";

type Notice = { id: string; icon: IconName; title: string; description: string; meta?: string; area: "orders" | "mail" | "email"; openId: string };

/** What is waiting for the shop's staff, from the same data the nav's dots read: it goes away when it is done. */
function useNotices(): Notice[] {
  const { orders, threads } = useStore();
  const { conversations } = useMailbox();
  return useMemo(
    () => [
      ...orders
        .filter((o) => o.status === "new")
        .map((o) => ({ id: o.id, icon: STATUS.new.icon, title: `Đơn ${o.id} chờ xác nhận`, description: o.customer.name, meta: money(total(o)), area: "orders" as const, openId: o.id })),
      ...threads
        .filter(waits)
        .map((t) => ({ id: t.id, icon: "comment" as const, title: `${t.name} chờ trả lời`, description: t.subject, meta: short(t.messages[t.messages.length - 1].time), area: "mail" as const, openId: t.id })),
      ...conversations
        .filter((c) => c.unread && IN_VIEW.inbox(c))
        .map((c) => ({ id: c.id, icon: "mail" as const, title: `Email mới từ ${nameOf(counterpart(c))}`, description: c.subject, meta: undefined, area: "email" as const, openId: c.id })),
    ],
    [orders, threads, conversations],
  );
}

type Center = { count: number; show: () => void };
const Ctx = createContext<Center>({ count: 0, show: () => {} });
/** The bell of the nav's strip (md and up) and the bell of the home screen's title row (phones) share this count and this sheet. */
export const useNoticeCenter = () => useContext(Ctx);

export function NoticeCenter({ children }: { children: React.ReactNode }) {
  const notices = useNotices();
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ count: notices.length, show: () => setOpen(true) }), [notices.length]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <NotificationsDrawer open={open} onClose={() => setOpen(false)} notices={notices} />
    </Ctx.Provider>
  );
}

/** The bell's list: a sheet from the right; a row opens its record on its page and closes the sheet. */
function NotificationsDrawer({ open, onClose, notices }: { open: boolean; onClose: () => void; notices: Notice[] }) {
  const path = usePathname() ?? BASE;
  const router = useRouter();
  const go = (n: Notice) => {
    onClose();
    // the same route: the record opens in place (a router push would not tell the page); another route reads `?open=` on arrival
    if (path === `${BASE}${n.area}/`) openDetail(n.openId);
    else router.push(`${BASE}${n.area}/?open=${n.openId}`);
  };
  return (
    <Drawer open={open} onClose={onClose} title="Thông báo" history>
      {notices.length === 0 ? (
        <EmptyState icon="check" title="Không có gì đang chờ" variant="first-use" />
      ) : (
        <ItemGroup label="Đang chờ bạn">
          {notices.map((n) => (
            <Item key={`${n.area}-${n.id}`} icon={n.icon} title={n.title} description={n.description} meta={n.meta ? <span className="tabular-nums">{n.meta}</span> : undefined} onClick={() => go(n)} />
          ))}
        </ItemGroup>
      )}
    </Drawer>
  );
}

"use client";

import { useState } from "react";
import { AppShell, Button, Drawer, Item, ItemGroup, NewTag, type ShellNavSection } from "@semi/ui";

// A notification panel: the bell is a `tools` entry with `count` (a badge on its button in the nav's strip, in the drawer's list on
// phones) and its `onClick` opens a Drawer of Items, newest first, one group per day. Reading one lowers the count; the strip
// draws the new count itself. The header has no notification slot and a popover of your own is not the pattern.
const SECTIONS: ShellNavSection[] = [{ items: [{ id: "overview", label: "Tổng quan", icon: "grid", href: "#" }] }];

const FEED = [
  { id: "n1", day: "Hôm nay", title: "Đơn DH-1042 đã thanh toán", description: "Bambu Lab A1 mini · 4.050.000 ₫", meta: "09:12", icon: "bag" as const },
  { id: "n2", day: "Hôm nay", title: "Khách VIP nhắn tin", description: "Nguyễn An hỏi về lịch giao hàng", meta: "08:40", icon: "mail" as const },
  { id: "n3", day: "Hôm qua", title: "Tồn kho PLA Basic sắp hết", description: "Còn 6 cuộn", meta: "17:05", icon: "box" as const },
];

export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const unread = FEED.filter((n) => !read.includes(n.id));
  const days = [...new Set(FEED.map((n) => n.day))];

  return (
    <>
      <AppShell
        productName="Sales Hub"
        logoIcon="bag"
        sections={SECTIONS}
        activeId="overview"
        tools={[{ id: "notifications", label: "Thông báo", icon: "bell", count: unread.length, onClick: () => setOpen(true) }]}
        header={{ account: { name: "Lan Phạm", detail: "Cửa hàng Quận 1", onSignOut: () => {} } }}
      >
        <p className="text-ui text-body">Chuông ở cuối thanh điều hướng mở bảng thông báo.</p>
      </AppShell>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="right"
        title="Thông báo"
        footer={
          <Button variant="ghost" disabled={unread.length === 0} onClick={() => setRead(FEED.map((n) => n.id))}>
            Đánh dấu đã đọc
          </Button>
        }
      >
        {days.map((day) => (
          <ItemGroup key={day} label={day} showLabel>
            {FEED.filter((n) => n.day === day).map((n) => (
              <Item
                key={n.id}
                icon={n.icon}
                title={n.title}
                description={n.description}
                meta={n.meta}
                badge={read.includes(n.id) ? undefined : <NewTag />}
                onClick={() => setRead((r) => (r.includes(n.id) ? r : [...r, n.id]))}
              />
            ))}
          </ItemGroup>
        ))}
      </Drawer>
    </>
  );
}

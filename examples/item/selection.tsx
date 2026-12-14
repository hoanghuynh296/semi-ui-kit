"use client";

import { useState } from "react";
import { Item, ItemGroup, NewTag } from "@semi/ui";

const MESSAGES = [
  { id: "m1", from: "Công ty Nội thất Lam Sơn", subject: "Hỏi giá bàn gỗ sồi 1m6", time: "09:12", unread: true },
  { id: "m2", from: "Lò gốm Minh Châu", subject: "Xác nhận đơn hàng tháng 12", time: "Hôm qua", unread: true },
  { id: "m3", from: "Nguyễn Thị Lan", subject: "Đổi địa chỉ giao hàng", time: "12/12", unread: false },
];

export default function ItemSelection() {
  const [ticked, setTicked] = useState<string[]>([]);
  return (
    <ItemGroup label="Tin nhắn khách hàng" className="max-w-lg">
      {MESSAGES.map((m) => (
        <Item
          key={m.id}
          title={m.from}
          badge={m.unread ? <NewTag /> : undefined}
          description={m.subject}
          meta={m.time}
          onClick={() => undefined}
          checked={ticked.includes(m.id)}
          onCheckedChange={(on) => setTicked((t) => (on ? [...t, m.id] : t.filter((x) => x !== m.id)))}
        />
      ))}
    </ItemGroup>
  );
}

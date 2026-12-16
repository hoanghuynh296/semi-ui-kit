"use client";

import { Icon, Menu } from "@semi/ui";
import { Logo } from "@semi/ui/logos";
import { useState } from "react";

// `leading` is a mark before the label (a logo, an avatar); `meta` a quiet count; the check of the chosen one is at the end of its row.
export default function MenuLeadingMeta() {
  const [box, setBox] = useState("inbox");
  const pick = (id: string) => () => setBox(id);
  return (
    <Menu
      label="Hộp thư"
      align="left"
      trigger={
        <button type="button" className="h-control px-3 rounded-control bg-tint text-strong text-control font-medium flex items-center gap-2 cursor-pointer">
          Hộp thư <Icon name="chevronDown" size="sm" className="text-muted" />
        </button>
      }
      items={[
        { label: "Hộp thư đến", leading: <Icon name="inbox" size="md" className="icon-unset-3.5" />, meta: 12, group: "Thư mục", checked: box === "inbox", radio: true, onSelect: pick("inbox") },
        { label: "Đã gửi", leading: <Icon name="send" size="md" className="icon-unset-3.5" />, group: "Thư mục", checked: box === "sent", radio: true, onSelect: pick("sent") },
        { label: "Zalo OA", leading: <Logo name="zalo" size="sm" />, meta: "Mới", group: "Nguồn", checked: box === "zalo", radio: true, onSelect: pick("zalo") },
      ]}
    />
  );
}

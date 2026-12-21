"use client";

import { useState } from "react";
import { Button, Card, Page, SubNav, toast, type SubNavSection } from "@semi/ui";
import { Logo } from "@semi/ui/logos";

export default function PageTwoColumnExample() {
  const [active, setActive] = useState("inbox");
  const sections: SubNavSection[] = [
    {
      label: "Thư mục",
      items: [
        { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: 12 },
        { id: "sent", label: "Đã gửi", icon: "send" },
        { id: "archive", label: "Lưu trữ", icon: "folder" },
      ],
    },
    {
      label: "Nhóm thư",
      actions: [{ label: "Tạo nhóm thư", icon: "plus", onClick: () => toast({ title: "Tạo nhóm thư mới" }) }],
      items: [
        {
          id: "suppliers",
          label: "Nhà cung cấp",
          icon: "tag",
         
          meta: 4,
          // this item's own action: on the panel's title row, never in the page header (a phone: the item screen's row)
          actions: (
            <Button icon="plus" onClick={() => toast({ title: "Thêm nhà cung cấp" })}>
              Thêm nhà cung cấp
            </Button>
          ),
        },
        { id: "quotes", label: "Báo giá", icon: "fileText", meta: 7 },
      ],
    },
    {
      // a source inbox shows its brand: `leading` takes a Logo in place of the icon
      label: "Nguồn",
      items: [
        { id: "facebook", label: "Facebook", leading: <Logo name="facebook" size="sm" />, meta: 3 },
        { id: "zalo", label: "Zalo OA", leading: <Logo name="zalo" size="sm" />, meta: 5 },
      ],
    },
  ];
  const current = sections.flatMap((s) => s.items).find((i) => i.id === active);
  return (
    <Page
      layout="two-column"
      subNav={<SubNav sections={sections} activeId={active} onSelect={setActive} label="Thư mục hộp thư" />}
      // the area, not the active item: on a phone the title heads the list screen, the back row names the item
      title="Hộp thư"
      actions={
        <Button variant="inverse" icon="plus" onClick={() => toast({ title: "Soạn thư mới" })}>
          Soạn thư
        </Button>
      }
    >
      {/* no heading here: the panel's title row already names the item */}
      <Card>
        <p className="text-ui text-body">Đang xem mục: {current?.label}.</p>
      </Card>
    </Page>
  );
}

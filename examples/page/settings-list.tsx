"use client";

import { useState } from "react";
import { AppShell, Card, Field, Input, Page, PageSection, SubNav, toast, type SubNavSection } from "@semi/ui";

/**
 * Settings: a `SubNav` page. On a phone its list screen looks like the list of iOS Settings: the account
 * card (`header.account`), one rounded group per section, each item's plain icon, `meta` as the
 * value and a chevron. Nothing is selected there; a tap opens the item's screen.
 */
export default function PageSettingsList() {
  const [active, setActive] = useState("general");
  const sections: SubNavSection[] = [
    {
      items: [
        { id: "general", label: "Chung", icon: "settings" },
        { id: "notifications", label: "Thông báo", icon: "bell", meta: "Bật" },
        { id: "security", label: "Bảo mật", icon: "shield" },
      ],
    },
    {
      items: [
        { id: "payments", label: "Thanh toán", icon: "bag", meta: "2 thẻ" },
        { id: "shipping", label: "Vận chuyển", icon: "send" },
        { id: "team", label: "Thành viên", icon: "user", meta: 5 },
      ],
    },
  ];
  const current = sections.flatMap((s) => s.items).find((i) => i.id === active);
  return (
    <AppShell
      productName="Sales Hub"
      logoIcon="bag"
      activeId="settings"
      mobileNav="tabs"
      sections={[
        {
          items: [
            { id: "home", label: "Tổng quan", icon: "home", href: "/demo/settings-list/" },
            { id: "settings", label: "Cài đặt", icon: "settings", href: "/demo/settings-list/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị · hoang@cuahang.vn", items: [{ label: "Đăng xuất", icon: "close", onSelect: () => toast.info("Đăng xuất") }] } }}
    >
      <Page layout="two-column" title="Cài đặt" subNav={<SubNav sections={sections} activeId={active} onSelect={setActive} label="Mục cài đặt" />}>
        <PageSection title={current?.label}>
          <Card>
            <Field label="Tên cửa hàng">
              <Input defaultValue="Tiệm Lá Xanh" />
            </Field>
          </Card>
        </PageSection>
      </Page>
    </AppShell>
  );
}

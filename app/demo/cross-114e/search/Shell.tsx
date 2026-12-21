"use client";

import { AppShell } from "../../../../src";

/** A settings area with a signed-in user: what the title row has to live beside (round 114e, C-188). */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      productName="Cross"
      mobileNav="tabs"
      activeId="settings"
      settingsId="settings"
      header={{ account: { name: "Nguyễn Thị Phương Thảo", detail: "phuongthao@cuahang.vn", onSignOut: () => {} } }}
      sections={[{ items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/demo/cross-114e/search/" }] }]}
    >
      {children}
    </AppShell>
  );
}

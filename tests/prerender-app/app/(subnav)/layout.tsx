"use client";

import { AppShell } from "../../../../src/AppShell";
import "./subnav.css";

// Phone screens of a two-column page (C-102) under the bottom tab bar: the Settings tab opens the SubNav's list.
export default function SubNavLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      productName="Screens"
      mobileNav="tabs"
      activeId="settings"
      sections={[
        {
          items: [
            { id: "home", label: "Trang chủ", icon: "grid", href: "/layouts/two-column" },
            { id: "settings", label: "Cài đặt", icon: "settings", href: "/subnav-settings" },
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}

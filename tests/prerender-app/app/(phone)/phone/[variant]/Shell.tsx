"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "../../../../../../src/AppShell";
import { Button } from "../../../../../../src/Button";

/** A header action with state of its own: it must survive moving between the header and the page. */
function Assistant() {
  const [n, setN] = useState(0);
  return <Button variant="ghost" iconOnly icon="sparkles" aria-label={`Trợ lý ${n}`} onClick={() => setN((v) => v + 1)} />;
}

function OwnAccount() {
  const [n, setN] = useState(0);
  return <Button variant="secondary" onClick={() => setN((v) => v + 1)}>{`Tài khoản riêng ${n}`}</Button>;
}

export function Shell({ variant, children }: { variant: string; children: React.ReactNode }) {
  const [lang, setLang] = useState("vi");
  const base = `/phone/${variant}`;
  const [, , , section = "", record] = usePathname().replace(/\/$/, "").split("/");
  const activeId = section || "home";
  return (
    <AppShell
      productName="Phone"
      mobileNav="tabs"
      homeId={variant === "slot" ? false : undefined}
      settingsId={variant === "flat" ? "report" : undefined}
      // the rest goes behind the bar's "Menu" tab
      mobileTabIds={variant === "flat" ? ["home", "orders", "report"] : undefined}
      activeId={record ? section : activeId}
      header={{
        actions: (
          <>
            <Button variant="ghost" iconOnly icon="search" aria-label="Tìm kiếm" />
            <Assistant />
          </>
        ),
        account:
          variant === "slot" ? (
            <OwnAccount />
          ) : {
            name: "Lan Anh",
            detail: "lan@semi.vn",
            // the first is a Settings screen: the account row on Settings leaves it out, the list under it has it
            items: [
              { label: "Hồ sơ của tôi", href: `${base}/settings?sub=profile` },
              { label: "Trợ giúp", href: `${base}/report` },
            ],
            onSignOut: () => {},
            preferences: [{ label: "Ngôn ngữ", value: lang, onChange: setLang, options: [{ value: "vi", label: "Tiếng Việt" }, { value: "en", label: "English" }] }],
          },
      }}
      sections={[
        {
          label: "Bán hàng",
          items: [
            { id: "home", label: "Trang chủ", icon: "grid", href: base },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: `${base}/orders` },
            { id: "report", label: "Báo cáo", icon: "chart", href: `${base}/report` },
            { id: "inbox", label: "Hộp thư", icon: "inbox", href: `${base}/inbox` },
            ...(variant === "bare" ? [] : [{ id: "settings", label: "Cài đặt", icon: "settings" as const, href: `${base}/settings` }]),
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}

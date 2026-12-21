"use client";

// The account area in AppShell's header (C-185), for tests/header-account.spec.ts. `?who=long|none`: a long name and detail,
// or no `account`; `?title=long`: a long page title.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppShell, Button, Page, SubNav, TextTabs } from "../../../src";

const BASE = "/demo/header-account";
const LONG_TITLE = "Cài đặt cửa hàng, kho và chi nhánh Thủ Đức, Bình Thạnh";
const PEOPLE = {
  short: { name: "Thu Hà", detail: "Quản trị · thuha@cuahang.vn" },
  long: { name: "Nguyễn Thị Phương Thảo Quỳnh Anh", detail: "Quản lý vận hành khu vực miền Nam · phuongthao@cuahang.vn" },
};

export function Shell({ children }: { children: React.ReactNode }) {
  const page = usePathname().replace(/\/$/, "").split("/").pop() ?? "";
  const [query, setQuery] = useState({ who: "short", title: "" });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setQuery({ who: q.get("who") ?? "short", title: q.get("title") ?? "" });
  }, []);
  const person = query.who === "none" ? undefined : PEOPLE[query.who === "long" ? "long" : "short"];
  const title = query.title === "long" ? LONG_TITLE : page === "orders" ? "Đơn hàng" : page === "team" ? "Nhân viên" : "Cài đặt";
  const actions = (
    <>
      <Button>Xuất dữ liệu</Button>
      <Button variant="primary">Lưu thay đổi</Button>
    </>
  );
  return (
    <AppShell
      productName="Header"
      activeId={page === "orders" ? "orders" : page === "team" ? "team" : "settings"}
      sections={[
        {
          items: [
            { id: "orders", label: "Đơn hàng", icon: "bag", href: `${BASE}/orders/` },
            { id: "settings", label: "Cài đặt", icon: "settings", href: `${BASE}/`, children: [{ id: "team", label: "Nhân viên", href: `${BASE}/team/` }] },
          ],
        },
      ]}
      header={{ account: person && { ...person, onSignOut: () => {} } }}
    >
      {page === "sections" ? (
        <Page
          layout="two-column"
          title={title}
          actions={actions}
          subNav={<SubNav label="Mục cài đặt" sections={[{ items: [{ id: "general", label: "Chung", icon: "settings" }, { id: "team", label: "Thành viên", icon: "user" }] }]} activeId="general" onSelect={() => {}} />}
        >
          <p className="text-ui text-body">Thông tin cửa hàng.</p>
        </Page>
      ) : page === "tabs" ? (
        <Page title={title} actions={actions}>
          <TextTabs label="Mục" items={[{ key: "a", label: "Thông tin" }, { key: "b", label: "Giao hàng" }]} value="a" onChange={() => {}} />
          <p className="text-ui text-body">Thông tin cửa hàng.</p>
        </Page>
      ) : (
        <Page title={title} actions={actions}>
          <p className="text-ui text-body">Thông tin cửa hàng.</p>
        </Page>
      )}
      {children}
    </AppShell>
  );
}

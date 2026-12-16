"use client";

import { useState } from "react";
import { AppShell, Button, Item, ItemGroup, Page, SearchPill, StickyContextBar, SubNav } from "../../../../src";

const STAFF = ["Trần Minh", "Nguyễn Thu Hà", "Lê Quang Huy", "Phạm Ngọc Lan", "Võ Thanh Tùng", "Đặng Mỹ Linh"];
const ROLES = ["Quản lý cửa hàng", "Thu ngân", "Nhân viên kho", "Giao hàng", "Chăm sóc khách hàng"];

/** A sub view's searchable list: the query is the sub view's own, so it goes with it. */
function Records({ label, rows }: { label: string; rows: string[] }) {
  const [query, setQuery] = useState("");
  const found = rows.filter((r) => r.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <StickyContextBar label={label}>
        <SearchPill value={query} onChange={setQuery} label={label} />
      </StickyContextBar>
      <ItemGroup label={label.replace("Tìm ", "Danh sách ")}>
        {found.map((r) => (
          <Item key={r} title={r} />
        ))}
      </ItemGroup>
      {!found.length && <p className="text-ui text-muted">Không có kết quả</p>}
    </>
  );
}

/** Round 114e (C-188): in a settings area, a sub view's list search is on its panel's title row, beside its actions. */
export default function SubViewSearchDemo() {
  const [active, setActive] = useState("staff");
  return (
    <AppShell
      productName="Cross"
      mobileNav="tabs"
      activeId="settings"
      settingsId="settings"
      header={{ account: { name: "Nguyễn Thị Phương Thảo", detail: "phuongthao@cuahang.vn", onSignOut: () => {} } }}
      sections={[{ items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/demo/cross-114e/search/" }] }]}
    >
      <Page
        layout="two-column"
        title="Cài đặt"
        subNav={
          <SubNav
            label="Mục cài đặt"
            activeId={active}
            onSelect={setActive}
            sections={[
              {
                items: [
                  { id: "profile", label: "Hồ sơ", icon: "user" },
                  { id: "staff", label: "Nhân viên", icon: "users", actions: <Button variant="inverse" icon="plus">Thêm nhân viên</Button> },
                  {
                    id: "roles",
                    label: "Phân quyền nhân viên theo chi nhánh và ca làm việc",
                    icon: "shield",
                    actions: <Button variant="inverse" icon="plus">Thêm vai trò mới cho chi nhánh</Button>,
                  },
                ],
              },
            ]}
          />
        }
      >
        {active === "staff" ? (
          <Records key="staff" label="Tìm nhân viên" rows={STAFF} />
        ) : active === "roles" ? (
          <Records key="roles" label="Tìm vai trò" rows={ROLES} />
        ) : (
          <div className="rounded-card bg-card p-4 text-ui text-body">Tên, ảnh và số điện thoại của bạn.</div>
        )}
      </Page>
    </AppShell>
  );
}

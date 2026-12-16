"use client";

import { useState } from "react";
import { Button } from "../../../../../../../src/Button";
import { CustomSelect } from "../../../../../../../src/CustomSelect";
import { Item, ItemGroup } from "../../../../../../../src/Item";
import { Menu } from "../../../../../../../src/Overlay";
import { Page, PageSection, SubNav, useSubScreen } from "../../../../../../../src/Page";
import { Switch } from "../../../../../../../src/Choice";

const MEMBERS = [
  { email: "linh@gommoc.example.com", name: "Vũ Khánh Linh" },
  { email: "tung@gommoc.example.com", name: "Đặng Thanh Tùng" },
];

/** Inside the Page: which phone screen shows. */
function Screen() {
  return <p data-testid="screen" className="text-ui text-muted">{useSubScreen() ?? "both"}</p>;
}

export default function Settings() {
  const [active, setActive] = useState("profile");
  return (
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
                { id: "security", label: "Bảo mật", icon: "shield" },
                { id: "source", label: "Nguồn", leading: <span className="block size-6 rounded-full bg-tint" /> },
                // the item's own action: no `section ===` test, no useSubScreen() in the page
                { id: "team", label: "Nhân viên", icon: "users", actions: <Button variant="inverse" icon="plus">Mời người</Button> },
              ],
            },
          ]}
        />
      }
    >
      <Screen />
      {active === "team" && (
        <ItemGroup label="Nhân viên">
          {MEMBERS.map((m) => (
            <Item
              key={m.email}
              media={<span className="block size-8 rounded-full bg-tint shrink-0" />}
              title={m.name}
              description={m.email}
              actions={
                <>
                  <CustomSelect aria-label={`Vai trò của ${m.name}`} value="staff" onChange={() => {}} options={[{ value: "staff", label: "Bán hàng" }]} />
                  <Menu label={`Thao tác với ${m.name}`} items={[{ label: "Gỡ", onSelect: () => {} }]} />
                </>
              }
            />
          ))}
          <Item icon="bell" title="Báo cho tôi khi có đơn mới" actions={<Switch checked onChange={() => {}} aria-label="Đơn mới" />} />
        </ItemGroup>
      )}
      {/* the item's name is the Page's (panel title row, the phone's ‹ row): a section only titles a part of the content */}
      <PageSection title={active === "team" ? "Quyền" : undefined}>
        <p className="text-ui text-body">Nội dung</p>
        {/* the app changes the item itself */}
        <button type="button" onClick={() => setActive("source")} className="text-ui text-strong">Sang Nguồn</button>
      </PageSection>
      {/* enough to scroll the title away */}
      <div aria-hidden className="h-[900px]" />
    </Page>
  );
}

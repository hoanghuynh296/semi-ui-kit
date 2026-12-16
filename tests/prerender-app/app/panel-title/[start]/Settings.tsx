"use client";

// Round 114e (C-183, C-184, C-186), tests/panel-title.spec.ts: a two-column settings page whose items cover one content
// panel (with and without actions, long names), a wide one, and every kind of split content.
import { useState } from "react";
import { AppShell } from "../../../../../src/AppShell";
import { Button } from "../../../../../src/Button";
import { Item } from "../../../../../src/Item";
import { ListReaderLayout } from "../../../../../src/ListReader";
import { Page, SubNav } from "../../../../../src/Page";
import { ResizablePanels } from "../../../../../src/Resizable";
import { WorkspaceLayout } from "../../../../../src/WorkspaceLayout";

export function Settings({ start }: { start: string }) {
  const [active, setActive] = useState(start);
  return (
    <AppShell
      productName="Panels"
      mobileNav="tabs"
      activeId="settings"
      header={{ account: { name: "Lan Anh", detail: "lan@semi.vn", onSignOut: () => {} } }}
      sections={[{ items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/panel-title/profile" }] }]}
    >
      <Page
        layout="two-column"
        title="Cài đặt"
        split={active === "board"}
        actions={<Button variant="secondary">Xem cửa hàng</Button>}
        subNav={
          <SubNav
            label="Mục cài đặt"
            activeId={active}
            onSelect={setActive}
            sections={[
              {
                items: [
                  { id: "profile", label: "Hồ sơ", icon: "user" },
                  { id: "team", label: "Nhân viên", icon: "users", actions: <Button variant="inverse" icon="plus">Thêm nhân viên</Button> },
                  {
                    id: "long",
                    label: "Phân quyền nhân viên theo chi nhánh và ca làm việc của cửa hàng",
                    icon: "shield",
                    actions: (
                      <>
                        <Button variant="secondary" icon="fileText">Xuất danh sách phân quyền hiện tại</Button>
                        <Button variant="inverse" icon="plus">Thêm vai trò mới cho chi nhánh</Button>
                      </>
                    ),
                  },
                  { id: "stock", label: "Kho hàng", icon: "bag", wide: true, actions: <Button icon="plus">Nhập hàng</Button> },
                  { id: "mail", label: "Thư mẫu", icon: "inbox", actions: <Button icon="plus">Soạn mẫu</Button> },
                  { id: "panes", label: "So sánh", icon: "grid", actions: <Button icon="plus">Thêm cột</Button> },
                  { id: "tool", label: "Công cụ", icon: "zap", actions: <Button icon="plus">Thêm mẫu</Button> },
                  { id: "board", label: "Bảng điều phối", icon: "chart", actions: <Button icon="plus">Thêm thẻ</Button> },
                ],
              },
            ]}
          />
        }
      >
        {active === "mail" ? (
          <ListReaderLayout open={false} onClose={() => {}} listLabel="Thư mẫu" list={<Item title="Xác nhận đơn" />} reader={null} />
        ) : active === "panes" ? (
          <ResizablePanels>
            <p className="p-4">Trái</p>
            <p className="p-4">Phải</p>
          </ResizablePanels>
        ) : active === "tool" ? (
          <WorkspaceLayout panel={<p>Điều khiển</p>} result={<p>Kết quả</p>} />
        ) : (
          <div data-testid="content" className="rounded-card bg-card p-4 text-ui text-body">
            Nội dung: {active}
          </div>
        )}
      </Page>
    </AppShell>
  );
}

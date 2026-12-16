"use client";

// Round 114e (C-183, C-184, C-186), tests/panel-title.spec.ts: a two-column settings page whose items cover one content
// panel (with and without actions, long names), a wide one, lists with a search, and every kind of split content.
// `?who=long`: a long account name and detail; `?head=middle|banner`: the header's centre is taken; `?head=toolbar`: the
// page gives a search of its own (C-188: it stays in the header).
import { useEffect, useState } from "react";
import { AppShell } from "../../../../../src/AppShell";
import { Button } from "../../../../../src/Button";
import { Item } from "../../../../../src/Item";
import { ListReaderLayout } from "../../../../../src/ListReader";
import { Page, SubNav } from "../../../../../src/Page";
import { ResizablePanels } from "../../../../../src/Resizable";
import { SearchPill, StickyContextBar } from "../../../../../src/SearchPill";
import { WorkspaceLayout } from "../../../../../src/WorkspaceLayout";

/** A sub view's own list: its search and its query go with it. */
function Records({ label, row }: { label: string; row: string }) {
  const [query, setQuery] = useState("");
  return (
    <>
      <StickyContextBar label={label}>
        <SearchPill value={query} onChange={setQuery} label={label} />
      </StickyContextBar>
      <Item title={row} />
    </>
  );
}

export function Settings({ start }: { start: string }) {
  const [active, setActive] = useState(start);
  const [query, setQuery] = useState("");
  const [extra, setExtra] = useState({ who: "", head: "" });
  // one search kept mounted across "Nhà cung cấp" and "Đại lý" (C-188)
  const shared = active === "suppliers" || active === "dealers";
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setExtra({ who: q.get("who") ?? "", head: q.get("head") ?? "" });
  }, []);
  const person = extra.who === "long"
    ? { name: "Nguyễn Thị Phương Thảo Quỳnh Anh", detail: "Quản lý vận hành khu vực miền Nam · phuongthao@cuahang.vn" }
    : { name: "Lan Anh", detail: "lan@semi.vn" };
  return (
    <AppShell
      productName="Panels"
      mobileNav="tabs"
      activeId="settings"
      header={{
        account: { ...person, onSignOut: () => {} },
        middle: extra.head ? <p data-testid="middle" className="truncate text-ui text-body">Chi nhánh Thủ Đức đang mở</p> : undefined,
        banner: extra.head === "banner" ? { id: "panel-title", text: "Cửa hàng đóng ngày 01/01", cta: { label: "Xem lịch", onClick: () => {} } } : undefined,
      }}
      sections={[{ items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/panel-title/profile" }] }]}
    >
      <Page
        layout="two-column"
        title="Cài đặt"
        split={active === "board"}
        actions={<Button variant="secondary">Xem cửa hàng</Button>}
        toolbar={
          extra.head === "toolbar" ? (
            <StickyContextBar label="Tìm trong cài đặt">
              <SearchPill value={query} onChange={setQuery} label="Tìm trong cài đặt" />
            </StickyContextBar>
          ) : undefined
        }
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
                  { id: "list", label: "Khách hàng", icon: "user", actions: <Button icon="plus">Thêm khách</Button> },
                  { id: "suppliers", label: "Nhà cung cấp", icon: "box" },
                  { id: "dealers", label: "Đại lý", icon: "users" },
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
        {active === "list" ? (
          <Records key="list" label="Tìm khách hàng" row="Trần Minh" />
        ) : active === "long" ? (
          <Records key="long" label="Tìm vai trò" row="Quản lý cửa hàng" />
        ) : shared ? (
          <Records label={active === "dealers" ? "Tìm đại lý" : "Tìm nhà cung cấp"} row={active} />
        ) : active === "mail" ? (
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

"use client";

import { useState } from "react";
import { AppShell, Button, EmptyState, Item, ListReaderLayout, Page, ReaderHeader, SubNav, Textarea, toast, type SubNavSection } from "@semi/ui";

const THREADS = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i}, xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  paragraphs: Array.from(
    { length: 9 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng.`,
  ),
}));

const SECTIONS: SubNavSection[] = [
  {
    label: "Thư mục",
    items: [
      { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: THREADS.length },
      { id: "sent", label: "Đã gửi", icon: "send" },
      { id: "archive", label: "Lưu trữ", icon: "folder" },
    ],
  },
];

/** A long mail gets the room: hideList hides the list (Alt / ⌥ + \), the SubNav collapses to a rail by itself (Alt / ⌥ + [). */
export default function ListReaderHidePanes() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [folder, setFolder] = useState("inbox");
  const active = THREADS.find((t) => t.id === openId) ?? null;

  return (
    <AppShell
      page="fixed"
      productName="Sales Hub"
      logoIcon="mail"
      activeId="inbox"
      sections={[
        {
          items: [
            { id: "inbox", label: "Hộp thư", icon: "mail", href: "/demo/list-reader/" },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: "/demo/list-reader/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page
        layout="two-column"
        fixed
        subNav={<SubNav sections={SECTIONS} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
        title="Hộp thư của bộ phận thu mua"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast.info("Soạn thư mới")}>
            Soạn thư
          </Button>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          onClose={() => setOpenId(null)}
          hideList
          empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={THREADS.map((item) => (
            <Item
              key={item.id}
              title={item.subject}
              description={item.from}
              selected={active?.id === item.id}
              onClick={() => setOpenId(item.id)}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  title={active.subject}
                  meta={active.from}
                  moreActions={[
                    { label: "Lưu trữ", icon: "folder", onSelect: () => toast.info("Đã lưu trữ") },
                    { label: "Đóng thư", icon: "close", onSelect: () => setOpenId(null) },
                  ]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => toast.info("Mở form soạn thư") }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3 max-w-3xl">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                  <Textarea aria-label="Trả lời nhanh" rows={2} />
                </div>
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}

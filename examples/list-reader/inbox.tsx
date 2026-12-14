"use client";

import { useState } from "react";
import { Attachment, EmptyState, Field, FormActions, Input, Item, ItemGroup, ListReaderLayout, Modal, MultiCombobox, ReaderHeader, Textarea, toast, useDetailParam } from "@semi/ui";

type Mail = { id: string; subject: string; from: string; address: string; time: string; preview: string; paragraphs: string[]; files?: { name: string; size: number; href: string }[] };
type Draft = { heading: string; to: string[]; subject: string; body: string };

const ME = "mua.hang@lamson.vn";
const SENDERS = [
  ["Gia vị Tây Nguyên", "banhang@taynguyen.vn"],
  ["HTX Chư Sê", "lienhe@chuse.vn"],
  ["Hương Quế Yên Bái", "sales@huongque.vn"],
  ["Nông sản Đắk Lắk", "kho@daklak.vn"],
];
// Your files' URLs
const PRICES = "data:text/csv;charset=utf-8,sku,price%0AGM-01,120000";

const MAILS: Mail[] = Array.from({ length: 12 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i} — xác nhận quy cách đóng gói`,
  from: SENDERS[i % 4][0],
  address: SENDERS[i % 4][1],
  time: `${9 + (i % 9)}:${String((i * 13) % 60).padStart(2, "0")}`,
  preview: "Gửi anh chị bảng giá cập nhật theo lô 10 tấn và chứng từ kiểm định mới nhất.",
  paragraphs: Array.from(
    { length: 8 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng và chuẩn bị hồ sơ xuất xưởng.`,
  ),
  files: i === 0 ? [{ name: "bao-gia-quy-4.csv", size: 2_150, href: PRICES }] : undefined,
}));

/** Email is not a chat: it is read from the top (sender, recipients, time, attachments), the reply is in the header and
 *  opens the composer form, and a send can be undone. A chat is `MessageThread` (doc message-thread). */
export default function ListReaderInboxExample() {
  const detail = useDetailParam("mail");
  const [gone, setGone] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const mails = MAILS.filter((m) => !gone.includes(m.id));
  // only what the person picked (?mail=): a preselected first item would open a phone straight on the reader
  const active = mails.find((m) => m.id === detail.openId) ?? null;

  const compose = (heading: string, to: string[], prefix: string) => active && setDraft({ heading, to, subject: `${prefix}: ${active.subject}`, body: "" });
  // a sent mail cannot be recalled: the send is held while "Hoàn tác" shows, and undo brings the form back
  const send = () => {
    const mail = draft;
    setDraft(null);
    toast.undo("Đã gửi thư", () => setDraft(mail), { onCommit: () => {} /* send `mail` here */ });
  };
  const discard = () => {
    const kept = draft;
    setDraft(null);
    if (kept?.body) toast.undo("Đã bỏ thư nháp", () => setDraft(kept));
  };
  const remove = (done: string, id: string) => {
    setGone((g) => [...g, id]);
    detail.close();
    toast.undo(done, () => setGone((g) => g.filter((x) => x !== id)));
  };

  return (
    <div className="h-[440px] flex flex-col min-h-0">
      <ListReaderLayout
        open={active !== null}
        openKey={active?.id}
        recordTitle={active?.subject}
        onClose={detail.close}
        empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
        listLabel="Danh sách thư"
        readerLabel="Nội dung thư"
        list={mails.map((item) => (
          <Item
            key={item.id}
            title={item.subject}
            description={`${item.from} · ${item.preview}`}
            meta={item.time}
            selected={active?.id === item.id}
            onClick={() => detail.open(item.id)}
          />
        ))}
        reader={
          active && (
            <>
              <ReaderHeader
                title={active.subject}
                meta={`${active.from} · ${active.time}`}
                moreActions={[
                  { label: "Chuyển tiếp", icon: "send", onSelect: () => compose("Chuyển tiếp", [], "Fwd") },
                  { label: "Lưu trữ", icon: "folder", onSelect: () => remove("Đã lưu trữ thư", active.id) },
                  { label: "Xoá thư", icon: "trash", danger: true, onSelect: () => remove("Đã xoá thư", active.id) },
                ]}
                action={{ label: "Trả lời", icon: "reply", onClick: () => compose("Trả lời", [active.address], "Re") }}
              />
              <div className="p-4 sm:p-5 flex flex-col gap-3">
                <div className="text-chrome text-muted wrap-anywhere">
                  <p>Từ: {active.address}</p>
                  <p>Đến: {ME}</p>
                </div>
                {active.paragraphs.map((text, idx) => (
                  <p key={idx} className="text-ui text-body">
                    {text}
                  </p>
                ))}
                {active.files && (
                  <ItemGroup label="Tệp đính kèm">
                    {active.files.map((file) => (
                      <Attachment key={file.name} {...file} />
                    ))}
                  </ItemGroup>
                )}
              </div>
            </>
          )
        }
      />
      <Modal
        open={draft !== null}
        onClose={discard}
        title={draft?.heading ?? ""}
        closeOnBackdrop={false}
        footer={<FormActions placement="modal" submitLabel="Gửi" disabled={!draft?.to.length} onCancel={discard} onSubmit={send} />}
      >
        {draft && (
          <>
            <Field label="Đến" required>
              <MultiCombobox freeEntry value={draft.to} onChange={(to) => setDraft({ ...draft, to })} options={SENDERS.map(([label, value]) => ({ value, label }))} />
            </Field>
            <Field label="Tiêu đề">
              <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            </Field>
            <Field label="Nội dung">
              <Textarea rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </Field>
          </>
        )}
      </Modal>
    </div>
  );
}

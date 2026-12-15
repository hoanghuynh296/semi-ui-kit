"use client";

// Back closes whatever blocks the page and every Back shows a change (tests/back-overlays.spec.ts, phone width).
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "../../../../../../../src/Button";
import { AIChat } from "../../../../../../../src/Chat";
import { confirmDialog, confirmDelete, ConfirmHost } from "../../../../../../../src/confirmDialog";
import { DetailOverlay, useDetailParam } from "../../../../../../../src/DetailOverlay";
import { Drawer } from "../../../../../../../src/Drawer";
import { Input } from "../../../../../../../src/Field";
import { FilterSheet } from "../../../../../../../src/FilterSheet";
import { Modal } from "../../../../../../../src/Modal";
import { Menu } from "../../../../../../../src/Overlay";
import { Page, SubNav } from "../../../../../../../src/Page";
import { useUnsavedGuard } from "../../../../../../../src/useUnsavedGuard";

const OTHER = "/phone/data/report";
const ITEMS = [
  { id: "over", label: "Lớp phủ" },
  { id: "form", label: "Hồ sơ" },
  { id: "quick", label: "Mời" },
];

type Open = null | "modal" | "sheet" | "filters" | "chat" | "new";

function Overlays() {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState("chưa");
  const [status, setStatus] = useState<string[]>([]);
  const record = useDetailParam();
  const close = () => setOpen(null);
  // the × of a form with a draft asks first
  const closeForm = () => {
    if (!draft) return close();
    void confirmDialog({ title: "Bỏ nháp?", confirmLabel: "Bỏ", cancelLabel: "Giữ" }).then((ok) => {
      if (!ok) return;
      setDraft("");
      close();
    });
  };
  const goOther = () => router.push(OTHER);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={() => setOpen("modal")}>Mở hộp</Button>
      <Button onClick={() => setOpen("sheet")}>Mở sheet</Button>
      <Button onClick={() => setOpen("filters")}>Mở lọc</Button>
      <Button onClick={() => setOpen("chat")}>Mở chat</Button>
      <Button onClick={() => void confirmDelete({ name: "mục" }).then((ok) => setLog(ok ? "đã xoá" : "giữ lại"))}>Xoá mục</Button>
      <Button onClick={() => void confirmDelete({ name: "mục" }).then((ok) => ok && goOther())}>Xoá rồi đi</Button>
      <Button onClick={() => record.open("7")}>Mở bản ghi</Button>
      <Menu
        trigger={<Button>Thêm</Button>}
        items={[
          { label: "Sang báo cáo", onSelect: goOther },
          { label: "Mở hộp từ menu", onSelect: () => setOpen("modal") },
          { label: "Mở bản ghi từ menu", onSelect: () => record.open("8") },
        ]}
      />
      <p data-log="">{log}</p>

      <Modal open={open === "modal"} onClose={closeForm} title="Hộp thư mới" busy={busy}>
        <Input aria-label="Nội dung" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button onClick={() => (setBusy(true), setTimeout(() => setBusy(false), 2500))}>Gửi</Button>
        <Link href={OTHER} onClick={close} className="block text-ui text-strong">Đóng và sang báo cáo</Link>
        <Link href={OTHER} className="block text-ui text-strong">Sang báo cáo, không đóng</Link>
        <a href={`${OTHER}?full=1`} onClick={close} className="block text-ui text-strong">Tải trang khác</a>
        <Button onClick={() => (close(), goOther())}>Đóng rồi đẩy</Button>
      </Modal>

      <Drawer open={open === "sheet"} onClose={close} title="Bảng dưới" side="bottom">
        <Link href={OTHER} onClick={close} className="block text-ui text-strong">Liên kết trong sheet</Link>
        <Button onClick={() => (close(), goOther())}>Đẩy từ sheet</Button>
      </Drawer>

      <FilterSheet
        open={open === "filters"}
        onClose={close}
        filters={[{ key: "status", label: "Trạng thái", kind: "multi", options: [{ value: "new", label: "Mới" }, { value: "done", label: "Xong rồi" }], selected: status }]}
        onChange={(_, selected) => setStatus(selected)}
        onClear={() => setStatus([])}
      />

      <AIChat title="Trợ lý" shown={open === "chat"} onClose={close} messages={[]} busy={false} onSend={() => {}} />

      <DetailOverlay open={record.openId !== null} onClose={record.close} title={`Bản ghi ${record.openId}`}>
        <Button onClick={() => setOpen("new")}>Sửa</Button>
        <Button onClick={() => (setOpen("new"), setDraft("x"))}>Sửa nháp</Button>
      </DetailOverlay>

      <Modal
        open={open === "new"}
        onClose={closeForm}
        title="Sửa bản ghi"
        footer={<Button onClick={() => (close(), record.close())}>Xong cả hai</Button>}
      >
        <p>Nội dung</p>
      </Modal>
    </div>
  );
}

function ProfileForm() {
  const router = useRouter();
  const [saved, setSaved] = useState("Hoài An");
  const [name, setName] = useState("Hoài An");
  useUnsavedGuard(name !== saved);
  return (
    <form
      className="flex max-w-xs flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(name);
      }}
    >
      <Input aria-label="Họ tên" value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit">Lưu</Button>
      <Button onClick={() => setName(saved)}>Huỷ</Button>
      {/* an app that navigates in the same handler as its save */}
      <Button onClick={() => (setSaved(name), router.push(OTHER))}>Lưu rồi đi</Button>
    </form>
  );
}

/** A one-field quick input: losing it costs nothing, so it has no guard and never asks (§9b). */
function QuickInvite() {
  const [email, setEmail] = useState("");
  return <Input aria-label="Email mời" value={email} onChange={(e) => setEmail(e.target.value)} />;
}

function Back() {
  const [section, setSection] = useState("over");
  return (
    <Page layout="two-column" title="Back" subNav={<SubNav label="Mục" sections={[{ items: ITEMS }]} activeId={section} onSelect={setSection} />}>
      {section === "form" ? <ProfileForm /> : section === "quick" ? <QuickInvite /> : <Overlays />}
    </Page>
  );
}

export default function BackPage() {
  return (
    <Suspense>
      <Back />
      <ConfirmHost />
    </Suspense>
  );
}

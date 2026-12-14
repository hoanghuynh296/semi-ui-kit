"use client";

import { useState } from "react";
import { Button } from "../../../../../../src/Button";
import { Input } from "../../../../../../src/Field";
import { Modal } from "../../../../../../src/Modal";
import { Page } from "../../../../../../src/Page";
import { toast } from "../../../../../../src/Toast";

export default function Home() {
  const [open, setOpen] = useState(false);
  return (
    <Page title="Tổng quan" actions={<Button variant="inverse" icon="plus">Ghi phiếu</Button>}>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen(true)}>Mở cửa sổ</Button>
        <Button onClick={() => toast.info("Đã lưu thay đổi")}>Báo</Button>
      </div>
      <Input aria-label="Ghi chú" />
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i} className="text-ui text-body">Dòng {i + 1}</p>
      ))}
      <Button className="self-end">Cuối trang</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Cửa sổ">
        <p className="text-ui text-body">Nội dung</p>
      </Modal>
    </Page>
  );
}

"use client";

// A window without `matchMedia` (jsdom, an app's jest / vitest): importing @semi/ui and drawing Modal, a dismissed
// Toast, PageTitle and Page must not throw (tests/no-matchmedia.spec.ts deletes `matchMedia` before the page loads).
import React, { useState } from "react";
import { Button, Modal, Page, PageTitle, toast } from "@semi/ui";

export default function NoMatchMedia() {
  const [open, setOpen] = useState(false);
  return (
    <Page>
      <PageTitle title="Không có matchMedia" />
      <Button onClick={() => setOpen(true)}>Mở hộp thoại</Button>
      <Button onClick={() => toast({ title: "Đã lưu", duration: 0 })}>Báo</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Hộp thoại">
        <p>Nội dung</p>
      </Modal>
    </Page>
  );
}

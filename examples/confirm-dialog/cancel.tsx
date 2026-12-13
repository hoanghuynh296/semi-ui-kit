"use client";

import { Button, confirmDialog, toast } from "@semi/ui";

// Cancelling a thing is not deleting it: the record stays, so never confirmDelete ("Xoá …?"). The title and the red
// button name the verb ("Huỷ đơn"), the other button says what is kept, never a second "Huỷ".
export default function ConfirmCancelExample() {
  const cancel = async () => {
    const ok = await confirmDialog({
      title: "Huỷ đơn DH-1042?",
      message: "Khách được báo đơn đã huỷ.",
      confirmLabel: "Huỷ đơn",
      cancelLabel: "Giữ đơn",
      tone: "danger",
    });
    if (ok) toast.undo("Đã huỷ đơn DH-1042", () => toast.success("Đã khôi phục đơn"));
  };
  return (
    <Button variant="danger-subtle" icon="close" onClick={cancel}>
      Huỷ đơn
    </Button>
  );
}

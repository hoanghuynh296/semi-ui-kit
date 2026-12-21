"use client";

import { useState } from "react";
import { Button, Field, FormActions, Input, Modal, Textarea, toast } from "@semi/ui";

const EMPTY = { to: "", body: "" };

// A compose form. From md: the footer. On a phone, from the same props: × at the left, ⋯ (save draft, discard) left of
// Send at the top right, and no Cancel.
export default function FormActionsCompose() {
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState(EMPTY);
  const close = () => setOpen(false);
  // takes the mail off the screen, with a way back
  const drop = (done: string, onCommit?: () => void) => {
    const kept = mail;
    close();
    setMail(EMPTY);
    toast.undo(done, () => (setMail(kept), setOpen(true)), { onCommit });
  };
  return (
    <>
      <Button icon="edit" onClick={() => setOpen(true)}>
        Soạn thư
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Thư mới"
        closeOnBackdrop={false}
        footer={
          <FormActions
            placement="modal"
            submitLabel="Gửi"
            onCancel={close}
            // toasts for what is not in front of the user: an email leaves the screen and cannot be recalled, so the send
            // is held while "Hoàn tác" shows; a draft is kept out of sight. A chat message shows its own state: no toast.
            onSubmit={() => drop("Đã gửi thư", () => {} /* send here */)}
            moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: () => toast({ title: "Đã lưu nháp" }) }]}
            destructive={
              <Button variant="subtle" icon="trash" onClick={() => drop("Đã bỏ thư nháp")}>
                Bỏ thư
              </Button>
            }
          />
        }
      >
        <Field label="Người nhận" kind="email" required>
          <Input value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} />
        </Field>
        <Field label="Nội dung">
          <Textarea rows={6} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
        </Field>
      </Modal>
    </>
  );
}

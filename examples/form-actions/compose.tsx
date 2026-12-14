"use client";

import { useState } from "react";
import { Button, Field, FormActions, Input, Modal, Textarea, toast } from "@semi/ui";

// A compose form. From md: the footer. On a phone, from the same props: × at the left, ⋯ (save draft, discard) left of
// Send at the top right, and no Cancel.
export default function FormActionsCompose() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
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
            // toasts for what is not in front of the user: an email leaves the screen and cannot be recalled, a draft is
            // kept out of sight. A chat reply shows on its message: no toast.
            onSubmit={() => (close(), toast.success("Đã gửi thư"))}
            moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: () => toast({ title: "Đã lưu nháp" }) }]}
            destructive={
              <Button variant="subtle" icon="trash" onClick={close}>
                Bỏ thư
              </Button>
            }
          />
        }
      >
        <Field label="Người nhận" required>
          <Input type="email" />
        </Field>
        <Field label="Nội dung">
          <Textarea rows={6} />
        </Field>
      </Modal>
    </>
  );
}

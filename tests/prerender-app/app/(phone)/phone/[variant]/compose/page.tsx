"use client";

// A form Modal on a phone (tests/phone-headers.spec.ts): × at the left, Submit at the right, no footer.
import { useState } from "react";
import { Button } from "../../../../../../../src/Button";
import { Input } from "../../../../../../../src/Field";
import { FormActions } from "../../../../../../../src/FormActions";
import { Modal } from "../../../../../../../src/Modal";
import { Page } from "../../../../../../../src/Page";

export default function Compose() {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const add = (what: string) => setLog((now) => [...now, what]);
  const close = () => setOpen(false);
  return (
    <Page title="Soạn">
      <Button className="self-start" onClick={() => setOpen(true)}>
        Soạn thư
      </Button>
      <p data-log="" className="text-ui text-body">{log.join(", ")}</p>
      <Modal
        open={open}
        onClose={close}
        title="Thư mới gửi khách hàng về đơn hàng tuần này"
        footer={
          <FormActions
            placement="modal"
            submitLabel="Gửi"
            onCancel={close}
            onSubmit={() => add("gửi")}
            moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: () => add("nháp") }]}
            destructive={
              <Button variant="subtle" icon="trash" onClick={() => add("bỏ")}>
                Bỏ thư
              </Button>
            }
          />
        }
      >
        <Input aria-label="Tiêu đề" />
      </Modal>
    </Page>
  );
}

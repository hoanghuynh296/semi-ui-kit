"use client";

// A create screen on a phone (tests/phone-headers.spec.ts): Submit in the title row, the rare actions in ⋯.
import { useState } from "react";
import { Button } from "../../../../../../../../src/Button";
import { Input } from "../../../../../../../../src/Field";
import { FormActions } from "../../../../../../../../src/FormActions";
import { Page } from "../../../../../../../../src/Page";

export default function NewOrder() {
  const [log, setLog] = useState<string[]>([]);
  const add = (what: string) => setLog((now) => [...now, what]);
  return (
    <Page title="Tạo đơn">
      <form
        className="flex flex-col gap-stack"
        onSubmit={(e) => {
          e.preventDefault();
          add("gửi");
        }}
      >
        <p data-log="" className="text-ui text-body">{log.join(", ")}</p>
        {Array.from({ length: 16 }, (_, i) => (
          <Input key={i} aria-label={`Ô ${i + 1}`} />
        ))}
        <FormActions
          create
          submitLabel="Tạo đơn"
          onCancel={() => add("huỷ")}
          moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: () => add("nháp") }]}
          destructive={
            <Button variant="subtle" icon="trash" onClick={() => add("bỏ")}>
              Bỏ đơn
            </Button>
          }
        />
      </form>
    </Page>
  );
}

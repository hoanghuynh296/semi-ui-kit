"use client";

import { Suspense, useState } from "react";
import { Button } from "../../../../../../../src/Button";
import { ListReaderLayout, ReaderHeader } from "../../../../../../../src/ListReader";
import { Page } from "../../../../../../../src/Page";

function Inbox() {
  const [open, setOpen] = useState(false);
  return (
    <ListReaderLayout
      open={open}
      onClose={() => setOpen(false)}
      list={<button type="button" onClick={() => setOpen(true)} className="text-ui text-strong">Thư đầu</button>}
      reader={
        <>
          <ReaderHeader title="Cửa hàng Minh An" meta="Đổi lịch giao đơn · 09:12" action={{ label: "Trả lời", icon: "send", onClick: () => {} }} moreActions={[{ label: "Lưu trữ", onSelect: () => {} }]} />
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 30 }, (_, i) => (
              <p key={i} className="text-ui text-body">{i ? `Đoạn ${i + 1}` : "Nội dung thư"}</p>
            ))}
          </div>
        </>
      }
    />
  );
}

export default function InboxPage() {
  return (
    <Page fixed title="Hộp thư" actions={<Button variant="inverse" icon="edit">Soạn</Button>}>
      <Suspense>
        <Inbox />
      </Suspense>
    </Page>
  );
}

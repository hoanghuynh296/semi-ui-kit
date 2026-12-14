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
      reader={<><ReaderHeader title="Thư đầu" /><p className="text-ui text-body">Nội dung thư</p></>}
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

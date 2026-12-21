"use client";

import { useState } from "react";
import { Button } from "../../../../../../../src/Button";
import { ChatPanel } from "../../../../../../../src/Chat";
import { Page } from "../../../../../../../src/Page";

export default function Scoped() {
  const [open, setOpen] = useState(false);
  return (
    <Page title="Kho">
      <Button onClick={() => setOpen(true)}>Hỏi về kho này</Button>
      {open && (
        <ChatPanel title="Hỏi về kho" icon="box" widthKey={null} scope="/float/" onClose={() => setOpen(false)}>
          <p className="p-4 text-ui text-body">Kho trung tâm</p>
        </ChatPanel>
      )}
    </Page>
  );
}

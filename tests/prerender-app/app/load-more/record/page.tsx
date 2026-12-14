"use client";

// A record's detail page: its state beside the title, also once scrolled away.
import { Badge, Page, useRecordCrumb } from "@semi/ui";
import { STATE } from "../data";

export default function RecordPage() {
  useRecordCrumb("DH-1001");
  return (
    <Page title="Đơn DH-1001" state={STATE.wait} largeTitle>
      <Badge tone={STATE.wait.tone}>{STATE.wait.label}</Badge>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="text-ui text-body">Dòng hàng {i + 1}</p>
      ))}
    </Page>
  );
}

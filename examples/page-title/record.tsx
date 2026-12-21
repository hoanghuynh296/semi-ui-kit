"use client";

import { Badge, Button, PageTitle, type RecordState } from "@semi/ui";

// one mapping for the state row in the body and the mark beside the title
const PAID: RecordState = { tone: "emerald", label: "Đã thanh toán" };

export default function PageTitleRecord() {
  return (
    <div>
      <PageTitle title="Đơn DH-1042" state={PAID} actions={<Button variant="inverse" icon="truck">Giao hàng</Button>} />
      <Badge tone={PAID.tone}>{PAID.label}</Badge>
    </div>
  );
}

"use client";

// A ReaderHeader with the record's state.
import { Badge, ReaderHeader } from "@semi/ui";
import { STATE } from "../data";

export default function ThreadPage() {
  return (
    <div className="flex flex-col min-w-0">
      <ReaderHeader title="Yêu cầu đổi địa chỉ giao hàng" state={STATE.done} meta="Lan Anh · 09:12" onBack={() => history.back()} />
      <div className="p-4 flex flex-col gap-3">
        <Badge tone={STATE.done.tone}>{STATE.done.label}</Badge>
        {Array.from({ length: 40 }, (_, i) => (
          <p key={i} className="text-ui text-body">Tin nhắn {i + 1}</p>
        ))}
      </div>
    </div>
  );
}

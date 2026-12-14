"use client";

import { useState } from "react";
import { ChatComposer, type HintTrigger } from "@semi/ui";

const SNIPPETS: HintTrigger[] = [
  {
    char: "/",
    hint: "để chèn câu mẫu",
    items: [
      { value: "/giao", insert: "Đơn được gửi trong hôm nay ạ.", label: "Thời gian giao", icon: "clock" },
      { value: "/doi", insert: "Shop đổi mới miễn phí trong 7 ngày ạ.", label: "Đổi hàng vỡ", icon: "refresh" },
    ],
  },
];

export default function ChatMessagesReply() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  return (
    <div className="max-w-xl rounded-card border border-line bg-panel pt-24">
      <p className="px-card pb-2 text-ui text-muted" role="status">
        {sent ? `Đã gửi: ${sent}` : "Chưa gửi gì."}
      </p>
      <ChatComposer
        value={text}
        onChange={setText}
        onSend={(t) => {
          setSent(t);
          setText("");
        }}
        ariaLabel="Trả lời khách"
        placeholder="Viết trả lời, / chèn mẫu"
        triggers={SNIPPETS}
        emptyAction={{ icon: "sparkles", label: "Soạn giúp", onClick: () => setText("Chào bạn, shop đã nhận được tin ạ.") }}
      />
    </div>
  );
}

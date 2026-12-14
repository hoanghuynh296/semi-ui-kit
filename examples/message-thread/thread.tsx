"use client";

import { useState } from "react";
import { ChatComposer, MessageThread, ThreadMessage, type MessageStatus } from "@semi/ui";

type Message = { id: number; own: boolean; text: string; time: string; status?: MessageStatus };
const HISTORY: Message[] = [
  ...Array.from({ length: 8 }, (_, i) => ({ id: i, own: i % 2 === 1, time: `08:1${i}`, text: i % 2 ? `Dạ shop đã ghi lại, mục ${i} ạ.` : `Mình hỏi thêm về đơn, mục ${i + 1}.` })),
  { id: 8, own: false, time: "08:20", text: "Mã vận đơn mình nhận được là GM2041VN8842190375566120948837261500934 đúng không?" },
  { id: 9, own: true, time: "08:21", status: "failed", text: "Dạ đúng ạ, đơn đang trên đường." },
];

/** A thread with a customer in its own scroller: it opens at the newest message, follows what you send, and the state of
 *  a message is on it (sending, failed with retry, time), so nothing is toasted. */
export default function MessageThreadExample() {
  const [messages, setMessages] = useState(HISTORY);
  const [text, setText] = useState("");
  const set = (id: number, status?: MessageStatus) => setMessages((m) => m.map((x) => (x.id === id ? { ...x, status } : x)));
  const deliver = (id: number) => {
    set(id, "sending");
    setTimeout(() => set(id), 600);
  };
  const send = (value: string) => {
    const id = messages.length;
    setMessages((m) => [...m, { id, own: true, text: value, time: "Vừa xong" }]);
    setText("");
    deliver(id);
    // the customer answers a moment later
    setTimeout(() => setMessages((m) => [...m, { id: m.length, own: false, text: "Mình nhận được rồi, cảm ơn shop.", time: "Vừa xong" }]), 1500);
  };

  return (
    <div className="h-[440px] max-w-xl overflow-y-auto overscroll-contain rounded-card border border-line bg-panel [--semi-app:var(--semi-panel)] flex flex-col">
      <MessageThread label="Trò chuyện với Phạm Ngọc Mai">
        {messages.map((m) => (
          <ThreadMessage key={m.id} own={m.own} author={m.own ? undefined : "Phạm Ngọc Mai"} time={m.time} status={m.status} onRetry={() => deliver(m.id)}>
            {m.text}
          </ThreadMessage>
        ))}
      </MessageThread>
      <ChatComposer sticky value={text} onChange={setText} onSend={send} ariaLabel="Trả lời Phạm Ngọc Mai" placeholder="Viết trả lời…" />
    </div>
  );
}

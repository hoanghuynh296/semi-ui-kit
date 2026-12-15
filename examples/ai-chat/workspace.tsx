"use client";

import { useEffect, useRef } from "react";
import { AIChat, ChatIntro, ChatSuggestion, ChatSuggestions, useChatHistory } from "@semi/ui";

const ANSWER = `Với **PETG**, thử các bước sau:

1. Nhiệt độ đầu phun **240–250°C**, bàn nhiệt 80°C
2. Quạt làm mát 30–50% (cao hơn dễ tách lớp)
3. Bật \`Z-hop\` 0.4 mm để giảm kéo sợi
4. Retraction 0.8 mm ở 40 mm/s, tăng thêm 0.2 mm nếu vẫn còn sợi

Nếu vẫn kéo sợi, sấy cuộn nhựa 65°C trong 4 giờ: PETG hút ẩm nhanh.`;

export default function AIChatWorkspace() {
  // In an app: `assistant:${user.id}`, and `{ load, save }` against its API to keep them on every device.
  const chats = useChatHistory("docs:ai-chat", "local");
  // one stream per conversation: the person can go to the list, or start another one, while an answer comes
  const timers = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const finish = (chat: string) => {
    clearInterval(timers.current.get(chat));
    timers.current.delete(chat);
    chats.update(chat, (ms) => ms.map((m) => (m.pending ? { ...m, pending: false } : m)));
  };
  useEffect(() => () => [...timers.current.keys()].forEach(finish), []);
  const send = (text: string) => {
    const id = Date.now();
    const chat = chats.send({ id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content: "", pending: true });
    let i = 0;
    timers.current.set(
      chat,
      setInterval(() => {
        i = Math.min(ANSWER.length, i + 4);
        chats.update(chat, (ms) => ms.map((m) => (m.id === id ? { ...m, content: ANSWER.slice(0, i) } : m)));
        if (i >= ANSWER.length) finish(chat);
      }, 30),
    );
  };
  return (
    <div className="relative h-[480px] rounded-card bg-canvas border border-line overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center text-ui text-muted">Canvas / workspace</div>
      <AIChat
        title="Trợ lý AI"
        placement="workspace"
        shown
        onClose={() => undefined}
        history={chats}
        onSend={send}
        onStop={() => chats.id && finish(chats.id)}
        onRetry={() => send("Thử lại")}
        placeholder="Hỏi về cài đặt in…"
        widthKey={null}
        empty={
          <>
            <ChatIntro title="Hỏi gì về bản in?">Trợ lý biết máy in, vật liệu và cài đặt slicer của bạn.</ChatIntro>
            <ChatSuggestions label="Gợi ý">
              <ChatSuggestion icon="sparkles" onClick={() => send("Vì sao PETG bị kéo sợi?")}>
                Vì sao PETG bị kéo sợi?
              </ChatSuggestion>
            </ChatSuggestions>
          </>
        }
      />
    </div>
  );
}

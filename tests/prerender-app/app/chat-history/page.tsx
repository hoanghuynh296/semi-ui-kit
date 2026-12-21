"use client";

// `?mount=1`: the chat is mounted only while open. `?store=slow`: the app's own store, answering late. `?parts=1`: built
// from ChatPanel and its parts. An answer stays pending until the test calls `__answer(text)`.
import { AIChat, Button, ChatAnswer, ChatComposer, ChatPanel, ChatView, useChatHistory, UserMessage, type ChatConversation, type ChatItem, type ChatStore } from "@semi/ui";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    __answer: (text: string) => void;
  }
}

const KEY = "spec:conversations";
const kept = (): ChatConversation[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const slow: ChatStore = {
  load: () => new Promise((resolve) => setTimeout(() => resolve(kept()), 1500)),
  save: (c) => localStorage.setItem(KEY, JSON.stringify([c, ...kept().filter((x) => x.id !== c.id)])),
};

export default function ChatHistoryPage() {
  const params = useSearchParams();
  const chats = useChatHistory("spec:assistant", params.get("store") === "slow" ? slow : "local");
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState(false);
  const [asked, setAsked] = useState<ChatItem[]>([]);
  const waiting = useRef<{ chat: string; answer: number }[]>([]);
  const n = useRef(0);

  useEffect(() => {
    window.__answer = (text) => {
      const next = waiting.current.shift();
      if (next) chats.update(next.chat, (ms) => ms.map((m) => (m.id === next.answer ? { ...m, content: text, pending: false } : m)));
    };
  }, [chats]);

  const send = (text: string) => {
    const id = Date.now() * 10 + n.current++;
    const chat = chats.send({ id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content: "", pending: true });
    waiting.current.push({ chat, answer: id });
  };
  const shared = { title: "Trợ lý", icon: "sparkles" as const, onClose: () => setOpen(false), widthKey: null };
  const chat = params.get("parts") ? (
    <ChatPanel {...shared} shown={open} history={chats}>
      <ChatView busy={chats.busy} label="Trợ lý" composer={<ChatComposer value={chats.draft} onChange={chats.setDraft} busy={chats.busy} onSend={(text) => (chats.setDraft(""), send(text))} />}>
        {chats.messages.map((m) => (m.role === "user" ? <UserMessage key={m.id}>{m.content}</UserMessage> : <ChatAnswer key={m.id} msg={m} />))}
      </ChatView>
    </ChatPanel>
  ) : (
    <AIChat {...shared} shown={open} history={chats} onSend={send} empty={<p className="text-ui text-muted">Hỏi gì cũng được.</p>} />
  );

  return (
    <main className="flex gap-2 p-4">
      <Button onClick={() => setOpen(true)}>Mở trợ lý</Button>
      <Button onClick={() => setOther(true)}>Hỏi về trang</Button>
      {(!params.get("mount") || open) && chat}
      {other && (
        <AIChat
          title="Hỏi về trang này"
          widthKey={null}
          onClose={() => setOther(false)}
          messages={asked}
          busy={false}
          onSend={(text) => setAsked((ms) => [...ms, { role: "user", content: text }])}
          onNewChat={() => setAsked([])}
        />
      )}
    </main>
  );
}

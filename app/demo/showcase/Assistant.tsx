"use client";

import { useState } from "react";
import { ActionConfirmation, AIChat, AssistantMessage, ChatSuggestion, ToolCall, type ChatItem } from "@semi/ui";
import { useShowcase } from "./context";

type Answer = "pending" | "approved" | "rejected";
/** What one answer of the assistant found and what the person said to it: each message asks for itself. */
type Turn = { count: number; answer: Answer };
const SHOP = "Tiệm Lá Xanh";

/** The app-wide assistant: mounted once in the shell (no `scope`), so it stays on every page with its messages. */
export function Assistant({ open, onClose, minimized, onMinimizedChange }: { open: boolean; onClose: () => void; minimized: boolean; onMinimizedChange: (v: boolean) => void }) {
  const { orders } = useShowcase();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Record<string, Turn>>({});

  const send = (text: string) => {
    const count = orders.filter((o) => o.customer === SHOP && o.status === "pending").length;
    const id = messages.length + 2;
    const content = count ? `Có ${count} đơn của ${SHOP} đang chờ. Tôi soạn sẵn tin báo lịch giao, chờ bạn duyệt.` : `Không có đơn nào của ${SHOP} đang chờ.`;
    setTurns((t) => ({ ...t, [id]: { count, answer: "pending" } }));
    setMessages([...messages, { id: id - 1, role: "user", content: text }, { id, role: "assistant", content }]);
  };
  const reply = (id: string, answer: Answer) => setTurns((t) => ({ ...t, [id]: { ...t[id], answer } }));
  const reset = () => {
    setMessages([]);
    setTurns({});
  };

  // closed, the conversation stays here
  if (!open) return null;
  return (
      <AIChat
        title="Trợ lý kho"
        widthKey={null}
        onClose={onClose}
        minimized={minimized}
        onMinimizedChange={onMinimizedChange}
        messages={messages}
        busy={false}
        value={draft}
        onValueChange={setDraft}
        onSend={send}
        onStop={() => undefined}
        onRetry={() => undefined}
        onNewChat={messages.length ? reset : undefined}
        empty={<ChatSuggestion onClick={() => send("Báo lịch giao cho Tiệm Lá Xanh")}>Báo lịch giao cho Tiệm Lá Xanh</ChatSuggestion>}
        renderAnswer={(m) => {
          const turn = turns[String(m.id)];
          return (
            <AssistantMessage>
              <div className="flex flex-col gap-stack">
                <ToolCall name="search_orders" title="Tìm đơn đang chờ" icon="search" status="done" output={`${turn?.count ?? 0} đơn`} />
                <p className="text-ui text-body">{m.content}</p>
                {turn && turn.count > 0 && (
                    <ActionConfirmation
                      title={`Gửi tin cho ${SHOP}?`}
                      icon="send"
                      approveLabel="Gửi tin"
                      state={turn.answer}
                      onApprove={() => reply(String(m.id), "approved")}
                      onReject={() => reply(String(m.id), "rejected")}
                    >
                      “{turn.count} đơn của bạn sẽ được giao sáng thứ Ba.”
                    </ActionConfirmation>
                )}
              </div>
            </AssistantMessage>
          );
        }}
      />
  );
}

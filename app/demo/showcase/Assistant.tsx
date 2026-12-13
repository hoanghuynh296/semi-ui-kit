"use client";

import { useState } from "react";
import { ActionConfirmation, AIChat, AssistantMessage, ToolCall, type ChatItem } from "@semi/ui";
import { ChatOpening, useModelPicker } from "./chat";
import { useShowcase } from "./context";
import { money } from "./data";

type Answer = "pending" | "approved" | "rejected";
/** What one answer of the assistant found and what the person said to it: each message asks for itself. */
type Turn = { count: number; answer: Answer; confirm: boolean };
const SHOP = "Tiệm Lá Xanh";
const NOTIFY = `Báo lịch giao cho ${SHOP}`;
const SUGGESTIONS = [
  { icon: "send", text: NOTIFY },
  { icon: "bag", text: "Đơn nào đang chờ giao?" },
  { icon: "chart", text: "Tổng tiền các đơn đang chờ" },
] as const;

/** The app-wide assistant: mounted once in the shell (no `scope`), so it stays on every page with its messages. */
export function Assistant({ open, onClose, minimized, onMinimizedChange }: { open: boolean; onClose: () => void; minimized: boolean; onMinimizedChange: (v: boolean) => void }) {
  const { orders } = useShowcase();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Record<string, Turn>>({});

  const toolbar = useModelPicker();

  const send = (text: string) => {
    const pending = orders.filter((o) => o.status === "pending");
    const confirm = text !== SUGGESTIONS[1].text && text !== SUGGESTIONS[2].text;
    const found = confirm ? pending.filter((o) => o.customer === SHOP) : pending;
    const count = found.length;
    const id = messages.length + 2;
    let content = count ? `Có ${count} đơn của ${SHOP} đang chờ. Tôi soạn sẵn tin báo lịch giao, chờ bạn duyệt.` : `Không có đơn nào của ${SHOP} đang chờ.`;
    if (text === SUGGESTIONS[1].text) content = count ? `Đang chờ: ${found.map((o) => `${o.id} (${o.customer})`).join(", ")}.` : "Không có đơn nào đang chờ.";
    if (text === SUGGESTIONS[2].text) content = `${count} đơn đang chờ, tổng ${money(found.reduce((n, o) => n + o.total, 0))}.`;
    setTurns((t) => ({ ...t, [id]: { count, answer: "pending", confirm } }));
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
        toolbar={toolbar}
        empty={
          <ChatOpening title="Chào bạn, kho cần gì?" suggestions={[...SUGGESTIONS]} onPick={send}>
            Tôi tra đơn, tính tiền và soạn tin báo khách. Gửi đi luôn chờ bạn duyệt.
          </ChatOpening>
        }
        renderAnswer={(m) => {
          const turn = turns[String(m.id)];
          return (
            <AssistantMessage>
              <div className="flex flex-col gap-stack">
                <ToolCall name="search_orders" title="Tìm đơn đang chờ" icon="search" status="done" output={`${turn?.count ?? 0} đơn`} />
                <p className="text-ui text-body">{m.content}</p>
                {turn && turn.confirm && turn.count > 0 && (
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

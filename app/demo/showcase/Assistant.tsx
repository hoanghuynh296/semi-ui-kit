"use client";

import { ActionConfirmation, AIChat, AssistantMessage, ToolCall, useChatHistory, type ChatItem } from "@semi/ui";
import { ChatOpening, useModelPicker } from "./chat";
import { useShowcase } from "./context";
import { money } from "./data";

type Answer = "pending" | "approved" | "rejected";
/** One message as it is kept: an answer also holds what it found and what the person said to it. */
type Msg = ChatItem & { count?: number; answer?: Answer; confirm?: boolean };
const SHOP = "Tiệm Lá Xanh";
const NOTIFY = `Báo lịch giao cho ${SHOP}`;
const SUGGESTIONS = [
  { icon: "send", text: NOTIFY },
  { icon: "bag", text: "Đơn nào đang chờ giao?" },
  { icon: "chart", text: "Tổng tiền các đơn đang chờ" },
] as const;

/** The app-wide assistant: mounted once in the shell (no `scope`), so it stays on every page; its conversations are kept in this browser. */
export function Assistant({ open, onClose, minimized, onMinimizedChange }: { open: boolean; onClose: () => void; minimized: boolean; onMinimizedChange: (v: boolean) => void }) {
  const { orders } = useShowcase();
  const chats = useChatHistory<Msg>("showcase:assistant", "local");

  const toolbar = useModelPicker();

  const send = (text: string) => {
    const pending = orders.filter((o) => o.status === "pending");
    const confirm = text !== SUGGESTIONS[1].text && text !== SUGGESTIONS[2].text;
    const found = confirm ? pending.filter((o) => o.customer === SHOP) : pending;
    const count = found.length;
    const id = Date.now();
    let content = count ? `Có ${count} đơn của ${SHOP} đang chờ. Tôi soạn sẵn tin báo lịch giao, chờ bạn duyệt.` : `Không có đơn nào của ${SHOP} đang chờ.`;
    if (text === SUGGESTIONS[1].text) content = count ? `Đang chờ: ${found.map((o) => `${o.id} (${o.customer})`).join(", ")}.` : "Không có đơn nào đang chờ.";
    if (text === SUGGESTIONS[2].text) content = `${count} đơn đang chờ, tổng ${money(found.reduce((n, o) => n + o.total, 0))}.`;
    chats.send({ id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content, count, confirm, answer: "pending" });
  };
  const reply = (id: Msg["id"], answer: Answer) => chats.id && chats.update(chats.id, (ms) => ms.map((m) => (m.id === id ? { ...m, answer } : m)));

  // closed, the chat keeps its place: the same conversation, or the list
  if (!open) return null;
  return (
      <AIChat
        title="Trợ lý kho"
        widthKey={null}
        onClose={onClose}
        minimized={minimized}
        onMinimizedChange={onMinimizedChange}
        history={chats}
        onSend={send}
        onStop={() => undefined}
        onRetry={() => undefined}
        toolbar={toolbar}
        empty={
          <ChatOpening title="Chào bạn, kho cần gì?" suggestions={[...SUGGESTIONS]} onPick={send}>
            Tôi tra đơn, tính tiền và soạn tin báo khách. Gửi đi luôn chờ bạn duyệt.
          </ChatOpening>
        }
        renderAnswer={(m) => (
          <AssistantMessage>
            <div className="flex flex-col gap-stack">
              <ToolCall name="search_orders" title="Tìm đơn đang chờ" icon="search" status="done" output={`${m.count ?? 0} đơn`} />
              <p className="text-ui text-body">{m.content}</p>
              {m.confirm && (m.count ?? 0) > 0 && (
                <ActionConfirmation
                  title={`Gửi tin cho ${SHOP}?`}
                  icon="send"
                  approveLabel="Gửi tin"
                  state={m.answer ?? "pending"}
                  onApprove={() => reply(m.id, "approved")}
                  onReject={() => reply(m.id, "rejected")}
                >
                  “{m.count} đơn của bạn sẽ được giao sáng thứ Ba.”
                </ActionConfirmation>
                )}
              </div>
            </AssistantMessage>
        )}
      />
  );
}

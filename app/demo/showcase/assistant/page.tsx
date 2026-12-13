"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionConfirmation, AIChat, AssistantMessage, ChatSuggestion, Item, ItemGroup, Page, ToolCall, type ChatItem } from "@semi/ui";
import { useShowcase } from "../context";
import { money } from "../data";
import { Region } from "../Region";

type Answer = "pending" | "approved" | "rejected";
/** What one answer of the assistant found and what the person said to it: each message asks for itself. */
type Turn = { count: number; answer: Answer };
const SHOP = "Tiệm Lá Xanh";

export default function ShowcaseAssistant() {
  const router = useRouter();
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

  return (
    <Page fixed title="Trợ lý">
      {/* the assistant opens over the page as a side sheet, like every Drawer (the whole screen on phones) */}
      <Region n={3} className="relative min-h-0 flex-1">
        <div className="max-w-sm">
          <ItemGroup label="Đơn đang chờ" showLabel>
            {orders
              .filter((o) => o.status === "pending")
              .slice(0, 5)
              .map((o) => (
                <Item key={o.id} title={o.id} description={o.customer} meta={money(o.total)} href={`/demo/showcase/orders/?open=${o.id}`} />
              ))}
          </ItemGroup>
        </div>
        <AIChat
        title="Trợ lý kho"
        placement="screen"
        widthKey={null}
        messages={messages}
        busy={false}
        value={draft}
        onValueChange={setDraft}
        onSend={send}
        onStop={() => undefined}
        onRetry={() => undefined}
        onClose={() => router.push("/demo/showcase/")}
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
                  <Region n={4}>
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
                  </Region>
                )}
              </div>
            </AssistantMessage>
          );
        }}
      />
      </Region>
    </Page>
  );
}

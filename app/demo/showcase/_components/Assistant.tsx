"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  AIChat,
  ActionConfirmation,
  Button,
  ChatAnswer,
  ChatIntro,
  ChatSuggestion,
  ChatSuggestions,
  ToolCall,
  normalizeSearch,
  useChatHistory,
  type ChatItem,
} from "@semi/ui";
import { BASE, PAST_REVENUE, PRODUCTS, TODAY, USER, money, total, waits } from "../_lib/data";
import { useStore } from "../_lib/store";

type Answer = ChatItem & {
  /** What was read to answer. */
  looked?: string;
  link?: { label: string; href: string };
  /** A step that reaches customers: waits for the person. */
  confirm?: { ids: string[]; state: "pending" | "approved" | "rejected" };
};

const ASK = {
  today: "Hôm nay cần làm gì?",
  revenue: "Doanh thu tuần này thế nào?",
  stock: "Mặt hàng nào sắp hết?",
  confirm: "Xác nhận giúp các đơn đang chờ",
  draft: "Soạn trả lời cho khách đang chờ",
};

type Props = { open: boolean; minimized: boolean; onMinimizedChange: (minimized: boolean) => void; onClose: () => void };

export function Assistant({ open, minimized, onMinimizedChange, onClose }: Props) {
  const store = useStore();
  const path = usePathname() ?? BASE;
  // the conversations are kept in this browser, under the signed-in person's name
  const chats = useChatHistory<Answer>(`assistant:${USER.email}`, "local");
  // one stream per conversation: the person can go to the list, or start another one, while an answer comes
  const timers = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const finish = (chat: string) => {
    clearInterval(timers.current.get(chat));
    timers.current.delete(chat);
    chats.update(chat, (ms) => ms.map((m) => (m.pending ? { ...m, pending: false } : m)));
  };
  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((t) => clearInterval(t));
  }, []);

  const answer = (question: string): Omit<Answer, "id" | "role"> => {
    const q = normalizeSearch(question);
    const fresh = store.orders.filter((o) => o.status === "new");
    const packing = store.orders.filter((o) => o.status === "packing");
    const waiting = store.threads.filter(waits);
    // intents keep their marks: without them "doanh thu" reads as a mail ("thư")
    const asked = question.toLocaleLowerCase("vi");
    const has = (...words: string[]) => words.some((w) => asked.includes(w));

    if (has("xác nhận")) {
      if (!fresh.length) return { content: "Không còn đơn nào chờ xác nhận." };
      return {
        looked: "Đơn chờ xác nhận",
        content: `Có **${fresh.length} đơn** chờ xác nhận:\n\n${fresh.map((o) => `- ${o.id} · ${o.customer.name} · ${money(total(o))}${o.paid ? "" : " (chưa thu tiền)"}`).join("\n")}`,
        confirm: { ids: fresh.map((o) => o.id), state: "pending" },
      };
    }
    if (has("soạn", "trả lời", "thư")) {
      if (!waiting.length) return { content: "Không có thư nào đang chờ trả lời." };
      for (const t of waiting) {
        if (!store.drafts[t.id]) store.setDraft(t.id, `Chào ${t.name}, Gốm Mộc đã nhận được thư. Em kiểm tra và báo lại trong hôm nay ạ.`);
      }
      return {
        looked: "Hộp thư",
        content: `Đã viết nháp cho **${waiting.length} thư**:\n\n${waiting.map((t) => `- ${t.name}: ${t.subject}`).join("\n")}\n\nBạn đọc lại rồi bấm gửi.`,
        link: { label: "Mở thư nháp đầu tiên", href: `${BASE}mail/?open=${waiting[0].id}` },
      };
    }
    if (has("doanh thu", "bán được")) {
      const todayRevenue = store.orders.filter((o) => o.date === TODAY && o.status !== "cancelled").reduce((s, o) => s + total(o), 0);
      const week = PAST_REVENUE.slice(-6).reduce((a, b) => a + b, 0) + todayRevenue;
      const before = PAST_REVENUE.slice(0, 7).reduce((a, b) => a + b, 0);
      const diff = Math.round(((week - before) / before) * 100);
      return {
        looked: "Doanh thu 14 ngày",
        content: `7 ngày qua bán được **${money(week)}**, ${diff >= 0 ? "tăng" : "giảm"} ${Math.abs(diff)}% so với 7 ngày trước.\n\nHôm nay đã có **${money(todayRevenue)}**.`,
      };
    }
    if (has("hết", "tồn kho", "nhập")) {
      const low = PRODUCTS.filter((p) => p.stock <= p.lowAt);
      return { looked: "Tồn kho", content: `Nên đặt thêm từ xưởng:\n\n${low.map((p) => `- **${p.name}**: còn ${p.stock}`).join("\n")}` };
    }
    if (has("hôm nay", "cần làm", "việc")) {
      return {
        looked: "Đơn hàng và hộp thư",
        content: `- **${fresh.length} đơn** chờ xác nhận\n- **${packing.length} đơn** chờ đóng gói\n- **${waiting.length} thư** chờ trả lời\n\nNên trả lời thư trước: có khách cần hàng trước thứ Sáu.`,
        link: { label: "Mở thư khách", href: `${BASE}mail/?sub=all` },
      };
    }
    const order = store.orders.find((o) => q.includes(o.id.toLowerCase()) || q.includes(normalizeSearch(o.customer.name)));
    if (order)
      return {
        looked: order.id,
        content: `**${order.id}** của ${order.customer.name}: ${money(total(order))}, ${order.paid ? "đã thu tiền" : "chưa thu tiền"}.`,
        link: { label: `Mở ${order.id}`, href: `${BASE}orders/?open=${order.id}` },
      };
    return { content: "Trong bản thử này mình trả lời được về việc hôm nay, doanh thu, tồn kho, đơn hàng và thư khách." };
  };

  /** Writes the answer to `question` into the pending message `id` of that conversation. */
  const stream = (chat: string, id: Answer["id"], question: string) => {
    const { content, ...rest } = answer(question);
    let i = 0;
    timers.current.set(
      chat,
      setInterval(() => {
        i = Math.min(content.length, i + 6);
        const done = i >= content.length;
        chats.update(chat, (ms) => ms.map((m) => (m.id === id ? { ...m, ...(done ? rest : {}), content: content.slice(0, i) } : m)));
        if (done) finish(chat);
      }, 25),
    );
  };

  const send = (text: string) => {
    const id = Date.now();
    const chat = chats.send({ id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content: "", pending: true });
    stream(chat, id, text);
  };

  /** An answer cut off (the page was reloaded while it came) is asked for again. */
  const retry = (failed: Answer) => {
    const chat = chats.id;
    const at = chats.messages.findIndex((m) => m.id === failed.id);
    const question = chats.messages.slice(0, at).reverse().find((m) => m.role === "user");
    if (!chat || !question) return;
    chats.update(chat, (ms) => ms.map((m) => (m.id === failed.id ? { id: m.id, role: "assistant", content: "", pending: true } : m)));
    stream(chat, failed.id, question.content);
  };

  /* A kept conversation can be older than the orders: only those still waiting are confirmed. */
  const stillNew = (ids: string[]) => ids.filter((id) => store.orders.some((o) => o.id === id && o.status === "new"));

  const decide = (id: Answer["id"], state: "approved" | "rejected", ids: string[]) => {
    if (!chats.id) return;
    chats.update(chats.id, (ms) => ms.map((m) => (m.id === id && m.confirm ? { ...m, confirm: { ids, state } } : m)));
    if (state === "approved") store.move(ids, "packing");
  };

  const confirmation = (m: Answer) => {
    if (!m.confirm) return null;
    const { state } = m.confirm;
    const ids = state === "pending" ? stillNew(m.confirm.ids) : m.confirm.ids;
    if (!ids.length) return <p className="text-chrome text-muted">Các đơn này không còn chờ xác nhận.</p>;
    return (
      <ActionConfirmation
        title={`Xác nhận ${ids.length} đơn và báo cho khách?`}
        icon="send"
        approveLabel="Xác nhận đơn"
        state={state}
        onApprove={() => decide(m.id, "approved", ids)}
        onReject={() => decide(m.id, "rejected", ids)}
      />
    );
  };

  const suggestions = path.startsWith(`${BASE}mail`)
    ? ([ASK.draft, ASK.today, ASK.stock] as const)
    : ([ASK.today, ASK.confirm, ASK.revenue, ASK.stock] as const);

  return (
    <AIChat<Answer>
      title="Trợ lý"
      shown={open}
      minimized={minimized}
      onMinimizedChange={onMinimizedChange}
      onClose={onClose}
      history={chats}
      onSend={send}
      onStop={() => chats.id && finish(chats.id)}
      onRetry={retry}
      placeholder="Hỏi về đơn, khách, doanh thu…"
      empty={
        <>
          <ChatIntro title="Cần giúp gì?" />
          <ChatSuggestions label="Gợi ý">
            {suggestions.map((s) => (
              <ChatSuggestion key={s} onClick={() => send(s)}>
                {s}
              </ChatSuggestion>
            ))}
          </ChatSuggestions>
        </>
      }
      renderAnswer={(m) => (
        <div key={m.id} className="flex flex-col gap-stack">
          {m.looked && <ToolCall name="lookup" title={`Đã xem: ${m.looked}`} icon="search" status="done" />}
          <ChatAnswer msg={m} onRetry={() => retry(m)} />
          {confirmation(m)}
          {m.link && (
            <Button
              href={m.link.href}
              icon="arrowRight"
              className="self-start"
              // phones: the chat covers the screen, so close it to show what was opened
              onClick={() => window.matchMedia("(max-width: 639px)").matches && onClose()}
            >
              {m.link.label}
            </Button>
          )}
        </div>
      )}
    />
  );
}

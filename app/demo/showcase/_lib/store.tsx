"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { confirmDialog, toast } from "@semi/ui";
import { NOW, ORDERS, STATUS, THREADS, TODAY, type Message, type Order, type Source, type Status, type Thread } from "./data";

type Store = {
  orders: Order[];
  threads: Thread[];
  /** A reply being typed, per thread: it survives moving to another screen and a reload. */
  drafts: Record<string, string>;
  setDraft: (threadId: string, text: string) => void;
  /** Moves the orders to a status, with one toast that undoes it. */
  move: (ids: string[], to: Status, title?: string) => void;
  /** Cancelling touches money and the customer: asks first, then offers the undo. */
  cancel: (ids: string[]) => Promise<boolean>;
  addOrder: (o: Omit<Order, "id" | "date" | "time" | "status">) => string;
  markRead: (threadId: string, read?: boolean) => void;
  archive: (threadId: string) => void;
  /** Sends after the undo window: a mail cannot be called back. */
  reply: (threadId: string, text: string) => void;
  /** The shop writes first: a new conversation on that source, sent after the undo window like a reply. Returns its id. */
  startThread: (to: { name: string; contact: string; source: Source }, text: string, onUndo?: () => void) => string;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
};

const DRAFTS_KEY = "gom-moc-drafts";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState(ORDERS);
  const [threads, setThreads] = useState(THREADS);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFTS_KEY);
      if (saved) setDrafts(JSON.parse(saved));
    } catch {}
  }, []);

  const actions = useMemo(() => {
    const patch = (ids: string[], change: (o: Order) => Order) => setOrders((list) => list.map((o) => (ids.includes(o.id) ? change(o) : o)));
    const restore = (before: Order[]) => setOrders((list) => list.map((o) => before.find((b) => b.id === o.id) ?? o));
    const patchThread = (id: string, change: (t: Thread) => Thread) => setThreads((list) => list.map((t) => (t.id === id ? change(t) : t)));
    return {
      setDraft: (id: string, text: string) =>
        setDrafts((d) => {
          const next = { ...d, [id]: text };
          try {
            localStorage.setItem(DRAFTS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        }),
      markRead: (id: string, read = true) => patchThread(id, (t) => (t.unread === !read ? t : { ...t, unread: !read })),
      archive: (id: string) => {
        patchThread(id, (t) => ({ ...t, archived: true, unread: false }));
        toast.undo("Đã lưu trữ thư", () => patchThread(id, (t) => ({ ...t, archived: false })));
      },
      reply: (id: string, text: string) => {
        const message: Message = { id: `r${Date.now()}`, from: "shop", time: "Đang gửi…", text };
        patchThread(id, (t) => ({ ...t, unread: false, messages: [...t.messages, message] }));
        toast.undo(
          "Đã gửi trả lời",
          () => {
            patchThread(id, (t) => ({ ...t, messages: t.messages.filter((m) => m.id !== message.id) }));
            setDrafts((d) => ({ ...d, [id]: text }));
          },
          // the real send belongs here: after the undo window
          { onCommit: () => patchThread(id, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === message.id ? { ...m, time: "Vừa xong" } : m)) })) },
        );
      },
      startThread: (to: { name: string; contact: string; source: Source }, text: string, onUndo?: () => void) => {
        const id = `n${Date.now()}`;
        const subject = text.split("\n")[0].slice(0, 60);
        setThreads((list) => [{ id, ...to, subject, unread: false, archived: false, messages: [{ id: "m1", from: "shop", time: "Đang gửi…", text }] }, ...list]);
        toast.undo("Đã gửi tin nhắn", () => (setThreads((list) => list.filter((t) => t.id !== id)), onUndo?.()), {
          onCommit: () => patchThread(id, (t) => ({ ...t, messages: t.messages.map((m) => ({ ...m, time: "Vừa xong" })) })),
        });
        return id;
      },
      addOrder: (o: Omit<Order, "date" | "time" | "status">) => {
        setOrders((list) => [{ ...o, date: TODAY, time: NOW, status: "new" }, ...list]);
      },
      patch,
      restore,
    };
  }, []);

  const value = useMemo<Store>(() => {
    const move = (ids: string[], to: Status, title?: string) => {
      const before = orders.filter((o) => ids.includes(o.id));
      actions.patch(ids, (o) => ({ ...o, status: to, paid: to === "done" ? true : o.paid }));
      const what = ids.length === 1 ? ids[0] : `${ids.length} đơn`;
      toast.undo(title ?? `${what}: ${STATUS[to].label.toLocaleLowerCase("vi")}`, () => actions.restore(before));
    };
    return {
      orders,
      threads,
      drafts,
      setDraft: actions.setDraft,
      markRead: actions.markRead,
      archive: actions.archive,
      reply: actions.reply,
      startThread: actions.startThread,
      addOrder: (o) => {
        const id = `GM-${Math.max(...orders.map((x) => Number(x.id.slice(3)))) + 1}`;
        actions.addOrder({ ...o, id });
        return id;
      },
      move,
      cancel: async (ids) => {
        const name = ids.length === 1 ? `đơn ${ids[0]}` : `${ids.length} đơn`;
        const ok = await confirmDialog({
          title: `Huỷ ${name}?`,
          message: "Khách được báo đơn đã huỷ, tiền đã trả cần hoàn lại.",
          confirmLabel: "Huỷ đơn",
          cancelLabel: "Giữ đơn",
          tone: "danger",
        });
        if (ok) move(ids, "cancelled", `Đã huỷ ${name}`);
        return ok;
      },
    };
  }, [orders, threads, drafts, actions]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `?state=loading|empty|error` shows that state of a screen (for review). Read after mount: the page is prerendered. */
export function useDemoState() {
  const [state, setState] = useState<string | null>(null);
  useEffect(() => setState(new URLSearchParams(window.location.search).get("state")), []);
  return [state, () => setState(null)] as const;
}

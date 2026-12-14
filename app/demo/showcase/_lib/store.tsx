"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { confirmDialog, toast } from "@semi/ui";
import { NOW, ORDERS, STATUS, THREADS, TODAY, onScreen, type Message, type Order, type Source, type Status, type Thread } from "./data";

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
  /** Sends a reply: the message itself says sending, failed (with retry) or its time. An email waits behind
   *  "Hoàn tác"; `reopen` puts its text back. */
  reply: (threadId: string, text: string, reopen?: () => void) => void;
  /** Sends a failed message again. */
  retry: (threadId: string, messageId: string) => void;
  /** The shop writes first: a new conversation on that source (an email one with its subject). Returns its id. */
  startThread: (to: { name: string; contact: string; source: Source; subject?: string }, text: string, reopen?: () => void) => string;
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
    const patchMessage = (threadId: string, messageId: string, change: Partial<Message>) =>
      patchThread(threadId, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === messageId ? { ...m, ...change } : m)) }));
    /* The real send belongs here. Offline it fails on the message; said aloud only when that thread is not on screen. */
    const deliver = (threadId: string, messageId: string, name: string) => {
      patchMessage(threadId, messageId, { status: "sending", time: "" });
      setTimeout(() => {
        const sent = navigator.onLine;
        patchMessage(threadId, messageId, sent ? { status: undefined, time: "Vừa xong" } : { status: "failed" });
        if (!sent && !onScreen("mail", threadId)) toast.error(`Không gửi được tin nhắn cho ${name}`);
      }, 900);
    };
    /* A mail cannot be recalled: it goes when the undo window closes. A chat message goes at once, without a toast. */
    const dispatch = (threadId: string, messageId: string, name: string, source: Source, undo: () => void) => {
      if (source !== "email") return deliver(threadId, messageId, name);
      toast.undo("Đã gửi thư", undo, { onCommit: () => deliver(threadId, messageId, name) });
    };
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
      reply: (id: string, name: string, source: Source, text: string, reopen?: () => void) => {
        const message: Message = { id: `r${Date.now()}`, from: "shop", time: "", text, status: "sending" };
        patchThread(id, (t) => ({ ...t, unread: false, messages: [...t.messages, message] }));
        dispatch(id, message.id, name, source, () => {
          patchThread(id, (t) => ({ ...t, messages: t.messages.filter((m) => m.id !== message.id) }));
          reopen?.();
        });
      },
      retry: deliver,
      startThread: (to: { name: string; contact: string; source: Source; subject?: string }, text: string, reopen?: () => void) => {
        const id = `n${Date.now()}`;
        const subject = to.subject?.trim() || text.split("\n")[0].slice(0, 60);
        setThreads((list) => [{ ...to, id, subject, unread: false, archived: false, messages: [{ id: "m1", from: "shop", time: "", text, status: "sending" }] }, ...list]);
        dispatch(id, "m1", to.name, to.source, () => {
          setThreads((list) => list.filter((t) => t.id !== id));
          reopen?.();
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
      reply: (id, text, reopen) => {
        const t = threads.find((x) => x.id === id);
        if (t) actions.reply(id, t.name, t.source, text, reopen);
      },
      retry: (id, messageId) => actions.retry(id, messageId, threads.find((t) => t.id === id)?.name ?? ""),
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

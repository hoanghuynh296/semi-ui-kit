"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@semi/ui";
import { CONVERSATIONS, DRAFTS, IN_VIEW, SHOP, last, nowIso, whenLong, nameOf, counterpart, type Conversation, type Draft, type Folder, type Mail } from "./email";
import { onScreen } from "./data";

export type ReplyMode = "reply" | "all" | "forward";

type Mailbox = {
  conversations: Conversation[];
  drafts: Draft[];
  /** The draft open in the composer, or null. */
  composing: string | null;
  unreadInbox: number;
  markRead: (ids: string[], read?: boolean) => void;
  star: (id: string) => void;
  /** Moves conversations to a folder, with one toast that undoes it. */
  moveTo: (ids: string[], folder: Folder, title: string) => void;
  /** Deletes for good (after the caller asked), still with an undo window before the real delete. */
  destroy: (ids: string[]) => void;
  /** Opens the composer on a new draft, or on the reply already started for that conversation. */
  compose: (from?: { conversationId: string; mode: ReplyMode }) => void;
  openDraft: (id: string) => void;
  updateDraft: (id: string, patch: Partial<Draft>) => void;
  /** Closes the composer: typed work stays as a draft, an empty new draft goes. `shown`: the draft stays on screen. */
  closeComposer: (shown?: boolean) => void;
  discardDraft: (id: string) => void;
  /** Sends after the undo window. `inline`: from the reply box, so undo puts the text back there. */
  send: (id: string, inline?: boolean) => void;
  /** Typing in a conversation's reply box: its reply draft, so typed work is never lost. */
  writeReply: (conversationId: string, text: string) => void;
  /** Sends a failed message again. */
  retry: (conversationId: string, mailId: string) => void;
};

const Ctx = createContext<Mailbox | null>(null);
export const useMailbox = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useMailbox outside MailboxProvider");
  return s;
};

const DRAFTS_KEY = "gom-moc-mail-drafts";
const isEmpty = (d: Draft) => !d.to.length && !d.cc.length && !d.subject.trim() && !d.text.trim() && !d.attachments.length;
const prefixed = (prefix: string, subject: string) => (subject.toLocaleLowerCase("vi").startsWith(prefix.toLocaleLowerCase("vi")) ? subject : `${prefix} ${subject}`);

/** Who an answer goes to: the last mail that left, or its other side when the shop wrote it. */
export function replyFields(c: Conversation, mode: "reply" | "all") {
  const m = [...c.mails].reverse().find((x) => !x.sending && !x.failed) ?? last(c);
  const others = (list: string[]) => list.filter((x) => x !== SHOP.email);
  const to = m.from === SHOP.email ? m.to : mode === "all" ? [m.from, ...others(m.to)] : [m.from];
  return { to: to.length ? to : [counterpart(c)], cc: mode === "all" ? others(m.cc) : [], subject: prefixed("Re:", c.subject), conversationId: c.id };
}

export function MailboxProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState(CONVERSATIONS);
  const [drafts, setDrafts] = useState(DRAFTS);
  const [composing, setComposing] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // drafts survive a reload: typed work is never lost (written only after the saved ones were read)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFTS_KEY);
      if (saved) setDrafts(JSON.parse(saved));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch {}
  }, [drafts, loaded]);

  // the latest state for handlers that run later (toasts, undo)
  const now = useRef({ conversations, drafts, composing });
  now.current = { conversations, drafts, composing };

  const actions = useMemo(() => {
    const patch = (ids: string[], change: (c: Conversation) => Conversation) =>
      setConversations((list) => list.map((c) => (ids.includes(c.id) ? change(c) : c)));
    const restore = (before: Conversation[]) => setConversations((list) => list.map((c) => before.find((b) => b.id === c.id) ?? c));
    const newDraft = (d: Omit<Draft, "id" | "at">) => {
      const draft: Draft = { ...d, id: `d${Date.now()}`, at: nowIso() };
      setDrafts((list) => [draft, ...list]);
      setComposing(draft.id);
    };

    const patchMail = (conversationId: string, mailId: string, change: Partial<Mail>) =>
      patch([conversationId], (c) => ({ ...c, mails: c.mails.map((m) => (m.id === mailId ? { ...m, ...change } : m)) }));
    /* The real send belongs here. Offline it fails on the message; said aloud only when it is not on screen. */
    const deliver = (conversationId: string, mailId: string) => {
      const sent = navigator.onLine;
      patchMail(conversationId, mailId, { sending: false, failed: !sent });
      if (!sent && !onScreen("email", conversationId)) toast.error("Không gửi được thư", { description: now.current.conversations.find((c) => c.id === conversationId)?.subject });
    };

    return {
      markRead: (ids: string[], read = true) => patch(ids, (c) => (c.unread === !read ? c : { ...c, unread: !read })),
      star: (id: string) => patch([id], (c) => ({ ...c, starred: !c.starred })),
      moveTo: (ids: string[], folder: Folder, title: string) => {
        const before = now.current.conversations.filter((c) => ids.includes(c.id));
        patch(ids, (c) => ({ ...c, folder }));
        toast.undo(title, () => restore(before));
      },
      destroy: (ids: string[]) => {
        const before = now.current.conversations;
        setConversations((list) => list.filter((c) => !ids.includes(c.id)));
        // the real delete belongs in onCommit
        toast.undo(ids.length === 1 ? "Đã xoá vĩnh viễn thư" : `Đã xoá vĩnh viễn ${ids.length} thư`, () => setConversations(before));
      },
      compose: (from?: { conversationId: string; mode: ReplyMode }) => {
        if (!from) return newDraft({ to: [], cc: [], subject: "", text: "", attachments: [] });
        const c = now.current.conversations.find((x) => x.id === from.conversationId);
        if (!c) return;
        const started = now.current.drafts.find((d) => d.conversationId === c.id);
        if (started && from.mode !== "forward") return setComposing(started.id);
        if (from.mode !== "forward") return newDraft({ ...replyFields(c, from.mode), text: "", attachments: [] });
        const m = [...c.mails].reverse().find((x) => !x.sending && !x.failed) ?? last(c);
        const head = `\n\n---------- Thư chuyển tiếp ----------\nTừ: ${nameOf(m.from)} <${m.from}>\nNgày: ${whenLong(m.at)}\nTiêu đề: ${c.subject}\n\n`;
        newDraft({ to: [], cc: [], subject: prefixed("Fwd:", c.subject), text: head + m.text, attachments: m.attachments });
      },
      writeReply: (conversationId: string, text: string) => {
        const c = now.current.conversations.find((x) => x.id === conversationId);
        if (!c) return;
        setDrafts((list) => {
          const d = list.find((x) => x.conversationId === conversationId);
          if (!d) return text ? [{ ...replyFields(c, "reply"), text, attachments: [], id: `d${Date.now()}`, at: nowIso() }, ...list] : list;
          if (!text && !d.attachments.length) return list.filter((x) => x.id !== d.id);
          return list.map((x) => (x.id === d.id ? { ...x, text, at: nowIso() } : x));
        });
      },
      retry: (conversationId: string, mailId: string) => {
        patchMail(conversationId, mailId, { sending: true, failed: false });
        setTimeout(() => deliver(conversationId, mailId), 900);
      },
      openDraft: (id: string) => setComposing(id),
      updateDraft: (id: string, change: Partial<Draft>) => setDrafts((list) => list.map((d) => (d.id === id ? { ...d, ...change, at: nowIso() } : d))),
      closeComposer: (shown?: boolean) => {
        const d = now.current.drafts.find((x) => x.id === now.current.composing);
        setComposing(null);
        if (!d) return;
        if (isEmpty(d)) setDrafts((list) => list.filter((x) => x.id !== d.id));
        else if (!shown) toast.success("Đã lưu thư nháp");
      },
      discardDraft: (id: string) => {
        const d = now.current.drafts.find((x) => x.id === id);
        if (!d) return;
        const at = now.current.drafts.indexOf(d);
        setComposing(null);
        setDrafts((list) => list.filter((x) => x.id !== id));
        if (!isEmpty(d)) toast.undo("Đã bỏ thư nháp", () => setDrafts((list) => [...list.slice(0, at), d, ...list.slice(at)]));
      },
      send: (id: string, inline?: boolean) => {
        const d = now.current.drafts.find((x) => x.id === id);
        if (!d) return;
        const mail: Mail = { id: `s${Date.now()}`, from: SHOP.email, to: d.to, cc: d.cc, at: nowIso(), text: d.text, attachments: d.attachments, sending: true };
        const joins = d.conversationId && now.current.conversations.some((c) => c.id === d.conversationId) ? d.conversationId : null;
        const conversationId = joins ?? `c${Date.now()}`;
        setComposing(null);
        setDrafts((list) => list.filter((x) => x.id !== id));
        setConversations((list) =>
          joins
            ? list.map((c) => (c.id === joins ? { ...c, folder: c.folder === "inbox" || c.folder === "archive" ? c.folder : "inbox", mails: [...c.mails, mail] } : c))
            : [{ id: conversationId, subject: d.subject.trim() || "(Không có tiêu đề)", folder: "inbox", unread: false, starred: false, mails: [mail] }, ...list],
        );
        toast.undo(
          "Đã gửi thư",
          () => {
            setConversations((list) =>
              joins ? list.map((c) => (c.id === joins ? { ...c, mails: c.mails.filter((m) => m.id !== mail.id) } : c)) : list.filter((c) => c.id !== conversationId),
            );
            setDrafts((list) => [d, ...list]);
            if (!inline) setComposing(d.id);
          },
          // after the undo window
          { onCommit: () => deliver(conversationId, mail.id) },
        );
      },
    };
  }, []);

  const value = useMemo<Mailbox>(
    () => ({
      conversations,
      drafts,
      composing,
      unreadInbox: conversations.filter((c) => c.unread && IN_VIEW.inbox(c)).length,
      ...actions,
    }),
    [conversations, drafts, composing, actions],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

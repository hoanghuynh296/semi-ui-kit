"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@semi/ui";
import { CONVERSATIONS, DRAFTS, IN_VIEW, SHOP, last, nowIso, whenLong, nameOf, type Conversation, type Draft, type Folder, type Mail } from "./email";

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
  /** Closes the composer: typed work stays as a draft, an empty new draft goes. */
  closeComposer: () => void;
  discardDraft: (id: string) => void;
  send: (id: string) => void;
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
        const m = [...c.mails].reverse().find((x) => !x.sending) ?? last(c);
        const mine = m.from === SHOP.email;
        if (from.mode === "forward") {
          const head = `\n\n---------- Thư chuyển tiếp ----------\nTừ: ${nameOf(m.from)} <${m.from}>\nNgày: ${whenLong(m.at)}\nTiêu đề: ${c.subject}\n\n`;
          return newDraft({ to: [], cc: [], subject: prefixed("Fwd:", c.subject), text: head + m.text, attachments: m.attachments });
        }
        const others = (list: string[]) => list.filter((x) => x !== SHOP.email);
        newDraft({
          to: mine ? m.to : from.mode === "all" ? [m.from, ...others(m.to)] : [m.from],
          cc: from.mode === "all" ? others(m.cc) : [],
          subject: prefixed("Re:", c.subject),
          text: "",
          attachments: [],
          conversationId: c.id,
        });
      },
      openDraft: (id: string) => setComposing(id),
      updateDraft: (id: string, change: Partial<Draft>) => setDrafts((list) => list.map((d) => (d.id === id ? { ...d, ...change, at: nowIso() } : d))),
      closeComposer: () => {
        const d = now.current.drafts.find((x) => x.id === now.current.composing);
        setComposing(null);
        if (!d) return;
        if (isEmpty(d)) setDrafts((list) => list.filter((x) => x.id !== d.id));
        else toast.success("Đã lưu thư nháp");
      },
      discardDraft: (id: string) => {
        const d = now.current.drafts.find((x) => x.id === id);
        if (!d) return;
        const at = now.current.drafts.indexOf(d);
        setComposing(null);
        setDrafts((list) => list.filter((x) => x.id !== id));
        if (!isEmpty(d)) toast.undo("Đã bỏ thư nháp", () => setDrafts((list) => [...list.slice(0, at), d, ...list.slice(at)]));
      },
      send: (id: string) => {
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
            setComposing(d.id);
          },
          // the real send belongs here: after the undo window
          { onCommit: () => patch([conversationId], (c) => ({ ...c, mails: c.mails.map((m) => (m.id === mail.id ? { ...m, sending: false } : m)) })) },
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

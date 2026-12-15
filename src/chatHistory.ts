"use client";

// The conversations of an app-wide chat (docs/DESIGN_SYSTEM.md §14b "Conversations"). The app keeps them (`load`,
// `save`); which one is on screen, and whether the list is, lives here in memory: closing and reopening the chat, or
// unmounting it, keeps the place, and a page reload starts at a new empty conversation.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { ChatItem } from "./Chat";
import { useSemiLocale } from "./locale";

/** One conversation of a chat with a history. Plain data: keep it as it is. */
export interface ChatConversation<M extends ChatItem = ChatItem> {
  id: string;
  /** The last activity in it: when the person last sent, or an answer last ended (ms since 1970). The list is ordered by it,
   *  newest first, and shows it when no message has an `at` of its own. */
  at: number;
  messages: M[];
}

/** Where the app keeps the conversations of one person. */
export interface ChatStore<M extends ChatItem = ChatItem> {
  /** Every kept conversation, in any order (`[]` for none). Called once per page load. */
  load: () => ChatConversation<M>[] | Promise<ChatConversation<M>[]>;
  /** Keep this one conversation: add it, or replace the one with the same `id`. */
  save: (conversation: ChatConversation<M>) => unknown;
  /** Forget the conversation with this `id`. Leave it out and the list offers no Delete. Also called for a conversation the
   *  person deletes and then undoes: it is `save`d again. */
  remove?: (id: string) => unknown;
}

/** What `useChatHistory` returns: pass it to `AIChat` / `ChatPanel` as `history`. */
export interface ChatHistory<M extends ChatItem = ChatItem> {
  /** The conversation on screen; null = a new one, nothing sent yet. */
  id: string | null;
  /** Its messages. */
  messages: M[];
  /** One of them is still `pending`. */
  busy: boolean;
  /** The text in its reply box, kept while the chat is closed. */
  draft: string;
  setDraft(text: string): void;
  /**
   * Adds to the conversation on screen and returns its id. The first send of a new conversation makes it an item of the
   * list. Call it first in `onSend`, before any `await`: the person's message and the `pending` answer together.
   */
  send(...messages: M[]): string;
  /** Changes the messages of conversation `id` (a streaming answer), whichever is on screen by now. */
  update(id: string, change: (messages: M[]) => M[]): void;
  /** What the list shows, newest first: every conversation the person has sent in. */
  conversations: ChatConversation<M>[];
  /** `load` has not answered yet. */
  loading: boolean;
  /** The list is on screen, not a conversation. */
  listOpen: boolean;
  showList(): void;
  /** Puts conversation `id` on screen. */
  open(id: string): void;
  /** Puts a new, empty conversation on screen. */
  start(): void;
  /**
   * Deletes conversation `id` (the list's ⋯ menu): at once, from the list and from the store. Returns what brings it back
   * (the toast's "Hoàn tác"). `undefined` when the store has no `remove`: the list then has no Delete.
   */
  remove?: (id: string) => () => void;
  /** For the chat itself: changes when another conversation is put on screen. */
  view: number;
}

type State = {
  all: ChatConversation[];
  id: string | null;
  listOpen: boolean;
  view: number;
  load: "idle" | "loading" | "done" | "failed";
  drafts: Record<string, string>;
};

const EMPTY: State = { all: [], id: null, listOpen: false, view: 0, load: "idle", drafts: {} };
/** A streaming answer is kept this often; anything else at once. */
const SAVE_EVERY = 1000;

const sent = (c: ChatConversation) => c.messages.some((m) => m.role === "user");
const report = (error: unknown) => console.error("useChatHistory:", error);
/** Not `crypto.randomUUID`: a phone trying a dev server over http has none. */
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** After a reload nothing is on its way: a message still sending did not go, an answer with no text was cut off. */
const restore = (c: ChatConversation, interrupted: string): ChatConversation => ({
  ...c,
  messages: c.messages.map((m) => {
    if (m.pending) return { ...m, pending: false, error: m.error ?? (m.content ? undefined : interrupted) };
    return m.status === "sending" ? { ...m, status: "failed" as const } : m;
  }),
});

/** `"local"`: this browser's localStorage, one key per name. */
function localStore(name: string): ChatStore {
  const key = `semi-chat:${name}`;
  const read = (): ChatConversation[] => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(kept) ? kept : [];
    } catch {
      return [];
    }
  };
  return {
    load: read,
    save: (c) => localStorage.setItem(key, JSON.stringify([c, ...read().filter((x) => x.id !== c.id)])),
    remove: (id) => localStorage.setItem(key, JSON.stringify(read().filter((x) => x.id !== id))),
  };
}

function createSession() {
  let state = EMPTY;
  let store: ChatStore | undefined;
  let interrupted = "";
  const listeners = new Set<() => void>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const set = (next: Partial<State>) => {
    state = { ...state, ...next };
    listeners.forEach((cb) => cb());
  };
  const find = (id: string) => state.all.find((c) => c.id === id);

  const write = (id: string) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    const c = find(id);
    if (!c || !sent(c)) return;
    try {
      void Promise.resolve(store?.save(c)).catch(report);
    } catch (error) {
      report(error);
    }
  };
  const load = () => {
    if (!store || state.load === "loading" || state.load === "done") return;
    set({ load: "loading" });
    const from = store;
    // `from.load()`, not the bare function: an app's store may be a class instance
    void new Promise<ChatConversation[]>((resolve) => resolve(from.load())).then(
      (kept) => {
        const here = new Set(state.all.map((c) => c.id));
        set({ load: "done", all: [...state.all, ...(kept ?? []).filter((c) => !here.has(c.id)).map((c) => restore(c, interrupted))] });
      },
      (error) => {
        report(error);
        set({ load: "failed" }); // the next look at the list tries again
      },
    );
  };
  // what is still waiting to be kept goes when the page does
  if (typeof window !== "undefined") window.addEventListener("pagehide", () => [...timers.keys()].forEach(write));

  return {
    subscribe: (cb: () => void) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    get: () => state,
    use: (next: ChatStore) => {
      store = next;
    },
    load: (interruptedText: string) => {
      interrupted = interruptedText;
      load();
    },
    send: (...messages: ChatItem[]) => {
      const id = state.id ?? newId();
      const at = Date.now();
      const next = { id, at, messages: [...(find(id)?.messages ?? []), ...messages.map((m) => (m.at === undefined ? { ...m, at } : m))] };
      set({ all: [next, ...state.all.filter((c) => c.id !== id)], id, listOpen: false });
      write(id);
      return id;
    },
    update: (id: string, change: (messages: ChatItem[]) => ChatItem[]) => {
      const old = find(id);
      if (!old) return;
      // an answer that ends is the conversation's last activity
      const at = Date.now();
      let ended = false;
      const messages = change(old.messages).map((m, i) => {
        const was = old.messages[i];
        if (!was?.pending || m.pending || m.at !== was.at) return m;
        ended = true;
        return { ...m, at };
      });
      const next = { ...old, messages, at: ended ? at : old.at };
      set({ all: state.all.map((c) => (c.id === id ? next : c)) });
      if (!next.messages.some((m) => m.pending)) write(id);
      else if (!timers.has(id)) timers.set(id, setTimeout(() => write(id), SAVE_EVERY));
    },
    remove: (id: string) => {
      const gone = find(id);
      if (!gone) return () => {};
      clearTimeout(timers.get(id));
      timers.delete(id);
      const shown = state.id === id;
      set({ all: state.all.filter((c) => c.id !== id), ...(shown ? { id: null, view: state.view + 1 } : {}) });
      try {
        void Promise.resolve(store?.remove?.(id)).catch(report);
      } catch (error) {
        report(error);
      }
      return () => {
        if (find(id)) return;
        set({ all: [restore(gone, interrupted), ...state.all] }); // an answer that was on its way is not coming
        write(id);
      };
    },
    setDraft: (text: string) => set({ drafts: { ...state.drafts, [state.id ?? ""]: text } }),
    showList: () => {
      set({ listOpen: true });
      if (state.load === "failed") load();
    },
    open: (id: string) => {
      if (find(id)) set({ id, listOpen: false, view: id === state.id ? state.view : state.view + 1 });
    },
    start: () => set({ id: null, listOpen: false, view: state.id === null ? state.view : state.view + 1 }),
  };
}

// one per name for as long as the page lives: the hook may unmount with the chat
const sessions = new Map<string, ReturnType<typeof createSession>>();
function sessionOf(name: string) {
  if (typeof window === "undefined") return createSession(); // on the server nothing is shared between requests
  let session = sessions.get(name);
  if (!session) sessions.set(name, (session = createSession()));
  return session;
}

/**
 * The conversations of an app-wide chat: `const history = useChatHistory(`assistant:${user.id}`, store)`, then
 * `<AIChat history={history} onSend={…} />`. The chat gets a list of the old conversations and a way back to it.
 *
 * `name` says which chat of whom: put the signed-in user in it, so another account never sees these. `store` is where
 * they stay after a reload: `"local"` (this browser) or the app's own `{ load, save }`.
 */
export function useChatHistory<M extends ChatItem = ChatItem>(name: string, store: ChatStore<M> | "local"): ChatHistory<M> {
  const t = useSemiLocale();
  const session = useMemo(() => sessionOf(name), [name]);
  session.use((store === "local" ? localStore(name) : store) as ChatStore);
  const state = useSyncExternalStore(session.subscribe, session.get, () => EMPTY);
  useEffect(() => session.load(t.chatInterrupted), [session, t.chatInterrupted]);

  const removable = store === "local" || !!store.remove;
  return useMemo(() => {
    const messages = (state.all.find((c) => c.id === state.id)?.messages ?? []) as M[];
    return {
      id: state.id,
      messages,
      busy: messages.some((m) => m.pending),
      draft: state.drafts[state.id ?? ""] ?? "",
      conversations: state.all.filter(sent).sort((a, b) => b.at - a.at) as ChatConversation<M>[],
      loading: state.load === "idle" || state.load === "loading",
      listOpen: state.listOpen,
      view: state.view,
      setDraft: session.setDraft,
      send: session.send as (...messages: M[]) => string,
      update: session.update as unknown as (id: string, change: (messages: M[]) => M[]) => void,
      showList: session.showList,
      open: session.open,
      start: session.start,
      remove: removable ? session.remove : undefined,
    };
  }, [session, state, removable]);
}

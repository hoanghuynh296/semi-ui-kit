"use client";

// Internal (not exported from index): what a phone's chunked list remembers so that Back shows it as it was left (C-130):
// how many chunks were loaded and where it was scrolled, per history entry. The entry holds a token in `history.state`
// (it survives Back, Forward and a reload); what belongs to the token is in memory and sessionStorage. A new visit is a
// new entry without a token, so it starts at the first chunk.
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { LIST_MEMORY } from "./urlState";

type Saved = { key: string; chunks: number; top: number };
const memory = new Map<string, Saved>();
const STORE = "semi-list:";

function tokenOf(id: string): string | undefined {
  return (window.history.state as { [LIST_MEMORY]?: Record<string, string> } | null)?.[LIST_MEMORY]?.[id];
}

function load(token: string): Saved | undefined {
  const held = memory.get(token);
  if (held) return held;
  try {
    return JSON.parse(window.sessionStorage.getItem(STORE + token) ?? "null") ?? undefined;
  } catch {
    return undefined; // no storage (private mode)
  }
}

/** Not yet in sessionStorage: a scroll event comes every frame, a write each is too much (JSON + a synchronous store). */
const unsaved = new Set<string>();
let frame = 0;

/** Writes what changed since the last write: once per frame while scrolling, at once on a click and on pagehide. */
function persist() {
  cancelAnimationFrame(frame);
  frame = 0;
  for (const token of unsaved) {
    try {
      const saved = memory.get(token);
      if (saved) window.sessionStorage.setItem(STORE + token, JSON.stringify(saved));
    } catch {
      /* no storage: memory still holds it until a reload */
    }
  }
  unsaved.clear();
}

/** The position is in memory now; the store follows within a frame (or `now`). */
function save(token: string, saved: Saved, now = false) {
  memory.set(token, saved);
  unsaved.add(token);
  if (now) persist();
  else if (!frame) frame = requestAnimationFrame(persist);
}

/** What scrolls the list: the first ancestor that does (AppShell's card), else the window. */
function scrollerOf(el: HTMLElement): HTMLElement {
  for (let node = el.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return (document.scrollingElement ?? document.documentElement) as HTMLElement;
}

export interface ListMemory {
  /** Chunks loaded (1 at first). */
  chunks: number;
  /** One more chunk, unless more than `chunks` were asked for already. */
  more: (chunks: number) => void;
  /** An element of the list's end: it says where the list is and whether it is on screen. */
  anchor: RefObject<HTMLDivElement | null>;
  /** This entry's token, for what a caller keeps of its own (made on the first call). */
  token: () => string;
  /** Internal: the scroll position still to put back. */
  pending: RefObject<Saved | null>;
}

/**
 * `id` tells the lists of one page apart, `key` is the result set (query, sort, page size): another one starts at the
 * first chunk. `on`: a phone, where the list is chunked. `onRestore` runs when an entry that was left is shown again.
 */
export function useListMemory(id: string, key: string, on: boolean, onRestore?: (token: string) => void): ListMemory {
  const [held, setHeld] = useState({ key, chunks: 1 });
  if (held.key !== key) setHeld({ key, chunks: 1 });
  const chunks = held.key === key ? held.chunks : 1;
  const anchor = useRef<HTMLDivElement>(null);
  const pending = useRef<Saved | null>(null);
  const own = useRef("");
  const restored = useRef(onRestore);
  restored.current = onRestore;

  const token = useCallback(() => {
    const at = tokenOf(id) ?? (own.current || Math.random().toString(36).slice(2));
    own.current = at;
    if (tokenOf(id) !== at) {
      const state = window.history.state as Record<string, unknown> | null;
      // the rest of the state (Next's own) is kept, so its router takes this as no navigation
      window.history.replaceState({ ...state, [LIST_MEMORY]: { ...(state?.[LIST_MEMORY] as object), [id]: at } }, "");
    }
    return at;
  }, [id]);

  // on mount, and again when a page that was kept hidden is shown (Next's Activity re-runs effects): the entry's list back
  useLayoutEffect(() => {
    pending.current = null;
    if (!on) return;
    const at = tokenOf(id);
    const saved = at ? load(at) : undefined;
    if (!at || !saved || saved.key !== key) return;
    own.current = at;
    pending.current = saved;
    setHeld({ key, chunks: saved.chunks });
    restored.current?.(at);
    // the person has started to scroll: leave it to them
    const drop = () => void (pending.current = null);
    window.addEventListener("touchstart", drop, { once: true, passive: true });
    window.addEventListener("wheel", drop, { once: true, passive: true });
    return () => {
      window.removeEventListener("touchstart", drop);
      window.removeEventListener("wheel", drop);
    };
    // `key` too: one read from the URL may arrive after hydration (a new result set finds nothing saved under its key)
  }, [on, id, key]);

  useLayoutEffect(() => {
    if (!on) return;
    const path = window.location.pathname;
    const keep = (e?: Event) => {
      const el = anchor.current;
      // not while the list is hidden (a record in its place) or its page is left, nor before it is put back
      if (pending.current || !el?.getClientRects().length || window.location.pathname !== path) return;
      // a scroll only updates memory (the store follows within a frame); a click, pagehide and the first call write at once
      save(token(), { key, chunks, top: scrollerOf(el).scrollTop }, e?.type !== "scroll");
    };
    keep();
    document.addEventListener("scroll", keep, { capture: true, passive: true });
    // before the click that opens a record goes anywhere
    document.addEventListener("click", keep, true);
    // and before a reload, whose last scroll event may not have come
    window.addEventListener("pagehide", keep);
    return () => {
      persist();
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("scroll", keep, { capture: true });
      document.removeEventListener("click", keep, true);
    };
  }, [on, key, chunks, token]);

  const more = useCallback((seen: number) => setHeld((h) => (h.chunks === seen ? { ...h, chunks: seen + 1 } : h)), []);
  return { chunks, more, anchor, token, pending };
}

/** Put the scroll position back once the rows of every chunk are on screen (`ready`). Call after `useListMemory`. */
export function useListScroll(list: ListMemory, ready: boolean) {
  useLayoutEffect(() => {
    const saved = list.pending.current;
    const el = list.anchor.current;
    if (!saved || !ready || list.chunks !== saved.chunks || !el?.getClientRects().length) return;
    const put = () => {
      scrollerOf(el).scrollTop = saved.top;
    };
    put();
    // once more after the browser's and the router's own handling of Back
    requestAnimationFrame(() => {
      put();
      list.pending.current = null;
    });
  });
}

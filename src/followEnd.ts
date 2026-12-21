"use client";

// Internal: how a conversation follows its newest message (ChatList, MessageThread). It opens at the end; the reader's
// own message is always scrolled to, wherever they were; anything else is followed only while they are at the end (else
// `away`: the caller shows "jump to latest"). `openAtStart` (MessageThread): opening never goes past the start of the
// newest message, so a long one is read from its beginning. Own messages carry `data-own`, all messages `data-message`.
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** A composer says it sent: it bubbles from the form, so a custom bubble without `data-own` is followed too. */
export const MESSAGE_SENT = "semi:message-sent";
/** Within this many px of the end counts as "at the bottom". */
const STICK_SLACK = 32;

/** The element that scrolls `el`: its nearest scrolling ancestor, else the document. */
function scrollParent(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return (document.scrollingElement ?? document.documentElement) as HTMLElement;
}

/** px at the top of `el` covered by a header stuck over `content` (a `ReaderHeader`), or kept clear by scroll padding. */
function coveredTop(content: HTMLElement, el: HTMLElement) {
  let cover = parseFloat(getComputedStyle(el).scrollPaddingTop) || 0;
  for (let node: HTMLElement | null = content; node && node !== el; node = node.parentElement) {
    for (let s = node.previousElementSibling; s; s = s.previousElementSibling) {
      const { position, top } = getComputedStyle(s);
      if (position === "sticky" && top !== "auto") cover = Math.max(cover, parseFloat(top) + (s as HTMLElement).offsetHeight);
    }
  }
  return cover;
}

export function useFollowEnd(
  /** The element that holds the messages. */
  ref: RefObject<HTMLElement | null>,
  {
    own = false,
    hold,
    resetKey,
    openAtStart = false,
  }: {
    /** `ref` scrolls itself; else its nearest scrolling ancestor does. */
    own?: boolean;
    /** True: stay at the top (only an intro is showing). */
    hold?: RefObject<boolean>;
    /** Another conversation: open it again. */
    resetKey?: unknown;
    /** Open no further than the start of the newest message. */
    openAtStart?: boolean;
  } = {},
) {
  const [away, setAway] = useState(false);
  /** px a composer stuck over the end covers: the jump button stands above it. */
  const [covered, setCovered] = useState(0);
  const handlers = useRef({ onScroll: () => {}, jump: () => {} });

  useLayoutEffect(() => {
    const content = ref.current;
    if (!content) return;
    const el = own ? content : scrollParent(content);
    let stick = true;
    /** Still where it opened: the reader has not moved and nothing was said since. */
    let opening = openAtStart;
    /** scrollTop the hook last set itself while following (0: none to compare with). */
    let pinned = 0;
    let composer: HTMLElement | null = null;
    const all = () => content.querySelectorAll("[data-own]");
    let count = all().length;
    let lastOwn = all()[count - 1];
    let tail: Element | undefined;
    const unstick = (value: boolean) => {
      stick = !value;
      setAway(value);
    };
    const end = () => {
      el.scrollTop = el.scrollHeight;
      pinned = el.scrollTop;
    };
    const toStartOfNewest = () => {
      const last = el.scrollHeight - el.clientHeight;
      let top = last;
      if (tail) {
        const view = el === document.scrollingElement ? 0 : el.getBoundingClientRect().top + el.clientTop;
        // 8px of air above it
        top = Math.min(last, Math.max(0, tail.getBoundingClientRect().top - view + el.scrollTop - coveredTop(content, el) - 8));
      }
      el.scrollTop = top;
      pinned = el.scrollTop;
      unstick(last - pinned >= STICK_SLACK);
    };
    const toEnd = () => {
      opening = false;
      unstick(false);
      end();
    };
    const measure = () => {
      if (own) return;
      const next = el.querySelector<HTMLElement>('[data-composer="sticky"]');
      if (next !== composer) {
        if (composer) ro.unobserve(composer);
        if (next) ro.observe(next);
        composer = next;
      }
      setCovered(composer ? Math.round(composer.offsetHeight + (parseFloat(getComputedStyle(composer).bottom) || 0)) : 0);
    };
    const follow = () => {
      measure();
      const mine = all();
      const last = mine[mine.length - 1];
      // appended after what was the newest message: an older page loaded above, or a replaced id, is not a send
      const sent = mine.length > count && last !== lastOwn && (!tail?.isConnected || Boolean(tail.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING));
      count = mine.length;
      lastOwn = last;
      const messages = content.querySelectorAll("[data-message]");
      const before = tail;
      tail = messages[messages.length - 1];
      if (hold?.current) {
        el.scrollTop = 0;
        return;
      }
      // history that arrives in a thread still empty is its opening, not a send
      if (sent && (before || !opening)) return toEnd();
      if (before && before !== tail) opening = false;
      // The reader scrolled up since the last pin, but the scroll event has not run yet (a stream tick came first): stop
      // following instead of pulling them back down.
      if ((stick || opening) && pinned && el.scrollTop < Math.min(pinned, el.scrollHeight - el.clientHeight) - 2) {
        opening = false;
        unstick(true);
      }
      if (opening) return toStartOfNewest();
      if (stick) end();
    };
    handlers.current = {
      onScroll: () => {
        if (opening && Math.abs(el.scrollTop - pinned) > 2) opening = false;
        const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_SLACK;
        if (bottom) pinned = el.scrollTop;
        unstick(!bottom);
      },
      jump: () => {
        opening = false;
        unstick(false);
        pinned = 0; // the smooth scroll passes lower positions on its way down: not the reader scrolling up
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      },
    };

    const ro = new ResizeObserver(follow);
    const mo = new MutationObserver(follow);
    setAway(false);
    follow();
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    ro.observe(el);
    if (!own) ro.observe(content);
    const doc = el === document.scrollingElement;
    const scrolls: HTMLElement | Window = doc ? window : el;
    const onScroll = () => handlers.current.onScroll();
    if (!own) scrolls.addEventListener("scroll", onScroll, { passive: true });
    // the composer is beside a list that scrolls itself
    const hears = own ? (content.parentElement?.parentElement ?? content) : el;
    const onSent = () => {
      if (hold) hold.current = false;
      pinned = 0;
      toEnd();
    };
    hears.addEventListener(MESSAGE_SENT, onSent);
    // a tap or a key in the reply box: from here the keyboard must not move what they are reading
    const onFocus = (e: Event) => {
      if ((e.target as Element).closest("[data-composer]")) opening = false;
    };
    if (!own) el.addEventListener("focusin", onFocus);
    return () => {
      mo.disconnect();
      ro.disconnect();
      if (!own) scrolls.removeEventListener("scroll", onScroll);
      hears.removeEventListener(MESSAGE_SENT, onSent);
      el.removeEventListener("focusin", onFocus);
    };
  }, [ref, own, hold, resetKey, openAtStart]);

  return {
    away,
    covered,
    /** `onScroll` of a `ref` that scrolls itself. */
    onScroll: () => handlers.current.onScroll(),
    jump: () => handlers.current.jump(),
  };
}

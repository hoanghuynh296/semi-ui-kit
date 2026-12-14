"use client";

// Internal: how a conversation follows its newest message (ChatList, MessageThread). It opens at the end; the reader's
// own message is always scrolled to, wherever they were; anything else is followed only while they are at the end (else
// `away`: the caller shows "jump to latest"). Own messages carry `data-own`, all messages `data-message`.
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

export function useFollowEnd(
  /** The element that holds the messages. */
  ref: RefObject<HTMLElement | null>,
  {
    own = false,
    hold,
    resetKey,
  }: {
    /** `ref` scrolls itself; else its nearest scrolling ancestor does. */
    own?: boolean;
    /** True: stay at the top (only an intro is showing). */
    hold?: RefObject<boolean>;
    /** Another conversation: open at its end again. */
    resetKey?: unknown;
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
    const toEnd = () => {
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
      tail = messages[messages.length - 1];
      if (hold?.current) {
        el.scrollTop = 0;
        return;
      }
      if (sent) return toEnd();
      // The reader scrolled up since the last pin, but the scroll event has not run yet (a stream tick came first): stop
      // following instead of pulling them back down.
      if (stick && pinned && el.scrollTop < Math.min(pinned, el.scrollHeight - el.clientHeight) - 2) unstick(true);
      if (stick) end();
    };
    handlers.current = {
      onScroll: () => {
        const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_SLACK;
        if (bottom) pinned = el.scrollTop;
        unstick(!bottom);
      },
      jump: () => {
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
    return () => {
      mo.disconnect();
      ro.disconnect();
      if (!own) scrolls.removeEventListener("scroll", onScroll);
      hears.removeEventListener(MESSAGE_SENT, onSent);
    };
  }, [ref, own, hold, resetKey]);

  return {
    away,
    covered,
    /** `onScroll` of a `ref` that scrolls itself. */
    onScroll: () => handlers.current.onScroll(),
    jump: () => handlers.current.jump(),
  };
}

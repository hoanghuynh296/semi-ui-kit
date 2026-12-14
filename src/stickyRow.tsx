"use client";

// The sticky row of a page (StickyContextBar, a sticky tab bar) on a phone (owner decision, docs/DECISIONS.md): once it
// is stuck the screen's top is that row alone, with no title bar above it and no action buttons beside it. A way back,
// where the screen has one, moves to the start of the row. CSS shows it from `data-stuck` (styles/base-global.css).
// Internal: nothing here is exported.
import React, { createContext, useContext, useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { LargeTitleContext } from "./largeTitle";
import { useSemiLocale } from "./locale";
import { isPhone, ShellPhoneContext, subscribePhone } from "./shellPhone";
import type { SubTitle } from "./subTitle";
import { findScroller, stickEdge } from "./stickyBar";
import { STICKY_TABS } from "../styles/surfaces";
import { cn, FOCUS_RING } from "../styles/utils";

/** A two-column Page's item screen on a phone: its way back to the list (else AppShell's parent screen, if any). */
export const StickyBackContext = createContext<SubTitle | null>(null);

/** Tells the page's title bar that a sticky row is on screen (not in a hidden pane, not in a dialog), so it keeps no title. */
export function useStickyRow(ref: RefObject<HTMLElement | null>, enabled = true) {
  const store = useContext(LargeTitleContext);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !store || !el) return;
    const owner = {};
    const put = () => store.setRow(owner, el.getClientRects().length > 0 && !el.closest('[role="dialog"]'));
    put();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(put);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      store.setRow(owner, false);
    };
  }, [ref, enabled, store]);
}

/** The `‹` of a stuck row on a phone: first in the row, drawn only while it is stuck (CSS). */
export function StuckBack() {
  const item = useContext(StickyBackContext);
  const parent = useContext(ShellPhoneContext)?.back ?? null;
  const t = useSemiLocale();
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  if (!phone || (!item && !parent)) return null;
  const cls = cn("size-11 shrink-0 rounded-full items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING);
  const icon = <Icon name="back" size="lg" />;
  return item ? (
    <button type="button" data-stuck-back="" onClick={item.back} aria-label={`${t.backToList}: ${item.label}`} className={cls}>
      {icon}
    </button>
  ) : (
    <Link data-stuck-back="" href={parent!.href} aria-label={`${t.back}: ${parent!.label}`} className={cls}>
      {icon}
    </Link>
  );
}

/** `data-stuck` on a sticky strip while the content has scrolled under it. */
function useStuck(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mark = () => {
      const scroller = findScroller(el);
      const edge = scroller ? stickEdge(scroller) : 0;
      const scrolled = scroller ? scroller.scrollTop : window.scrollY;
      const top = parseFloat(getComputedStyle(el).top) || 0;
      el.toggleAttribute("data-stuck", el.getClientRects().length > 0 && scrolled > 0 && el.getBoundingClientRect().top - edge <= top + 0.5);
    };
    mark();
    // capture: whichever box scrolls, a scroll does not bubble
    document.addEventListener("scroll", mark, { capture: true, passive: true });
    window.addEventListener("resize", mark);
    return () => {
      document.removeEventListener("scroll", mark, { capture: true });
      window.removeEventListener("resize", mark);
      el.removeAttribute("data-stuck");
    };
  }, [ref]);
}

/** The strip of a sticky tab bar (`STICKY_TABS`). */
export function StickyStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useStuck(ref);
  useStickyRow(ref);
  return (
    <div ref={ref} data-sticky-tabs="" className={cn(STICKY_TABS, className)}>
      <StuckBack />
      {children}
    </div>
  );
}

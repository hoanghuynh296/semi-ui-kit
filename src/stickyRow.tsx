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
import { isPhone, subscribePhone } from "./phoneQuery";
import { ShellPhoneContext } from "./shellPhone";
import type { SubTitle } from "./subTitle";
import { findScroller, stickEdge } from "./stickyBar";
import { STICKY_TABS } from "../styles/surfaces";
import { cn, FOCUS_RING } from "../styles/utils";

/** A two-column Page's item screen on a phone: its way back to the list (else AppShell's parent screen, if any). */
export const StickyBackContext = createContext<SubTitle | null>(null);

/** Tells the page's title bar that a sticky row is on screen (not in a hidden pane, not in a dialog), so it keeps no title.
 * A record open in place of its list hides the row but keeps the page one with a row: nothing above it moves and the list
 * comes back where it was. */
export function useStickyRow(ref: RefObject<HTMLElement | null>, enabled = true) {
  const store = useContext(LargeTitleContext);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !store || !el) return;
    const owner = {};
    const put = () => {
      const under = () => el.closest("[data-page-column], [data-page-layout]")?.querySelector("[data-list-reader][data-reader-open]");
      store.setRow(owner, !el.closest('[role="dialog"]') && (el.getClientRects().length > 0 || Boolean(under())));
    };
    put();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(put);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      store.setRow(owner, false);
    };
  }, [ref, enabled, store]);
}

/**
 * AppShell's route header on a phone without the tab bar, on a page with a sticky row: it scrolls away with the page (the
 * card goes under it, styles/base-global.css), so the row sticks at the very top with no title bar and no header buttons
 * above it. Scrolling back to the top brings it back.
 */
export function useHeaderLeaves(ref: RefObject<HTMLElement | null>, row: boolean) {
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  useEffect(() => {
    const header = ref.current;
    const column = header?.closest<HTMLElement>("[data-shell-column]");
    const card = column?.querySelector<HTMLElement>(":scope > [data-shell-card]");
    if (!row || !phone || !header || !column || !card || !header.getClientRects().length) return;
    let height = header.offsetHeight;
    const move = () => {
      const gone = Math.min(height, Math.max(0, card.scrollTop));
      header.style.transform = gone ? `translateY(${-gone}px)` : "";
      // wholly gone: out of the tab order too
      header.style.visibility = gone >= height ? "hidden" : "";
    };
    const size = () => {
      height = header.offsetHeight;
      card.style.setProperty("--semi-header-room", `${height}px`);
      move();
    };
    column.setAttribute("data-header-leaves", "");
    size();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(size);
    ro?.observe(header);
    card.addEventListener("scroll", move, { passive: true });
    return () => {
      ro?.disconnect();
      card.removeEventListener("scroll", move);
      column.removeAttribute("data-header-leaves");
      card.style.removeProperty("--semi-header-room");
      header.style.transform = "";
      header.style.visibility = "";
    };
  }, [ref, row, phone]);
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

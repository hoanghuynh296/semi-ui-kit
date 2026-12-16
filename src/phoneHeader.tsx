"use client";

// Internal (not exported from index): what a phone's record header shares (DetailOverlay, ReaderHeader): below md the
// header holds back and the actions, the large title is in the body, and once that has scrolled away the header shows
// the title and the sub line, one line each. From md the same pieces draw a detail panel's header (rowTitle.tsx).
import React, { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { isPhone, subscribePhone } from "./phoneQuery";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { cn } from "../styles/utils";

/** Below md. False on the server and during hydration. */
export const usePhone = () => useSyncExternalStore(subscribePhone, isPhone, () => false);

// a few px early: the last strip of the title still shows
const under = (head: HTMLElement, el: HTMLElement) => el.getBoundingClientRect().bottom <= head.getBoundingClientRect().bottom + 8;

/** Whether a title has gone under the header above it, in whatever scrolls (both are in the DOM while `on`). `gone`
 * (a constant) reads it another way. */
export function useScrolledPast(bar: RefObject<HTMLElement | null>, title: RefObject<HTMLElement | null>, on: boolean, gone = under) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const head = bar.current;
    const el = title.current;
    if (!on || !head || !el) return setPast(false);
    const read = () => setPast(el.getClientRects().length > 0 && gone(head, el));
    read();
    document.addEventListener("scroll", read, { capture: true, passive: true });
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
    sizes?.observe(el);
    sizes?.observe(document.documentElement);
    return () => {
      document.removeEventListener("scroll", read, { capture: true });
      sizes?.disconnect();
    };
  }, [bar, title, on, gone]);
  return past;
}

/** The text an element shows, read again after every render of the caller. */
export function useShownText(ref: RefObject<HTMLElement | null>) {
  const [text, setText] = useState("");
  useEffect(() => {
    const el = ref.current;
    const next = (el?.innerText ?? el?.textContent ?? "").replace(/\s+/g, " ").trim();
    setText(next);
  });
  return text;
}

const LINE = "min-w-0 truncate semi-marks pb-(--semi-marks) -mb-(--semi-marks) motion-safe:[transition:opacity_var(--motion-hover)]";

/** The header's copy of a large title and its sub line, one line each: out of the accessibility tree, and only its
 * opacity changes, so the header never moves. */
export function BarLines({ title, sub, on, className, state, size = "text-ui" }: { title: string; sub?: string; on: boolean; className?: string; state?: RecordState; size?: "text-ui" | "text-lead" }) {
  const shown = on ? "opacity-100" : "opacity-0";
  return (
    <span aria-hidden data-bar-lines="" className={cn("flex flex-col justify-center min-w-0 pointer-events-none", className)}>
      {state ? (
        <span className={cn("flex items-center gap-1.5 min-w-0", size, "motion-safe:[transition:opacity_var(--motion-hover)]", shown)}>
          <span data-bar-title="" className={cn(LINE, "font-semibold text-strong")}>
            {title}
          </span>
          <StateMark state={state} size="sm" />
        </span>
      ) : (
        <span data-bar-title="" className={cn(LINE, size, "font-semibold text-strong", shown)}>
          {title}
        </span>
      )}
      {sub && (
        <span data-bar-sub="" className={cn(LINE, "text-chrome text-muted", shown)}>
          {sub}
        </span>
      )}
    </span>
  );
}

/** A header's actions in a phone's order (H2, H3): the main one, written first, goes last (top right), the others left
 * of it. DOM order is the visual order. A single child that renders several buttons is ordered by CSS (`className`). */
export function phoneOrder(actions: React.ReactNode): { nodes: React.ReactNode[]; className: string } {
  const list = React.isValidElement<{ children?: React.ReactNode }>(actions) && actions.type === React.Fragment ? actions.props.children : actions;
  const parts = React.Children.toArray(list);
  return parts.length > 1 ? { nodes: [...parts.slice(1), parts[0]], className: "" } : { nodes: parts, className: "*:first:order-last" };
}

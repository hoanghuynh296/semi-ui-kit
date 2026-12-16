"use client";

// Internal (not exported from index): a detail panel's title from md (ReaderHeader, DetailOverlay). The panel's header is
// a row of fixed height, clear at rest; the whole title is in the scrolling content, drawn up into that row between what
// stands at its two ends. Once the content has scrolled, the row turns solid and its one-line copy (phoneHeader.tsx
// `BarLines`) fades in. Nothing changes size, and nothing writes a scroll position.
import { useLayoutEffect, useState, type RefObject } from "react";

/** For `useScrolledPast`: the content has moved under the row (8px, before the title's first line is clipped). The
 * title's block starts where the row does until something scrolls. */
export const scrolledUnder = (row: HTMLElement, block: HTMLElement) => row.getBoundingClientRect().top - block.getBoundingClientRect().top > 8;

type Slot = { paddingLeft: number; paddingRight: number; room: number };

/** The side paddings that put the title's block in the place of the row's copy (clear of Back and of the actions), and
 * that copy's width: the room the title has. Null until measured (and while `on` is false): the caller's classes hold
 * the room meanwhile. */
export function useTitleSlot(row: RefObject<HTMLElement | null>, block: RefObject<HTMLElement | null>, on: boolean) {
  const [slot, setSlot] = useState<Slot | null>(null);
  useLayoutEffect(() => {
    const bar = row.current;
    const el = block.current;
    const copy = bar?.querySelector<HTMLElement>(":scope > [data-bar-lines]");
    if (!on || !bar || !el || !copy) return setSlot(null);
    const read = () => {
      if (!bar.getClientRects().length) return;
      const [c, b] = [copy.getBoundingClientRect(), el.getBoundingClientRect()];
      const pad = parseFloat(getComputedStyle(bar).paddingRight) || 0;
      // a block narrower than the row (a column beside another one) keeps the row's own padding
      const next = { paddingLeft: Math.max(0, c.left - b.left), paddingRight: Math.max(pad, b.right - c.right), room: c.width };
      setSlot((now) => (now && now.paddingLeft === next.paddingLeft && now.paddingRight === next.paddingRight && now.room === next.room ? now : next));
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(read);
    for (const each of [bar, el, copy]) sizes.observe(each);
    return () => sizes.disconnect();
  });
  return slot;
}

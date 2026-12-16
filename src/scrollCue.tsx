// Internal (not exported from index.ts). "More than fits sideways" for a horizontal row (FilterChipRow, Tabs): the row
// fades into whatever surface is behind it (a mask, so page / card / panel, light and dark all work) with a bare
// chevron button on each side that has more. The one gradient exception: an edge fade that says there is more.
import React, { useEffect, useState, type CSSProperties, type RefObject } from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

// spacing-token multiples; in a mask only the alpha counts, so any opaque colour token does
const GONE = "calc(var(--spacing) * 5)";
const FADE = "calc(var(--spacing) * 17)";
const OPAQUE = "var(--color-strong)";

/** How far the fade reaches into a row, in px: the row's scroll-padding, so it follows the spacing token. */
export const cueInset = (el: HTMLElement) => parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;

const ARROW =
  "absolute inset-y-0 z-10 w-8 semi-touch:w-(--semi-touch-target) flex motion-safe:active:scale-(--motion-press-icon) items-center rounded-control bg-transparent text-body hover:text-strong transition-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid cursor-pointer";

/**
 * Where a chevron goes: the first item not fully clear of that side's fade lands just inside the other one, never past
 * either end (iOS WebKit keeps a smooth scroll's out-of-range target as blank space until the next swipe).
 */
function cueTarget(el: HTMLElement, dir: 1 | -1): number {
  const max = el.scrollWidth - el.clientWidth;
  const from = el.scrollLeft;
  const view = el.clientWidth;
  const inset = cueInset(el);
  const origin = el.getBoundingClientRect().left + el.clientLeft - from;
  const items = Array.from(el.children, (child) => {
    const r = child.getBoundingClientRect();
    return { left: r.left - origin, right: r.right - origin, width: r.width };
  }).filter((i) => i.width > 0);
  let to: number | undefined;
  if (dir === 1) {
    const item = items.find((i) => i.right > from + view - inset + 1);
    if (item) to = item.left - inset;
  } else {
    const item = items.reverse().find((i) => i.left < from + inset - 1);
    if (item) to = item.right - view + inset;
  }
  // a row too narrow, or an item too wide, to clear both fades: still move on
  if (to === undefined || (to - from) * dir < 1) to = from + dir * view * 0.6;
  // an end that is closer than a fade is reached now: no sliver left for one more click
  if (dir === -1) return to < inset ? 0 : Math.round(to);
  return to > max - inset ? max : Math.round(to);
}

/**
 * Wrap the scroller in a `relative` box as `{prev}<div ref={ref} style={style}/>{next}`. `deps` re-measure when the
 * row's content changes.
 */
export function useScrollCue(ref: RefObject<HTMLElement | null>, deps: readonly unknown[]) {
  const t = useSemiLocale();
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = { left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 };
      // an arrow that is about to go away hands its focus to the row
      const side = (document.activeElement as HTMLElement | null)?.dataset.scrollArrow as "left" | "right" | undefined;
      if (side && !next[side] && el.parentElement?.contains(document.activeElement)) {
        const items = el.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not(:disabled)');
        items[side === "left" ? 0 : items.length - 1]?.focus({ preventScroll: true });
      }
      setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(el);
    for (const child of Array.from(el.children)) ro?.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, deps);

  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: cueTarget(el, dir), behavior: "smooth" });
  };
  const from = edges.left ? `transparent ${GONE}, ${OPAQUE} ${FADE}` : `${OPAQUE} 0`;
  const to = edges.right ? `${OPAQUE} calc(100% - ${FADE}), transparent calc(100% - ${GONE})` : `${OPAQUE} 100%`;
  const mask = `linear-gradient(to right, ${from}, ${to})`;
  const style: CSSProperties = { maskImage: mask, WebkitMaskImage: mask, scrollPaddingInline: FADE };

  return {
    style,
    prev: edges.left && (
      <button type="button" onClick={() => scroll(-1)} aria-label={t.scrollLeft} title={t.scrollLeft} data-scroll-arrow="left" className={cn(ARROW, "left-0 justify-start")}>
        <Icon name="back" size="sm" className="icon-unset-4" />
      </button>
    ),
    next: edges.right && (
      <button type="button" onClick={() => scroll(1)} aria-label={t.scrollRight} title={t.scrollRight} data-scroll-arrow="right" className={cn(ARROW, "right-0 justify-end")}>
        <Icon name="chevron" size="sm" className="icon-unset-4" />
      </button>
    ),
  };
}

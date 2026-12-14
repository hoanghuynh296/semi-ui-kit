"use client";

// Internal: where a field's list stands below md (round 113u F1): beside its field, never over it, inside what is
// visible above the on-screen keyboard (`visualViewport`). From md up it returns null: useAnchoredPosition places.
import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import type { AnchoredPosition } from "./floating";
import { isPhone } from "./phoneQuery";

export type PhonePosition = AnchoredPosition & {
  /** Above the field the list hangs from its own bottom edge: no `bottom`, which iOS measures from a box that does not
   *  shrink with the keyboard while `innerHeight` may. */
  translate?: string;
};

/** Room under the field (about four rows) below which a picker scrolls its field up. */
const ENOUGH = 200;
/** The list is never shorter: past the screen's edge is better than over the field. */
const LEAST = 96;
/** Kept above a field that is scrolled up: a stuck header and the field's label. */
const HEAD = 80;

function scrollUp(el: HTMLElement, by: number, visibleTop: number) {
  for (let p = el.parentElement; p && by > 0; p = p.parentElement) {
    const root = p === document.scrollingElement;
    if (!root && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) continue;
    const keep = Math.max(root ? 0 : p.getBoundingClientRect().top, visibleTop) + HEAD;
    const delta = Math.min(by, el.getBoundingClientRect().top - keep);
    if (delta <= 0) continue;
    const before = p.scrollTop;
    p.scrollTop = before + delta;
    by -= p.scrollTop - before;
  }
}

export function usePhonePosition(
  anchorRef: RefObject<HTMLElement | null>,
  open: boolean,
  {
    align = "left",
    minWidth = 180,
    gap = 4,
    preferAbove = false,
    reveal = false,
  }: { align?: "left" | "right"; minWidth?: number; gap?: number; preferAbove?: boolean; /** A picker: scroll the field up so the list fits under it. */ reveal?: boolean } = {},
): PhonePosition | null {
  const [pos, setPos] = useState<PhonePosition | null>(null);

  const place = useCallback(
    (scroll: boolean) => {
      const el = anchorRef.current;
      if (!el || !isPhone()) return setPos(null);
      const vv = window.visualViewport;
      const top = vv?.offsetTop ?? 0;
      const bottom = top + (vv?.height ?? window.innerHeight);
      const room = () => bottom - el.getBoundingClientRect().bottom - gap - 8;
      if (scroll && reveal && room() < ENOUGH) scrollUp(el, ENOUGH - room(), top);
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(Math.max(r.width, minWidth), vw - 16);
      const left = Math.min(Math.max(8, align === "right" ? r.right - width : r.left), vw - width - 8);
      const below = room();
      const above = r.top - top - gap - 8;
      const goAbove = preferAbove ? above >= 120 || above > below : below < ENOUGH && above > below;
      const maxHeight = Math.min(320, Math.max(LEAST, goAbove ? above : below));
      setPos(goAbove ? { left, top: r.top - gap, translate: "0 -100%", minWidth: width, maxHeight } : { left, top: r.bottom + gap, minWidth: width, maxHeight });
    },
    [anchorRef, align, minWidth, gap, preferAbove, reveal],
  );

  useLayoutEffect(() => {
    if (!open) return setPos(null);
    place(true);
    const vv = window.visualViewport;
    // the keyboard came or went: the field may have to scroll up again. A scroll only follows.
    const resized = () => place(true);
    const scrolled = () => place(false);
    vv?.addEventListener("resize", resized);
    vv?.addEventListener("scroll", scrolled);
    window.addEventListener("resize", resized);
    window.addEventListener("scroll", scrolled, true);
    return () => {
      vv?.removeEventListener("resize", resized);
      vv?.removeEventListener("scroll", scrolled);
      window.removeEventListener("resize", resized);
      window.removeEventListener("scroll", scrolled, true);
    };
  }, [open, place]);

  return pos;
}

"use client";

// Internal (not exported from index.ts): `Page collapseHeader`. A fixed page whose panels scroll alone: everything above
// the body in the page column (title row, sub-nav trigger, intro, toolbar) collapses when any panel inside scrolls down,
// and opens again when a panel that is at its top is scrolled up by a new gesture (after 120ms without scroll input, so
// momentum that just arrived at the top does not open it). Pure state, no thresholds: collapsed = a panel scrolled down.
import { useEffect, type RefObject } from "react";

/** A gesture is new after this long without a wheel or scroll event. */
const FRESH_MS = 120;
/** A touch has to move this far down, at the top of a panel, to open the header. */
const TOUCH_OPEN_PX = 12;
const MOTION = "margin-top 200ms ease-out, opacity 200ms ease-out, padding-top 200ms ease-out";

export function useCollapsingHeader(columnRef: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const column = columnRef.current;
    if (!enabled || !column) return;
    const body = column.querySelector<HTMLElement>(":scope > [data-page-body]");
    if (!body) return;
    // everything above the body in its column goes away together
    const above = Array.from(column.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c !== body && Boolean(c.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING),
    );
    if (!above.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const el of above) el.style.transition = reduced ? "none" : MOTION;
    column.style.transition = reduced ? "none" : "padding-top 200ms ease-out";
    const padTop = parseFloat(getComputedStyle(column).paddingTop) || 0;
    let collapsed = false;
    let size = 0;
    const measure = () => {
      if (!collapsed) size = body.getBoundingClientRect().top - above[0].getBoundingClientRect().top;
    };
    const set = (next: boolean) => {
      if (next === collapsed) return;
      measure();
      collapsed = next;
      above.forEach((el, i) => {
        if (i === 0) el.style.marginTop = next ? `${-size}px` : "0px";
        el.style.opacity = next ? "0" : "1";
        el.style.pointerEvents = next ? "none" : "";
        el.toggleAttribute("inert", next);
      });
      column.style.paddingTop = next ? "var(--spacing-group)" : `${padTop}px`;
      column.toggleAttribute("data-collapsed", next);
    };
    const ro = new ResizeObserver(measure);
    for (const el of above) ro.observe(el);

    const last = new WeakMap<Element, number>();
    let lastScroll = 0;
    let lastWheel = 0;
    const scrollerOf = (t: EventTarget | null): HTMLElement | null => {
      let el = t instanceof HTMLElement ? t : null;
      while (el && el !== column) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
        el = el.parentElement;
      }
      return null;
    };
    const openFrom = (el: HTMLElement | null, fresh: boolean) => {
      if (collapsed && fresh && el && el.scrollTop <= 0) set(false);
    };
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !body.contains(el)) return;
      const before = last.get(el) ?? 0;
      last.set(el, el.scrollTop);
      lastScroll = performance.now();
      if (el.scrollTop > before) set(true);
    };
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      const fresh = now - lastWheel > FRESH_MS && now - lastScroll > FRESH_MS;
      lastWheel = now;
      if (e.deltaY < 0) openFrom(scrollerOf(e.target), fresh);
      else if (e.deltaY > 0 && !collapsed && scrollerOf(e.target)) set(true);
    };
    let touchY = 0;
    let touchEl: HTMLElement | null = null;
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
      touchEl = scrollerOf(e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchEl && touchEl.scrollTop <= 0 && (e.touches[0]?.clientY ?? 0) - touchY > TOUCH_OPEN_PX) {
        set(false);
        touchEl = null;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (!["ArrowUp", "PageUp", "Home"].includes(e.key)) return;
      openFrom(scrollerOf(e.target), performance.now() - lastScroll > FRESH_MS);
    };
    body.addEventListener("scroll", onScroll, { capture: true, passive: true });
    body.addEventListener("wheel", onWheel, { passive: true });
    body.addEventListener("touchstart", onTouchStart, { passive: true });
    body.addEventListener("touchmove", onTouchMove, { passive: true });
    body.addEventListener("keydown", onKey);
    return () => {
      ro.disconnect();
      body.removeEventListener("scroll", onScroll, { capture: true });
      body.removeEventListener("wheel", onWheel);
      body.removeEventListener("touchstart", onTouchStart);
      body.removeEventListener("touchmove", onTouchMove);
      body.removeEventListener("keydown", onKey);
      for (const el of above) {
        el.style.transition = el.style.marginTop = el.style.opacity = el.style.pointerEvents = "";
        el.removeAttribute("inert");
      }
      column.style.transition = column.style.paddingTop = "";
      column.removeAttribute("data-collapsed");
    };
  }, [columnRef, enabled]);
}

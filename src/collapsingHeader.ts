"use client";

// Internal (not exported from index.ts): `Page collapseHeader`. A fixed page whose panels scroll alone: everything above
// the body in the page column (title row, sub-nav trigger, intro, toolbar) collapses when a person scrolls a panel down,
// and opens again when a panel that is at its top, or no panel at all, is scrolled up by a new gesture (after 120ms
// without scroll input, so momentum that just arrived at the top does not open it).
//
// Rules that keep it safe:
// - only a person collapses it (wheel, touch, scroll keys on a focused scroller, dragging a scrollbar; a click or a tap on a row is
//   not; an overlay scrollbar, which has no width, is wheel / touch only): a scroll the app starts
//   (`scrollIntoView` on a selected row, `scrollTo`) never does;
// - it collapses only when a panel still scrolls after the panels have grown into the freed height, and it opens by
//   itself when no panel scrolls any more (content fits, a search left a short list, the window grew): no stuck state;
// - the hidden parts are `inert` (nothing to tab to, nothing for a screen reader); Shift+Tab from the first control of
//   the body, and ↑ / PageUp / Home, open it, and Shift+Tab then lands on the last control of the opened header;
// - a collapsed header is not lost to someone who cannot scroll: a "show page header" button (`data-page-reveal`, drawn by Page
//   as the first thing in the body, visually hidden until focused) is the first tab stop of the body while it is collapsed;
// - one set of listeners on the body and one ResizeObserver, all removed on unmount.
import { useEffect, type RefObject } from "react";

/** A gesture is new after this long without a wheel or scroll event. */
const FRESH_MS = 120;
/** A scroll event counts as the person's for this long after their last wheel, touch, key or pointer input. */
const INTENT_MS = 1000;
/** A touch has to move this far down, at the top of a panel, to open the header. */
const TOUCH_OPEN_PX = 12;
const MOTION = "margin-top 200ms ease-out, opacity 200ms ease-out, padding-top 200ms ease-out";
const SCROLL_DOWN_KEYS = ["ArrowDown", "PageDown", "End", " "];
const SCROLL_UP_KEYS = ["ArrowUp", "PageUp", "Home"];
const TABBABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"]),[contenteditable=""],[contenteditable="true"]';

const tabbables = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter((el) => !el.closest("[inert]") && el.getClientRects().length > 0);

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

export function useCollapsingHeader(columnRef: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const column = columnRef.current;
    if (!enabled || !column) return;
    // two-column: the row of SubNav + content is the body (what is above it goes away)
    const body = column.querySelector<HTMLElement>(":scope > [data-page-body], :scope > [data-page-columns]");
    if (!body) return;
    // everything above the body in its column goes away together (read when needed: the page may re-render them)
    const aboveEls = () =>
      Array.from(column.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && c !== body && Boolean(c.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING),
      );
    if (!aboveEls().length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = reduced ? "none" : MOTION;
    column.style.transition = reduced ? "none" : "padding-top 200ms ease-out";
    const padTop = parseFloat(getComputedStyle(column).paddingTop) || 0;
    let collapsed = false;
    let size = 0;

    /** How far any scroller in the body can still scroll. */
    const overflow = () => {
      let most = 0;
      // the layouts mark their panels; any other body is scanned once per call
      const marked = body.querySelectorAll<HTMLElement>("[data-reader-list],[data-reader-pane]");
      for (const el of marked.length ? marked : body.querySelectorAll<HTMLElement>("*")) {
        const over = el.scrollHeight - el.clientHeight;
        if (over <= 1 || over <= most) continue;
        const oy = getComputedStyle(el).overflowY;
        if (oy === "auto" || oy === "scroll") most = over;
      }
      return most;
    };
    const set = (next: boolean) => {
      if (next === collapsed) return;
      const above = aboveEls();
      if (!above.length) return;
      // the first part that is drawn carries the negative margin (a hidden one, such as the sub-nav trigger on a wide page, has no box)
      const lead = above.find((el) => el.getClientRects().length > 0);
      if (next) {
        if (!lead) return;
        const top = lead.getBoundingClientRect().top;
        size = body.getBoundingClientRect().top - top;
        // a panel must still scroll once it has grown into the freed height, or the header would open at once again
        if (overflow() <= size + 1) return;
      }
      if (next && above.some((el) => el.contains(document.activeElement))) {
        // inert would drop the focus to the document: hand it to the body first
        // the content first: in a two-column body the sub-nav comes before it
        const main = body.querySelector<HTMLElement>(":scope > [data-page-main]");
        const target = (main && tabbables(main)[0]) || tabbables(body)[0];
        if (!target) return;
        target.focus({ preventScroll: true });
      }
      collapsed = next;
      changedAt = performance.now();
      if (reveal) reveal.hidden = !next;
      above.forEach((el, i) => {
        el.style.transition = motion;
        el.style.marginTop = next && el === lead ? `${-size}px` : next ? "" : "0px";
        el.style.opacity = next ? "0" : "1";
        el.style.pointerEvents = next ? "none" : "";
        el.toggleAttribute("inert", next);
      });
      column.style.paddingTop = next ? "var(--spacing-group)" : `${padTop}px`;
      column.toggleAttribute("data-collapsed", next);
    };
    const open = () => set(false);
    // the control Page draws first in the body: the way back to the header for a person who does not scroll (a screen reader
    // user, a switch user); shown, visually hidden until focused, only while the header is collapsed
    const reveal = body.querySelector<HTMLButtonElement>(":scope > [data-page-reveal]");
    if (reveal) reveal.hidden = true;
    const onReveal = () => {
      const above = aboveEls();
      open();
      // the control hides itself as it opens: hand the focus to the header's first control (or the header itself)
      const target = above.flatMap((el) => tabbables(el))[0] ?? above.find((el) => el.getClientRects().length > 0);
      if (target) {
        if (!target.matches(TABBABLE)) target.tabIndex = -1;
        target.focus();
      }
    };
    reveal?.addEventListener("click", onReveal);
    /** Collapsed, and no panel scrolls any more: nothing left to make room for. */
    const openIfFits = () => {
      if (collapsed && overflow() <= 1) open();
    };

    let width = column.clientWidth;
    // one observer: a narrower or wider column re-wraps the header (its collapsed margin is stale), and a taller or
    // shorter body may leave nothing to scroll
    let changedAt = 0;
    const ro = new ResizeObserver((entries) => {
      if (!collapsed) return;
      if (column.clientWidth !== width) {
        width = column.clientWidth;
        open();
      } else if (entries.some((en) => en.target !== body && en.target !== column)) open(); // the header changed height
      else if (performance.now() - changedAt > 300) openIfFits(); // not during the panels' own growth
    });
    ro.observe(column);
    ro.observe(body);
    for (const el of aboveEls()) ro.observe(el);

    const last = new WeakMap<Element, number>();
    let lastScroll = 0;
    let lastWheel = 0;
    let lastIntent = -Infinity; // not 0: a page younger than INTENT_MS would count its first programmatic scroll
    let pointerDown = false;
    let fitsFrame = 0;
    const intent = () => {
      lastIntent = performance.now();
    };
    const intended = () => pointerDown || performance.now() - lastIntent < INTENT_MS;
    /** The scrolling ancestors of a target inside the body, nearest first. */
    const scrollersOf = (t: EventTarget | null): HTMLElement[] => {
      const found: HTMLElement[] = [];
      let el = t instanceof HTMLElement ? t : null;
      while (el && el !== column) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) found.push(el);
        el = el.parentElement;
      }
      return found;
    };
    const atTop = (chain: HTMLElement[]) => chain.every((el) => el.scrollTop <= 0);
    /** Opens for an upward gesture: from a panel at its top or from where no panel scrolls (also with content that fits). */
    const openFrom = (chain: HTMLElement[], fresh: boolean) => {
      if (collapsed && fresh && atTop(chain)) open();
    };
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !body.contains(el)) return;
      const before = last.get(el) ?? 0;
      last.set(el, el.scrollTop);
      lastScroll = performance.now();
      if (el.scrollTop > before && intended()) set(true);
      // a panel clamped back to its top because its content shrank: look once per frame whether anything still scrolls
      else if (collapsed && el.scrollTop <= 0 && !fitsFrame) {
        fitsFrame = requestAnimationFrame(() => {
          fitsFrame = 0;
          openIfFits();
        });
      }
    };
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      const fresh = now - lastWheel > FRESH_MS && now - lastScroll > FRESH_MS;
      lastWheel = now;
      intent();
      const chain = scrollersOf(e.target);
      if (e.deltaY < 0) openFrom(chain, fresh);
      else if (e.deltaY > 0 && !collapsed && chain.length) set(true);
    };
    let keyTimer = 0;
    let touchY = 0;
    let touchAtTop = false; // the gesture began with every scroller under the finger at its top
    const onTouchStart = (e: TouchEvent) => {
      // a tap is not a scroll: intent starts once the finger has moved (onTouchMove)
      touchY = e.touches[0]?.clientY ?? 0;
      touchAtTop = atTop(scrollersOf(e.target));
    };
    const onTouchMove = (e: TouchEvent) => {
      if (Math.abs((e.touches[0]?.clientY ?? 0) - touchY) > 4 || touchY === Infinity) intent();
      if ((e.touches[0]?.clientY ?? 0) - touchY > TOUCH_OPEN_PX && touchAtTop) {
        open();
        touchY = Infinity;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Tab" && e.shiftKey && collapsed) {
        // focus is about to leave the body backwards, into the header that is hidden: open it and land in it
        const first = tabbables(body)[0];
        if (first && e.target === first) {
          const above = aboveEls();
          open();
          const target = above.flatMap((el) => tabbables(el)).pop();
          if (target) {
            e.preventDefault();
            target.focus();
          }
        }
        return;
      }
      if (isEditable(e.target)) return;
      // a key moves a scroller only when the scroller itself (or nothing) has the focus; on a row the app decides what it does
      const chain = scrollersOf(e.target);
      const onScroller = chain[0] === e.target;
      if (SCROLL_UP_KEYS.includes(e.key)) {
        const fresh = performance.now() - lastScroll > FRESH_MS;
        if (onScroller) {
          intent();
          openFrom(chain, fresh);
        } else {
          // focus on a row: the app's handlers run after this one (React's are delegated to the root, above the body, and
          // a microtask would run before them), so look once the event has gone all the way round, and open if the key
          // was not theirs
          window.clearTimeout(keyTimer);
          keyTimer = window.setTimeout(() => {
            if (!e.defaultPrevented) openFrom(chain, fresh);
          }, 0);
        }
      } else if (onScroller && SCROLL_DOWN_KEYS.includes(e.key)) intent();
    };
    // only a press on a scrollbar (the scroller itself, beyond its content box) is a scroll by hand; a click on a row is not
    const onPointerDown = (e: PointerEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.scrollHeight <= el.clientHeight) return;
      const rect = el.getBoundingClientRect();
      const rtl = getComputedStyle(el).direction === "rtl";
      if (rtl ? e.clientX < rect.right - el.clientWidth - el.clientLeft : e.clientX > rect.left + el.clientWidth + el.clientLeft) {
        pointerDown = true;
        intent();
      }
    };
    const onPointerEnd = () => {
      if (pointerDown) intent();
      pointerDown = false;
    };
    body.addEventListener("scroll", onScroll, { capture: true, passive: true });
    body.addEventListener("wheel", onWheel, { passive: true });
    body.addEventListener("touchstart", onTouchStart, { passive: true });
    body.addEventListener("touchmove", onTouchMove, { passive: true });
    body.addEventListener("keydown", onKey);
    body.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(fitsFrame);
      window.clearTimeout(keyTimer);
      reveal?.removeEventListener("click", onReveal);
      if (reveal) reveal.hidden = true;
      body.removeEventListener("scroll", onScroll, { capture: true });
      body.removeEventListener("wheel", onWheel);
      body.removeEventListener("touchstart", onTouchStart);
      body.removeEventListener("touchmove", onTouchMove);
      body.removeEventListener("keydown", onKey);
      body.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      for (const el of aboveEls()) {
        el.style.transition = el.style.marginTop = el.style.opacity = el.style.pointerEvents = "";
        el.removeAttribute("inert");
      }
      column.style.transition = column.style.paddingTop = "";
      column.removeAttribute("data-collapsed");
    };
  }, [columnRef, enabled]);
}

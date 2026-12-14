"use client";

// StickyContextBar (#150, SPEC §6): the bar is position: sticky in one native scroller (the content card), with a
// ListReader under it too (its list flows in that scroller, its reader is a sticky panel beside it, styles/base-global.css).
// The browser scrolls and sticks natively; this hook takes over only an upward mouse wheel / trackpad scroll over the page
// while stuck (owner rules 2 and 3, onWheel below) and the focus pin. Keyboard, touch and a scrollbar drag use native
// sticky alone (#193). It:
// - measures (--sticky-pin, --sticky-view, --semi-sticky-head) and marks data-stuck;
// - pins on search focus (250ms cubic ease-out, instant under reduced motion, cancelled by wheel or touch);
// - keeps the stuck state across new results (filter, sort, search): while stuck the content is at least pin + view
//   tall, so fewer results never clamp the range under the pin, and the results start right under the bar.
import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { resultsSearch, subscribeUrl } from "./urlState";

/** Smooth focus-pin duration (ms); instant under `prefers-reduced-motion: reduce`. */
const PIN_SCROLL_MS = 250;
/** After new results while stuck, how long a jump above the pin (the router's scroll reset) is undone. */
const HOLD_AFTER_CHANGE_MS = 1000;
/** The hold at the pin ends after this long without a wheel event. */
const HOLD_QUIET_MS = 120;

/** Scroll position of the top edge sticky children stick to: the scroller's border + padding (position: sticky
 * keeps `top` inside the padding box edge, so a padded scroller sticks its bar `padding-top` below the border). */
export function stickEdge(scroller: HTMLElement): number {
  return scroller.getBoundingClientRect().top + scroller.clientTop + (parseFloat(getComputedStyle(scroller).paddingTop) || 0);
}

/** A phone's list + reader on a fixed page scrolls as one (styles/base-global.css): below the smallest split. */
const FLOW = "(width < 41.5rem)";
export const flows = () => window.matchMedia?.(FLOW).matches ?? false;
function subscribeFlow(onChange: () => void) {
  const query = window.matchMedia?.(FLOW); // not in jsdom
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
/** The shell's card when it is the one scroller of such a page, also while an open record keeps it from scrolling. */
function flowCard(bar: HTMLElement): HTMLElement | null {
  if (!flows() || !bar.closest("[data-page-fixed]")?.querySelector("[data-list-reader]")) return null;
  return bar.closest<HTMLElement>("[data-shell-card]");
}

/** Nearest scrollable ancestor of `bar` (defaults to `main#main` when inside AppShell). */
export function findScroller(bar: HTMLElement): HTMLElement | null {
  const card = flowCard(bar);
  if (card) return card;
  let el = bar.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.id === "main" || el.hasAttribute("data-shell-card")) {
      const oy = getComputedStyle(el).overflowY;
      if (oy === "auto" || oy === "scroll") return el;
    }
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") return el;
    el = el.parentElement;
  }
  return null;
}

function isSearchField(target: EventTarget | null, bar: HTMLElement): target is HTMLInputElement {
  return (
    target instanceof HTMLInputElement &&
    (target.type === "search" || target.type === "text") &&
    bar.contains(target)
  );
}

/** Ease-out cubic scroll to `to` in 250ms; instant under reduced motion; wheel or touchstart cancels it. */
function smoothTo(el: HTMLElement, to: number, onDone?: () => void): () => void {
  const from = el.scrollTop;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduced || Math.abs(to - from) < 2) {
    el.scrollTop = to;
    onDone?.();
    return () => {};
  }
  const t0 = performance.now();
  let rafId = 0;
  let fallback = 0;
  let finished = false;
  const unlisten = () => {
    el.removeEventListener("wheel", cancel);
    el.removeEventListener("touchstart", cancel);
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(rafId);
    window.clearTimeout(fallback);
    unlisten();
    onDone?.();
  };
  const cancel = () => {
    finish();
  };
  el.addEventListener("wheel", cancel, { once: true, passive: true });
  el.addEventListener("touchstart", cancel, { once: true, passive: true });
  const step = (now: number) => {
    if (finished) return;
    const k = Math.min(1, (now - t0) / PIN_SCROLL_MS);
    el.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3));
    if (k < 1) rafId = requestAnimationFrame(step);
    else finish();
  };
  rafId = requestAnimationFrame(step);
  // Fallback if rAF is throttled (background tab).
  fallback = window.setTimeout(() => {
    if (!finished && Math.abs(el.scrollTop - to) > 1 && performance.now() - t0 >= PIN_SCROLL_MS) {
      el.scrollTop = to;
    }
    finish();
  }, PIN_SCROLL_MS + 60);
  return cancel;
}

/**
 * Attaches focus-pin and state attributes (`data-stuck`, `data-searching`,
 * `--sticky-pin`, `--sticky-view`, `data-sticky-host`) to a `StickyContextBar` element. Cleans up everything on unmount.
 */
export function useStickyBarPin(barRef: RefObject<HTMLDivElement | null>, enabled = true) {
  // the scroller changes with the phone layout, and on a fixed page whose list + reader comes after its data
  const flow = useSyncExternalStore(subscribeFlow, flows, () => false);
  const [found, setFound] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const bar = barRef.current;
    if (!bar) return;
    const scroller = findScroller(bar);
    if (!scroller) {
      const page = flow ? bar.closest("[data-page-fixed]") : null;
      if (!page || typeof MutationObserver === "undefined") return;
      const later = new MutationObserver(() => {
        if (findScroller(bar)) setFound((n) => n + 1);
      });
      later.observe(page, { childList: true, subtree: true });
      return () => later.disconnect();
    }

    scroller.setAttribute("data-sticky-host", "");

    let pin: number | null = null;
    let animating = false;
    let cancelAnim: () => void = () => {};

    const setVar = (name: string, value: string) => {
      if (scroller.style.getPropertyValue(name) !== value) scroller.style.setProperty(name, value);
    };
    const getStickyTop = () => parseFloat(getComputedStyle(bar).top) || 0;

    /** The box that gets the min-height: the scroller's child that holds the bar (the content column in AppShell), or,
     * when the bar is itself a child of the scroller, the last child (the list): never the title row above the bar. */
    let filled: HTMLElement | null = null;
    const fillTarget = (): HTMLElement | null => {
      let el: HTMLElement = bar;
      while (el.parentElement && el.parentElement !== scroller) el = el.parentElement;
      const t = el === bar ? (scroller.lastElementChild as HTMLElement | null) : el;
      return t === bar ? null : t;
    };
    /** Min-height that keeps the page pin + view tall, counted from where the box starts in the scroller. */
    const fillHeight = (t: HTMLElement) => {
      const offset = t.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - scroller.clientTop;
      return `${Math.max(0, Math.ceil((pin ?? 0) + scroller.clientHeight - offset))}px`;
    };
    // The min-height is a floor, never the box's height. The content column is a flex item with a zero basis: with a
    // min-height of its own it would stop at it, its page running past it, and what the card keeps under the column (the
    // tab bar's room) would be lost from the end of the scroll. So while filled, it is as tall as its content at least.
    const unfill = (t: HTMLElement) => {
      if (!t.style.minHeight) return;
      for (const p of ["min-height", "flex-basis", "flex-shrink"]) t.style.removeProperty(p);
    };
    const setFill = (min: string | null) => {
      const t = fillTarget();
      if (filled && filled !== t) unfill(filled);
      filled = t;
      if (!t) return;
      if (min === null) unfill(t);
      else if (t.style.minHeight !== min) Object.assign(t.style, { minHeight: min, flexBasis: "auto", flexShrink: "0" });
    };

    /** The gap the list keeps under the bar: a reader panel sticks at that distance below the bar, so it stops moving the
     * moment the bar sticks (it would scroll on by the gap otherwise). */
    let layoutTop: number | null = null;
    const LAYOUT_VARS = ["--sticky-tail", "--sticky-gap", "--sticky-room", "--sticky-top0", "--sticky-top1", "--sticky-dist"];
    /** The layout is gone (the host stays): its numbers go too, or a later one would start from stale ones. */
    const clearLayout = () => {
      layoutTop = null;
      for (const v of LAYOUT_VARS) scroller.style.removeProperty(v);
    };
    const measureGap = () => {
      const layout = scroller.querySelector<HTMLElement>("[data-list-reader]");
      if (!layout) return clearLayout();
      if (pin === null) return;
      layoutTop = layout.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientTop + scroller.scrollTop;
      setVar("--sticky-gap", `${Math.max(0, Math.round(layoutTop - (pin + getStickyTop() + bar.offsetHeight)))}px`);
      measureRoom();
    };
    /** The room a reader panel beside a list has: from where it is now (or the bar, once it sticks) to the bottom of the
     * view. Before the bar sticks the panel sits low in the page; a fixed height would run it past the bottom of the view
     * and hide its last lines until the page had scrolled. With scroll-driven animations the height follows the scroll in
     * CSS (styles/base-global.css) and only the three fixed ends are written here; the per-scroll write is the fallback. */
    const driven = typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()");
    const measureRoom = () => {
      if (layoutTop === null) return;
      const top1 = getStickyTop() + bar.offsetHeight + (parseFloat(scroller.style.getPropertyValue("--sticky-gap")) || 0);
      if (driven) {
        setVar("--sticky-top0", `${Math.round(layoutTop)}px`);
        setVar("--sticky-top1", `${Math.round(top1)}px`);
        setVar("--sticky-dist", `${Math.max(0, Math.round(layoutTop - top1))}px`);
        return;
      }
      setVar("--sticky-room", `${Math.max(0, Math.floor(scroller.clientHeight - Math.max(top1, layoutTop - scroller.scrollTop)))}px`);
    };

    // the fill depends on layout only (not on scrollTop): measured once per layout change, not on every scroll tick
    let fillCache: string | null = null;
    const measure = () => {
      if (!bar.getClientRects().length) return; // an open record in place of the list: the pin stays as it was
      fillCache = null;
      setVar("--sticky-view", `${scroller.clientHeight}px`);
      // what the page keeps below a ListReader (its padding): a reader panel sticking beside the list is no taller than the
      // view minus this, or the end of the list would push it up while the page reaches its end
      const layout = scroller.querySelector<HTMLElement>("[data-list-reader]");
      if (layout) {
        const bottom = layout.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top - scroller.clientTop + scroller.scrollTop;
        setVar("--sticky-tail", `${Math.max(0, Math.round(scroller.scrollHeight - bottom))}px`);
      } else clearLayout();
      const stickyTop = getStickyTop();
      // where a sticky table header sits: under the stuck bar
      setVar("--semi-sticky-head", `${Math.round(stickyTop + bar.offsetHeight)}px`);
      const top = bar.getBoundingClientRect().top - stickEdge(scroller);
      // While stuck at the top of the scroller, keep the last natural offset so pin never collapses to 0.
      if (scroller.scrollTop > 0 && top <= stickyTop + 0.5 && pin !== null) return measureGap();
      if (pin === null && scroller.scrollTop > 0 && top <= stickyTop + 0.5) {
        // first measure while already stuck: read the natural offset with the bar unstuck for one layout pass
        const prev = bar.style.position;
        bar.style.position = "relative";
        const natural = bar.getBoundingClientRect().top - stickEdge(scroller) + scroller.scrollTop;
        bar.style.position = prev;
        pin = Math.max(0, Math.round(natural));
      } else {
        pin = Math.max(0, Math.round(top + scroller.scrollTop - stickyTop));
      }
      setVar("--sticky-pin", `${pin}px`);
      measureGap();
    };

    const mark = () => {
      const stickyTop = getStickyTop();
      const top = bar.getBoundingClientRect().top - stickEdge(scroller);
      const stuck = scroller.scrollTop > 0 && top <= stickyTop + 0.5;
      if (bar.hasAttribute("data-stuck") !== stuck) bar.toggleAttribute("data-stuck", stuck);
    };

    const holdShortPage = () => {
      if (animating || pin === null || pin <= 0) return;
      const content = fillTarget();
      if (!content) return;
      // While stuck the page is always at least pin + view tall, set before any change of results: fewer results, an
      // empty state or a skeleton then never shorten the range under the pin, so the browser never clamps it unstuck.
      if (scroller.scrollTop >= pin - 1) {
        setFill((fillCache ??= fillHeight(content)));
      } else if (content.style.minHeight) {
        setFill(null);
      }
    };

    /** Until when a jump above the pin is undone (new results while stuck); user input clears it. */
    let holdUntil = 0;
    /** Stuck, with the results starting right under the bar. */
    const keepAtPin = () => {
      if (pin === null) return;
      const content = fillTarget();
      if (content) setFill(fillHeight(content));
      if (Math.abs(scroller.scrollTop - pin) >= 0.5) scroller.scrollTop = pin;
      mark();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!isSearchField(e.target, bar)) return;
      bar.setAttribute("data-searching", "");
      measure();
      if (pin === null || pin <= 0 || scroller.scrollTop >= pin - 0.5) return;
      const content = fillTarget();
      if (content && scroller.scrollHeight - scroller.clientHeight < pin - 1) setFill(fillHeight(content));
      cancelAnim();
      animating = true;
      cancelAnim = smoothTo(scroller, pin, () => {
        animating = false;
        free = true; // arrived at the pin by the focus pin: the first upward scroll releases, it is not held
        holdShortPage();
        mark();
      });
    };

    const onFocusOut = (e: FocusEvent) => {
      if (isSearchField(e.target, bar)) {
        bar.removeAttribute("data-searching");
      }
    };

    // Hold at the pin (owner rules 2 and 3), for the mouse wheel and the trackpad over the page itself: an upward wheel
    // while stuck is applied here by its delta and stops at the pin (native scrolling never runs for it, so nothing
    // paints above the pin and nothing fights the compositor). It stays held while wheel events keep coming; after 120ms
    // without one the hold is over (`free`) and the next upward scroll is native and releases the bar.
    // A wheel event that cannot be cancelled (Chrome mid-fling: the compositor already owns that scroll) is not applied
    // by delta; the hold is kept by the clamp in onScroll instead (`clamp`): the position is put back at the pin on the
    // next scroll event, so the bar can show a frame above the pin at worst, never stay unpinned. A wheel over an inner
    // scroller (a reader beside a list) is never touched; its overscroll stays in it (styles/base-global.css).
    // Keyboard, scrollTo and touch use native sticky only.
    let held = false;
    let clamp = false;
    let free = false;
    let holdTimer = 0;
    const endHold = () => {
      held = false;
      clamp = false;
      free = true;
    };
    const armHold = () => {
      held = true;
      free = false;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(endHold, HOLD_QUIET_MS);
    };
    const insideInnerScroller = (target: EventTarget | null) => {
      let el = target instanceof Element ? target : null;
      while (el && el !== scroller) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return true;
        el = el.parentElement;
      }
      return false;
    };
    const onWheel = (e: WheelEvent) => {
      if (pin === null || pin <= 0 || animating || e.ctrlKey) return;
      if (insideInnerScroller(e.target)) return;
      if (held) armHold();
      if (e.deltaY >= 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const cur = scroller.scrollTop;
      if (cur < pin - 0.5 || (free && cur <= pin + 1)) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scroller.clientHeight : 1;
      // a wheel that stays above the pin is left to the browser (its smooth wheel animation); only one that reaches or
      // crosses the pin is taken over. `scrollTop` lags the animation's target, so a run of notches can still carry the
      // animation through the pin: the clamp in onScroll covers that.
      if (cur + e.deltaY * unit > pin + 0.5) {
        clamp = true;
        armHold();
        return;
      }
      if (!e.cancelable) {
        // the browser scrolls natively; clamp it at the pin in onScroll
        clamp = true;
        armHold();
        return;
      }
      e.preventDefault();
      scroller.scrollTop = pin;
      armHold();
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });

    const onScroll = () => {
      if (!driven) measureRoom();
      if (clamp && pin !== null && scroller.scrollTop < pin - 0.5) {
        scroller.scrollTop = pin;
        return;
      }
      if (scroller.scrollTop > (pin ?? 0) + 1) free = false;
      else if (!held && !free) {
        // arrived at the pin by scrolling down: after 120ms without scrolling the bar is at rest there, so the next upward
        // scroll releases it (owner rule 3) instead of being held
        window.clearTimeout(holdTimer);
        holdTimer = window.setTimeout(endHold, HOLD_QUIET_MS);
      }
      // Right after new results while stuck, a jump above the pin that no user input caused is the router scrolling the
      // changed route into view (Next does on a history write): put the bar back.
      if (pin !== null && performance.now() < holdUntil && scroller.scrollTop < pin - 1) {
        keepAtPin();
        return;
      }
      if (scroller.scrollTop === 0) measure();
      holdShortPage();
      mark();
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("focusout", onFocusOut);
    scroller.addEventListener("scroll", onScroll, { passive: true });

    // New results (a filter, the sort or the search changed, all written to the URL, or typed in the bar) while stuck:
    // they start right under the bar, which stays stuck. Once the list has rendered; never answers a scroll event.
    let resetRaf = 0;
    const toPin = () => {
      if (pin === null || pin <= 0 || scroller.scrollTop < pin - 1 || animating) return;
      holdUntil = performance.now() + HOLD_AFTER_CHANGE_MS;
      cancelAnimationFrame(resetRaf);
      resetRaf = requestAnimationFrame(() => {
        resetRaf = requestAnimationFrame(keepAtPin);
      });
    };
    // opening or closing a record or switching a tab writes the URL too, but the results are the same: leave the scroll
    let results = resultsSearch();
    const unsubscribeUrl = subscribeUrl(() => {
      const next = resultsSearch();
      if (next === results) return;
      results = next;
      toPin();
    });
    bar.addEventListener("input", toPin);
    // the user's own scrolling ends the hold at once
    const release = () => {
      holdUntil = 0;
    };
    const INPUTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    for (const t of INPUTS) scroller.addEventListener(t, release, { passive: true });

    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      measure();
      mark();
    });
    ro?.observe(scroller);
    if (scroller.firstElementChild) ro?.observe(scroller.firstElementChild);
    const target = fillTarget();
    if (target && target !== scroller.firstElementChild) ro?.observe(target);

    measure();
    mark();

    return () => {
      ro?.disconnect();
      cancelAnim();
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("focusout", onFocusOut);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("wheel", onWheel);
      window.clearTimeout(holdTimer);
      unsubscribeUrl();
      for (const t of INPUTS) scroller.removeEventListener(t, release);
      bar.removeEventListener("input", toPin);
      cancelAnimationFrame(resetRaf);
      scroller.removeAttribute("data-sticky-host");
      scroller.style.removeProperty("--sticky-pin");
      scroller.style.removeProperty("--sticky-view");
      clearLayout();
      scroller.style.removeProperty("--semi-sticky-head");
      bar.removeAttribute("data-stuck");
      bar.removeAttribute("data-searching");
      if (filled) unfill(filled);
    };
  }, [barRef, enabled, flow, found]);
}

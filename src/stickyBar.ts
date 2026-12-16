"use client";

// StickyContextBar (#150, SPEC §6): the bar is `position: sticky` in one native scroller (the content card), with a
// ListReader under it too (its list flows in that scroller, its reader is a sticky panel beside it, styles/base-global.css).
// The browser scrolls and sticks it. Nothing here moves the page (round 114b, B2): no scroll-position write, no snap, no
// pin on focus, no hold after new results, no page-height floor, no wheel handler. This hook only READS, to draw:
// - `data-stuck` (the shadow, the compact actions), read from the bar's position against the edge it sticks to;
// - `data-searching` while the search field has focus (the compact actions step aside);
// - `--semi-sticky-head` (the bar's height, where a DataTable header sticks) and the reader panel's room vars.
// On a page that does not scroll as a whole (`Page fixed`: the card stays, a pane scrolls) the bar is not in the scroller:
// the stuck state then follows the pane that scrolls (`trackPane`), at every width from 664px (round 114a, A1).
// A list that shares the page with another panel (round 114d, F1): the bar is drawn at the top of that list's panel
// (`useListPanel`) and sticks in it; only its search leaves on a scroll down (`useSearchHide`, a transform in CSS).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** Scroll position of the top edge sticky children stick to: the scroller's border + padding (position: sticky
 * keeps `top` inside the padding box edge, so a padded scroller sticks its bar `padding-top` below the border). */
export function stickEdge(scroller: HTMLElement): number {
  return scroller.getBoundingClientRect().top + scroller.clientTop + (parseFloat(getComputedStyle(scroller).paddingTop) || 0);
}

/** Whether a sticky element is stuck: its scroller has scrolled and the element is held at its `top`, not in its place. */
export function isStuck(el: HTMLElement, scroller: HTMLElement | null): boolean {
  const scrolled = scroller ? scroller.scrollTop : window.scrollY;
  if (!(scrolled > 0) || !el.getClientRects().length) return false;
  const top = parseFloat(getComputedStyle(el).top) || 0;
  return el.getBoundingClientRect().top - (scroller ? stickEdge(scroller) : 0) <= top + 0.5;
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

/** The page of `bar` when it does not scroll as a whole: a `Page fixed` (the card stays, a pane scrolls), not a phone's
 * list + reader, where the card is the one scroller (`flowCard`). */
function fixedPage(bar: HTMLElement): HTMLElement | null {
  return flowCard(bar) ? null : bar.closest<HTMLElement>("[data-page-fixed]");
}

const scrolls = (el: Element) => {
  const oy = getComputedStyle(el).overflowY;
  return oy === "auto" || oy === "scroll";
};
const shown = (el: Element) => el.getClientRects().length > 0;

/** The pane that scrolls under a bar that sits outside it on a fixed page: the list of a `ListReaderLayout` (else its
 * reader while the list is hidden), else the first box of the page's content that scrolls on its own. */
export function scrollPane(bar: HTMLElement): HTMLElement | null {
  const page = fixedPage(bar);
  if (!page) return null;
  const scope = page.querySelector<HTMLElement>("[data-page-main]") ?? page;
  for (const sel of ["[data-reader-list]", "[data-reader-pane]"]) {
    const el = Array.from(scope.querySelectorAll<HTMLElement>(sel)).find(shown);
    if (el) return el;
  }
  for (const el of scope.querySelectorAll<HTMLElement>("*")) {
    if (!el.contains(bar) && !bar.contains(el) && shown(el) && scrolls(el)) return el;
  }
  return null;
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

/** The mark of a panel that holds a list and shares the page with other content: `ListReaderLayout`'s list, or a pane of
 * a product's own split. */
const LIST_PANEL = "[data-list-panel]";

/**
 * Where the bar of a list page is drawn (round 114d, F1): at the top of the page's list panel, when there is one (by
 * structure: hidden or beside the other panel, it is the same), else where it is rendered (`slot` null). `ready` is false
 * until the page has been looked at, so the search does not go to the header first and then move. A panel that comes or
 * goes later moves the bar.
 */
export function useListPanel(barRef: RefObject<HTMLElement | null>, enabled: boolean): { slot: HTMLElement | null; ready: boolean } {
  const [state, setState] = useState<{ slot: HTMLElement | null; ready: boolean }>({ slot: null, ready: false });
  // taken where the bar is rendered: once it has moved into a panel, the page is still this one
  const place = useRef<{ page: Element; own: HTMLElement | null } | null>(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    const bar = barRef.current;
    if (bar && !place.current?.page.isConnected) {
      const page = bar.closest("[data-page-layout], [data-shell-container]") ?? bar.parentElement;
      place.current = page ? { page, own: bar.closest<HTMLElement>(LIST_PANEL) } : null;
    }
    if (!place.current) return setState({ slot: null, ready: true });
    const { page, own } = place.current;
    let panel: HTMLElement | null = null;
    let slot: HTMLElement | null = null;
    // a panel in a dialog of the page is that dialog's, not the page's; one in an unshown tab is not on the page
    const ofPage = (el: HTMLElement) => {
      if (el.closest("[hidden]")) return false;
      const dialog = el.closest('[role="dialog"]');
      return !dialog || dialog.contains(page);
    };
    const find = () => {
      const next = own?.isConnected ? own : (Array.from(page.querySelectorAll<HTMLElement>(LIST_PANEL)).find(ofPage) ?? null);
      if (next !== panel) {
        slot?.remove();
        panel = next;
        slot = null;
        if (panel) {
          slot = document.createElement("div");
          slot.className = "contents";
          slot.setAttribute("data-list-search-slot", "");
          // insertBefore, not prepend: Cloudflare Workers types redefine Element.prepend
          panel.insertBefore(slot, panel.firstChild);
        }
      }
      setState((p) => (p.ready && p.slot === slot ? p : { slot, ready: true }));
    };
    find();
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(find);
    mo?.observe(page, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-list-panel", "hidden"] });
    return () => {
      mo?.disconnect();
      slot?.remove();
      setState({ slot: null, ready: false });
    };
  }, [barRef, enabled]);
  return enabled ? state : { slot: null, ready: false };
}

/** The box a bar in a list panel sticks in: the panel when it scrolls on its own, else what scrolls around it. A
 * `ListReaderLayout`'s list on a page that scrolls flows in that page (styles/base-global.css `[data-sticky-host]`). */
function panelScroller(bar: HTMLElement, panel: HTMLElement): HTMLElement | null {
  const flowing = !fixedPage(bar) && panel.matches("[data-reader-list]");
  return (flowing ? findScroller(panel) : null) ?? findScroller(bar);
}

/** How far a list scrolls down before its search leaves, and back up before it returns: a finger at rest, or the bounce at
 * an end, moves neither. */
const HIDE_AFTER = 24;
const SHOW_AFTER = 16;

/**
 * The search of a bar at the top of a list panel leaves on a scroll down and returns on a scroll up: `data-search-hidden`
 * on the bar, drawn as a transform (styles/base-global.css), so nothing relayouts and the scroll position is never written.
 * It stays while the list is at its top or too short to scroll that far, while the field has focus and while it holds a
 * query. `--semi-search-hide` is what leaves: the search and the gap after it (`"all"`: the whole bar). While it is gone the
 * panel has it as `--semi-search-shift`, so what sticks under the bar (a `DataTable` header) moves up with it.
 */
export function useSearchHide(barRef: RefObject<HTMLDivElement | null>, slot: HTMLElement | null) {
  useEffect(() => {
    const bar = barRef.current;
    const panel = slot?.parentElement;
    if (!bar || !panel) return;
    const scroller = panelScroller(bar, panel);
    if (!scroller) return;
    const top = () => Math.min(Math.max(0, scroller.scrollTop), Math.max(0, scroller.scrollHeight - scroller.clientHeight));
    let last = top();
    let travel = 0;
    const show = () => {
      travel = 0;
      bar.removeAttribute("data-search-hidden");
      panel.style.removeProperty("--semi-search-shift");
    };
    const onScroll = () => {
      const y = top();
      const d = y - last;
      last = y;
      if (!d) return;
      travel = Math.sign(d) === Math.sign(travel) ? travel + d : d;
      const search = bar.querySelector<HTMLElement>(":scope > [data-bar-search]");
      if (!search) return show();
      let next = search.nextElementSibling as HTMLElement | null;
      while (next && !next.getClientRects().length) next = next.nextElementSibling as HTMLElement | null;
      const gone = next ? next.offsetTop - search.offsetTop : bar.offsetHeight;
      // how far the list has gone under the bar: less than what leaves would open a gap under it
      const held = scroller === panel ? y : stickEdge(scroller) + (parseFloat(getComputedStyle(bar).top) || 0) - panel.getBoundingClientRect().top;
      const field = search.querySelector("input");
      if (held < gone || field?.value || (field && document.activeElement === field)) return show();
      if (travel >= HIDE_AFTER) {
        bar.style.setProperty("--semi-search-hide", `${gone}px`);
        bar.setAttribute("data-search-hidden", next ? "" : "all");
        panel.style.setProperty("--semi-search-shift", `${gone}px`);
      } else if (travel <= -SHOW_AFTER) show();
    };
    // "/", a tap or Tab: the search is there while it has focus
    bar.addEventListener("focusin", show);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      bar.removeEventListener("focusin", show);
      scroller.removeEventListener("scroll", onScroll);
      show();
      bar.style.removeProperty("--semi-search-hide");
    };
  }, [barRef, slot]);
}

function isSearchField(target: EventTarget | null, bar: HTMLElement): target is HTMLInputElement {
  return (
    target instanceof HTMLInputElement &&
    (target.type === "search" || target.type === "text") &&
    bar.contains(target)
  );
}


/**
 * A bar above the pane that scrolls (a fixed page): `data-stuck` while that pane is scrolled, `data-stuck-pane` beside it
 * (the page's own actions are still on its title row, so the bar adds none). Reads the position, never writes it. The pane
 * is found again when the page renders it later, swaps it or shows another (a list hidden beside a reader).
 */
function trackPane(bar: HTMLElement, page: HTMLElement, again: () => void): () => void {
  let pane: HTMLElement | null = null;
  let raf = 0;
  const mark = () => {
    const stuck = Boolean(pane) && shown(bar) && pane!.scrollTop >= 1;
    if (bar.hasAttribute("data-stuck") !== stuck) bar.toggleAttribute("data-stuck", stuck);
    if (bar.hasAttribute("data-stuck-pane") !== stuck) bar.toggleAttribute("data-stuck-pane", stuck);
  };
  const find = () => {
    // a phone's list + reader has come in after the page: the card is the scroller (the effect starts over)
    if (flowCard(bar)) return again();
    const next = scrollPane(bar);
    if (next === pane) return mark();
    pane?.removeEventListener("scroll", mark);
    pane = next;
    pane?.addEventListener("scroll", mark, { passive: true });
    watch();
    mark();
  };
  const later = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(find);
  };
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(later);
  // a pane that shows or hides (the list beside an open record) is another pane to follow; the bar showing again re-reads it
  const watch = () => {
    ro?.disconnect();
    ro?.observe(bar);
    page.querySelectorAll("[data-reader-list], [data-reader-pane]").forEach((el) => ro?.observe(el));
    if (pane) ro?.observe(pane);
  };
  const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(later);
  mo?.observe(page, { childList: true, subtree: true });
  find();
  return () => {
    cancelAnimationFrame(raf);
    mo?.disconnect();
    ro?.disconnect();
    pane?.removeEventListener("scroll", mark);
    bar.removeAttribute("data-stuck");
    bar.removeAttribute("data-stuck-pane");
  };
}

/**
 * Reads the state of a `StickyContextBar` element for CSS: `data-stuck`, `data-stuck-pane` (a fixed page), `data-searching`,
 * `data-sticky-host` on its scroller, `--semi-sticky-head` and the reader panel's room vars (`--sticky-view`, `-tail`, `-gap`,
 * `-top0`, `-top1`, `-dist`, `-room`) on the scroller. Cleans up everything on unmount. The bar itself is `position: sticky`
 * (STICKY_TOOLBAR): the browser sticks it; this never moves it or the page.
 */
export function useStickyBar(barRef: RefObject<HTMLDivElement | null>, enabled = true, slot: HTMLElement | null = null) {
  // the scroller changes with the phone layout (the card on a phone's list + reader, a pane from 664px)
  const flow = useSyncExternalStore(subscribeFlow, flows, () => false);
  const [found, setFound] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const bar = barRef.current;
    if (!bar) return;
    // in a list panel the bar is in what scrolls, on a fixed page too
    const panel = slot?.parentElement ?? null;
    const fixed = fixedPage(bar);
    if (fixed && !panel) return trackPane(bar, fixed, () => setFound((n) => n + 1));
    const scroller = panel ? panelScroller(bar, panel) : findScroller(bar);
    if (!scroller) return;
    // the page scrolls a list panel that flows in it: a reader beside it has nothing over it, so it sticks at the top
    const beside = Boolean(panel && panel !== scroller);

    scroller.setAttribute("data-sticky-host", "");

    const setVar = (name: string, value: string) => {
      if (scroller.style.getPropertyValue(name) !== value) scroller.style.setProperty(name, value);
    };
    const stickyTop = () => parseFloat(getComputedStyle(bar).top) || 0;
    const stuck = () => bar.hasAttribute("data-stuck");

    /** The gap the list keeps under the bar, read while the bar is in its place (a stuck bar has left it): a reader panel
     * sticks at that distance below the bar, so it stops moving the moment the bar sticks (it would scroll on by the gap
     * otherwise). */
    let gap = 0;
    let layoutTop: number | null = null;
    const LAYOUT_VARS = ["--sticky-tail", "--sticky-gap", "--sticky-room", "--sticky-top0", "--sticky-top1", "--sticky-dist"];
    /** The layout is gone (the host stays): its numbers go too, or a later one would start from stale ones. */
    const clearLayout = () => {
      layoutTop = null;
      gap = 0;
      for (const v of LAYOUT_VARS) scroller.style.removeProperty(v);
    };
    /** The room a reader panel beside a list has: from where it is now (or the bar, once it sticks) to the bottom of the
     * view. Before the bar sticks the panel sits low in the page; a fixed height would run it past the bottom of the view
     * and hide its last lines until the page had scrolled. With scroll-driven animations the height follows the scroll in
     * CSS (styles/base-global.css) and only the three fixed ends are written here; the per-scroll write is the fallback. */
    const driven = typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()");
    const measureRoom = () => {
      if (layoutTop === null) return;
      const top1 = stickyTop() + (beside ? 0 : bar.offsetHeight) + gap;
      if (driven) {
        setVar("--sticky-top0", `${Math.round(layoutTop)}px`);
        setVar("--sticky-top1", `${Math.round(top1)}px`);
        setVar("--sticky-dist", `${Math.max(0, Math.round(layoutTop - top1))}px`);
        return;
      }
      setVar("--sticky-room", `${Math.max(0, Math.floor(scroller.clientHeight - Math.max(top1, layoutTop - scroller.scrollTop)))}px`);
    };
    const measure = () => {
      if (!bar.getClientRects().length) return; // an open record in place of the list: the numbers stay as they were
      setVar("--sticky-view", `${scroller.clientHeight}px`);
      // where a sticky table header sits: under the stuck bar (in a list panel that flows, only for what is in the panel)
      setVar("--semi-sticky-head", `${Math.round(stickyTop() + (beside ? 0 : bar.offsetHeight))}px`);
      if (beside) panel!.style.setProperty("--semi-sticky-head", `${Math.round(stickyTop() + bar.offsetHeight)}px`);
      const layout = scroller.querySelector<HTMLElement>("[data-list-reader]");
      if (!layout) return clearLayout();
      const box = scroller.getBoundingClientRect();
      const lr = layout.getBoundingClientRect();
      layoutTop = lr.top - box.top - scroller.clientTop + scroller.scrollTop;
      // what the page keeps below a ListReader (its padding): a reader panel sticking beside the list is no taller than the
      // view minus this, or the end of the list would push it up while the page reaches its end
      setVar("--sticky-tail", `${Math.max(0, Math.round(scroller.scrollHeight - (lr.bottom - box.top - scroller.clientTop + scroller.scrollTop)))}px`);
      if (!beside && !stuck()) gap = Math.max(0, Math.round(lr.top - bar.getBoundingClientRect().bottom));
      setVar("--sticky-gap", `${gap}px`);
      measureRoom();
    };

    const mark = () => {
      const now = isStuck(bar, scroller);
      if (stuck() === now) return;
      bar.toggleAttribute("data-stuck", now);
      // a fixed page's title row, with the page's actions, stays: the pinned bar adds none
      if (fixed) bar.toggleAttribute("data-stuck-pane", now);
      if (!now) measure(); // back in its place: where the layout sits under it is readable again
    };
    const onScroll = () => {
      if (!driven) measureRoom();
      mark();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isSearchField(e.target, bar)) bar.setAttribute("data-searching", "");
    };
    const onFocusOut = (e: FocusEvent) => {
      if (isSearchField(e.target, bar)) bar.removeAttribute("data-searching");
    };
    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("focusout", onFocusOut);
    scroller.addEventListener("scroll", onScroll, { passive: true });

    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      measure();
      mark();
    });
    ro?.observe(scroller);
    if (scroller.firstElementChild) ro?.observe(scroller.firstElementChild);
    ro?.observe(bar);

    mark();
    measure();

    return () => {
      ro?.disconnect();
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("focusout", onFocusOut);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeAttribute("data-sticky-host");
      scroller.style.removeProperty("--sticky-view");
      clearLayout();
      scroller.style.removeProperty("--semi-sticky-head");
      if (beside) panel!.style.removeProperty("--semi-sticky-head");
      bar.removeAttribute("data-stuck");
      bar.removeAttribute("data-stuck-pane");
      bar.removeAttribute("data-searching");
    };
  }, [barRef, enabled, flow, found, slot]);
}

"use client";

// Page enter animation (docs/DESIGN_SYSTEM.md "Page enter", docs/TOKENS.md), on by default: `Page` and `WorkspaceLayout`
// wrap themselves in it. It runs `motion-enter` + `motion-stagger` on the page's title, its blocks and its first ~10
// rows / cards, once for every NEW page: the first open of the app and every page switch (nav link, tab bar tab,
// Workspace tab, SubNav item). It never runs for Back / Forward (traverse), a filter, search, sort or `?tab=` change.
// The window of about a second starts when the loading skeletons are gone, so slow data still rises in once; rows that
// arrive after it (a chunk loaded by scrolling, a refetch) never animate. `display: contents`: no layout box, so
// fixed-height chains and inner scrollers keep working. The attribute is driven imperatively (never remounts the page).
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SemiName } from "./a11y";
import { usePathname } from "next/navigation";
import { URL_EVENT } from "./urlState";

/** Default window (ms) the enter class stays on once the page has no loading skeleton (max stagger 11 × 35ms + 400ms enter = 785ms). */
const DEFAULT_ENTER_WINDOW_MS = 1000;
/** A page that never stops loading: the window closes after this anyway. */
const MAX_WAIT_MS = 10_000;
/** A turn this soon after the window opened is the same page settling (a `?sub=` read on load): it does not restart. */
const QUIET_MS = 200;
const ATTR = "data-motion-enter";
/** What says a list is still loading: the skeleton blocks and `Loading` (role status, busy). */
const LOADING = '[data-semi="Skeleton"], [data-semi="PageSkeleton"], [role="status"][aria-busy="true"]';
const SELECTED = ["aria-checked", "aria-selected", "aria-pressed"];

// Back / Forward (also the iOS edge swipe) fire `popstate` with the destination already in `location`. A page that
// mounts, or a route that changes, to that destination is a traverse: it does not play.
let pop: { path: string; at: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => void (pop = { path: window.location.pathname, at: performance.now() }), true);
}
const popped = (path: string, maxAge: number) => pop !== null && pop.path === path && performance.now() - pop.at < maxAge;
/** Is this destination a Back / Forward one? Taking it uses it up. */
function takeTraverse(path: string, maxAge = 8000) {
  const hit = popped(path, maxAge);
  if (hit || (pop && pop.path !== path)) pop = null;
  return hit;
}

interface NavigationLike {
  addEventListener(type: "navigate", listener: (e: { destination?: { url?: string } }) => void): void;
  removeEventListener(type: "navigate", listener: (e: { destination?: { url?: string } }) => void): void;
}

/** One page's enter window on its wrapper element. */
function createEnter(el: HTMLElement, windowMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cap: ReturnType<typeof setTimeout> | undefined;
  let observer: MutationObserver | undefined;
  let openedAt = -Infinity;
  let where = "";
  const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
  const loading = () => el.querySelector(LOADING) !== null;

  // A filter, search, sort or `?tab=` change on this page: its new rows are not a new page.
  const queryChanged = (url: URL) => url.pathname === window.location.pathname && url.pathname + url.search !== where;
  const onNavigate = (e: { destination?: { url?: string } }) => {
    try {
      if (e.destination?.url && queryChanged(new URL(e.destination.url))) finish();
    } catch {
      // ignore malformed URLs
    }
  };
  const onUrl = () => {
    if (queryChanged(new URL(window.location.href))) finish();
  };

  function stop() {
    clearTimeout(timer);
    clearTimeout(cap);
    observer?.disconnect();
    timer = cap = observer = undefined;
    window.removeEventListener(URL_EVENT, onUrl);
    nav?.removeEventListener("navigate", onNavigate);
  }
  function finish() {
    stop();
    el.setAttribute(ATTR, "done");
  }
  /** Watch an active window: it closes `windowMs` after the last loading skeleton is gone (rows arrived). */
  function watch() {
    stop();
    where = window.location.pathname + window.location.search;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(finish, windowMs);
    };
    if (!loading()) arm();
    observer = new MutationObserver(() => {
      if (loading()) {
        clearTimeout(timer);
        timer = undefined;
      } else if (timer === undefined) arm();
    });
    observer.observe(el, { childList: true, subtree: true });
    cap = setTimeout(finish, MAX_WAIT_MS);
    window.addEventListener(URL_EVENT, onUrl);
    nav?.addEventListener("navigate", onNavigate);
  }
  /** A new page: play from the start (also while a window is open). */
  function open() {
    stop();
    if (el.getAttribute(ATTR) === "active") {
      el.setAttribute(ATTR, "done");
      void el.getBoundingClientRect(); // flush the style, so the animations cancel and start again
    }
    openedAt = performance.now();
    el.setAttribute(ATTR, "active");
    watch();
  }
  return {
    watch,
    /** The page changed: `maxAge` is how long a Back / Forward counts as the cause. */
    turn(maxAge: number) {
      if (takeTraverse(window.location.pathname, maxAge)) return finish();
      if (performance.now() - openedAt < QUIET_MS) return;
      open();
    },
    dispose: stop,
  };
}

const TurnContext = createContext<(() => void) | null>(null);

/** Turn: this page just became another one (a Workspace tab, a SubNav item). Does nothing outside a `PageEnter`. */
export function usePageTurn(): () => void {
  return useContext(TurnContext) ?? noop;
}
const noop = () => {};

/** Calls `turn` when `id` changes from one value to another (not from or to `null`). Renders nothing. Internal. */
export function PageEnterTurn({ id }: { id: string | null | undefined }) {
  const turn = usePageTurn();
  const prev = useRef(id ?? null);
  useLayoutEffect(() => {
    const was = prev.current;
    prev.current = id ?? null;
    if (was !== null && id != null && was !== id) turn();
  }, [id, turn]);
  return null;
}

/** For the element holding a page's own tabs (WorkspaceHeader): choosing another one turns the page. Internal. */
export function useSelectionTurn() {
  const turn = usePageTurn();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mo = new MutationObserver((records) => {
      if (records.some((r) => r.attributeName && r.oldValue !== "true" && (r.target as Element).getAttribute(r.attributeName) === "true")) turn();
    });
    mo.observe(el, { attributes: true, subtree: true, attributeFilter: SELECTED, attributeOldValue: true });
    return () => mo.disconnect();
  }, [turn]);
  return ref;
}

function PageEnterRoot({
  "data-semi": semi,
  routeKey,
  disabled,
  windowMs,
  children,
}: {
  routeKey?: string;
  disabled: boolean;
  windowMs: number;
  children: React.ReactNode;
} & SemiName) {
  const pathname = usePathname();
  const key = routeKey ?? pathname ?? "";
  const ref = useRef<HTMLDivElement>(null);
  const enter = useRef<ReturnType<typeof createEnter> | null>(null);
  // a page that mounts for a Back / Forward does not play (the server render, and a first load, always do)
  const [initial] = useState(() => !disabled && !(typeof window !== "undefined" && popped(window.location.pathname, 8000)));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (disabled) {
      el.setAttribute(ATTR, "done");
      return;
    }
    takeTraverse(window.location.pathname);
    const e = (enter.current = createEnter(el, windowMs));
    if (el.getAttribute(ATTR) === "active") e.watch();
    return () => {
      e.dispose();
      enter.current = null;
    };
  }, [disabled, windowMs]);

  // the route changed under a wrapper that stays (one in the layout): a new page, unless it is Back / Forward
  const seen = useRef(key);
  useLayoutEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    enter.current?.turn(8000);
  }, [key]);

  const turn = useCallback(() => enter.current?.turn(1500), []);
  return (
    <TurnContext.Provider value={disabled ? noop : turn}>
      <div data-semi={semi} style={{ display: "contents" }} data-motion-enter={initial ? "active" : "done"}>
        {children}
      </div>
    </TurnContext.Provider>
  );
}

/**
 * Runs `motion-enter` + `motion-stagger` (title, blocks, first ~10 rows / cards) once for every new page, without a
 * layout box (`display: contents`). `Page` and `WorkspaceLayout` already wrap themselves, so a product writes nothing;
 * put one in the layout around `{children}` only to turn it off for the whole app (`<PageEnter disabled>`, once). A
 * `PageEnter` inside another does nothing: the outer one decides. New page = a first open, a route change (nav link,
 * tab bar tab), a Workspace tab or a SubNav item; never Back / Forward, a filter, search, sort or `?tab=` change. The
 * window closes about a second after the loading skeletons are gone, so rows that arrive later do not animate. Under
 * `prefers-reduced-motion: reduce` the entrance is opacity only.
 */
export function PageEnter({
  routeKey,
  disabled = false,
  windowMs = DEFAULT_ENTER_WINDOW_MS,
  children,
}: {
  /** What makes a page new when it changes. Defaults to `usePathname()` (ignores the query string). */
  routeKey?: string;
  /** No enter animation for everything inside (also for the `Page`s in it). @default false */
  disabled?: boolean;
  /** Milliseconds the window stays open after the page has no loading skeleton. @default 1000 */
  windowMs?: number;
  children: React.ReactNode;
}) {
  const outer = useContext(TurnContext);
  if (outer) return <>{children}</>;
  return (
    <PageEnterRoot data-semi="PageEnter" routeKey={routeKey} disabled={disabled} windowMs={windowMs}>
      {children}
    </PageEnterRoot>
  );
}

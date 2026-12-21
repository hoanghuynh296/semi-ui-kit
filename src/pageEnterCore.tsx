"use client";

// Internal (not exported from the package): the engine of `PageEnter`. Page change animation (docs/DESIGN_SYSTEM.md "Page enter", docs/TOKENS.md).
// OFF unless the person turned it on (`pageMotion.ts`; a product may make it on by default). When on, it plays only for
// a switch the person made with a tab (phone tab bar, Workspace tabs), the nav (sidebar, phone drawer) or a SubNav
// item: a click or key in one of those areas is the "intent" a page change needs. Never for the first open of the app,
// Back / Forward, another link, a filter, search, sort or `?tab=` change. The page content (`[data-page-body]`, a
// Workspace's panes) is ONE group that fades and rises together; the title words lead it, and only when the title's
// text changed; rows that arrive after a loading skeleton rise (at most 8). The window of about a second starts when
// the skeletons are gone. `display: contents`: no layout box, so fixed-height chains and inner scrollers keep working.
// The attribute is driven imperatively (never remounts the page).
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { SemiName } from "./a11y";
import { ownTraversal } from "./historyLayer";
import { useLiveMark } from "./liveMark";
import { pageMotionActive, registerPageMotionUser, setPageMotionDefault } from "./pageMotion";
import { SUB_PARAM, subscribeUrl, URL_EVENT } from "./urlState";

/** Default window (ms) the enter class stays on once the page has no loading skeleton (80ms + 450ms group; rows 150ms + 450ms). */
const DEFAULT_ENTER_WINDOW_MS = 1000;
/** A page that never stops loading: the window closes after this anyway. */
const MAX_WAIT_MS = 10_000;
/** A turn this soon after the window opened is the same page settling (a `?sub=` read on load): it does not restart. */
const QUIET_MS = 200;
const ATTR = "data-motion-enter";
/** What says a list is still loading: the skeleton blocks (`.shimmer`) and `Loading` (role status, busy). */
const LOADING = '.shimmer, [role="status"][aria-busy="true"]';
const SELECTED = ["aria-checked", "aria-selected", "aria-pressed"];
/** The rows / cards that rise when they arrive after a skeleton (the page content as a whole is one group already). */
const ROW = 'tbody > tr, [role="listitem"], [data-page-grid] > *, [data-motion-item]';
const MAX_ROWS = 8;
/** A row's delay stops growing here (index × `motion-stagger`): nothing waits invisible for much longer than 150ms. */
const MAX_ROW_STEP = 5;
const ROW_ATTR = "data-row-in";

/** The title texts of the page that was on screen before (module-wide: a new page mounts a new wrapper). */
let lastTitles = new Set<string>();
const titleOf = (n: Element) => n.getAttribute("data-title-of") ?? n.textContent ?? "";
/** A title whose text did not change stays still (`data-title-still`): switching a SubNav item leaves "Cài đặt" alone. */
function markTitles(el: HTMLElement) {
  const nodes = el.querySelectorAll("[data-title-word], [data-title-piece]");
  const now = new Set<string>();
  nodes.forEach((n) => {
    const text = titleOf(n);
    // a title that is not shown (the other width's copy, a kept-alive page that was left) is not "what was there"
    if (n.getClientRects().length) now.add(text);
    n.toggleAttribute("data-title-still", lastTitles.has(text));
  });
  if (now.size) lastTitles = now;
}

// Back / Forward (also the iOS edge swipe) fire `popstate` with the destination already in `location`. A page that
// mounts, or a route that changes, to that destination is a traverse: it does not play. The history layers' own
// traversals (a dropped overlay or unsaved-form guard entry, `ownTraversal()`) are not a Back: the choice that follows
// (a SubNav item after "Rời đi") is still a new page.
let pop: { path: string; at: number; hit?: number } | null = null;
if (typeof window !== "undefined") {
  const mark = (path: string) => void (!ownTraversal() && ((pop = { path, at: performance.now() }), (intent = null)));
  // The Navigation API tells before the page changes (Chromium, Safari 26+); `popstate` is all the other browsers have.
  const nav = (window as unknown as { navigation?: { addEventListener(type: "navigate", cb: (e: { navigationType?: string; destination?: { url?: string } }) => void): void } }).navigation;
  nav?.addEventListener("navigate", (e) => {
    if (e.navigationType === "traverse" && e.destination?.url) mark(new URL(e.destination.url).pathname);
    else if (e.navigationType === "push") pop = null; // a new page: whatever Back came before is over (a replace is Next restoring its state)
  });
  // a link is a push that the browser may not announce (no Navigation API): it renders before the URL changes, and must not look like the Back before it
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    if (t?.closest?.("a[href]")) pop = null;
    noteIntent(t, true);
  }, true);
  // a tab chosen with the arrow keys, an item with Enter / Space: the same intent as a click
  document.addEventListener("keydown", (e) => void (INTENT_KEYS.has(e.key) && noteIntent(e.target as Element | null, false)), true);
  window.addEventListener("popstate", () => mark(window.location.pathname), true);
}
const popped = (path: string, maxAge: number) => {
  const now = performance.now();
  // one Back is used by every wrapper that shows its page for it (a page and a layout around it), within a moment
  return pop !== null && pop.path === path && now - pop.at < maxAge && (pop.hit === undefined || now - pop.hit < 300);
};
/** Is this destination a Back / Forward one? Using it up leaves it to the other wrappers of the same navigation for a moment. */
function takeTraverse(path: string, maxAge = 8000) {
  const hit = popped(path, maxAge);
  if (pop && (pop.path !== path || (!hit && pop.hit !== undefined))) pop = null;
  else if (hit && pop) pop.hit ??= performance.now();
  return hit;
}
// What the person did to ask for another page: chose a tab (a Workspace's tabs), a nav item (the
// sidebar, the phone drawer) or a SubNav item. Only that plays the animation; any other click clears it. The phone's
// bottom tab bar is not one: a tab change there has no motion at all, as on iOS (C-150).
const INTENT_AREA = "[data-semi-nav-panel], [data-subnav], [data-page-turn]";
const INTENT_TARGET = 'a[href], button:not([aria-controls]), [role="tab"], [role="radio"], [role="link"]';
const INTENT_KEYS = new Set(["Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);
/** How long after the click a page change still counts as its answer (a slow route). */
const INTENT_MS = 2500;
/** How long a question (a dialog) may take to answer before the answer stops being part of the choice. */
const DIALOG_MS = 120_000;
let intent: { at: number; hit?: number } | null = null;
function noteIntent(target: Element | null, clears: boolean) {
  const now = performance.now();
  if (target?.closest?.(INTENT_TARGET) && target.closest(INTENT_AREA)) intent = { at: now };
  // the answer to a question the choice raised (the unsaved-values guard: "Rời đi") is still the person's choice
  else if (intent && now - intent.at < DIALOG_MS && target?.closest?.('[role="dialog"], [role="alertdialog"]')) intent = { at: now };
  else if (clears) intent = null;
}
/** Is there a tab / nav / SubNav choice to answer? Without using it up (a render may run twice). */
const intended = () => intent !== null && performance.now() - intent.at < INTENT_MS;
/** The same, using it up: every wrapper of one page change within a moment shares it. */
function takeIntent() {
  const now = performance.now();
  if (!intended() || (intent!.hit !== undefined && now - intent!.hit > 300)) {
    intent = null;
    return false;
  }
  intent!.hit ??= now;
  return true;
}
/** Will a page change play now: the setting is on (and no reduced motion) and the person asked with a tab, nav or SubNav item. */
const playable = () => pageMotionActive() && intended();

/** A page's address for "is this the same page": its path and query, without the SubNav item (`?sub=`). */
const addressOf = (url: URL) => {
  const q = new URLSearchParams(url.search);
  q.delete(SUB_PARAM);
  return url.pathname + q.toString();
};

interface NavigationLike {
  addEventListener(type: "navigate", listener: (e: { destination?: { url?: string } }) => void): void;
  removeEventListener(type: "navigate", listener: (e: { destination?: { url?: string } }) => void): void;
}

/** When each wrapper's window last opened. */
const opened = new WeakMap<HTMLElement, number>();

/** One page's enter window on its wrapper element. */
function createEnter(el: HTMLElement, windowMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cap: ReturnType<typeof setTimeout> | undefined;
  let observer: MutationObserver | undefined;
  let where = "";
  const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
  const loading = () => el.querySelector(LOADING) !== null;
  let sawLoading = false;
  let rows = 0;
  const clearRows = () => {
    el.querySelectorAll(`[${ROW_ATTR}]`).forEach((r) => {
      r.removeAttribute(ROW_ATTR);
      (r as HTMLElement).style.removeProperty("--r");
    });
  };
  /** Rows that arrive once the skeleton is gone rise one after the other (the page group has faded in by then). */
  const rise = (nodes: Iterable<Element>) => {
    for (const r of nodes) {
      if (rows >= MAX_ROWS) return;
      if (r.hasAttribute(ROW_ATTR)) continue;
      (r as HTMLElement).style.setProperty("--r", String(Math.min(rows++, MAX_ROW_STEP)));
      r.setAttribute(ROW_ATTR, "");
    }
  };
  /** A new window starts: the titles that changed, no rows yet. */
  const prepare = () => {
    clearRows();
    rows = 0;
    sawLoading = loading();
    markTitles(el);
  };

  // A filter, search, sort or `?tab=` change on this page: its new rows are not a new page.
  const queryChanged = (url: URL) => url.pathname === window.location.pathname && addressOf(url) !== where;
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
    clearRows();
  }
  /** Watch an active window: it closes `windowMs` after the last loading skeleton is gone (rows arrived). */
  function watch(first = false) {
    stop();
    if (first) {
      opened.set(el, performance.now());
      prepare();
    }
    where = addressOf(new URL(window.location.href));
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(finish, windowMs);
    };
    if (!loading()) arm();
    observer = new MutationObserver((records) => {
      if (loading()) {
        sawLoading = true;
        clearTimeout(timer);
        timer = undefined;
        return;
      }
      if (timer === undefined) arm();
      if (!sawLoading) return;
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (n instanceof Element) rise(n.matches(ROW) ? [n, ...n.querySelectorAll(ROW)] : n.querySelectorAll(ROW));
        });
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
    opened.set(el, performance.now());
    prepare();
    el.setAttribute(ATTR, "active");
    watch();
  }
  return {
    watch,
    /** The page changed: `maxAge` is how long a Back / Forward counts as the cause. */
    turn(maxAge: number) {
      if (takeTraverse(window.location.pathname, maxAge)) return finish();
      if (performance.now() - (opened.get(el) ?? -Infinity) < QUIET_MS) return;
      // not asked with a tab, the nav or a SubNav item (a link, a redirect), or the setting is off: no animation
      if (!pageMotionActive() || !takeIntent()) {
        markTitles(el);
        return finish();
      }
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
const currentPath = () => window.location.pathname;

/** Calls `turn` when `id` changes from one value to another (not from or to `null`). Renders nothing. Internal. */
export function PageEnterTurn({ id, skip }: { id: string | null | undefined; skip?: () => boolean }) {
  const turn = usePageTurn();
  const prev = useRef(id ?? null);
  const skipRef = useRef(skip);
  skipRef.current = skip;
  useLayoutEffect(() => {
    const was = prev.current;
    prev.current = id ?? null;
    // `skip`: another motion answers this change (a phone's push, pushScreen.ts): no fade and rise on top of it
    if (was !== null && id != null && was !== id && !skipRef.current?.()) turn();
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
  path,
  disabled,
  defaultOn,
  windowMs,
  children,
}: {
  routeKey?: string;
  path?: string;
  disabled: boolean;
  defaultOn: boolean;
  windowMs: number;
  children: React.ReactNode;
} & SemiName) {
  // `usePathname()` blocks the prerender of a route outside Suspense: a caller that has it passes `path`, the rest read the URL
  const urlPath = useSyncExternalStore(subscribeUrl, currentPath, () => "");
  const key = routeKey ?? path ?? urlPath;
  const ref = useRef<HTMLDivElement>(null);
  const enter = useRef<ReturnType<typeof createEnter> | null>(null);
  // A page that mounts because of a tab, nav or SubNav choice plays (the setting on, not Back / Forward). The server
  // render, a first load and a hydration never do: the person has not chosen anything yet, so both renders agree.
  const [initial] = useState(() => !disabled && typeof window !== "undefined" && playable() && !popped(window.location.pathname, 8000));

  // the shell offers the setting while a page uses page enter; `defaultOn` is what a person who never chose gets
  useLayoutEffect(() => (disabled ? undefined : registerPageMotionUser()), [disabled]);
  useLayoutEffect(() => {
    if (disabled || !defaultOn) return;
    setPageMotionDefault(true);
    return () => setPageMotionDefault(false);
  }, [disabled, defaultOn]);

  // A kept-alive page (Next's cacheComponents, React Activity) stays mounted, hidden, when people leave it, and its
  // effects run again when it is shown: that is a new page (unless it is Back / Forward), not the first open.
  const mounted = useRef(false);
  useLiveMark(ref);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (disabled) {
      el.setAttribute(ATTR, "done");
      return;
    }
    const e = (enter.current = createEnter(el, windowMs));
    if (!mounted.current) {
      mounted.current = true;
      takeTraverse(window.location.pathname);
      if (el.getAttribute(ATTR) === "active") {
        takeIntent();
        e.watch(true);
      } else markTitles(el);
    } else e.turn(8000);
    return () => {
      e.dispose();
      enter.current = null;
    };
  }, [disabled, windowMs]);

  // the route changed under a wrapper that stays (one in the layout): a new page, unless it is Back / Forward
  const seen = useRef(key);
  useLayoutEffect(() => {
    const was = seen.current;
    seen.current = key;
    // "" is the server's path, before hydration reads the URL: the same page, not a new one
    if (was === key || was === "") return;
    enter.current?.turn(8000);
  }, [key]);

  const turn = useCallback(() => enter.current?.turn(1500), []);
  return (
    <TurnContext.Provider value={disabled ? noop : turn}>
      <div ref={ref} data-semi={semi} style={{ display: "contents" }} data-motion-enter={initial ? "active" : "done"} data-page-live="">
        {children}
      </div>
    </TurnContext.Provider>
  );
}

/** What `Page` and `WorkspaceLayout` wrap themselves in: `PageEnter` without its own `usePathname()` (internal). */
export function PageEnterAuto({
  "data-semi": semi = "PageEnter",
  routeKey,
  path,
  disabled = false,
  defaultOn = false,
  windowMs = DEFAULT_ENTER_WINDOW_MS,
  children,
}: {
  routeKey?: string;
  path?: string;
  disabled?: boolean;
  defaultOn?: boolean;
  windowMs?: number;
  children: React.ReactNode;
} & SemiName) {
  const outer = useContext(TurnContext);
  if (outer) return <>{children}</>;
  return (
    <PageEnterRoot data-semi={semi} routeKey={routeKey} path={path} disabled={disabled} defaultOn={defaultOn} windowMs={windowMs}>
      {children}
    </PageEnterRoot>
  );
}

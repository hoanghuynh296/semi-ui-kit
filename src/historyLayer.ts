"use client";

// Internal: a layer is whatever blocks the page (a dialog, a sheet, a full-screen chat). It owns one history entry while
// it is open, so the back swipe / Back button closes it and the page under it does not change (docs/DESIGN_SYSTEM.md
// §4a "History"). `useDialog` gives every dialog its layer; a surface that is not a dialog calls `useHistoryLayer`.
//
// - Layers stack: Back closes the top one only. Closing by hand leaves no entry, and a reload pops the one it stands on.
// - An owner that does not close on Back (busy, or it asks first) keeps its entry.
// - A link or a router call made while a layer closes lands, with no step to go back through.
// - Filters written with `replace` go onto the entry on top (the layer's) and are kept when it is popped; a filter
//   written with `push` adds an entry above the layer's: Back undoes that first, closing by hand pops them all.
// - An overlay whose open state is already in the URL (`?open=`, useDetailParam) gets no second entry.
// - A Back the browser has already animated (the back swipe slides the page itself) closes with no exit animation of ours:
//   `closedByBrowser()` / the `instant` the callback gets (docs/DESIGN_SYSTEM.md §4a). The owner's close is committed at
//   once (`flushSync`), so the layer is gone before the next paint and its answer is known when Back waits for it.
// The work is in historyLayerCore.ts (one queue, so no push overtakes a traversal still on its way).
import { useEffect, useRef, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { GUARD_STATE_KEY } from "./formGuard";
import { animatedByBrowser, createHistoryLayers, type CloseInfo } from "./historyLayerCore";
import { APPEARANCE_PARAM, isPopping, PUSH_EVENT, recordParams, subscribeUrl, URL_EVENT, writeSearch } from "./urlState";

let layers: ReturnType<typeof createHistoryLayers> | undefined;
export const historyLayers = () =>
  (layers ??= createHistoryLayers({
    win: window,
    write: (s) => writeSearch(new URLSearchParams(s), "replace"),
    urlEvent: URL_EVENT,
    pushEvent: PUSH_EVENT,
    notify: () => window.dispatchEvent(new Event(URL_EVENT)),
    blocked: isPopping,
    scripted: () => performance.now() - scriptedAt < SCRIPTED_MS,
    marks: [GUARD_STATE_KEY],
  }));

/**
 * Listen for popstate before the router does (listeners run in the order they are added, and the router adds its own in
 * an effect): a module every app loads at once calls this while it is evaluated.
 */
export function bindHistory() {
  if (typeof window !== "undefined") historyLayers().bind();
}
bindHistory();

// Which overlay shows what the URL says: a record named since the user last did something on the page, or one our
// readers have not been told of yet, is what the overlay opening now shows. A Back / Forward makes what it changes new
// again (it may open the overlay before our popstate listener runs: then `seen` is still the query left behind).
let atInput = "";
let seen = "";
const claimed = new Set<string>();
if (typeof window !== "undefined") {
  seen = window.location.search;
  const input = (e: Event) => {
    if (e.isTrusted) atInput = seen = window.location.search;
  };
  for (const type of ["pointerdown", "keydown", "click"]) window.addEventListener(type, input, true);
  window.addEventListener("popstate", () => {
    atInput = seen;
    seen = window.location.search;
  });
  window.addEventListener(URL_EVENT, () => void (seen = window.location.search));
}

/** The overlay opening now shows a record the URL already holds: claim it (returns the release), else `null`. */
function claimUrl() {
  const now = new URLSearchParams(window.location.search);
  const before = [new URLSearchParams(atInput), new URLSearchParams(seen)];
  const keys = [...recordParams, APPEARANCE_PARAM].filter((k) => now.has(k) && before.some((b) => now.get(k) !== b.get(k)) && !claimed.has(k));
  if (!keys.length) return null;
  for (const k of keys) claimed.add(k);
  return () => keys.forEach((k) => claimed.delete(k));
}

const closed = () => () => {};

/** How long after a Back the browser animated an overlay still counts as closed by it. */
const BROWSER_CLOSE_MS = 400;
/** A traversal this soon after a script's `history.back()` / `go()` is that script's, not the person's. */
const SCRIPTED_MS = 300;
let browserClosedAt = -Infinity;
let scriptedAt = -Infinity;
if (typeof window !== "undefined") {
  const proto = History.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of ["back", "forward", "go"]) {
    const original = proto[name];
    proto[name] = function (this: History, ...args: unknown[]) {
      scriptedAt = performance.now();
      return original.apply(this, args);
    };
  }
  // every traversal, whoever closes on it (a layer of ours, an overlay whose open state is in the URL, an app's own
  // listener). Chromium's Navigation API tells of it first: the router may close an overlay before the popstate comes.
  const mark = (event: { hasUAVisualTransition?: boolean }) => {
    if (animatedByBrowser(event, window, performance.now() - scriptedAt < SCRIPTED_MS)) browserClosedAt = performance.now();
  };
  window.addEventListener("popstate", mark, true);
  const nav = (window as unknown as { navigation?: EventTarget }).navigation;
  nav?.addEventListener("navigate", (event) => (event as unknown as { navigationType?: string }).navigationType === "traverse" && mark(event as never));
}
/**
 * True while an overlay is closing because of a Back the browser has already animated (`PopStateEvent.hasUAVisualTransition`;
 * where the browser cannot tell, a touch screen): an overlay that animates its exit (a sheet, the chat) shows none then,
 * or the person sees the page slide away and the overlay leave a second time. A desktop mouse's Back button keeps it.
 */
export function closedByBrowser() {
  return performance.now() - browserClosedAt < BROWSER_CLOSE_MS;
}

/**
 * While `open`, one history entry for the layer; a Back calls `onBack`, which should close it (or ask first). Closing by
 * hand pops the entry. `onBack` gets `{ instant }`: true when the browser already animated the Back, so the exit has none.
 */
export function useHistoryLayer(open: boolean, onBack: (how: CloseInfo) => void) {
  const backRef = useRef(onBack);
  backRef.current = onBack;
  // a layer that stays open across a navigation gets an entry on the new page. Not usePathname: a dialog mounted in a
  // layout would then need <Suspense> for Next to prerender the page
  const pathname = useSyncExternalStore(open ? subscribeUrl : closed, () => (open ? window.location.pathname : ""), () => "");
  const inUrl = useRef(false);
  useEffect(() => {
    if (!open) return;
    const unclaim = claimUrl();
    inUrl.current = unclaim !== null;
    return () => {
      inUrl.current = false;
      unclaim?.();
    };
  }, [open]);
  useEffect(() => {
    if (!open || inUrl.current) return;
    return historyLayers().open((how) => {
      flushSync(() => backRef.current(how));
    });
  }, [open, pathname]);
}

/**
 * Run a history step of the kit (closing a record) once the entries of closing overlays are gone: called from a dialog
 * that closes in the same handler, it would read the dialog's entry instead of its own.
 */
export function afterLayers(fn: () => void) {
  const run = () => historyLayers().whenSettled(fn);
  if ((window.history.state as Record<string, unknown> | null)?.__semiLayer === undefined) run();
  else queueMicrotask(run);
}

"use client";

// Internal, apart from `closedByBrowser`: whether a traversal (a Back) was already animated by the browser (docs/DESIGN_SYSTEM.md
// §4a "Back and overlays"). Imported by every overlay that animates its exit, so it listens from the moment one is loaded.
import { animatedByBrowser } from "./historyLayerCore";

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

/** A traversal now is a script's own (`history.back()`, `go()`, a router's back), not the person's. */
export const scriptedStep = () => performance.now() - scriptedAt < SCRIPTED_MS;

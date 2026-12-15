"use client";

// The URL as shared state for useFilterParams and useDetailParam: read `location.search` after hydration, write with
// `history.pushState(…)` / `replaceState(…)` with no Next.js state of our own (`null`, or only the marks below: Next's
// App Router turns that into its own navigation and keeps useSearchParams in step), and tell every reader on the page.
//
// The history model (docs/DESIGN_SYSTEM.md §4a), one for Page, DetailOverlay and useUnsavedGuard:
// - a push is something on top: a record (`?open=`), an item's screen over a phone's list (`?sub=`), a dirty form's
//   guard entry;
// - a replace is a sibling: another item of the SubNav, the next record, a filter, a tab;
// - Back takes the top one off; a new or revisited entry leads (the page follows its URL), a rewrite of the entry does not.
import { toQueryString, writeFilters, type FilterSpec, type FilterValues } from "./filterParams";
import { GUARD_STATE_KEY } from "./formGuard";

export function currentSearch() {
  return typeof window === "undefined" ? "" : window.location.search;
}

/** Params that say what is on top of the results (the open record, a tab), not which results there are. useDetailParam
 *  and useTabParam add their own names. */
export const viewParams = new Set(["open", "tab"]);
/** The view params that name an open record (useDetailParam's keys): a record belongs to the list it was opened from. */
export const recordParams = new Set(["open"]);
/** A two-column Page's item (`?sub=`). */
export const SUB_PARAM = "sub";
/** A phone's "Giao diện" screen of Settings, under the tab bar (shellPhone.tsx). Not a view param: the page under it stays. */
export const APPEARANCE_PARAM = "appearance";

// Marks in `history.state`, on the entries the kit pushed. A replace keeps them.
/** An item's screen pushed over a phone's list (Page): Back only shows the list, which keeps the content mounted. */
export const LIST_STEP = "__semiListStep";
/** A record pushed over its list (openDetail): closing it goes back. */
export const RECORD_STEP = "__semiRecordStep";
/** The "Giao diện" screen pushed over Settings. */
export const APPEARANCE_STEP = "__semiAppearanceStep";
/** The entry a dirty form's guard entry sits on, when it is a list step (useUnsavedGuard). */
export const UNDER_GUARD = "__semiUnderGuard";
/** Not a step: what a chunked list remembers of its entry (listMemory.ts). A replace keeps it too. */
export const LIST_MEMORY = "__semiList";
const MARKS = [LIST_STEP, RECORD_STEP, APPEARANCE_STEP, UNDER_GUARD, GUARD_STATE_KEY, LIST_MEMORY];

const historyState = () => (typeof window === "undefined" ? null : (window.history.state as Record<string, unknown> | null));

// Next's `router.refresh()` rewrites history.state, marks and all: the entries pushed in this load are also remembered by
// their Navigation API key (history.state is what survives a reload, and all that Firefox and Safari < 26 have)
const pushed = new Map<string, string>();

/** The current entry was pushed for this mark (whatever sits on it now). */
export function hasStep(mark: string) {
  const key = navigationApi()?.currentEntry?.key;
  return historyState()?.[mark] === true || (key !== undefined && pushed.get(key) === mark);
}

/**
 * The current entry is the one the kit pushed for this mark, with nothing of ours over it: not a sheet's entry or one
 * pushed above it (historyLayer copies the state), not a dirty form's guard entry.
 */
export function isStep(mark: string) {
  const state = historyState();
  return hasStep(mark) && state?.[GUARD_STATE_KEY] === undefined && !state?.__semiLayer && !state?.__semiAbove;
}

/** The marks of the current entry, for a `replaceState` of it: `null` when it has none (never Next's own state). */
function keptMarks() {
  const state = historyState();
  const kept = MARKS.filter((k) => state?.[k] !== undefined).map((k) => [k, state![k]]);
  return kept.length ? Object.fromEntries(kept) : null;
}

// A `history.back()` of the kit is on its way until its popstate. Nothing is written meanwhile (it would land on the entry
// being left, or push over it): the writes wait, in order, and run on the entry the browser lands on, before any reader
// sees it. So `close()` followed by any write, or called twice, works.
let waiting: (() => void)[] | null = null;
export const isPopping = () => waiting !== null;

/** Go back `-delta` entries once, then run `then` there. While one is on its way, `then` joins it and nothing else goes back. */
export function popEntry(then?: () => void, delta = -1) {
  if (waiting) {
    if (then) waiting.push(then);
    return;
  }
  waiting = then ? [then] : [];
  const done = () => {
    window.removeEventListener("popstate", done, true);
    clearTimeout(timer);
    const writes = waiting ?? [];
    waiting = null;
    for (const write of writes) write();
    window.dispatchEvent(new Event(URL_EVENT));
  };
  // no popstate came (nothing to go back to): the writes still happen
  const timer = setTimeout(done, 1000);
  // capture: before every other popstate listener
  window.addEventListener("popstate", done, true);
  window.history.go(delta);
}

let pops = 0;
let countingPops = false;
/** Which history entry this is: the same after a replace, another after a push, Back or Forward. */
export function entryId() {
  const key = navigationApi()?.currentEntry?.key;
  if (key) return key;
  // without the Navigation API (Firefox, Safari < 26): close enough, a push grows the history
  if (!countingPops) {
    countingPops = true;
    window.addEventListener("popstate", () => void pops++, true);
  }
  return `${pops}:${window.history.length}`;
}

/** The search without the view params: it changes when a filter, the sort or the query does. */
export function resultsSearch(search = currentSearch()) {
  const params = new URLSearchParams(search);
  for (const key of viewParams) params.delete(key);
  params.delete(APPEARANCE_PARAM);
  params.sort();
  return params.toString();
}

/** Fired after a write here, so every hook on the page (and a second one) re-reads the URL. */
export const URL_EVENT = "semi:urlchange";
/** Fired after a write with `pushState` (before `URL_EVENT`): an overlay that owns a history entry counts the entries
 *  above it. With a `detail` (the step's mark) the entry is a navigation, not a filter. */
export const PUSH_EVENT = "semi:urlpush";

type NavigationLike = {
  addEventListener(type: string, cb: () => void): void;
  removeEventListener(type: string, cb: () => void): void;
  currentEntry?: { key: string } | null;
};

/** The Navigation API where the browser has it (Chromium, Safari 26+); Firefox and older Safari have none. */
export const navigationApi = () => (typeof window === "undefined" ? undefined : (window as unknown as { navigation?: NavigationLike }).navigation);

export function subscribeUrl(onChange: () => void) {
  // Next writes history inside an insertion effect (HistoryUpdater) and `currententrychange` fires synchronously in
  // that write: an update scheduled there is an error in React. Read the URL a microtask later instead.
  const deferred = () => queueMicrotask(onChange);
  window.addEventListener("popstate", deferred);
  window.addEventListener(URL_EVENT, deferred);
  // Navigation API: also hears Next's own history writes (a Link or router.push to this route)
  const nav = navigationApi();
  nav?.addEventListener("currententrychange", deferred);
  return () => {
    window.removeEventListener("popstate", deferred);
    window.removeEventListener(URL_EVENT, deferred);
    nav?.removeEventListener("currententrychange", deferred);
  };
}

// Debounced writes still waiting (a SearchPill's query). A push flushes them first, so the text reaches the entry it
// was typed on instead of landing, late, on the entry the push created (#128).
const pending = new Set<() => void>();

/** Hold a pending write until it is sent or cancelled; a push runs it first. Returns the release. */
export function holdPending(flush: () => void) {
  pending.add(flush);
  return () => void pending.delete(flush);
}

/** Send every pending write now (each released before it runs, so a flush that pushes does not loop). */
export function flushPending() {
  for (const flush of [...pending]) {
    pending.delete(flush);
    flush();
  }
}

/**
 * Write the search part of the current URL (path and hash kept) and tell the readers. A push first flushes the
 * pending writes onto the current entry; pass a function of the current search to build on what they wrote.
 */
export function writeSearch(next: URLSearchParams | ((current: string) => URLSearchParams), mode: "push" | "replace", mark?: string, later = false) {
  if (waiting) {
    waiting.push(() => writeSearch(next, mode, mark));
    return;
  }
  // a step pushed from a dialog that closes in the same handler (openDetail from a menu): after it has given up its entry
  if (mode === "push" && mark && !later && historyState()?.__semiLayer !== undefined) {
    queueMicrotask(() => writeSearch(next, mode, mark, true));
    return;
  }
  if (mode === "push") flushPending();
  const params = typeof next === "function" ? next(currentSearch()) : next;
  const url = `${window.location.pathname}${toQueryString(params)}${window.location.hash}`;
  // no state of Next's own, as it documents: it adds its history state and syncs useSearchParams
  if (mode === "push") {
    const from = navigationApi()?.currentEntry?.key;
    window.history.pushState(mark ? { [mark]: true } : null, "", url);
    const key = mark && navigationApi()?.currentEntry?.key;
    if (mark && key && key !== from) pushed.set(key, mark); // not while the write is held (historyLayerCore.ts)
    window.dispatchEvent(new CustomEvent(PUSH_EVENT, { detail: mark }));
  } else window.history.replaceState(keptMarks(), "", url);
  window.dispatchEvent(new Event(URL_EVENT));
}

/** Set or remove (`null` / "") params of the current URL. */
export function patchSearch(patch: Record<string, string | null>, mode: "push" | "replace", mark?: string) {
  writeSearch((current) => {
    const next = new URLSearchParams(current);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    return next;
  }, mode, mark);
}

/**
 * Replace one or more filters in the current URL without pushing a history entry (for code outside `useFilterParams`,
 * e.g. legacy link rewrites or programmatic resets). Notifies every `useFilterParams` hook on the page.
 */
export function replaceFilters(patch: Partial<FilterValues>, specs?: readonly FilterSpec[], prefix?: string) {
  writeSearch((current) => writeFilters(current, patch, specs, prefix), "replace");
}
